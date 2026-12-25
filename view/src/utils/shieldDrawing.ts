import {
  arrivalArc, AXIS_CLASP, AXIS_END, AXIS_GROOVES, AXIS_HANG, AXIS_LENGTH, BOARDS, COIN_RADIUS, dots, FACE_RADIUS, healthArc, healthPiece, healthRim, NAIL_HOLES, poolRim, SHIELD_CENTER, STRAP_BOLTS,
  STRAPS, voiceFill, WOOD_GRAIN, WOOD_RADIUS, type Bolts, type Pool,
} from './shieldGeometry';
import { BONE, fade, IRON, mix, SOOT, STEEL } from './shieldColors';
import type { AxisItem, Flake, ShieldFrame } from './shieldMotion';

// What the shield looks like, as lists of paths for canvases. Prisma UI holds the game's frame up
// both while it paints elements and while a script runs, so the cheapest picture is the one that
// is not drawn again: each part below has its own canvas and changes only with its own values.

/** `light` is the light from above, `dome` and `gold` the boss. */
export type Fill = 'light' | 'dome' | 'gold' | (string & {});
export interface Shape { d: string; fill?: Fill; stroke?: string; width?: number; round?: boolean }
export interface Group {
  shapes: Shape[];
  alpha?: number;
  /** Shift, then a turn in degrees around a point. */
  move?: { x: number; y: number; turn: number; around: readonly [number, number] };
}

const c = SHIELD_CENTER;
const WOOD = '#4a3828';
const EDGE = '#fff1d6';
const POOL_COLORS: Record<Pool, { lost: string; plain: string }> = {
  magicka: { lost: '#5f97e6', plain: '#5b8fd6' },
  stamina: { lost: '#8fd06c', plain: '#76ab5e' },
};
const circle = (radius: number, x: number = c, y: number = c) => dots([[x, y, radius]]);
const BASE_RING = circle(WOOD_RADIUS);
const BOSS = circle(30), WELL = circle(25.6), FACE = circle(FACE_RADIUS), SHADE_RING = circle(74.5);
const FULL_VOICE = voiceFill(1);

const bolted = ({ bases, caps }: Bolts): Shape[] => [{ d: bases, fill: '#2a2620' }, { d: caps, fill: '#d9d0be' }];
/** A flat colour with a dark outline, and the light over it. */
const metal = (d: string, color: string, outline = 1.5): Shape[] => [{ d, fill: color, stroke: fade(SOOT, 0.92), width: outline }, { d, fill: 'light' }];
const drawn = (shapes: Shape[]) => shapes.filter(shape => shape.d);

export interface FaceLook {
  engaged: boolean;
  sneaking: boolean;
  /** Follows the background opacity setting. */
  density: number;
  hurt: boolean;
  low: boolean;
  levelUp: boolean;
}

/** Everything behind the equipment, and the boss: a plain dome when all is well, a dark well for the health number when it is not. */
export function faceDrawing({ engaged, sneaking, density, hurt, low, levelUp }: FaceLook): Group[] {
  const back = sneaking ? fade(SOOT, 0.44 * density) : engaged ? fade('#130f0c', 0.86 * density) : fade('#1e1711', 0.74 * density);
  const shapes: Shape[] = [{ d: FACE, fill: back }];
  if (sneaking) shapes.push({ d: SHADE_RING, stroke: fade(SOOT, 0.5), width: 15 });
  else {
    shapes.push({ d: BOARDS, stroke: fade('#d6be9c', engaged ? 0.08 : 0.13), width: 1 },
      { d: STRAPS, stroke: fade(SOOT, 0.95), width: 7.4 }, { d: STRAPS, stroke: engaged ? '#6b655a' : '#8a8376', width: 4.6 },
      ...bolted(STRAP_BOLTS));
  }
  shapes.push({ d: BOSS, fill: levelUp ? 'gold' : 'dome', stroke: fade(SOOT, 0.95), width: 1.7 });
  if (hurt) shapes.push({ d: WELL, fill: low ? '#a3261a' : '#14110e', stroke: low ? '#ffd9cf' : fade(SOOT, 0.95), width: 1.6 });
  else {
    shapes.push({ d: 'M88 69L94.5 88L88 107L81.5 88ZM73 88L88 83.6L103 88L88 92.4Z', fill: levelUp ? '#5a3a08' : '#26221c' },
      { d: 'M88 69L94.5 88', stroke: fade('#ffffff', 0.45), width: 1 });
  }
  return [{ shapes }];
}

/** The voice cell fills up as the shout comes back, and lights up when it is. */
export function voiceDrawing(recovered: number, glow: number): Group[] {
  return [{ shapes: drawn([
    { d: recovered < 1 ? voiceFill(recovered) : '', fill: fade(BONE, 0.2) },
    { d: glow > 0 ? FULL_VOICE : '', fill: fade(BONE, glow * 0.8) },
  ]) }];
}

export const RIM_WOOD: readonly Group[] = [{ shapes: [
  { d: BASE_RING, stroke: fade(SOOT, 0.95), width: 6.4 }, { d: BASE_RING, stroke: WOOD, width: 3.6 },
  { d: WOOD_GRAIN, stroke: '#7a6046', width: 1 }, { d: NAIL_HOLES, fill: '#0d0a07' },
] }];

/** Health colours its plates at once: it does not wait for the pieces in flight. */
export function ironColor(health: number, engaged: boolean): string {
  return health <= 0.25 ? '#ff5b45' : health <= 0.5 ? '#d9432f' : engaged || health < 1 ? STEEL : IRON;
}

export function healthDrawing(solid: number, color: string): Group[] {
  const plates = healthRim(solid);
  return [{ shapes: drawn([
    ...metal(plates.iron, color),
    { d: plates.edge, stroke: EDGE, width: 1.7, round: true },
    { d: plates.crack, stroke: fade(SOOT, 0.9), width: 1.3 },
    { d: plates.shine, stroke: fade('#ffffff', 0.5), width: 1.3 }, { d: plates.shade, stroke: fade('#000000', 0.34), width: 1.6 },
    { d: plates.dents, fill: fade('#000000', 0.15) }, { d: plates.glints, fill: fade('#ffffff', 0.17) },
    ...bolted(plates.bolts),
  ]) }];
}

/** `plain` is the colour of iron that is whole. */
export function poolDrawing(pool: Pool, value: number, plain: string, showResources: boolean): Group[] {
  const strip = poolRim(pool, value), colors = POOL_COLORS[pool];
  const color = !showResources ? colors.plain : value >= 1 ? plain : mix(plain, colors.lost, Math.min(1, (1 - value) / 0.15));
  return [{ shapes: drawn([
    ...metal(strip.iron, color),
    { d: strip.shine, stroke: fade('#ffffff', 0.42), width: 1.3 }, { d: strip.edge, stroke: EDGE, width: 1.8 },
    { d: strip.half, stroke: strip.halfOnIron ? fade(SOOT, 0.85) : BONE, width: 1.5 }, ...bolted(strip.bolts),
  ]) }];
}

/** Each strip whole and in its pool's colour, for a pool too low for what was tried. */
export const SHORT_POOLS: Record<Pool, readonly Group[]> = {
  magicka: poolDrawing('magicka', 1, POOL_COLORS.magicka.lost, true),
  stamina: poolDrawing('stamina', 1, POOL_COLORS.stamina.lost, true),
};

function flakeMove({ piece, away }: Flake): Group['move'] {
  const { x, y, outX, outY } = healthPiece(piece);
  const side = piece % 2 ? 1 : -1;
  const out = 24 * away * (2 - away);
  return { x: outX * out, y: outY * out + 30 * away * away, turn: (side > 0 ? 110 : -95) * away * (2 - away), around: [x, y] };
}

/** Pieces that broke off, and the light over iron that came back. */
export function looseDrawing(flakes: readonly Flake[], flash: ShieldFrame['flash'], color: string): Group[] {
  const groups: Group[] = flakes.map(flake => ({
    shapes: [{ d: healthPiece(flake.piece).path, fill: color, stroke: fade(SOOT, 0.92), width: 1.2 }],
    alpha: flake.opacity, move: flakeMove(flake),
  }));
  if (flash) groups.push({ shapes: drawn([{ d: healthArc(flash.from, flash.to), stroke: fade('#ffffff', flash.strength), width: 12 }]) });
  return groups;
}

const grooves = (long: boolean, reach: number) => AXIS_GROOVES.filter(({ quarter }) => quarter === long).map(({ x }) => `M${x} ${c - reach}V${c + reach}`).join('');
/** The long grooves have a light core, or the dark would swallow what sticks out of the bar. */
export const AXIS_BAR: readonly Group[] = [{ shapes: [
  { d: `M${AXIS_CLASP} ${c - 4.6}L${AXIS_END} ${c - 1.6}V${c + 1.6}L${AXIS_CLASP} ${c + 4.6}Z`, fill: IRON, stroke: fade(SOOT, 0.92), width: 2.2 },
  { d: `M${AXIS_CLASP} ${c - 3}L${AXIS_END} ${c - 0.8}`, stroke: fade('#ffffff', 0.5), width: 1.1 },
  { d: grooves(false, 3.4), stroke: fade(SOOT, 0.92), width: 2 },
  { d: grooves(true, 7), stroke: fade(SOOT, 0.92), width: 3.8 },
  { d: grooves(true, 5.9), stroke: '#d9d0be', width: 1.6 },
  { d: `M${AXIS_CLASP - 9} ${c - 9}H${AXIS_CLASP + 5}L${AXIS_CLASP + 9} ${c - 5}V${c + 5}L${AXIS_CLASP + 5} ${c + 9}H${AXIS_CLASP - 9}Z`, fill: IRON, stroke: fade(SOOT, 0.92), width: 1.8 },
  ...bolted({ bases: circle(2.8, AXIS_CLASP), caps: circle(1.4, AXIS_CLASP - 0.8, c - 0.9) }),
] }];

/** Upright at the icon's time, from the middle of the bar. An icon farther off is reached around a corner. */
function stem({ x, foot, lift, harmful, color }: AxisItem): Shape[] {
  const side = harmful ? 1 : -1, off = x - foot, inside = COIN_RADIUS - 1;
  const d = `M${foot} ${c + side}V` + (Math.abs(off) <= AXIS_HANG
    ? c + side * (lift - Math.sqrt(inside ** 2 - off ** 2))
    : `${c + side * lift}H${x - Math.sign(off) * inside}`);
  return [{ d, stroke: fade(SOOT, 0.9), width: 4.4 }, { d, stroke: color, width: 2 }];
}

/** A line from each icon to its time on the bar. Where several end at once, the icon right there keeps its colour on top. */
export function stemsDrawing(axis: ShieldFrame['axis']): Group[] {
  const reach = ({ row, x, foot }: AxisItem) => row * AXIS_LENGTH + Math.abs(x - foot);
  return [{ shapes: [...axis].sort((a, b) => reach(b) - reach(a)).flatMap(stem) }];
}

/** The light of what just reached the clasp: a ring around it, and an arc running along the rim. */
export function arrivalsDrawing(arrivals: ShieldFrame['arrivals']): Group[] {
  return [{ shapes: arrivals.flatMap(({ harmful, color, progress }) => {
    const eased = 1 - (1 - progress) ** 2;
    return [{ d: circle(9 + 15 * eased, AXIS_CLASP), stroke: fade(color, 1 - progress), width: 4 - 3 * eased },
      { d: arrivalArc(harmful, eased), stroke: fade(color, 0.9 * (1 - progress * progress)), width: 13 }];
  }) }];
}
