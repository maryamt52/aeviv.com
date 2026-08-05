import { describe, expect, it } from 'vitest';
import { suggestNextTarget } from './progression';

describe('suggestNextTarget', () => {
  it('returns null with no previous performance', () => {
    expect(suggestNextTarget(null, { targetReps: 10, targetWeight: 100, targetDurationSeconds: null })).toBeNull();
  });

  it('suggests adding weight when the target reps were met (weighted exercise)', () => {
    const result = suggestNextTarget(
      { reps: 10, weight: 100, durationSeconds: null, distanceMeters: null },
      { targetReps: 10, targetWeight: 100, targetDurationSeconds: null },
    );
    expect(result?.weight).toBe(105);
    expect(result?.reps).toBe(10);
  });

  it('suggests one more rep at the same weight when the target reps were missed', () => {
    const result = suggestNextTarget(
      { reps: 7, weight: 100, durationSeconds: null, distanceMeters: null },
      { targetReps: 10, targetWeight: 100, targetDurationSeconds: null },
    );
    expect(result?.weight).toBe(100);
    expect(result?.reps).toBe(8);
  });

  it('never suggests exceeding the coach-prescribed rep target when adding weight', () => {
    const result = suggestNextTarget(
      { reps: 12, weight: 50, durationSeconds: null, distanceMeters: null },
      { targetReps: 10, targetWeight: 50, targetDurationSeconds: null },
    );
    expect(result?.reps).toBe(10);
  });

  it('suggests an extra rep for bodyweight exercises with no weight to add', () => {
    const result = suggestNextTarget(
      { reps: 15, weight: null, durationSeconds: null, distanceMeters: null },
      { targetReps: 15, targetWeight: null, targetDurationSeconds: null },
    );
    expect(result?.weight).toBeNull();
    expect(result?.reps).toBe(16);
  });

  it('suggests a longer hold for duration-based exercises once the target is met', () => {
    const result = suggestNextTarget(
      { reps: null, weight: null, durationSeconds: 60, distanceMeters: null },
      { targetReps: null, targetWeight: null, targetDurationSeconds: 60 },
    );
    expect(result?.durationSeconds).toBe(65);
  });

  it('suggests hitting the full duration target when it was missed', () => {
    const result = suggestNextTarget(
      { reps: null, weight: null, durationSeconds: 40, distanceMeters: null },
      { targetReps: null, targetWeight: null, targetDurationSeconds: 60 },
    );
    expect(result?.durationSeconds).toBe(60);
  });
});
