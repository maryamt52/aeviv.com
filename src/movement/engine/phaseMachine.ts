import type { Phase } from '../exercises/schema';

export type PhaseUpdate = {
  phase: Phase;
  repCount: number;
  repCompleted: boolean;
};

export class SquatPhaseMachine {
  private phase: Phase = 'standing';
  private candidate?: { phase: Phase; since: number };
  private reps = 0;

  update(kneeFlexion: number, velocity: number, timestampMs: number): PhaseUpdate {
    const target = this.nextPhase(kneeFlexion, velocity);
    let repCompleted = false;
    if (!target || target === this.phase) {
      this.candidate = undefined;
    } else if (this.candidate?.phase !== target) {
      this.candidate = { phase: target, since: timestampMs };
    } else if (timestampMs - this.candidate.since >= dwellFor(target)) {
      const previous = this.phase;
      this.phase = target;
      this.candidate = undefined;
      if (previous === 'ascending' && target === 'standing') {
        this.reps += 1;
        repCompleted = true;
      }
    }
    return { phase: this.phase, repCount: this.reps, repCompleted };
  }

  reset(): void {
    this.phase = 'standing';
    this.candidate = undefined;
    this.reps = 0;
  }

  private nextPhase(flexion: number, velocity: number): Phase | null {
    switch (this.phase) {
      case 'standing':
        return flexion > 18 && velocity > 8 ? 'descending' : null;
      case 'descending':
        return flexion > 65 && Math.abs(velocity) < 18 ? 'bottom' : null;
      case 'bottom':
        return velocity < -8 ? 'ascending' : null;
      case 'ascending':
        return flexion < 12 && Math.abs(velocity) < 12 ? 'standing' : null;
    }
  }
}

function dwellFor(phase: Phase): number {
  return phase === 'bottom' ? 100 : 80;
}
