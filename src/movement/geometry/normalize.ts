export function safeRatio(value: number, scale: number): number {
  return Number.isFinite(value) && Number.isFinite(scale) && scale > 1e-6
    ? value / scale
    : Number.NaN;
}
