import { SQUAT_LANDMARKS } from '../landmarks';
import type { ExerciseDefinition } from './schema';

export const squat: ExerciseDefinition = {
  id: 'bodyweight-squat',
  name: 'Bodyweight Squat',
  aliases: ['squat', 'air squat'],
  requiredView: 'either',
  assessmentViews: ['lateral', 'anterior'],
  requiredLandmarks: SQUAT_LANDMARKS,
  cameraHeight: 'hip',
  setupInstruction:
    'Place the phone at hip height with your full body and both feet visible. Complete five reps from the side, then five facing the camera.',
  calibration: {
    durationMs: 2000,
    capture: [
      'kneeFlexion', 'hipFlexion', 'torsoLean', 'stanceWidth',
      'footTurnOut', 'kneeTracking', 'hipLevelness', 'lateralShift', 'hipMidX',
    ],
  },
  metrics: {
    kneeFlexion: { primitive: 'kneeFlexion', side: 'average' },
    hipFlexion: { primitive: 'hipFlexion', side: 'average' },
    torsoLean: { primitive: 'torsoLean' },
    shinAngle: { primitive: 'shinAngle', side: 'average' },
    ankleDorsiflexion: { primitive: 'ankleDorsiflexion', side: 'average' },
    heelLift: { primitive: 'heelLift', side: 'maximum' },
    depthRatio: { primitive: 'depthRatio' },
    kneeTracking: { primitive: 'kneeTracking', side: 'maximum' },
    stanceWidth: { primitive: 'stanceWidth' },
    footTurnOut: { primitive: 'footTurnOut', side: 'maximum' },
    hipLevelness: { primitive: 'hipLevelness' },
    shoulderLevelness: { primitive: 'shoulderLevelness' },
    lateralShift: { primitive: 'lateralShift' },
    hipMidX: { primitive: 'hipMidX' },
    descentVelocity: { primitive: 'descentVelocity' },
  },
  phases: {
    driverMetric: 'kneeFlexion',
    transitions: [
      { from: 'standing', to: 'descending', threshold: 18, comparison: 'above', minDwellMs: 80 },
      { from: 'descending', to: 'bottom', threshold: 65, comparison: 'above', minDwellMs: 100 },
      { from: 'bottom', to: 'ascending', threshold: -8, comparison: 'below', minDwellMs: 80 },
      { from: 'ascending', to: 'standing', threshold: 12, comparison: 'below', minDwellMs: 80 },
    ],
  },
  rules: [
    {
      id: 'knee-valgus', requiredView: 'anterior', metric: 'kneeTracking',
      appliesInPhases: ['descending', 'bottom'], comparison: 'aboveBaseline',
      enterThreshold: 0.12, exitThreshold: 0.08, minFramesToTrigger: 6,
      priority: 1, severity: 'critical', cue: 'Push your knees out over your toes',
      explanation: 'Knee tracking moved inward relative to your calibrated neutral stance.',
    },
    {
      id: 'forward-lean', requiredView: 'lateral', metric: 'torsoLean',
      appliesInPhases: ['descending', 'bottom'], comparison: 'aboveBaseline',
      enterThreshold: 16, exitThreshold: 11, minFramesToTrigger: 6,
      priority: 2, severity: 'moderate', cue: 'Chest up, sit back into it',
      explanation: 'Torso lean increased substantially relative to your neutral baseline.',
    },
    {
      id: 'heel-lift', requiredView: 'lateral', metric: 'heelLift',
      appliesInPhases: ['descending', 'bottom'], comparison: 'aboveBaseline',
      enterThreshold: 0.10, exitThreshold: 0.06, minFramesToTrigger: 5,
      priority: 3, severity: 'moderate', cue: 'Keep your heels down',
      explanation: 'Heel height increased relative to foot length and your baseline.',
    },
    {
      id: 'lateral-shift', requiredView: 'anterior', metric: 'lateralShift',
      appliesInPhases: ['descending', 'ascending'], comparison: 'ratioAbove',
      enterThreshold: 0.16, exitThreshold: 0.10, minFramesToTrigger: 6,
      priority: 4, severity: 'moderate', cue: 'Keep your weight even on both feet',
      explanation: 'Your hip midpoint shifted laterally relative to calibrated hip width.',
    },
    {
      id: 'insufficient-depth', requiredView: 'lateral', metric: 'kneeFlexion',
      appliesInPhases: ['bottom'], comparison: 'ratioBelow',
      enterThreshold: 70, exitThreshold: 75, minFramesToTrigger: 5,
      priority: 5, severity: 'minor', cue: 'Try to sit a little lower',
      explanation: 'Your bottom position stayed above the acceptable depth range.',
    },
    {
      id: 'asymmetric-hips', requiredView: 'anterior', metric: 'hipLevelness',
      appliesInPhases: ['standing', 'descending', 'bottom', 'ascending'],
      comparison: 'aboveBaseline', enterThreshold: 0.10, exitThreshold: 0.06,
      minFramesToTrigger: 6, priority: 6, severity: 'minor',
      cue: 'Keep your hips level',
      explanation: 'Hip level changed relative to your neutral stance and hip width.',
    },
    {
      id: 'uncontrolled-descent', requiredView: 'lateral', metric: 'descentVelocity',
      appliesInPhases: ['descending'], comparison: 'ratioAbove',
      enterThreshold: 105, exitThreshold: 85, minFramesToTrigger: 5,
      priority: 7, severity: 'minor', cue: 'Slow the way down',
      explanation: 'Descent speed was faster than the controlled range.',
    },
  ],
  targets: {
    romMetric: 'kneeFlexion',
    idealRange: [90, 110],
    acceptableRange: [70, 130],
  },
};
