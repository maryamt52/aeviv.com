import { describe, expect, it } from 'vitest';
import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import { DataQualityTracker, gateLandmarks } from './confidence';

const landmark = (overrides: Partial<NormalizedLandmark> = {}): NormalizedLandmark => ({
  x: 0.5, y: 0.5, z: 0, visibility: 0.9, ...overrides,
});

describe('confidence gating', () => {
  it('rejects low confidence and out-of-frame required landmarks', () => {
    const image = Array.from({ length: 33 }, () => landmark());
    const world = Array.from({ length: 33 }, () => landmark());
    expect(gateLandmarks(image, world, [27, 28]).usable).toBe(true);
    image[27] = landmark({ y: 1.02 });
    expect(gateLandmarks(image, world, [27, 28]).usable).toBe(false);
    image[27] = landmark({ visibility: 0.3 });
    expect(gateLandmarks(image, world, [27, 28]).missing).toContain(27);
  });

  it('marks reports below 70 percent usable as untrustworthy', () => {
    const quality = new DataQualityTracker();
    [true, true, false, false].forEach((usable) => quality.add(usable));
    expect(quality.usableFraction).toBe(0.5);
    expect(quality.trustworthy).toBe(false);
  });
});
