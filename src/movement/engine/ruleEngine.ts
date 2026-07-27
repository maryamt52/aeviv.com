import type { FaultRule, Phase, View } from '../exercises/schema';

export type RuleTrigger = {
  rule: FaultRule;
  value: number;
  deviation: number;
};

type RuleState = {
  active: boolean;
  frames: number;
};

export class RuleEngine {
  private readonly states = new Map<string, RuleState>();

  evaluate(
    rules: FaultRule[],
    metrics: Record<string, number>,
    baseline: Record<string, number>,
    phase: Phase,
    view: Exclude<View, 'either'>,
    frameUsable: boolean,
  ): RuleTrigger[] {
    if (!frameUsable) {
      this.resetPending();
      return [];
    }

    const triggers: RuleTrigger[] = [];
    for (const rule of rules) {
      const state = this.states.get(rule.id) ?? { active: false, frames: 0 };
      if (rule.requiredView !== view || !rule.appliesInPhases.includes(phase)) {
        state.frames = 0;
        state.active = false;
        this.states.set(rule.id, state);
        continue;
      }
      const value = metrics[rule.metric];
      const baselineValue = baseline[rule.metric] ?? 0;
      const deviation = value - baselineValue;
      const enters = compare(rule.comparison, value, deviation, rule.enterThreshold);
      const remains = compare(rule.comparison, value, deviation, rule.exitThreshold);

      if (state.active) {
        state.active = remains;
        if (!state.active) state.frames = 0;
      } else if (enters) {
        state.frames += 1;
        state.active = state.frames >= rule.minFramesToTrigger;
      } else {
        state.frames = 0;
      }
      this.states.set(rule.id, state);
      if (state.active) triggers.push({ rule, value, deviation });
    }
    return triggers.sort((a, b) => a.rule.priority - b.rule.priority);
  }

  reset(): void {
    this.states.clear();
  }

  private resetPending(): void {
    for (const state of this.states.values()) {
      state.frames = 0;
      state.active = false;
    }
  }
}

function compare(
  comparison: FaultRule['comparison'],
  value: number,
  deviation: number,
  threshold: number,
): boolean {
  if (!Number.isFinite(value)) return false;
  switch (comparison) {
    case 'aboveBaseline': return deviation >= threshold;
    case 'belowBaseline': return deviation <= -threshold;
    case 'ratioAbove': return value >= threshold;
    case 'ratioBelow': return value <= threshold;
  }
}
