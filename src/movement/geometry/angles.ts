export type Point3 = { x: number; y: number; z: number };

export function angleAt(a: Point3, vertex: Point3, c: Point3): number {
  const ba = { x: a.x - vertex.x, y: a.y - vertex.y, z: a.z - vertex.z };
  const bc = { x: c.x - vertex.x, y: c.y - vertex.y, z: c.z - vertex.z };
  const denominator = magnitude(ba) * magnitude(bc);
  if (denominator <= Number.EPSILON) return Number.NaN;
  const cosine = clamp(dot(ba, bc) / denominator, -1, 1);
  return Math.acos(cosine) * 180 / Math.PI;
}

export function flexionAngle(a: Point3, joint: Point3, c: Point3): number {
  return 180 - angleAt(a, joint, c);
}

export function angleFromVertical(from: Point3, to: Point3): number {
  const vector = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
  const vertical = { x: 0, y: -1, z: 0 };
  const denominator = magnitude(vector);
  if (denominator <= Number.EPSILON) return Number.NaN;
  return Math.acos(clamp(dot(vector, vertical) / denominator, -1, 1)) * 180 / Math.PI;
}

export function distance(a: Point3, b: Point3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

export function midpoint(a: Point3, b: Point3): Point3 {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
}

function dot(a: Point3, b: Point3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function magnitude(point: Point3): number {
  return Math.hypot(point.x, point.y, point.z);
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}
