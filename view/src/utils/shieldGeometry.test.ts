import { describe, expect, it } from 'vitest';
import { arrivalArc, AXIS_END, AXIS_LIMIT_SEC, AXIS_START, axisX, FACE_RADIUS, HEALTH_PIECES, healthArc, healthPiece, healthRim, poolRim, SHIELD_CENTER, voiceFill } from './shieldGeometry';

const numbers = (path: string) => path.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
const corners = (path: string) => [...path.matchAll(/([\d.]+) ([\d.]+)(?=[MLAZ]|$)/g)].map(m => [Number(m[1]), Number(m[2])]);
const angleOf = ([x, y]: number[]) => (Math.atan2(y - SHIELD_CENTER, x - SHIELD_CENTER) * 180 / Math.PI + 450) % 360;
const shares = Array.from({ length: 401 }, (_, i) => i / 400);

describe('shield geometry', () => {
  it('draws every share without broken numbers', () => {
    for (const share of shares) {
      const paths = [healthRim(share), poolRim('magicka', share), poolRim('stamina', share)]
        .flatMap(part => Object.values(part).flatMap(value => typeof value === 'object' ? Object.values(value) : [value]))
        .filter(value => typeof value === 'string');
      for (const path of [...paths, healthArc(share / 2, share), voiceFill(share), arrivalArc(true, share), arrivalArc(false, share)]) {
        expect(path).not.toMatch(/NaN|undefined|Infinity/);
      }
    }
  });
  it('covers the health rim with iron from the bottom up to exactly the share left', () => {
    expect(healthRim(0).iron).toBe('');
    for (const share of shares.filter(s => s > 0.02 && s < 1)) {
      const end = Math.max(...corners(healthRim(share).iron).map(angleOf));
      // The break is jagged by up to 2.6 degrees around the exact end.
      expect(Math.abs(end - (187 + 166 * share)), `share ${share}`).toBeLessThanOrEqual(2.7);
    }
  });
  it('shortens magicka and stamina with their share', () => {
    for (const pool of ['magicka', 'stamina'] as const) {
      expect(poolRim(pool, 0).iron).toBe('');
      const lengths = shares.filter(s => s > 0.02).map(share => {
        const angles = corners(poolRim(pool, share).iron).map(angleOf);
        return Math.max(...angles) - Math.min(...angles);
      });
      for (let i = 1; i < lengths.length; i++) expect(lengths[i]).toBeGreaterThan(lengths[i - 1]);
    }
  });
  it('keeps the rim off the equipment cells', () => {
    for (const share of shares) {
      for (const [x, y] of corners(healthRim(share).iron + poolRim('magicka', share).iron + poolRim('stamina', share).iron)) {
        expect(Math.hypot(x - SHIELD_CENTER, y - SHIELD_CENTER)).toBeGreaterThan(FACE_RADIUS);
      }
    }
    for (let i = 0; i < HEALTH_PIECES; i++) expect(numbers(healthPiece(i).path)).toHaveLength(12);
  });
  it('gives nearer seconds more room on the axis', () => {
    expect(axisX(0)).toBe(AXIS_START);
    expect(axisX(AXIS_LIMIT_SEC)).toBeCloseTo(AXIS_END);
    expect(axisX(9999)).toBeCloseTo(AXIS_END);
    for (let t = 1; t < AXIS_LIMIT_SEC; t++) {
      expect(axisX(t) - axisX(t - 1)).toBeGreaterThan(axisX(t + 1) - axisX(t));
    }
  });
});
