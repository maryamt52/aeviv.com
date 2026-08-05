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
COACH_INVITE_CODE=$(grep '^COACH_INVITE_CODE=' .dev.vars | cut -d= -f2-)

extract_token() {
  # inviteUrl is like https://host/signup?invite=<token>
  python3 -c "import sys,json,urllib.parse as u; url=json.load(sys.stdin)['inviteUrl']; print(u.parse_qs(u.urlparse(url).query)['invite'][0])"
}

signup_with_invite() {
  local token="$1" name="$2" jar="$3"
  curl -s -c "$jar" -X POST "$BASE/api/auth/signup" -H 'Content-Type: application/json' \
    -d "{\"inviteToken\":\"$token\",\"password\":\"supersecretpw1\",\"fullName\":\"$name\",\"termsAccepted\":true,\"privacyConsent\":true}"
}

echo "Setting up coach + two clients via invitations..."
COACH_INVITE=$(curl -s -X POST "$BASE/api/auth/coach-invitations" -H 'Content-Type: application/json' \
  -d "{\"email\":\"coach-$RAND@example.com\",\"code\":\"$COACH_INVITE_CODE\"}")
COACH_TOKEN=$(echo "$COACH_INVITE" | extract_token)
COACH=$(signup_with_invite "$COACH_TOKEN" "Taylor Testcoach" "$COACH_JAR")

CLIENT_A_INVITE=$(curl -s -b "$COACH_JAR" -X POST "$BASE/api/coach/invitations" -H 'Content-Type: application/json' \
  -d "{\"email\":\"clienta-$RAND@example.com\"}")
CLIENT_A_TOKEN=$(echo "$CLIENT_A_INVITE" | extract_token)
CLIENT_A=$(signup_with_invite "$CLIENT_A_TOKEN" "Client Alpha" "$A_JAR")

# Client B is deliberately NOT invited by this coach — created via the coach
# bootstrap path standing in for "some other coach invited them" so the
# cross-client authorization checks below have a genuinely unrelated client.
CLIENT_B_INVITE=$(curl -s -X POST "$BASE/api/auth/coach-invitations" -H 'Content-Type: application/json' \
  -d "{\"email\":\"otherclientinviter-$RAND@example.com\",\"code\":\"$COACH_INVITE_CODE\"}")
OTHER_COACH_TOKEN=$(echo "$CLIENT_B_INVITE" | extract_token)
OTHER_COACH_JAR=$(mktemp)
signup_with_invite "$OTHER_COACH_TOKEN" "Robin Othercoach" "$OTHER_COACH_JAR" > /dev/null
CLIENT_B_OWN_INVITE=$(curl -s -b "$OTHER_COACH_JAR" -X POST "$BASE/api/coach/invitations" -H 'Content-Type: application/json' \
  -d "{\"email\":\"clientb-$RAND@example.com\"}")
CLIENT_B_TOKEN=$(echo "$CLIENT_B_OWN_INVITE" | extract_token)
CLIENT_B=$(signup_with_invite "$CLIENT_B_TOKEN" "Client Beta" "$B_JAR")

CLIENT_A_ID=$(echo "$CLIENT_A" | python3 -c "import json,sys;print(json.load(sys.stdin)['user']['id'])")
CLIENT_B_ID=$(echo "$CLIENT_B" | python3 -c "import json,sys;print(json.load(sys.stdin)['user']['id'])")

echo "Running authorization checks..."

STATUS=$(curl -s -o /dev/null -w "%{http_code}" "$BASE/api/auth/me")
expect_status "unauthenticated request rejected" 401 "$STATUS"

STATUS=$(curl -s -o /dev/null -w "%{http_code}" -b "$A_JAR" "$BASE/api/coach/clients")
expect_status "client blocked from coach-only endpoint" 403 "$STATUS"

# Client A is already attached via the invitation itself (invited clients
# are auto-attached to the inviting coach) — no separate attach-by-email
# call needed here.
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

echo "Running invitation checks..."

STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE/api/auth/coach-invitations" \
  -H 'Content-Type: application/json' -d "{\"email\":\"nope-$RAND@example.com\",\"code\":\"wrong-code\"}")
expect_status "coach bootstrap invite rejects an incorrect code" 403 "$STATUS"

STATUS=$(curl -s -o /dev/null -w "%{http_code}" -b "$A_JAR" -X POST "$BASE/api/coach/invitations" \
  -H 'Content-Type: application/json' -d "{\"email\":\"whoever-$RAND@example.com\"}")
expect_status "client blocked from creating client invitations" 403 "$STATUS"

STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE/api/auth/signup" -H 'Content-Type: application/json' \
  -d '{"inviteToken":"not-a-real-token","password":"supersecretpw1","fullName":"No One","termsAccepted":true,"privacyConsent":true}')
expect_status "signup rejects an invalid invite token" 410 "$STATUS"

STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE/api/auth/signup" -H 'Content-Type: application/json' \
  -d "{\"inviteToken\":\"$CLIENT_A_TOKEN\",\"password\":\"supersecretpw1\",\"fullName\":\"Reused Invite\",\"termsAccepted\":true,\"privacyConsent\":true}")
expect_status "signup rejects an already-accepted invite token" 410 "$STATUS"

echo
if [[ "$FAILURES" -eq 0 ]]; then
  echo "All authorization checks passed."
  exit 0
else
  echo "$FAILURES check(s) failed."
  cat "$LOG"
  exit 1
fi
