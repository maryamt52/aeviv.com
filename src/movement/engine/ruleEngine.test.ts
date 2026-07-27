import { describe, expect, it } from 'vitest';
import { baseline, squatRuleFixtures } from '../fixtures/squatRuleFixtures';
import { squat } from '../exercises/squat';
import { RuleEngine } from './ruleEngine';

describe('RuleEngine labelled fixtures', () => {
  for (const fixture of squatRuleFixtures) {
    it(fixture.name, () => {
      const engine = new RuleEngine();
      let ids: string[] = [];
      for (let frame = 0; frame < 8; frame += 1) {
        ids = engine.evaluate(
          squat.rules, fixture.metrics, baseline, fixture.phase, fixture.view, true,
        ).map((trigger) => trigger.rule.id);
      }
      expect(ids).toEqual(fixture.expected);
    });
  }

  it('requires persistence and applies hysteresis', () => {
    const engine = new RuleEngine();
    const bad = { ...squatRuleFixtures[0].metrics, heelLift: 0.15 };
    for (let frame = 0; frame < 4; frame += 1) {
      expect(engine.evaluate(squat.rules, bad, baseline, 'bottom', 'lateral', true)).toEqual([]);
    }
    expect(engine.evaluate(squat.rules, bad, baseline, 'bottom', 'lateral', true)[0].rule.id)
      .toBe('heel-lift');
    const between = { ...bad, heelLift: 0.10 };
    expect(engine.evaluate(squat.rules, between, baseline, 'bottom', 'lateral', true)[0].rule.id)
      .toBe('heel-lift');
    const cleared = { ...bad, heelLift: 0.08 };
    expect(engine.evaluate(squat.rules, cleared, baseline, 'bottom', 'lateral', true)).toEqual([]);
  });

  it('fails closed on unusable frames', () => {
    const engine = new RuleEngine();
    const bad = { ...squatRuleFixtures[0].metrics, torsoLean: 30 };
    for (let frame = 0; frame < 8; frame += 1) {
      engine.evaluate(squat.rules, bad, baseline, 'bottom', 'lateral', true);
    }
    expect(engine.evaluate(squat.rules, bad, baseline, 'bottom', 'lateral', false)).toEqual([]);
  });
});
