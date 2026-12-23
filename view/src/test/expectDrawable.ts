import { expect } from 'vitest';
import type { Group } from '../utils/shieldDrawing';

/** A canvas drops a shape it cannot read without a word, so every number and colour has to be right. */
export function expectDrawable(groups: readonly Group[]) {
  for (const { shapes, alpha = 1, move } of groups) {
    expect(alpha).toBeGreaterThanOrEqual(0);
    expect(alpha).toBeLessThanOrEqual(1);
    if (move) expect([move.x, move.y, move.turn, ...move.around].every(Number.isFinite)).toBe(true);
    for (const { d, fill, stroke, width = 1 } of shapes) {
      expect(d).toMatch(/^M[-\d.eMLHVAZQCa ,]+$/);
      expect(width).toBeGreaterThan(0);
      expect(fill ?? stroke).toBeTruthy();
      for (const color of [fill, stroke]) if (color) expect(color).toMatch(/^(light|dome|gold|#[\da-f]{6}|rgba\(\d+,\d+,\d+,(0|1|0?\.\d+)\))$/);
    }
  }
}
