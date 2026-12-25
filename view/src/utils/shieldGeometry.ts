// Shapes of the shield cluster, in a 176-unit square drawn at 1 unit = 1 px. Angles are degrees
// clockwise from the top. Everything is a path string, so the many small marks of one kind are
// one stroke or fill on the canvas.

export const SHIELD_SIZE = 176;
export const SHIELD_CENTER = SHIELD_SIZE / 2;
export const RIM_INNER = 68;
export const RIM_OUTER = 81;
/** Equipment cells stay inside this radius, the rim outside it. */
export const FACE_RADIUS = 67;
/** Health comes off the rim in this many pieces. */
export const HEALTH_PIECES = 16;

const HEALTH_FROM = 187;
const HEALTH_TO = 353;
const HEALTH_SWEEP = HEALTH_TO - HEALTH_FROM;
const PLATES = 4;
const RIM_MIDDLE = (RIM_INNER + RIM_OUTER) / 2;

type Dot = readonly [x: number, y: number, radius: number];
type RimPoint = readonly [radius: number, angle: number];

const round = (value: number) => Math.round(value * 100) / 100;

export function polar(radius: number, angle: number): [number, number] {
  const turn = (angle - 90) * Math.PI / 180;
  return [round(SHIELD_CENTER + radius * Math.cos(turn)), round(SHIELD_CENTER + radius * Math.sin(turn))];
}

const at = (radius: number, angle: number) => polar(radius, angle).join(' ');
const line = (points: readonly RimPoint[]) => points.map(([radius, angle]) => at(radius, angle)).join('L');

export function arc(radius: number, from: number, to: number): string {
  return `M${at(radius, from)}A${radius} ${radius} 0 ${Math.abs(to - from) > 180 ? 1 : 0} ${to > from ? 1 : 0} ${at(radius, to)}`;
}

/** A slice of a ring; `from` must be the smaller angle. */
export function ring(inner: number, outer: number, from: number, to: number): string {
  const large = to - from > 180 ? 1 : 0;
  return `M${at(outer, from)}A${outer} ${outer} 0 ${large} 1 ${at(outer, to)}L${at(inner, to)}A${inner} ${inner} 0 ${large} 0 ${at(inner, from)}Z`;
}

export function dots(list: readonly Dot[]): string {
  return list.map(([x, y, radius]) => {
    const r = round(radius);
    return `M${round(x - r)} ${round(y)}a${r} ${r} 0 1 0 ${round(2 * r)} 0a${r} ${r} 0 1 0 ${round(-2 * r)} 0Z`;
  }).join('');
}

export interface Bolts { bases: string; caps: string }

export function bolts(points: readonly RimPoint[], size = 2.3): Bolts {
  const places = points.map(([radius, angle]) => polar(radius, angle));
  return {
    bases: dots(places.map(([x, y]) => [x, y, size])),
    caps: dots(places.map(([x, y]) => [x - size * 0.28, y - size * 0.32, size * 0.52])),
  };
}

// Hammer marks keep their places from one drawing to the next.
const DENTS = (() => {
  let seed = 613;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const list: Array<{ angle: number; radius: number; size: number }> = [];
  for (let angle = HEALTH_FROM + 4; angle < HEALTH_TO - 3; angle += 5.2) {
    list.push({ angle: angle + random() * 2, radius: 71 + random() * 7, size: 1 + random() * 1.5 });
  }
  return list;
})();

export interface RimPart {
  iron: string;
  shine: string;
  bolts: Bolts;
  /** Bright broken or cut edge where the iron ends. */
  edge: string;
}

export interface HealthRim extends RimPart {
  shade: string;
  dents: string;
  glints: string;
  crack: string;
}

function healthPlate(index: number): [from: number, to: number] {
  const plate = HEALTH_SWEEP / PLATES;
  return [HEALTH_FROM + plate * index + (index ? 0.9 : 0), HEALTH_FROM + plate * (index + 1) - (index < PLATES - 1 ? 0.9 : 0)];
}

/** Health plates on the left: iron from the bottom up covers exactly `share` of the sweep. */
export function healthRim(share: number): HealthRim {
  const end = HEALTH_FROM + HEALTH_SWEEP * share;
  const boltAt: RimPoint[] = [];
  const dentAt: Dot[] = [], glintAt: Dot[] = [];
  let iron = '', shine = '', shade = '', edge = '', crack = '';
  for (let i = 0; i < PLATES; i++) {
    const [from, to] = healthPlate(i);
    if (end <= from + 1) break;
    const whole = end >= to - 0.3;
    const cut = whole ? to : end;
    if (whole) {
      iron += ring(RIM_INNER, RIM_OUTER, from, to);
    } else {
      const jagged = line([[RIM_OUTER, cut - 2.4], [78, cut + 1.6], [75.4, cut - 1.8], [72, cut + 2.6], [RIM_INNER, cut - 0.6]]);
      iron += `M${at(RIM_OUTER, from)}A${RIM_OUTER} ${RIM_OUTER} 0 0 1 ${jagged}A${RIM_INNER} ${RIM_INNER} 0 0 0 ${at(RIM_INNER, from)}Z`;
      edge = `M${jagged}`;
      if (cut - from > 14) crack = `M${line([[75.4, cut - 1.8], [73, cut - 6], [76, cut - 9], [74.4, cut - 13]])}`;
    }
    const stop = cut - (whole ? 1.2 : 4);
    if (stop > from + 2) {
      shine += arc(RIM_OUTER - 1.7, from + 1, stop);
      shade += arc(RIM_INNER + 1.5, from + 1, stop);
    }
    for (const { angle, radius, size } of DENTS) {
      if (angle <= from + 7 || angle >= stop - 5) continue;
      const [x, y] = polar(radius, angle);
      dentAt.push([x, y, size]);
      glintAt.push([x + 0.6, y + 0.7, size * 0.6]);
    }
    if (cut > from + 9) boltAt.push([RIM_MIDDLE, from + 5]);
    if (whole) boltAt.push([RIM_MIDDLE, to - 5]);
  }
  return { iron, shine, shade, edge, crack, dents: dots(dentAt), glints: dots(glintAt), bolts: bolts(boltAt) };
}

/** Where the magicka and stamina strips start (full end) and stop, on the right side. */
const POOLS = { magicka: [83, 7], stamina: [173, 97] } as const;
export type Pool = keyof typeof POOLS;

/**
 * Shares in steps of about one unit along the rim: less than that is not worth another drawing.
 * They are never rounded up, so only a whole share looks whole.
 */
const stepper = (degrees: number) => {
  const steps = Math.round(degrees * Math.PI / 180 * RIM_OUTER);
  return (share: number) => share >= 1 ? 1 : Math.floor(share * steps) / steps;
};
export const healthStep = stepper(HEALTH_SWEEP);
export const poolStep = stepper(POOLS.magicka[0] - POOLS.magicka[1]);

export interface PoolRim extends RimPart { half: string; halfOnIron: boolean }

export function poolRim(pool: Pool, share: number): PoolRim {
  const [start, stop] = POOLS[pool];
  const angleAt = (part: number) => start + (stop - start) * part;
  const end = angleAt(share);
  const full = share >= 1;
  const halfOnIron = share > 0.5;
  return {
    iron: start - end > 1 ? ring(RIM_INNER, RIM_OUTER, end, start) : '',
    shine: start - end > 3 ? arc(RIM_OUTER - 1.7, end + 1, start - 1) : '',
    edge: full || start - end <= 1 ? '' : `M${line([[RIM_INNER, end], [RIM_OUTER, end]])}`,
    bolts: full ? bolts([[RIM_MIDDLE, start - 6], [RIM_MIDDLE, stop + 6]]) : { bases: '', caps: '' },
    half: `M${line(halfOnIron ? [[RIM_INNER, angleAt(0.5)], [RIM_OUTER, angleAt(0.5)]] : [[67, angleAt(0.5)], [73, angleAt(0.5)]])}`,
    halfOnIron,
  };
}

/** The wooden rim under the iron. */
export const WOOD_RADIUS = 70;
const PLATE_PLACES = Array.from({ length: PLATES }, (_, i) => healthPlate(i));
/** Its grain, only where iron can cover it: never in the gaps between the plates. */
export const WOOD_GRAIN = Array.from({ length: 24 }, (_, i) => [[i * 15, i * 15 + 6.5], [i * 15 + 9, i * 15 + 11.5]]).flat()
  .filter(([a, b]) => [...PLATE_PLACES, ...Object.values(POOLS).map(([start, stop]) => [stop, start])].some(([from, to]) => a >= from && b <= to))
  .map(([a, b]) => arc(WOOD_RADIUS, a, b)).join('');
/** Where the bolts of the lost plates were. */
export const NAIL_HOLES = dots(PLATE_PLACES.flatMap(([from, to]) => [from + 5, to - 5]).map(angle => [...polar(WOOD_RADIUS, angle), 1.3] as const));

/** One loose piece of the health rim, still in its place. */
export function healthPiece(index: number) {
  const step = HEALTH_SWEEP / HEALTH_PIECES;
  const from = HEALTH_FROM + step * index, to = from + step;
  const [x, y] = polar(RIM_MIDDLE, from + step / 2);
  return {
    path: `M${line([[RIM_OUTER, from + 0.5], [RIM_OUTER, to - 1.6], [75, to + 1], [RIM_INNER, to - 1], [RIM_INNER, from + 0.5], [74, from + 2]])}Z`,
    x, y,
    /** Direction away from the shield's middle. */
    outX: (x - SHIELD_CENTER) / RIM_MIDDLE, outY: (y - SHIELD_CENTER) / RIM_MIDDLE,
  };
}

/** Part of the health rim, between two shares of it. */
export function healthArc(from: number, to: number): string {
  return to > from ? arc(RIM_MIDDLE, HEALTH_FROM + HEALTH_SWEEP * from, HEALTH_FROM + HEALTH_SWEEP * to) : '';
}

/** The boards of the shield's face. */
export const BOARDS = [-48, -32, -16, 0, 16, 32, 48].map(offset => {
  const half = Math.sqrt(66 * 66 - offset * offset);
  return `M${SHIELD_CENTER + offset} ${round(SHIELD_CENTER - half)}V${round(SHIELD_CENTER + half)}`;
}).join('');

const STRAP_ANGLES = [45, 135, 225, 315];
export const STRAPS = STRAP_ANGLES.map(angle => `M${at(27, angle)}L${at(67.5, angle)}`).join('');
export const STRAP_BOLTS = bolts(STRAP_ANGLES.map(angle => [61, angle] as const), 1.9);

/** The voice cell, filled clockwise as the shout comes back. */
export function voiceFill(recovered: number): string {
  return recovered > 0 ? ring(31, 66, -41, -41 + 82 * Math.min(1, recovered)) : '';
}

// The time axis runs from the clasp on the rim. Near the shield a second is wide, far away narrow.
export const AXIS_LIMIT_SEC = 60;
/** The larger, the more even the seconds. At 8 the last 45 of them, where most effects start, get half the axis. */
const AXIS_EVENNESS = 8;
export const AXIS_CLASP = SHIELD_CENTER + 79;
export const AXIS_START = SHIELD_CENTER + 98;
export const AXIS_LENGTH = 250;
export const AXIS_END = AXIS_START + AXIS_LENGTH;
/** How far from the bar the icons hang: in the row next to it, and in the one that takes those without room there. */
export const AXIS_ROWS = [19, 55] as const;
/** Icons of one row closer than this would touch. */
export const AXIS_SPACING = 28;
export const COIN_RADIUS = 12;
/** An icon at most this far off its time still hangs on an upright stem. */
export const AXIS_HANG = COIN_RADIUS - 1;
/** Past the end of the bar: a harmful effect longer than it. */
export const AXIS_WAITING = AXIS_END + 40;
/** The middle of the number that tells how long the bar is: past its end, where no icon on it can come. */
export const AXIS_LABEL = AXIS_END + 18;

export function axisX(remainingSec: number): number {
  const capped = Math.max(0, Math.min(AXIS_LIMIT_SEC, remainingSec));
  return AXIS_START + AXIS_LENGTH * Math.log(1 + capped / AXIS_EVENNESS) / Math.log(1 + AXIS_LIMIT_SEC / AXIS_EVENNESS);
}

/**
 * Where the bar is grooved: every 5 seconds, closer and closer toward its end, and longer at each
 * quarter of a minute. The grooves carry no numbers: an icon is wider than a few seconds of the bar,
 * so one that reads 4 stands right under a 5.
 */
export const AXIS_GROOVES = Array.from({ length: AXIS_LIMIT_SEC / 5 - 1 }, (_, i) => ({ x: axisX(5 * (i + 1)), quarter: i % 3 === 2 }));

/** Pixels per second at the given distance: how soon an icon has moved by one pixel. */
export function axisSpeed(remainingSec: number): number {
  return AXIS_LENGTH / Math.log(1 + AXIS_LIMIT_SEC / AXIS_EVENNESS) / (AXIS_EVENNESS + Math.max(0, remainingSec));
}

/** Rim arc lit when something reaches the clasp: up for the player's own, down for harmful. */
export function arrivalArc(harmful: boolean, progress: number): string {
  const angle = (part: number) => harmful ? 97 + 76 * part : 83 - 76 * part;
  return arc(RIM_MIDDLE, angle(Math.max(0, progress - 0.45)), angle(progress));
}
