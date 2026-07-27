import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import { OneEuroFilter, type OneEuroOptions } from './oneEuro';

type AxisFilters = { x: OneEuroFilter; y: OneEuroFilter; z: OneEuroFilter };

export class LandmarkSmoother {
  private readonly filters: AxisFilters[];

  constructor(options: OneEuroOptions) {
    this.filters = Array.from({ length: 33 }, () => ({
      x: new OneEuroFilter(options),
      y: new OneEuroFilter(options),
      z: new OneEuroFilter(options),
    }));
  }

  filter(landmarks: NormalizedLandmark[], timestampMs: number): NormalizedLandmark[] {
    return landmarks.map((landmark, index) => {
      const filters = this.filters[index];
      if (!filters) return { ...landmark };
      return {
        ...landmark,
        x: filters.x.filter(landmark.x, timestampMs),
        y: filters.y.filter(landmark.y, timestampMs),
        z: filters.z.filter(landmark.z, timestampMs),
      };
    });
  }

  reset(): void {
    this.filters.forEach(({ x, y, z }) => {
      x.reset();
      y.reset();
      z.reset();
    });
  }
}

export function createSmoothingBanks() {
  return {
    rulesImage: new LandmarkSmoother({ minCutoff: 1, beta: 2, derivativeCutoff: 1 }),
    rulesWorld: new LandmarkSmoother({ minCutoff: 1, beta: 2, derivativeCutoff: 1 }),
    phaseWorld: new LandmarkSmoother({ minCutoff: 1.5, beta: 4, derivativeCutoff: 1 }),
  };
}
