import { describe, expect, it } from 'vitest';
import { SquatPhaseMachine } from './phaseMachine';

describe('SquatPhaseMachine', () => {
  it('counts only a full legal squat cycle', () => {
    const machine = new SquatPhaseMachine();
    const frames: Array<[number, number, number]> = [
      [0, 0, 0], [20, 12, 100], [24, 12, 200],
      [75, 5, 300], [80, 3, 450],
      [78, -15, 550], [70, -15, 650],
      [8, -5, 750], [6, -2, 900],
    ];
    const results = frames.map(([flexion, velocity, time]) =>
      machine.update(flexion, velocity, time));
    expect(results.at(-1)?.repCount).toBe(1);
    expect(results.at(-1)?.repCompleted).toBe(true);
  });

  it('does not count a partial descent', () => {
    const machine = new SquatPhaseMachine();
    [[0, 0, 0], [22, 10, 100], [25, 8, 200], [5, -8, 400]].forEach(
      ([flexion, velocity, time]) => machine.update(flexion, velocity, time),
    );
    expect(machine.update(0, 0, 600).repCount).toBe(0);
  });

  it('counts exactly twenty complete fixture reps', () => {
    const machine = new SquatPhaseMachine();
    let time = 0;
    for (let rep = 0; rep < 20; rep += 1) {
      const cycle = [
        [20, 12], [24, 12], [75, 5], [80, 3],
        [78, -15], [70, -15], [8, -5], [6, -2],
      ];
      for (const [flexion, velocity] of cycle) {
        time += 120;
        machine.update(flexion, velocity, time);
      }
    }
    expect(machine.update(0, 0, time + 120).repCount).toBe(20);
  });
});
