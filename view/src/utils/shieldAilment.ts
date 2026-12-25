import { arc, dots, polar, SHIELD_CENTER, SHIELD_SIZE } from './shieldGeometry';
import { fade, SOOT } from './shieldColors';
import type { Group, Shape } from './shieldDrawing';

// What eats at the player, drawn around the rim. Each kind has an outline of its own, so that it is
// told apart without its colour: fire rises, frost points outward, poison drips down.
// Alone, a kind goes all the way round. Several share the rim where they belong by nature: fire on
// top, frost at the sides, poison at the bottom.

export const AILMENTS = ['fire', 'frost', 'poison'] as const;
export type Ailment = typeof AILMENTS[number];
/** All that the player suffers from at one moment, in the order of AILMENTS. */
export type Ailments = readonly Ailment[];

const c = SHIELD_CENTER;
/** Nothing hangs lower than this: the game's own bars are right below a bottom corner. */
export const AILMENT_BOTTOM = SHIELD_SIZE + 4;
/** The rim covers everything inside this radius. */
const ROOT = 82;

const round = (value: number) => Math.round(value * 100) / 100;
const point = (x: number, y: number) => `${round(x)} ${round(y)}`;
/** The same marks in every drawing. */
function randomizer(seed: number) {
  let state = seed;
  return () => (state = state * 16807 % 2147483647) / 2147483647;
}

/** One flame, spike or drop. None of them ever moves: sharing the rim only leaves some out. */
interface Mark { angle: number; body: string; detail: string }

const FLAMES: readonly Mark[] = (() => {
  const random = randomizer(31);
  return Array.from({ length: 23 }, (_, i) => {
    const place = -106 + i * 9.5, angle = place + random() * 4;
    // Highest on top, and low at the sides, where the time axis begins.
    const height = (0.42 + 0.58 * Math.cos(place * Math.PI / 212)) * (0.62 + random() * 0.55), sway = (random() - 0.5) * 5;
    // Upright on top. The ones at the sides lean out, or they would lie flat against the rim.
    const lean = angle * 0.45 * Math.PI / 180, up = [Math.sin(lean), -Math.cos(lean)], across = [Math.cos(lean), Math.sin(lean)];
    const from = ([x, y]: readonly number[], rise: number, aside: number) => point(x + up[0] * rise + across[0] * aside, y + up[1] * rise + across[1] * aside);
    const root = polar(ROOT, angle);
    // Its foot follows the rim, `half` degrees to either side, and hides under the glow.
    const tongue = (tall: number, half: number) => {
      const rise = tall * height, left = polar(ROOT, angle - half), right = polar(ROOT, angle + half);
      return `M${left.join(' ')}C${from(left, rise * 0.42, -half * 0.55)} ${from(root, rise * 0.56, sway * 0.4 - half * 0.5)} ${from(root, rise, sway)}`
        + `C${from(root, rise * 0.66, sway * 0.4 + half * 0.5)} ${from(right, rise * 0.46, half * 0.65)} ${right.join(' ')}Z`;
    };
    return { angle, body: tongue(27, 5), detail: tongue(16, 3) };
  });
})();

const SPIKES: readonly Mark[] = (() => {
  const random = randomizer(7);
  return Array.from({ length: 42 }, (_, i) => {
    const chance = random(), angle = (i + 0.5) * 360 / 42 + (random() - 0.5) * 4;
    // Longest at the sides, the only place that is left to frost between fire and poison.
    const long = chance > 0.55 || Math.abs(angle % 180 - 90) <= 38, half = long ? 4.4 : 2.9;
    const lean = angle + (random() - 0.5) * 6, down = -Math.cos(lean * Math.PI / 180);
    const reach = Math.min(84 + (long ? 12 + random() * 5.5 : 5 + random() * 4.5), down > 0 ? (AILMENT_BOTTOM - c - 1) / down : Infinity);
    const tip = polar(reach, lean).join(' '), right = polar(ROOT, angle + half).join(' ');
    return { angle, body: `M${polar(ROOT, angle - half).join(' ')}L${tip}L${right}Z`, detail: `M${polar(ROOT, angle).join(' ')}L${tip}L${right}Z` };
  });
})();

/** Where a drop hangs, how far and how wide. The ones at the sides have room to run down, past the number of stamina. */
const DROPS: readonly Mark[] = ([[101, 9, 5], [111, 23, 6.4], [122, 13, 5.2], [136, 25, 7.4], [145, 18, 6.2], [156, 12, 7], [169, 6, 5.6], [182, 5, 7.6],
  [195, 6, 5.4], [207, 11, 7], [218, 17, 6], [227, 24, 7.4], [240, 12, 5.4], [250, 20, 6.4], [260, 8, 5]] as const).map(([angle, length, width]) => {
  const [x, y] = polar(ROOT + 1, angle), half = width / 2;
  const end = Math.min(y + length, AILMENT_BOTTOM - half - 1), bend = y + (end - y) * 0.3;
  // Its foot follows the rim, and hides under what lies thick there. A flat one would stick out inside the rim at the sides.
  const spread = width * 0.8 / ROOT * 180 / Math.PI, [left, right] = [angle + spread, angle - spread].map(at => polar(ROOT + 1, at).join(' '));
  return {
    angle,
    body: `M${left}Q${point(x - half, bend)} ${point(x - half, end)}A${half} ${half} 0 0 0 ${point(x + half, end)}`
      + `Q${point(x + half, bend)} ${right}Z`,
    detail: dots([[x - width * 0.12, end, width * 0.17]]),
  };
});

/** Part of the rim; `from` is the smaller angle. */
type Range = readonly [from: number, to: number];
interface Look { marks: readonly Mark[]; body: string; detail: string; glow: string; /** Where it also lies thick on the rim. */ thick?: Range }
const LOOKS: Record<Ailment, Look> = {
  fire: { marks: FLAMES, body: '#e5602a', detail: '#ffc25e', glow: '#ffb060' },
  frost: { marks: SPIKES, body: '#eaf7ff', detail: '#6fb0dc', glow: '#bfe3f5' },
  poison: { marks: DROPS, body: '#a9c638', detail: '#f1ffc0', glow: '#a9c638', thick: [98, 262] },
};

const WHOLE: readonly Range[] = [[0, 360]];
type Places = Partial<Record<Ailment, readonly Range[]>>;
/**
 * Who has which part of the rim, by all that share it. The borders of frost are the same whoever is next to it, so one
 * that comes or goes changes nothing but its own place. Every border leaves as many marks on the left as on the right.
 */
const PLACES: Record<string, Places> = {
  fire: { fire: WHOLE },
  frost: { frost: WHOLE },
  poison: { poison: WHOLE },
  'fire frost': { frost: [[52, 308]], fire: [[-52, 52]] },
  'fire poison': { poison: [[92, 268]], fire: [[-92, 92]] },
  'frost poison': { frost: [[-128, 128]], poison: [[128, 232]] },
  'fire frost poison': { frost: [[52, 128], [232, 308]], poison: [[128, 232]], fire: [[-52, 52]] },
};

const lies = (angle: number, [from, to]: Range) => ((angle - from) % 360 + 360) % 360 <= to - from;
const circle = (radius: number) => dots([[c, c, radius]]);
const band = (radius: number, [from, to]: Range) => to - from >= 360 ? circle(radius) : arc(radius, from, to);
/** Dark behind the marks, so that they stand out against snow and sky alike. */
const BACKING: Shape[] = [{ d: circle(78), stroke: fade(SOOT, 0.8), width: 13 }, { d: circle(84.5), stroke: fade(SOOT, 0.8), width: 5 }];

function drawPart(ailment: Ailment, ranges: readonly Range[] | undefined): Shape[] {
  if (!ranges) return [];
  const { marks, body, detail, glow, thick } = LOOKS[ailment];
  const here = marks.filter(({ angle }) => ranges.some(range => lies(angle, range)));
  return [
    { d: here.map(mark => mark.body).join(''), fill: body, stroke: fade(SOOT, 0.88), width: 1.3, round: true },
    { d: here.map(mark => mark.detail).join(''), fill: detail },
    ...(thick ? ranges.map(([from, to]): Shape => ({ d: band(84.5, [Math.max(from, thick[0]), Math.min(to, thick[1])]), stroke: body, width: 5 })) : []),
    ...ranges.map((range): Shape => ({ d: band(83.4, range), stroke: glow, width: 2.6 })),
  ];
}

/** Fire lies over what it borders on, so that no flame is cut off. */
const LAYERS: Ailments = ['frost', 'poison', 'fire'];
const DRAWINGS = new Map(Object.entries(PLACES).map(([key, places]) =>
  [key, [...BACKING, ...LAYERS.flatMap(ailment => drawPart(ailment, places[ailment]))]]));

/** `strength` falls from 1 to 0 as the last of them dies away. */
export function ailmentDrawing(ailments: Ailments, strength: number): Group[] {
  const shapes = DRAWINGS.get(ailments.join(' '));
  return shapes && strength > 0 ? [{ shapes, alpha: strength }] : [];
}
