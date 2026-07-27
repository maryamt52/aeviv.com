export type OneEuroOptions = {
  minCutoff: number;
  beta: number;
  derivativeCutoff: number;
};

const DEFAULTS: OneEuroOptions = {
  minCutoff: 1,
  beta: 2,
  derivativeCutoff: 1,
};

function alpha(cutoff: number, dt: number): number {
  const tau = 1 / (2 * Math.PI * cutoff);
  return 1 / (1 + tau / dt);
}

export class OneEuroFilter {
  private previousTime?: number;
  private previousRaw?: number;
  private previousFiltered?: number;
  private previousDerivative = 0;

  constructor(private readonly options: OneEuroOptions = DEFAULTS) {
    if (options.minCutoff <= 0 || options.derivativeCutoff <= 0 || options.beta < 0) {
      throw new Error('One Euro parameters must be positive.');
    }
  }

  filter(value: number, timestampMs: number): number {
    if (!Number.isFinite(value) || !Number.isFinite(timestampMs)) return value;
    if (
      this.previousTime === undefined ||
      this.previousRaw === undefined ||
      this.previousFiltered === undefined
    ) {
      this.previousTime = timestampMs;
      this.previousRaw = value;
      this.previousFiltered = value;
      return value;
    }

    const dt = (timestampMs - this.previousTime) / 1000;
    if (dt <= 0) return this.previousFiltered;

    const derivative = (value - this.previousRaw) / dt;
    const derivativeAlpha = alpha(this.options.derivativeCutoff, dt);
    const filteredDerivative =
      derivativeAlpha * derivative + (1 - derivativeAlpha) * this.previousDerivative;
    const cutoff = this.options.minCutoff + this.options.beta * Math.abs(filteredDerivative);
    const valueAlpha = alpha(cutoff, dt);
    const filtered = valueAlpha * value + (1 - valueAlpha) * this.previousFiltered;

    this.previousTime = timestampMs;
    this.previousRaw = value;
    this.previousFiltered = filtered;
    this.previousDerivative = filteredDerivative;
    return filtered;
  }

  reset(): void {
    this.previousTime = undefined;
    this.previousRaw = undefined;
    this.previousFiltered = undefined;
    this.previousDerivative = 0;
  }
}
