import { describe, expect, it } from 'vitest';
import { OneEuroFilter } from './oneEuro';

function standardDeviation(values: number[]): number {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length);
}

describe('OneEuroFilter', () => {
  it('reduces deterministic standing jitter', () => {
    const filter = new OneEuroFilter({ minCutoff: 1, beta: 2, derivativeCutoff: 1 });
    const raw = Array.from({ length: 300 }, (_, index) =>
      Math.sin(index * 1.77) * 0.012 + Math.sin(index * 0.37) * 0.005);
    const filtered = raw.map((value, index) => filter.filter(value, index * 1000 / 30));
    expect(standardDeviation(filtered.slice(30))).toBeLessThan(
      standardDeviation(raw.slice(30)) * 0.55,
    );
  });

  it('uses actual timestamps and ignores non-monotonic samples', () => {
    const filter = new OneEuroFilter({ minCutoff: 1, beta: 2, derivativeCutoff: 1 });
    expect(filter.filter(0, 100)).toBe(0);
    const next = filter.filter(1, 200);
    expect(next).toBeGreaterThan(0);
    expect(filter.filter(10, 200)).toBe(next);
  });
});
