import { describe, expect, it } from 'vitest';
import { AILMENT_BOTTOM, ailmentDrawing, AILMENTS, type Ailment, type Ailments } from './shieldAilment';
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

const TOGETHER: Ailments[] = [['fire', 'frost'], ['fire', 'poison'], ['frost', 'poison'], AILMENTS];
const ALL: Ailments[] = [...AILMENTS.map(ailment => [ailment]), ...TOGETHER];
const BODY: Record<Ailment, string> = { fire: '#e5602a', frost: '#eaf7ff', poison: '#a9c638' };
/** The flames, spikes or drops of one kind in a drawing, one path each. */
const marksOf = (ailments: Ailments, ailment: Ailment) =>
  ailmentDrawing(ailments, 1)[0].shapes.filter(shape => shape.fill === BODY[ailment]).flatMap(({ d }) => d.split(/(?=M)/)).filter(Boolean);
/** The two ends of a mark's foot. */
const feetOf = (d: string) => [/^M([-\d.]+) ([-\d.]+)/, /([-\d.]+) ([-\d.]+)Z$/].map(end => d.match(end)!.slice(1).map(Number));
/** Where the middle of a mark's foot is, in degrees from the top: negative on the left. */
function angleOf(d: string) {
  const [first, last] = feetOf(d);
  return Math.atan2((first[0] + last[0]) / 2 - 88, 88 - (first[1] + last[1]) / 2) * 180 / Math.PI;
}

describe('ailments around the shield', () => {
  it('draws nothing without one, and fades as a whole', () => {
    expect(ailmentDrawing([], 1)).toEqual([]);
    for (const ailments of ALL) {
      expect(ailmentDrawing(ailments, 0)).toEqual([]);
      for (const strength of [1, 0.67, 0.33]) {
        const drawing = ailmentDrawing(ailments, strength);
        expectDrawable(drawing);
        expect(drawing.map(group => group.alpha)).toEqual([strength]);
      }
    }
  });
  it('stays on its canvas, and clear of the bars of the game below it', () => {
    for (const ailments of ALL) {
      for (const { d, width = 0 } of ailmentDrawing(ailments, 1)[0].shapes) {
        const { left, right, top, bottom } = reachOf(d), label = ailments.join();
        expect(bottom + width / 2, label).toBeLessThanOrEqual(AILMENT_BOTTOM);
        expect(top - width / 2, label).toBeGreaterThanOrEqual(-30);
        expect(left - width / 2, label).toBeGreaterThanOrEqual(-14);
        expect(right + width / 2, label).toBeLessThanOrEqual(190);
      }
    }
  });
  it('gives each one an outline of its own: fire goes up, poison down, frost everywhere', () => {
    const [fire, frost, poison] = AILMENTS.map(ailment => reachOf(marksOf([ailment], ailment).join('')));
    expect([fire.top < -15, fire.bottom < 130]).toEqual([true, true]);
    expect([poison.top > 80, poison.bottom > 175]).toEqual([true, true]);
    expect([frost.top < 0, frost.left < 0, frost.right > 176, frost.bottom > 176]).toEqual([true, true, true, true]);
  });
  it('shows every one of several, each in its own place', () => {
    for (const ailments of TOGETHER) {
      for (const ailment of AILMENTS) expect(marksOf(ailments, ailment).length > 4, `${ailments} ${ailment}`).toBe(ailments.includes(ailment));
      // From the root of each mark, clockwise from the top: where one kind ends the next begins.
      const kinds = ailments.flatMap(ailment => marksOf(ailments, ailment).map(d => ({ ailment, angle: angleOf(d) })))
        .sort((a, b) => a.angle - b.angle).map(({ ailment }) => ailment);
      const parts = kinds.filter((kind, i) => kind !== kinds[(i || kinds.length) - 1]);
      expect(parts, `${ailments}`).toHaveLength(ailments.length === 3 ? 4 : 2);
    }
    // The spikes that are left to frost at the sides are its big ones: small ones are lost between fire and poison.
    const lengths = marksOf(AILMENTS, 'frost').map(d => { const [, tipX, tipY] = d.match(/L(\S+) ([-\d.]+)/)!.map(Number); return Math.hypot(tipX - 88, tipY - 88) - 82; });
    expect(Math.min(...lengths)).toBeGreaterThan(12);
    const reach = (ailment: Ailment) => reachOf(marksOf(AILMENTS, ailment).join(''));
    expect([reach('fire').bottom < 60, reach('poison').top > 110]).toEqual([true, true]);
    expect([reach('frost').top > 25, reach('frost').bottom < 150, reach('frost').left < 0, reach('frost').right > 176]).toEqual([true, true, true, true]);
  });
  it('grows flames and spikes out of the rim, with no foot inside it', () => {
    for (const ailment of ['fire', 'frost'] as const) {
      for (const d of marksOf([ailment], ailment)) {
        for (const [x, y] of feetOf(d)) expect(Math.hypot(x - 88, y - 88), `${ailment} ${d}`).toBeCloseTo(82, 0);
        // It stands off the rim at the sides too, where one that only rose would lie flat against it.
        const { left, right, top, bottom } = reachOf(d);
        expect(Math.max(...[left, right].flatMap(x => [top, bottom].map(y => Math.hypot(x - 88, y - 88)))) - 82, `${ailment} ${d}`).toBeGreaterThan(5);
      }
    }
  });
  it('hangs drops from under the rim, with no foot sticking out inside it', () => {
    for (const d of marksOf(['poison'], 'poison')) {
      for (const [x, y] of feetOf(d)) {
        // Where poison lies thick on the rim, from 82 to 87.
        expect(Math.hypot(x - 88, y - 88), d).toBeGreaterThanOrEqual(82);
        expect(Math.hypot(x - 88, y - 88), d).toBeLessThan(87);
      }
    }
  });
  it('leans to neither side', () => {
    for (const ailments of TOGETHER) {
      for (const ailment of ailments) {
        const angles = marksOf(ailments, ailment).map(angleOf);
        // As many on either side, but for one that may stand in the middle.
        const count = (side: number) => angles.filter(angle => angle * side > 0).length;
        const offAxis = Math.min(...angles.map(angle => Math.min(Math.abs(angle), 180 - Math.abs(angle))));
        expect(Math.abs(count(-1) - count(1)), `${ailments} ${ailment}`).toBeLessThanOrEqual(offAxis < 3 ? 1 : 0);
        const lean = (end: (...values: number[]) => number) => {
          const [left, right] = [-1, 1].map(side => end(...angles.filter(angle => angle * side > 0).map(Math.abs)));
          return Math.abs(left - right);
        };
        // Its borders: the lower ones, the upper ones, or both.
        if (ailment !== 'poison' && (ailment === 'fire' || ailments.includes('poison'))) expect(lean(Math.max), `${ailments} ${ailment}`).toBeLessThan(5);
        if (ailment !== 'fire' && (ailment === 'poison' || ailments.includes('fire'))) expect(lean(Math.min), `${ailments} ${ailment}`).toBeLessThan(5);
      }
    }
  });
  it('moves nothing that stays as others come and go', () => {
    for (const ailments of TOGETHER) {
      for (const ailment of ailments) {
        const alone = new Set(marksOf([ailment], ailment)), sharing = marksOf(ailments, ailment);
        expect(sharing.every(mark => alone.has(mark)), `${ailments} ${ailment}`).toBe(true);
        expect(sharing.length, `${ailments} ${ailment}`).toBeLessThanOrEqual(alone.size);
        // The third one takes from its neighbours only the place that it fills.
        expect(marksOf(AILMENTS, ailment).every(mark => sharing.includes(mark)), `${ailments} ${ailment}`).toBe(true);
      }
    }
  });
});
