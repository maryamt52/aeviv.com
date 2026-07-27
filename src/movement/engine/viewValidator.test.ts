import { describe, expect, it } from 'vitest';
import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import { LANDMARK } from '../landmarks';
import { validateView } from './viewValidator';

const pose = (separation: number) => {
  const points = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 1 }));
  points[LANDMARK.LEFT_HIP].x = 0.5 - separation / 2;
  points[LANDMARK.RIGHT_HIP].x = 0.5 + separation / 2;
  points[LANDMARK.LEFT_SHOULDER].x = 0.5 - separation / 2;
  points[LANDMARK.RIGHT_SHOULDER].x = 0.5 + separation / 2;
  return points as NormalizedLandmark[];
};

describe('view validation', () => {
  it('accepts side-on compression and rejects it for anterior view', () => {
    expect(validateView(pose(0.03), 'lateral').valid).toBe(true);
    expect(validateView(pose(0.03), 'anterior').valid).toBe(false);
  });

  it('accepts front-on separation and rejects it for lateral view', () => {
    expect(validateView(pose(0.22), 'anterior').valid).toBe(true);
    expect(validateView(pose(0.22), 'lateral').valid).toBe(false);
  });
});
