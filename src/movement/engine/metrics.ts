import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import { angleAt, angleFromVertical, distance, flexionAngle, midpoint } from '../geometry/angles';
import { pointToLineOffset2D, torsoLean } from '../geometry/planes';
import { safeRatio } from '../geometry/normalize';
import { LANDMARK } from '../landmarks';
import type { BodyScale } from '../signal/scale';
import type { MetricSpec } from '../exercises/schema';

export type MetricContext = {
  world: NormalizedLandmark[];
  scale: BodyScale;
  baseline?: Record<string, number>;
  previous?: Record<string, number>;
  dtSeconds?: number;
};

export function computeMetrics(
  specs: Record<string, MetricSpec>,
  context: MetricContext,
): Record<string, number> {
  const metrics = Object.fromEntries(
    Object.entries(specs).map(([name, spec]) => [name, computeMetric(spec, context)]),
  );
  if ('descentVelocity' in specs) {
    const dt = context.dtSeconds ?? 0;
    metrics.descentVelocity = dt > 0 && context.previous
      ? (metrics.kneeFlexion - (context.previous.kneeFlexion ?? metrics.kneeFlexion)) / dt
      : 0;
  }
  return metrics;
}

export function computeMetric(spec: MetricSpec, context: MetricContext): number {
  const p = context.world;
  const sideValue = (
    side: 'left' | 'right' | 'average' | 'maximum',
    left: () => number,
    right: () => number,
  ) => side === 'left' ? left() : side === 'right' ? right() :
    side === 'average' ? (left() + right()) / 2 : Math.max(left(), right());

  switch (spec.primitive) {
    case 'kneeFlexion':
      return sideValue(spec.side,
        () => flexionAngle(p[LANDMARK.LEFT_HIP], p[LANDMARK.LEFT_KNEE], p[LANDMARK.LEFT_ANKLE]),
        () => flexionAngle(p[LANDMARK.RIGHT_HIP], p[LANDMARK.RIGHT_KNEE], p[LANDMARK.RIGHT_ANKLE]));
    case 'hipFlexion':
      return sideValue(spec.side,
        () => flexionAngle(p[LANDMARK.LEFT_SHOULDER], p[LANDMARK.LEFT_HIP], p[LANDMARK.LEFT_KNEE]),
        () => flexionAngle(p[LANDMARK.RIGHT_SHOULDER], p[LANDMARK.RIGHT_HIP], p[LANDMARK.RIGHT_KNEE]));
    case 'torsoLean':
      return torsoLean(
        p[LANDMARK.LEFT_SHOULDER], p[LANDMARK.RIGHT_SHOULDER],
        p[LANDMARK.LEFT_HIP], p[LANDMARK.RIGHT_HIP]);
    case 'shinAngle':
      return sideValue(spec.side,
        () => angleFromVertical(p[LANDMARK.LEFT_ANKLE], p[LANDMARK.LEFT_KNEE]),
        () => angleFromVertical(p[LANDMARK.RIGHT_ANKLE], p[LANDMARK.RIGHT_KNEE]));
    case 'ankleDorsiflexion':
      return sideValue(spec.side,
        () => angleAt(p[LANDMARK.LEFT_KNEE], p[LANDMARK.LEFT_ANKLE], p[LANDMARK.LEFT_FOOT_INDEX]),
        () => angleAt(p[LANDMARK.RIGHT_KNEE], p[LANDMARK.RIGHT_ANKLE], p[LANDMARK.RIGHT_FOOT_INDEX]));
    case 'heelLift':
      return sideValue(spec.side,
        () => safeRatio(Math.abs(p[LANDMARK.LEFT_HEEL].y - p[LANDMARK.LEFT_FOOT_INDEX].y), context.scale.footLength),
        () => safeRatio(Math.abs(p[LANDMARK.RIGHT_HEEL].y - p[LANDMARK.RIGHT_FOOT_INDEX].y), context.scale.footLength));
    case 'depthRatio': {
      const hip = midpoint(p[LANDMARK.LEFT_HIP], p[LANDMARK.RIGHT_HIP]);
      const knee = midpoint(p[LANDMARK.LEFT_KNEE], p[LANDMARK.RIGHT_KNEE]);
      return safeRatio(hip.y - knee.y, context.scale.thighLength);
    }
    case 'kneeTracking':
      return sideValue(spec.side,
        () => safeRatio(Math.abs(pointToLineOffset2D(p[LANDMARK.LEFT_KNEE], p[LANDMARK.LEFT_HIP], p[LANDMARK.LEFT_ANKLE])), context.scale.hipWidth),
        () => safeRatio(Math.abs(pointToLineOffset2D(p[LANDMARK.RIGHT_KNEE], p[LANDMARK.RIGHT_HIP], p[LANDMARK.RIGHT_ANKLE])), context.scale.hipWidth));
    case 'stanceWidth':
      return safeRatio(distance(p[LANDMARK.LEFT_ANKLE], p[LANDMARK.RIGHT_ANKLE]), context.scale.hipWidth);
    case 'footTurnOut':
      return sideValue(spec.side,
        () => Math.abs(Math.atan2(
          p[LANDMARK.LEFT_FOOT_INDEX].x - p[LANDMARK.LEFT_HEEL].x,
          p[LANDMARK.LEFT_FOOT_INDEX].z - p[LANDMARK.LEFT_HEEL].z) * 180 / Math.PI),
        () => Math.abs(Math.atan2(
          p[LANDMARK.RIGHT_FOOT_INDEX].x - p[LANDMARK.RIGHT_HEEL].x,
          p[LANDMARK.RIGHT_FOOT_INDEX].z - p[LANDMARK.RIGHT_HEEL].z) * 180 / Math.PI));
    case 'hipLevelness':
      return safeRatio(Math.abs(p[LANDMARK.LEFT_HIP].y - p[LANDMARK.RIGHT_HIP].y), context.scale.hipWidth);
    case 'shoulderLevelness':
      return safeRatio(Math.abs(p[LANDMARK.LEFT_SHOULDER].y - p[LANDMARK.RIGHT_SHOULDER].y), context.scale.shoulderWidth);
    case 'lateralShift': {
      const current = midpoint(p[LANDMARK.LEFT_HIP], p[LANDMARK.RIGHT_HIP]).x;
      return safeRatio(Math.abs(current - (context.baseline?.hipMidX ?? current)), context.scale.hipWidth);
    }
    case 'hipMidX':
      return midpoint(p[LANDMARK.LEFT_HIP], p[LANDMARK.RIGHT_HIP]).x;
    case 'descentVelocity':
      return 0;
  }
}
