/**
 * Progressive-overload suggestion using double progression — a standard,
 * widely-used strength-coaching heuristic (not client-specific, unlike the
 * nutrition formulas): hit the top of your rep target first, then add
 * weight and drop back to the bottom of the rep range. This is a
 * suggestion surfaced to the client, never applied automatically — the
 * coach's prescribed target is always the actual target.
 */

export interface PreviousPerformance {
  reps: number | null;
  weight: number | null;
  durationSeconds: number | null;
  distanceMeters: number | null;
}

export interface ProgressionTarget {
  targetReps: number | null;
  targetWeight: number | null;
  targetDurationSeconds: number | null;
}

export interface ProgressionSuggestion {
  reps: number | null;
  weight: number | null;
  durationSeconds: number | null;
  reason: string;
}

const WEIGHT_INCREMENT_LB = 5;
const DURATION_INCREMENT_SECONDS = 5;

export function suggestNextTarget(
  previous: PreviousPerformance | null,
  target: ProgressionTarget,
): ProgressionSuggestion | null {
  if (!previous) return null;

  // Weighted, rep-based exercise: double progression.
  if (previous.weight != null && previous.reps != null && target.targetReps != null) {
    if (previous.reps >= target.targetReps) {
      return {
        reps: target.targetReps,
        weight: previous.weight + WEIGHT_INCREMENT_LB,
        durationSeconds: null,
        reason: `You hit ${previous.reps} reps last time — try adding ${WEIGHT_INCREMENT_LB} lb.`,
      };
    }
    return {
      reps: Math.min(target.targetReps, previous.reps + 1),
      weight: previous.weight,
      durationSeconds: null,
      reason: 'Same weight — aim for one more rep than last time.',
    };
  }

  // Bodyweight, rep-based exercise: no weight to add, so the only lever is reps.
  if (previous.weight == null && previous.reps != null && target.targetReps != null) {
    return {
      reps: previous.reps + 1,
      weight: null,
      durationSeconds: null,
      reason:
        previous.reps >= target.targetReps
          ? 'You hit the target last time — try one more rep.'
          : 'Aim for one more rep than last time.',
    };
  }

  // Duration-based (e.g. planks, holds).
  if (previous.durationSeconds != null && target.targetDurationSeconds != null) {
    if (previous.durationSeconds >= target.targetDurationSeconds) {
      return {
        reps: null,
        weight: null,
        durationSeconds: previous.durationSeconds + DURATION_INCREMENT_SECONDS,
        reason: `You held ${previous.durationSeconds}s last time — try ${DURATION_INCREMENT_SECONDS}s more.`,
      };
    }
    return {
      reps: null,
      weight: null,
      durationSeconds: target.targetDurationSeconds,
      reason: 'Aim to hit the full target duration this time.',
    };
  }

  return null;
}
