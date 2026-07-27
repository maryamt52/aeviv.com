import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import { LANDMARK } from '../landmarks';
import { distance, midpoint } from '../geometry/angles';

export type BodyScale = {
  torsoLength: number;
  hipWidth: number;
  shoulderWidth: number;
  thighLength: number;
  shinLength: number;
  footLength: number;
};

export function computeBodyScale(points: NormalizedLandmark[]): BodyScale {
  const shoulderMid = midpoint(points[LANDMARK.LEFT_SHOULDER], points[LANDMARK.RIGHT_SHOULDER]);
  const hipMid = midpoint(points[LANDMARK.LEFT_HIP], points[LANDMARK.RIGHT_HIP]);
  return {
    torsoLength: distance(shoulderMid, hipMid),
    hipWidth: distance(points[LANDMARK.LEFT_HIP], points[LANDMARK.RIGHT_HIP]),
    shoulderWidth: distance(points[LANDMARK.LEFT_SHOULDER], points[LANDMARK.RIGHT_SHOULDER]),
    thighLength: mean(
      distance(points[LANDMARK.LEFT_HIP], points[LANDMARK.LEFT_KNEE]),
      distance(points[LANDMARK.RIGHT_HIP], points[LANDMARK.RIGHT_KNEE]),
    ),
    shinLength: mean(
      distance(points[LANDMARK.LEFT_KNEE], points[LANDMARK.LEFT_ANKLE]),
      distance(points[LANDMARK.RIGHT_KNEE], points[LANDMARK.RIGHT_ANKLE]),
    ),
    footLength: mean(
      distance(points[LANDMARK.LEFT_HEEL], points[LANDMARK.LEFT_FOOT_INDEX]),
      distance(points[LANDMARK.RIGHT_HEEL], points[LANDMARK.RIGHT_FOOT_INDEX]),
    ),
  };
}

function mean(a: number, b: number): number {
  return (a + b) / 2;
}
