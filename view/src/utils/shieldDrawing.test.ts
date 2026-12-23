import { describe, expect, it } from 'vitest';
import {
  arrivalsDrawing, AXIS_BAR, faceDrawing, healthDrawing, ironColor, looseDrawing, poolDrawing, RIM_WOOD, stemsDrawing, voiceDrawing, type Group,
} from './shieldDrawing';
import { HEALTH_PIECES, healthStep, poolStep } from './shieldGeometry';

/** A canvas drops a shape it cannot read without a word, so every number and colour has to be right. */
function expectDrawable(groups: Group[]) {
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

describe('shield drawing', () => {
  it('gives the canvases only shapes and colours they can draw', () => {
    expectDrawable([...RIM_WOOD, ...AXIS_BAR]);
    for (let i = 0; i <= 40; i++) {
      const share = i / 40, engaged = i % 2 === 0, harmful = i % 3 === 0;
      const color = ironColor(share, engaged);
      expectDrawable(healthDrawing(healthStep(share), color));
      expectDrawable(voiceDrawing(share, 1 - share));
      expectDrawable(looseDrawing([
        { piece: i % HEALTH_PIECES, away: share, opacity: 1 - share },
        { piece: (40 - i) % HEALTH_PIECES, away: 1 - share, opacity: share },
      ], i % 2 ? { from: share / 2, to: share, strength: 1 - share } : null, color));
      for (const showResources of [true, false]) {
        for (const pool of ['magicka', 'stamina'] as const) expectDrawable(poolDrawing(pool, poolStep(share), color, showResources));
      }
      for (const sneaking of [true, false]) {
        expectDrawable(faceDrawing({ sneaking, engaged, density: share * 1.16, hurt: i % 3 === 0, low: i % 6 === 0, levelUp: i % 4 === 0 }));
      }
      expectDrawable(stemsDrawing([{ id: 'a', icon: 'fire', packIcon: 'fire', harmful, color: '#ff9a4a', run: 0, remaining: share * 60, x: 200 + i, foot: 180 + i, lift: share }]));
      expectDrawable(arrivalsDrawing([{ id: 'b', harmful, color: '#ff9a4a', progress: share }]));
    }
  });
  it('rounds shares in steps nobody can see, and never up', () => {
    for (let i = 0; i <= 1000; i++) {
      for (const step of [healthStep, poolStep]) {
        expect(i / 1000 - step(i / 1000)).toBeGreaterThanOrEqual(0);
        expect(i / 1000 - step(i / 1000)).toBeLessThan(0.01);
      }
    }
    expect([healthStep(1), poolStep(1), healthStep(0), poolStep(0)]).toEqual([1, 1, 0, 0]);
  });
});
