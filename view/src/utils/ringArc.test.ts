import { describe, expect, it } from 'vitest';
import { ringArc } from './ringArc';

const parse = (d: string) => {
  const m = /^M(\S+) (\S+)A(\S+) (\S+) 0 ([01]) 1 (\S+) (\S+)$/.exec(d);
  if (!m) throw new Error(d);
  const [x0, y0, rx, ry, large, x, y] = m.slice(1).map(Number);
  return { x0, y0, rx, ry, large, x, y };
};
/** How much of the circle the arc covers, read back from its ends. */
const covered = (d: string, center: number) => {
  const { x, y } = parse(d);
  const angle = Math.atan2(x - center, center - y);
  return (angle < 0 ? angle + 2 * Math.PI : angle) / (2 * Math.PI) * 100;
};

describe('ringArc', () => {
  it('starts at the top, ends on the circle and covers the given share of it', () => {
    for (const [center, radius] of [[26, 24], [25, 21]]) {
      for (let percent = 0.5; percent <= 99.5; percent += 0.5) {
        const d = ringArc(center, radius, percent), arc = parse(d);
        expect([arc.x0, arc.y0, arc.rx, arc.ry]).toEqual([center, center - radius, radius, radius]);
        expect(Math.hypot(arc.x - center, arc.y - center)).toBeCloseTo(radius, 2);
        expect(covered(d, center)).toBeCloseTo(percent, 1);
        expect(arc.large).toBe(percent > 50 ? 1 : 0);
      }
    }
  });
  it('keeps a dot at zero and never ends where it starts', () => {
    for (const percent of [-5, 0, 100, 140]) {
      const { x0, y0, x, y } = parse(ringArc(26, 24, percent));
      expect(Math.hypot(x - x0, y - y0)).toBeGreaterThan(0.1);
      expect(Math.hypot(x - x0, y - y0)).toBeLessThan(0.2);
    }
    expect(parse(ringArc(26, 24, 0)).large).toBe(0);
    expect(parse(ringArc(26, 24, 100)).large).toBe(1);
  });
});
