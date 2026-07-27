import type { Phase, View } from '../exercises/schema';

export type SquatRuleFixture = {
  name: string;
  view: Exclude<View, 'either'>;
  phase: Phase;
  metrics: Record<string, number>;
  expected: string[];
};

const neutral = {
  kneeTracking: 0.03, torsoLean: 5, heelLift: 0.03, lateralShift: 0,
  kneeFlexion: 95, hipLevelness: 0.02, descentVelocity: 50,
};

export const baseline = {
  kneeTracking: 0.03, torsoLean: 5, heelLift: 0.03, lateralShift: 0,
  kneeFlexion: 2, hipLevelness: 0.02, descentVelocity: 0,
};

export const squatRuleFixtures: SquatRuleFixture[] = [
  { name: 'good lateral bottom', view: 'lateral', phase: 'bottom', metrics: neutral, expected: [] },
  { name: 'good anterior bottom', view: 'anterior', phase: 'bottom', metrics: neutral, expected: [] },
  { name: 'valgus', view: 'anterior', phase: 'bottom', metrics: { ...neutral, kneeTracking: 0.17 }, expected: ['knee-valgus'] },
  { name: 'forward lean', view: 'lateral', phase: 'bottom', metrics: { ...neutral, torsoLean: 23 }, expected: ['forward-lean'] },
  { name: 'heel lift', view: 'lateral', phase: 'bottom', metrics: { ...neutral, heelLift: 0.15 }, expected: ['heel-lift'] },
  { name: 'lateral shift', view: 'anterior', phase: 'descending', metrics: { ...neutral, lateralShift: 0.18 }, expected: ['lateral-shift'] },
  { name: 'shallow', view: 'lateral', phase: 'bottom', metrics: { ...neutral, kneeFlexion: 60 }, expected: ['insufficient-depth'] },
  { name: 'hip asymmetry', view: 'anterior', phase: 'bottom', metrics: { ...neutral, hipLevelness: 0.14 }, expected: ['asymmetric-hips'] },
  { name: 'fast descent', view: 'lateral', phase: 'descending', metrics: { ...neutral, descentVelocity: 120 }, expected: ['uncontrolled-descent'] },
];
