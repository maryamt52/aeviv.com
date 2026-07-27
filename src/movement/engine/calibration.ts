import type { BodyScale } from '../signal/scale';

export type CalibrationResult = {
  metrics: Record<string, number>;
  scale: BodyScale;
};

type Sample = {
  timestamp: number;
  metrics: Record<string, number>;
  scale: BodyScale;
};

export class Calibrator {
  private samples: Sample[] = [];

  constructor(
    private readonly durationMs = 2000,
    private readonly maximumMovement = 3,
  ) {}

  add(sample: Sample, usable: boolean): CalibrationResult | null {
    if (!usable || Object.values(sample.metrics).some((value) => !Number.isFinite(value))) {
      this.reset();
      return null;
    }
    const previous = this.samples.at(-1);
    if (previous && Math.abs(
      (sample.metrics.kneeFlexion ?? 0) - (previous.metrics.kneeFlexion ?? 0),
    ) > this.maximumMovement) {
      this.reset();
    }
    this.samples.push(sample);
    if (sample.timestamp - this.samples[0].timestamp < this.durationMs) return null;
    return {
      metrics: averageRecords(this.samples.map((entry) => entry.metrics)),
      scale: averageRecords(this.samples.map((entry) => entry.scale)) as BodyScale,
    };
  }

  reset(): void {
    this.samples = [];
  }
}

function averageRecords(records: Record<string, number>[]): Record<string, number> {
  const keys = Object.keys(records[0] ?? {});
  return Object.fromEntries(keys.map((key) => [
    key,
    records.reduce((sum, record) => sum + record[key], 0) / records.length,
  ]));
}
