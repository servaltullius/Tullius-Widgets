import { describe, expect, it } from 'vitest';
import { AILMENT_BOTTOM, ailmentDrawing, AILMENTS } from './shieldAilment';
import { expectDrawable } from '../test/expectDrawable';

/** Every end point of a path's segments, and the farthest that its circles reach. */
function reachOf(d: string) {
  const xs: number[] = [], ys: number[] = [];
  let x = 0, y = 0;
  for (const [, command, rest] of d.matchAll(/([MLQCAaZ])([^MLQCAaZ]*)/g)) {
    const n = (rest.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    if (command === 'Z') continue;
    if (command === 'a') { xs.push(x + n[5] / 2); ys.push(y - n[0], y + n[0]); x += n[5]; y += n[6]; }
    // The lowest point of the half circle under a drop.
    else if (command === 'A') { if (n[0] < 10) ys.push(y + n[0]); [x, y] = n.slice(-2); }
    else [x, y] = n.slice(-2);
    xs.push(x); ys.push(y);
  }
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}

describe('ailments around the shield', () => {
  it('draws nothing without one, and fades as a whole', () => {
    expect(ailmentDrawing(null, 1)).toEqual([]);
    for (const ailment of AILMENTS) {
      expect(ailmentDrawing(ailment, 0)).toEqual([]);
      for (const strength of [1, 0.67, 0.33]) {
        const drawing = ailmentDrawing(ailment, strength);
        expectDrawable(drawing);
        expect(drawing.map(group => group.alpha)).toEqual([strength]);
      }
    }
  });
  it('stays on its canvas, and clear of the bars of the game below it', () => {
    for (const ailment of AILMENTS) {
      for (const { d, width = 0 } of ailmentDrawing(ailment, 1)[0].shapes) {
        const { left, right, top, bottom } = reachOf(d);
        expect(bottom + width / 2, ailment).toBeLessThanOrEqual(AILMENT_BOTTOM);
        expect(top - width / 2, ailment).toBeGreaterThanOrEqual(-30);
        expect(left - width / 2, ailment).toBeGreaterThanOrEqual(-14);
        expect(right + width / 2, ailment).toBeLessThanOrEqual(190);
      }
    }
  });
  it('gives each one an outline of its own: fire goes up, poison down, frost everywhere', () => {
    const [fire, frost, poison] = AILMENTS.map(ailment => reachOf(ailmentDrawing(ailment, 1)[0].shapes[2].d));
    expect([fire.top < -15, fire.bottom < 130]).toEqual([true, true]);
    expect([poison.top > 80, poison.bottom > 175]).toEqual([true, true]);
    expect([frost.top < 0, frost.left < 0, frost.right > 176, frost.bottom > 176]).toEqual([true, true, true, true]);
  });
});
