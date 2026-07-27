import { describe, expect, it } from 'vitest';
import { angleAt, flexionAngle } from './angles';

const point = (x: number, y: number, z = 0) => ({ x, y, z });

describe('geometry angles', () => {
  it('uses included-angle and anatomical-flexion conventions', () => {
    expect(angleAt(point(0, -1), point(0, 0), point(0, 1))).toBeCloseTo(180);
    expect(flexionAngle(point(0, -1), point(0, 0), point(0, 1))).toBeCloseTo(0);
    expect(flexionAngle(point(0, -1), point(0, 0), point(1, 0))).toBeCloseTo(90);
  });

  it('handles floating point edges and degenerate vectors', () => {
    expect(angleAt(point(1, 0), point(0, 0), point(1, 1e-14))).toBeCloseTo(0);
    expect(angleAt(point(0, 0), point(0, 0), point(1, 0))).toBeNaN();
  });
});
