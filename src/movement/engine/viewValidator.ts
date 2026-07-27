import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import { LANDMARK } from '../landmarks';
import type { View } from '../exercises/schema';

export type ViewValidation = {
  valid: boolean;
  score: number;
  instruction?: string;
};

export function validateView(
  image: NormalizedLandmark[],
  required: View,
): ViewValidation {
  if (required === 'either') return { valid: true, score: 1 };
  const hipSeparation = Math.abs(image[LANDMARK.LEFT_HIP].x - image[LANDMARK.RIGHT_HIP].x);
  const shoulderSeparation = Math.abs(
    image[LANDMARK.LEFT_SHOULDER].x - image[LANDMARK.RIGHT_SHOULDER].x,
  );
  const separation = (hipSeparation + shoulderSeparation) / 2;
  if (required === 'lateral') {
    const score = clamp(1 - separation / 0.18);
    return {
      valid: score >= 0.65,
      score,
      instruction: score >= 0.65 ? undefined : 'Turn sideways to the camera.',
    };
  }
  const score = clamp((separation - 0.08) / 0.16);
  return {
    valid: score >= 0.55,
    score,
    instruction: score >= 0.55 ? undefined : 'Face the camera directly.',
  };
}

function clamp(value: number): number {
  return Math.max(0, Math.min(1, value));
}
