import type { NormalizedLandmark } from '@mediapipe/tasks-vision';

export const AXIS_PROBE_LANDMARKS = [
  { index: 0, label: 'Nose' },
  { index: 11, label: 'Left shoulder' },
  { index: 12, label: 'Right shoulder' },
  { index: 23, label: 'Left hip' },
  { index: 24, label: 'Right hip' },
  { index: 25, label: 'Left knee' },
  { index: 26, label: 'Right knee' },
  { index: 27, label: 'Left ankle' },
  { index: 28, label: 'Right ankle' },
] as const;

export type AxisProbeSnapshot = {
  image: NormalizedLandmark;
  world: NormalizedLandmark;
};

export type AxisProbeReading = AxisProbeSnapshot & {
  imageDelta?: NormalizedLandmark;
  worldDelta?: NormalizedLandmark;
};

export function readAxisProbe(
  index: number,
  landmarks: NormalizedLandmark[],
  worldLandmarks: NormalizedLandmark[],
  baseline?: AxisProbeSnapshot,
): AxisProbeReading | null {
  const image = landmarks[index];
  const world = worldLandmarks[index];
  if (!image || !world) return null;

  return {
    image,
    world,
    imageDelta: baseline ? subtract(image, baseline.image) : undefined,
    worldDelta: baseline ? subtract(world, baseline.world) : undefined,
  };
}

function subtract(
  current: NormalizedLandmark,
  baseline: NormalizedLandmark,
): NormalizedLandmark {
  return {
    x: current.x - baseline.x,
    y: current.y - baseline.y,
    z: current.z - baseline.z,
    visibility: current.visibility,
  };
}

export function formatAxisValue(value: number | undefined): string {
  if (value === undefined || !Number.isFinite(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(4)}`;
}
