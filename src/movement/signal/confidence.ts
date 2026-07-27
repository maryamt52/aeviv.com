import type { NormalizedLandmark } from '@mediapipe/tasks-vision';

export type ConfidenceResult = {
  usable: boolean;
  missing: number[];
  minimum: number;
};

export function gateLandmarks(
  image: NormalizedLandmark[],
  world: NormalizedLandmark[],
  required: number[],
  threshold = 0.5,
): ConfidenceResult {
  const missing = required.filter((index) => {
    const imagePoint = image[index];
    const worldPoint = world[index];
    const presence = imagePoint && 'presence' in imagePoint
      ? Number(imagePoint.presence)
      : 1;
    const inFrame = imagePoint
      ? imagePoint.x >= 0.01 && imagePoint.x <= 0.99 &&
        imagePoint.y >= 0.01 && imagePoint.y <= 0.99
      : false;
    return (
      !imagePoint ||
      !worldPoint ||
      !inFrame ||
      (imagePoint.visibility ?? 0) < threshold ||
      presence < threshold ||
      (worldPoint.visibility ?? 0) < threshold
    );
  });
  const values = required.map((index) => image[index]?.visibility ?? 0);
  return {
    usable: missing.length === 0,
    missing,
    minimum: values.length ? Math.min(...values) : 0,
  };
}

export class DataQualityTracker {
  private total = 0;
  private usable = 0;

  add(isUsable: boolean): void {
    this.total += 1;
    if (isUsable) this.usable += 1;
  }

  get usableFraction(): number {
    return this.total === 0 ? 0 : this.usable / this.total;
  }

  get trustworthy(): boolean {
    return this.usableFraction >= 0.7;
  }

  reset(): void {
    this.total = 0;
    this.usable = 0;
  }
}
