import { describe, expect, it } from 'vitest';
import {
  arrivalsDrawing, AXIS_BAR, faceDrawing, healthDrawing, ironColor, looseDrawing, poolDrawing, RIM_WOOD, stemsDrawing, voiceDrawing,
} from './shieldDrawing';
import { expectDrawable } from '../test/expectDrawable';
import { AXIS_HANG, AXIS_ROWS, COIN_RADIUS, HEALTH_PIECES, healthStep, poolStep } from './shieldGeometry';
import type { AxisItem } from './shieldMotion';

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
      expectDrawable(stemsDrawing([{ id: 'a', icon: 'fire', packIcon: 'fire', harmful, color: '#ff9a4a', run: 0, remaining: share * 60, x: 200 + i, foot: 180 + i * share, row: 0, lift: 14 + share * 7 }]));
      expectDrawable(arrivalsDrawing([{ id: 'b', harmful, color: '#ff9a4a', progress: share }]));
    }
  });
  it('hangs an icon near its time on an upright stem, and reaches one farther off around a corner', () => {
    const line = (off: number, harmful: boolean) => stemsDrawing([{ id: 'a', icon: 'fire', packIcon: 'fire', harmful, color: '#ff9a4a', run: 0, remaining: 9, x: 280 + off, foot: 280, row: 1, lift: AXIS_ROWS[1] }])[0].shapes[0].d;
    for (const harmful of [true, false]) {
      for (let off = -AXIS_HANG; off <= AXIS_HANG; off++) expect(line(off, harmful)).toMatch(/^M280 [\d.]+V[\d.]+$/);
      expect([line(-30, harmful), line(30, harmful)].map(d => /^M280 [\d.]+V[\d.]+H([\d.]+)$/.exec(d)?.[1])).toEqual([-30 + COIN_RADIUS - 1, 30 - COIN_RADIUS + 1].map(end => String(280 + end)));
    }
  });
  it('ends in the colour of the icon next to the bar where several end at once', () => {
    const at = (color: string, row: number, x: number): AxisItem => ({ id: color, icon: 'fire', packIcon: 'fire', harmful: true, color, run: 0, remaining: 9, x, foot: 280, row, lift: AXIS_ROWS[row] });
    const near = at('#ff9a4a', 0, 280), far = at('#b9d84a', 1, 280), aside = at('#bfe3f5', 0, 308);
    for (const axis of [[near, far, aside], [far, aside, near], [aside, near, far]]) expect(stemsDrawing(axis)[0].shapes.slice(-1)[0].stroke).toBe(near.color);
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
