import { arc, dots, polar, SHIELD_CENTER, SHIELD_SIZE } from './shieldGeometry';
import { fade, SOOT } from './shieldColors';
import type { Group, Shape } from './shieldDrawing';

// What eats at the player, drawn around the rim. Each kind has an outline of its own, so that it is
// told apart without its colour: fire rises, frost points outward, poison drips down.

/** In the order in which they matter: what is over soonest and hurts most comes first. */
export const AILMENTS = ['fire', 'frost', 'poison'] as const;
export type Ailment = typeof AILMENTS[number];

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
const outlined = (d: string, fill: string): Shape => ({ d, fill, stroke: fade(SOOT, 0.88), width: 1.3, round: true });
const circle = (radius: number) => dots([[c, c, radius]]);
/** Dark behind the marks, so that they stand out against snow and sky alike. */
const BACKING: Shape[] = [{ d: circle(78), stroke: fade(SOOT, 0.8), width: 13 }, { d: circle(84.5), stroke: fade(SOOT, 0.8), width: 5 }];
const glow = (color: string): Shape => ({ d: circle(83.4), stroke: color, width: 2.6 });

function fire(): Shape[] {
  const random = randomizer(31);
  const roots = Array.from({ length: 23 }, (_, i) => {
    const angle = -106 + i * 9.5;
    const [x, y] = polar(ROOT, angle + random() * 4);
    // Highest on top, and low at the sides, where the time axis begins.
    return { x, y, height: (0.42 + 0.58 * Math.cos(angle * Math.PI / 212)) * (0.62 + random() * 0.55), sway: (random() - 0.5) * 5 };
  });
  const tongues = (tall: number, half: number) => roots.map(({ x, y, height, sway }) => {
    const rise = tall * height, tip = x + (x - c) * 0.05 + sway;
    return `M${point(x - half, y + 4)}C${point(x - half * 1.2, y - rise * 0.3)} ${point(tip - half * 0.3, y - rise * 0.5)} ${point(tip, y - rise)}`
      + `C${point(tip + half * 0.3, y - rise * 0.6)} ${point(x + half * 1.4, y - rise * 0.35)} ${point(x + half, y + 4)}Z`;
  }).join('');
  return [outlined(tongues(27, 7), '#e5602a'), { d: tongues(15, 4), fill: '#ffc25e' }, glow('#ffb060')];
}

function frost(): Shape[] {
  const random = randomizer(7);
  let spikes = '', shade = '';
  for (let i = 0; i < 42; i++) {
    const long = random() > 0.62, middle = i * 360 / 42 + random() * 4, half = long ? 3.4 : 2.4;
    const lean = middle + (random() - 0.5) * 6, down = -Math.cos(lean * Math.PI / 180);
    const reach = Math.min(84 + (long ? 9 + random() * 5 : 3.5 + random() * 4), down > 0 ? (AILMENT_BOTTOM - c - 1) / down : Infinity);
    const tip = polar(reach, lean).join(' '), right = polar(ROOT, middle + half).join(' ');
    spikes += `M${polar(ROOT, middle - half).join(' ')}L${tip}L${right}Z`;
    shade += `M${polar(ROOT, middle).join(' ')}L${tip}L${right}Z`;
  }
  return [outlined(spikes, '#eaf7ff'), { d: shade, fill: '#6fb0dc' }, glow('#bfe3f5')];
}

/** Where a drop hangs, how far and how wide. The ones at the sides have room to run down. */
const DROPS = [[101, 9, 5], [111, 23, 6.4], [122, 13, 5.2], [133, 25, 7.4], [145, 10, 5.4], [156, 12, 7], [169, 6, 5.6], [182, 5, 7.6],
  [195, 6, 5.4], [207, 11, 7], [218, 9, 5.2], [229, 24, 7.4], [240, 12, 5.4], [250, 20, 6.4], [260, 8, 5]] as const;

function poison(): Shape[] {
  let drops = '';
  const shines: Array<[number, number, number]> = [];
  for (const [angle, length, width] of DROPS) {
    const [x, y] = polar(ROOT + 1, angle), half = width / 2;
    const end = Math.min(y + length, AILMENT_BOTTOM - half - 1), bend = y + (end - y) * 0.3;
    drops += `M${point(x - width * 0.8, y - 1)}Q${point(x - half, bend)} ${point(x - half, end)}A${half} ${half} 0 0 0 ${point(x + half, end)}`
      + `Q${point(x + half, bend)} ${point(x + width * 0.8, y - 1)}Z`;
    shines.push([x - width * 0.12, end, width * 0.17]);
  }
  return [outlined(drops, '#a9c638'), { d: dots(shines), fill: '#f1ffc0' }, { d: arc(84.5, 98, 262), stroke: '#a9c638', width: 5 }, glow('#a9c638')];
}

const DRAWINGS: Record<Ailment, Shape[]> = { fire: [...BACKING, ...fire()], frost: [...BACKING, ...frost()], poison: [...BACKING, ...poison()] };

/** `strength` falls from 1 to 0 as it dies away. */
export function ailmentDrawing(ailment: Ailment | null, strength: number): Group[] {
  return ailment && strength > 0 ? [{ shapes: DRAWINGS[ailment], alpha: strength }] : [];
}
