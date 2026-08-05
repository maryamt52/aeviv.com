#!/usr/bin/env bash
# Integration test for authorization boundaries, run against the real Worker
# + a locally emulated D1 database (via `wrangler dev`).
#
# Why a shell script and not vitest: @cloudflare/vitest-pool-workers@0.20.2's
# Vitest 4 runner is currently broken upstream ("Runner
# @cloudflare/vitest-pool-workers is not supported") — a real incompatibility
# in the dependency, not a config mistake here. This script exercises the
# exact same boundaries against the real Workers runtime and D1 in the
# meantime; revisit vitest-pool-workers once it catches up.
#
# Usage: npm run test:integration   (builds, starts wrangler dev, runs, tears down)

set -euo pipefail
cd "$(dirname "$0")/.."

PORT=8799
BASE="http://localhost:$PORT"
LOG=$(mktemp)
FAILURES=0

cleanup() {
  if [[ -n "${SERVER_PID:-}" ]]; then
    kill "$SERVER_PID" 2>/dev/null || true
    wait "$SERVER_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT

expect_status() {
  local desc="$1" expected="$2" actual="$3"
  if [[ "$actual" == "$expected" ]]; then
    echo "  ok   - $desc ($actual)"
  else
    echo "  FAIL - $desc (expected $expected, got $actual)"
    FAILURES=$((FAILURES + 1))
  fi
}

echo "Building..."
npm run build > "$LOG" 2>&1 || { cat "$LOG"; exit 1; }

echo "Applying migrations to local D1..."
npx wrangler d1 migrations apply aeviv-db --local > "$LOG" 2>&1 || { cat "$LOG"; exit 1; }

echo "Starting local Worker on port $PORT..."
npx wrangler dev --port "$PORT" > "$LOG" 2>&1 &
SERVER_PID=$!

for _ in $(seq 1 30); do
  if curl -s -o /dev/null "$BASE/api/health"; then break; fi
  sleep 1
done

RAND=$RANDOM
COACH_JAR=$(mktemp); A_JAR=$(mktemp); B_JAR=$(mktemp)

signup() {
  local email="$1" name="$2" role="$3" jar="$4"
  curl -s -c "$jar" -X POST "$BASE/api/auth/signup" -H 'Content-Type: application/json' \
    -d "{\"email\":\"$email\",\"password\":\"supersecretpw1\",\"fullName\":\"$name\",\"role\":\"$role\",\"termsAccepted\":true,\"privacyConsent\":true}"
}

echo "Setting up coach + two clients..."
COACH=$(signup "coach-$RAND@example.com" "Coach" "coach" "$COACH_JAR")
CLIENT_A=$(signup "clienta-$RAND@example.com" "ClientA" "client" "$A_JAR")
CLIENT_B=$(signup "clientb-$RAND@example.com" "ClientB" "client" "$B_JAR")
CLIENT_A_ID=$(echo "$CLIENT_A" | python3 -c "import json,sys;print(json.load(sys.stdin)['user']['id'])")
CLIENT_B_ID=$(echo "$CLIENT_B" | python3 -c "import json,sys;print(json.load(sys.stdin)['user']['id'])")

echo "Running authorization checks..."

STATUS=$(curl -s -o /dev/null -w "%{http_code}" "$BASE/api/auth/me")
expect_status "unauthenticated request rejected" 401 "$STATUS"

STATUS=$(curl -s -o /dev/null -w "%{http_code}" -b "$A_JAR" "$BASE/api/coach/clients")
expect_status "client blocked from coach-only endpoint" 403 "$STATUS"

curl -s -b "$COACH_JAR" -X POST "$BASE/api/coach/clients" -H 'Content-Type: application/json' \
  -d "{\"clientEmail\":\"clienta-$RAND@example.com\"}" > /dev/null

STATUS=$(curl -s -o /dev/null -w "%{http_code}" -b "$COACH_JAR" -X POST "$BASE/api/coach/programs" \
  -H 'Content-Type: application/json' -d "{\"clientId\":\"$CLIENT_B_ID\",\"name\":\"Sneaky\"}")
expect_status "coach blocked from assigning a program to a non-client" 403 "$STATUS"

PROGRAM=$(curl -s -b "$COACH_JAR" -X POST "$BASE/api/coach/programs" -H 'Content-Type: application/json' \
  -d "{\"clientId\":\"$CLIENT_A_ID\",\"name\":\"Test Program\"}")
PROGRAM_ID=$(echo "$PROGRAM" | python3 -c "import json,sys;print(json.load(sys.stdin)['program']['id'])")

SCHEDULED_AT=$(python3 -c "import datetime;print((datetime.datetime.now(datetime.UTC)+datetime.timedelta(days=1)).strftime('%Y-%m-%dT%H:%M:%S.000Z'))")
WORKOUT=$(curl -s -b "$COACH_JAR" -X POST "$BASE/api/coach/programs/$PROGRAM_ID/workouts" -H 'Content-Type: application/json' \
  -d "{\"title\":\"Test Workout\",\"scheduledAt\":\"$SCHEDULED_AT\",\"exercises\":[{\"exerciseId\":\"ex_bodyweight_squat\",\"orderIndex\":0,\"targetSets\":3,\"targetReps\":10}]}")
WORKOUT_ID=$(echo "$WORKOUT" | python3 -c "import json,sys;print(json.load(sys.stdin)['workout']['id'])")

STATUS=$(curl -s -o /dev/null -w "%{http_code}" -b "$A_JAR" "$BASE/api/client/workouts/$WORKOUT_ID")
expect_status "workout's own client can view it" 200 "$STATUS"

DETAIL=$(curl -s -b "$A_JAR" "$BASE/api/client/workouts/$WORKOUT_ID")
WE_ID=$(echo "$DETAIL" | python3 -c "import json,sys;print(json.load(sys.stdin)['exercises'][0]['id'])")

STATUS=$(curl -s -o /dev/null -w "%{http_code}" -b "$B_JAR" "$BASE/api/client/workouts/$WORKOUT_ID")
expect_status "a different client cannot view it" 403 "$STATUS"

STATUS=$(curl -s -o /dev/null -w "%{http_code}" -b "$B_JAR" -X POST "$BASE/api/client/workout-exercises/$WE_ID/sets" \
  -H 'Content-Type: application/json' -d '{"setNumber":1,"reps":999,"completed":true}')
expect_status "a different client cannot log a set against it" 403 "$STATUS"

STATUS=$(curl -s -o /dev/null -w "%{http_code}" -b "$B_JAR" -X POST "$BASE/api/client/workouts/$WORKOUT_ID/complete")
expect_status "a different client cannot complete it" 403 "$STATUS"

STATUS=$(curl -s -o /dev/null -w "%{http_code}" -b "$A_JAR" -X POST "$BASE/api/client/workout-exercises/$WE_ID/sets" \
  -H 'Content-Type: application/json' -d '{"setNumber":1,"reps":10,"completed":true}')
expect_status "the workout's own client can log a set" 201 "$STATUS"

HISTORY_B=$(curl -s -b "$B_JAR" "$BASE/api/client/workouts/history")
B_COUNT=$(echo "$HISTORY_B" | python3 -c "import json,sys;print(len(json.load(sys.stdin)['workouts']))")
if [[ "$B_COUNT" == "0" ]]; then
  echo "  ok   - unrelated client's history stays empty (no cross-contamination)"
else
  echo "  FAIL - unrelated client's history should be empty, got $B_COUNT workouts"
  FAILURES=$((FAILURES + 1))
fi

echo "Running template + multi-client assignment checks..."

TEMPLATE=$(curl -s -b "$COACH_JAR" -X POST "$BASE/api/coach/templates" -H 'Content-Type: application/json' \
  -d '{"name":"Template A","exercises":[{"exerciseId":"ex_bodyweight_squat","orderIndex":0,"targetSets":3,"targetReps":10},{"exerciseId":"ex_push_up","orderIndex":1,"targetSets":3,"targetReps":8}]}')
TEMPLATE_ID=$(echo "$TEMPLATE" | python3 -c "import json,sys;print(json.load(sys.stdin)['template']['id'])")

STATUS=$(curl -s -o /dev/null -w "%{http_code}" -b "$A_JAR" -X POST "$BASE/api/coach/templates" \
  -H 'Content-Type: application/json' -d '{"name":"Nope","exercises":[{"exerciseId":"ex_bodyweight_squat","orderIndex":0}]}')
expect_status "client blocked from creating a template" 403 "$STATUS"

# Mixed batch: one authorized client (A), one not (B) — the whole request
# should be rejected, not partially applied.
STATUS=$(curl -s -o /dev/null -w "%{http_code}" -b "$COACH_JAR" -X POST "$BASE/api/coach/templates/$TEMPLATE_ID/assign" \
  -H 'Content-Type: application/json' \
  -d "{\"clientIds\":[\"$CLIENT_A_ID\",\"$CLIENT_B_ID\"],\"scheduledAt\":\"$SCHEDULED_AT\"}")
expect_status "assigning a template to a mixed authorized/unauthorized client list is rejected" 403 "$STATUS"

ASSIGN=$(curl -s -b "$COACH_JAR" -X POST "$BASE/api/coach/templates/$TEMPLATE_ID/assign" \
  -H 'Content-Type: application/json' -d "{\"clientIds\":[\"$CLIENT_A_ID\"],\"scheduledAt\":\"$SCHEDULED_AT\"}")
ASSIGN_STATUS_COUNT=$(echo "$ASSIGN" | python3 -c "import json,sys;print(len(json.load(sys.stdin)['workoutIds']))" 2>/dev/null || echo 0)
if [[ "$ASSIGN_STATUS_COUNT" == "1" ]]; then
  echo "  ok   - assigning a template to an authorized client creates one workout"
else
  echo "  FAIL - expected 1 workout id from template assignment, got: $ASSIGN"
  FAILURES=$((FAILURES + 1))
fi

echo
if [[ "$FAILURES" -eq 0 ]]; then
  echo "All authorization checks passed."
  exit 0
else
  echo "$FAILURES check(s) failed."
  cat "$LOG"
  exit 1
fi
