import type { Point3 } from './angles';
import { angleFromVertical, midpoint } from './angles';
import { safeRatio } from './normalize';

export function torsoLean(
  leftShoulder: Point3,
  rightShoulder: Point3,
  leftHip: Point3,
  rightHip: Point3,
): number {
  return angleFromVertical(midpoint(leftHip, rightHip), midpoint(leftShoulder, rightShoulder));
}

export function pointToLineOffset2D(
  point: Point3,
  lineStart: Point3,
  lineEnd: Point3,
): number {
  const dx = lineEnd.x - lineStart.x;
  const dy = lineEnd.y - lineStart.y;
  const length = Math.hypot(dx, dy);
  if (length <= Number.EPSILON) return Number.NaN;
  return ((point.x - lineStart.x) * dy - (point.y - lineStart.y) * dx) / length;
}

export function normalizedLevelDelta(a: Point3, b: Point3, scale: number): number {
  return safeRatio(Math.abs(a.y - b.y), scale);
}
