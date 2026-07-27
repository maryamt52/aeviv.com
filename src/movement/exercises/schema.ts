export type View = 'lateral' | 'anterior' | 'either';
export type Phase = 'standing' | 'descending' | 'bottom' | 'ascending';

export type MetricSpec =
  | { primitive: 'kneeFlexion'; side: 'left' | 'right' | 'average' }
  | { primitive: 'hipFlexion'; side: 'left' | 'right' | 'average' }
  | { primitive: 'torsoLean' }
  | { primitive: 'shinAngle'; side: 'left' | 'right' | 'average' }
  | { primitive: 'ankleDorsiflexion'; side: 'left' | 'right' | 'average' }
  | { primitive: 'heelLift'; side: 'left' | 'right' | 'maximum' }
  | { primitive: 'depthRatio' }
  | { primitive: 'kneeTracking'; side: 'left' | 'right' | 'maximum' }
  | { primitive: 'stanceWidth' }
  | { primitive: 'footTurnOut'; side: 'left' | 'right' | 'maximum' }
  | { primitive: 'hipLevelness' }
  | { primitive: 'shoulderLevelness' }
  | { primitive: 'lateralShift' }
  | { primitive: 'hipMidX' }
  | { primitive: 'descentVelocity' };

export type PhaseTransition = {
  from: Phase;
  to: Phase;
  threshold: number;
  comparison: 'above' | 'below';
  minDwellMs: number;
};

export type FaultRule = {
  id: string;
  requiredView: Exclude<View, 'either'>;
  metric: string;
  appliesInPhases: Phase[];
  comparison: 'aboveBaseline' | 'belowBaseline' | 'ratioAbove' | 'ratioBelow';
  enterThreshold: number;
  exitThreshold: number;
  minFramesToTrigger: number;
  priority: number;
  severity: 'critical' | 'moderate' | 'minor';
  cue: string;
  explanation: string;
};

export type ExerciseDefinition = {
  id: string;
  name: string;
  aliases: string[];
  requiredView: View;
  assessmentViews: Exclude<View, 'either'>[];
  requiredLandmarks: number[];
  cameraHeight: 'floor' | 'hip' | 'chest';
  setupInstruction: string;
  calibration: {
    durationMs: number;
    capture: string[];
  };
  metrics: Record<string, MetricSpec>;
  phases: {
    driverMetric: string;
    transitions: PhaseTransition[];
  };
  rules: FaultRule[];
  targets: {
    romMetric: string;
    idealRange: [number, number];
    acceptableRange: [number, number];
  };
};
