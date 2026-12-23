import { AXIS_CLASP, AXIS_END, AXIS_LIMIT_SEC, AXIS_SPACING, axisSpeed, axisX, HEALTH_PIECES } from './shieldGeometry';

// What moves on the shield, as plain data: health pieces coming off and flying back, and timed
// events sliding along the axis. advanceShield takes each stats packet, shieldFrame says what to
// draw at a given moment, and nextShieldFrame says when that will next look different.

export interface AxisEvent {
  id: string;
  icon: string;
  /** Icon pack file, where it differs from the built-in icon. */
  packIcon: string;
  harmful: boolean;
  color: string;
}

/** An event whose end is only known to lie between two moments: the plugin sends whole seconds. */
export interface TimedAxisEvent extends AxisEvent { earliest: number; latest: number }
/** `run` is when this run of the event was first seen. Another value means that it was renewed. */
interface Run { run: number }
type UpcomingEvent = AxisEvent & Run & { remaining: number };

export interface ShieldSample {
  /** 0–1 in steps worth drawing, or null while the rim does not show resources. */
  health: number | null;
  magicka: number;
  stamina: number;
  /** The number in the middle, which is drawn at once whenever it changes. */
  healthText: number | null;
  events: readonly TimedAxisEvent[];
  /** Seconds until the shout is back; null without a shout or outside the HUD. */
  voiceSec: number | null;
  showAxis: boolean;
  /** Which effects the player wants listed. One that is gone after a change was hidden and did not end. */
  filter: string;
  maxVisible: number;
}

interface Arrival { id: string; harmful: boolean; color: string; startedAt: number }
interface Rise { from: number; to: number; startedAt: number }
interface VoiceState extends Run { reportedSec: number; endsAt: number; totalSec: number; over: boolean }

export interface ShieldState {
  sample: ShieldSample;
  falling: ReadonlyArray<{ piece: number; startsAt: number }>;
  rise: Rise | null;
  events: ReadonlyMap<string, TimedAxisEvent & Run>;
  /** Events that already reached the shield but are still in the plugin's packets, with their end. */
  arrived: ReadonlyMap<string, number>;
  arrivals: readonly Arrival[];
  voice: VoiceState | null;
}

/** A piece of iron in flight: `away` 1 is far from the rim, 0 in place. */
export interface Flake { piece: number; kind: 'falling' | 'rising'; away: number; opacity: number }
export interface AxisItem extends UpcomingEvent {
  /** Where the icon is, and where its time is on the bar. */
  x: number;
  foot: number;
  /** 1 on the axis, falling to LANDED_LIFT as the clasp pulls it in during the last second. */
  lift: number;
}

export interface ShieldFrame {
  /** Share of the health rim covered by fixed iron. */
  solid: number;
  flakes: readonly Flake[];
  /** Brief light over the rim when the last piece snaps in. */
  flash: number;
  magicka: number;
  stamina: number;
  healthText: number | null;
  axis: readonly AxisItem[];
  hiddenHelpful: number;
  hiddenHarmful: number;
  /** With nothing near enough for the axis: the next long effect to end, and how many follow it. */
  later: { event: AxisEvent; remaining: number; others: number } | null;
  arrivals: ReadonlyArray<{ id: string; harmful: boolean; color: string; progress: number }>;
  voice: Run & { remaining: number; recovered: number };
  voiceGlow: number;
}

export const VOICE_EVENT: AxisEvent = { id: 'voice', icon: 'voice', packIcon: 'voice', harmful: false, color: '#ece4d0' };

const FALL_MS = 750;
const RISE_MS = 800;
const ARRIVAL_MS = 900;
const GLOW_FROM_MS = 450;
const GLOW_MS = 1150;
/** How long an arrival is drawn: its light on the axis, and for the shout the glow of its cell after that. */
const arrivalMs = (id: string) => id === VOICE_EVENT.id ? GLOW_FROM_MS + GLOW_MS : ARRIVAL_MS;
/** Health gained at once that is worth an animation; slower healing just grows the iron. */
const RISE_STEP = 0.06;
/** An event gone from the packets this long after its end, as after a pause, was not seen ending. */
const END_TOLERANCE_MS = 1200;
/** How far before its first possible end an event may be gone and still have run out. Earlier it was dispelled. */
const EARLY_MS = 300;
/** An end this much later than known is a renewal. Less is the game running slower than the clock. */
const RENEWED_MS = 1000;
/** How long to wait past the last possible end for the packet that drops the event. */
const LATE_PACKET_MS = 400;
const FRAME_MS = 100;
const SLOWEST_MS = 500;
/** A vital that is only creeping up again is drawn this often. */
const CREEP_MS = 250;
/** Magicka or stamina spent in one go that shows at once. */
const SPEND_STEP = 0.01;
/** Icons move in steps of this many pixels, so that one far from its end is seldom drawn again. */
const AXIS_STEP = 2;
/** Where the clasp pulls an icon to. */
const LANDING_X = AXIS_CLASP + 7;
/** Just high enough for icons landing above and below the bar at once not to touch. */
const LANDED_LIFT = 0.55;

const NO_FLAKES: readonly Flake[] = [];
const NO_ITEMS: readonly AxisItem[] = [];
const NO_ARRIVALS: ShieldFrame['arrivals'] = [];
const READY = { run: -1, remaining: 0, recovered: 1 };
const snap = (x: number) => Math.round(x / AXIS_STEP) * AXIS_STEP;
const clamp = (value: number) => Math.max(0, Math.min(1, value));
/** The latest possible end: as packets narrow it down an icon only ever moves toward the shield. */
const endOf = (event: TimedAxisEvent) => event.latest;
const ranOut = (event: TimedAxisEvent, now: number) => now >= event.earliest - EARLY_MS && now <= event.latest + END_TOLERANCE_MS;
const voiceRanOut = (voice: VoiceState, now: number) => !voice.over && Math.abs(voice.endsAt - now) <= END_TOLERANCE_MS;
/** Without the axis there is no light to wait for, and the shout's cell glows at once. */
const arrivalOf = ({ id, harmful, color }: AxisEvent, showAxis: boolean, now: number): Arrival =>
  ({ id, harmful, color, startedAt: showAxis ? now : now - GLOW_FROM_MS });

export function initialShieldState(sample: ShieldSample, now: number): ShieldState {
  const empty: ShieldState = { sample: { ...sample, health: null }, falling: [], rise: null, events: new Map(), arrived: new Map(), arrivals: [], voice: null };
  return advanceShield(empty, sample, now);
}

/** Each packet narrows the end down, unless the end itself has moved. */
function narrow(known: (TimedAxisEvent & Run) | undefined, next: TimedAxisEvent, now: number): TimedAxisEvent & Run {
  if (!known || next.earliest > known.latest + RENEWED_MS) return { ...next, run: now };
  const earliest = Math.max(known.earliest, next.earliest), latest = Math.min(known.latest, next.latest);
  return earliest <= latest ? { ...next, earliest, latest, run: known.run } : { ...next, run: known.run };
}

function advanceVoice(previous: VoiceState | null, seconds: number | null, now: number): VoiceState | null {
  if (!seconds || seconds <= 0) return null;
  // Partial packets repeat the last value, which says nothing about now.
  if (previous?.reportedSec === seconds) return previous;
  const endsAt = now + seconds * 1000;
  // A shout that is already back stays so while the packets catch up.
  if (previous && seconds < previous.reportedSec && (!previous.over || endsAt <= previous.endsAt + 500)) {
    return { ...previous, reportedSec: seconds, endsAt: previous.over ? previous.endsAt : endsAt };
  }
  return { reportedSec: seconds, endsAt, totalSec: seconds, over: false, run: now };
}

function advanceHealth(state: ShieldState, health: number | null, now: number): Pick<ShieldState, 'falling' | 'rise'> {
  const before = state.sample.health;
  if (before === null || health === null) return { falling: [], rise: null };
  const rise = state.rise && now < state.rise.startedAt + RISE_MS ? state.rise : null;
  const falling = state.falling.filter(({ startsAt }) => now < startsAt + FALL_MS);
  if (health < before) {
    const lost = Array.from({ length: HEALTH_PIECES }, (_, piece) => piece)
      .filter(piece => { const middle = (piece + 0.5) / HEALTH_PIECES; return health < middle && middle <= before; })
      .map(piece => ({ piece, startsAt: now + (HEALTH_PIECES - 1 - piece) % 4 * 50 }));
    return { falling: [...falling.filter(({ piece }) => !lost.some(l => l.piece === piece)), ...lost], rise: null };
  }
  if (health - before >= RISE_STEP) return { falling, rise: { from: rise ? riseAt(rise, now).solid : before, to: health, startedAt: now } };
  return { falling, rise: rise && { ...rise, to: health } };
}

export function advanceShield(state: ShieldState, sample: ShieldSample, now: number): ShieldState {
  const { showAxis } = sample;
  const events = new Map<string, TimedAxisEvent & Run>();
  const arrived = new Map([...state.arrived].filter(([, end]) => now < end + END_TOLERANCE_MS));
  for (const next of sample.events) {
    const end = state.arrived.get(next.id);
    if (end !== undefined && next.earliest <= end + 500) arrived.set(next.id, end);
    else {
      arrived.delete(next.id);
      events.set(next.id, narrow(state.events.get(next.id), next, now));
    }
  }
  const arrivals = state.arrivals.filter(({ id, startedAt }) => (showAxis || id === VOICE_EVENT.id) && now < startedAt + arrivalMs(id));
  if (showAxis === state.sample.showAxis && sample.filter === state.sample.filter) {
    for (const [id, event] of state.events) {
      if (!events.has(id) && !arrived.has(id) && ranOut(event, now)) arrivals.push(arrivalOf(event, showAxis, now));
    }
  }
  const voice = advanceVoice(state.voice, sample.voiceSec, now);
  if (state.voice && !voice && sample.voiceSec !== null && voiceRanOut(state.voice, now)) arrivals.push(arrivalOf(VOICE_EVENT, showAxis, now));
  return settleShield({ sample, ...advanceHealth(state, sample.health, now), events, arrived, arrivals, voice }, now);
}

/** Ends events whose last possible moment has passed without waiting for another packet. */
export function settleShield(state: ShieldState, now: number): ShieldState {
  const { showAxis } = state.sample;
  const over = [...state.events.values()].filter(event => now >= event.latest + LATE_PACKET_MS);
  const voiceOver = state.voice !== null && !state.voice.over && now >= state.voice.endsAt + LATE_PACKET_MS;
  if (!over.length && !voiceOver) return state;
  const events = new Map(state.events), arrived = new Map(state.arrived), arrivals = [...state.arrivals];
  for (const event of over) {
    events.delete(event.id);
    arrived.set(event.id, event.latest);
    if (ranOut(event, now)) arrivals.push(arrivalOf(event, showAxis, now));
  }
  if (voiceOver && state.voice && voiceRanOut(state.voice, now)) arrivals.push(arrivalOf(VOICE_EVENT, showAxis, now));
  // The reported value stays known, so a repeated packet does not start the shout over.
  const voice = voiceOver && state.voice ? { ...state.voice, over: true } : state.voice;
  return { ...state, events, arrived, arrivals, voice };
}

function riseAt(rise: Rise, now: number): { solid: number; flakes: Flake[]; flash: number } {
  const progress = clamp((now - rise.startedAt) / RISE_MS);
  const first = Math.floor(rise.from * HEALTH_PIECES), last = Math.ceil(rise.to * HEALTH_PIECES);
  const flakes: Flake[] = [];
  let solid = rise.from;
  for (let piece = first; piece < last; piece++) {
    const own = clamp((progress - (piece - first) / (last - first) * 0.6) / 0.3);
    if (own >= 1) solid = Math.min(rise.to, (piece + 1) / HEALTH_PIECES);
    else if (own > 0) flakes.push({ piece, kind: 'rising', away: (1 - own) ** 3, opacity: Math.min(1, own * 2.5) });
  }
  return { solid, flakes, flash: progress > 0.9 ? (1 - progress) * 7 : 0 };
}

/** Where on the axis an icon belongs. In the last second the clasp pulls it in. */
function axisAim(remaining: number): number {
  const x = axisX(remaining);
  return snap(remaining < 1 ? LANDING_X + (x - LANDING_X) * remaining : x);
}

/**
 * The free place nearest to where a new icon belongs, or null without one. It may stand at most one
 * icon ahead of its time, and not in front of one that ends sooner.
 */
function freePlace(event: UpcomingEvent, row: readonly AxisItem[]): number | null {
  const aim = axisAim(event.remaining);
  const places = [aim, ...row.flatMap(({ x }) => [x + AXIS_SPACING, x - AXIS_SPACING])].filter(x =>
    x <= AXIS_END && x >= Math.max(LANDING_X, aim - AXIS_SPACING) && row.every(other =>
      Math.abs(other.x - x) >= AXIS_SPACING && (x >= aim || other.x < x || other.remaining >= event.remaining)));
  return places.length ? places.reduce((a, b) => Math.abs(b - aim) < Math.abs(a - aim) ? b : a) : null;
}

function axisItem(event: UpcomingEvent, x: number, last?: AxisItem): AxisItem {
  const { remaining } = event;
  const lift = Math.min(last?.lift ?? 1, remaining < 1 ? LANDED_LIFT + (1 - LANDED_LIFT) * Math.sqrt(remaining) : 1);
  return { ...event, x, lift, foot: Math.min(last?.foot ?? Infinity, axisAim(remaining)) };
}

/**
 * Places the icons. Those already `drawn` keep their order and only move toward the shield, however
 * the packets correct their ends. A new one takes a free place. What does not fit is counted.
 */
export function layoutAxis(events: readonly UpcomingEvent[], maxVisible: number, drawn: readonly AxisItem[] = NO_ITEMS) {
  const near = events.filter(event => event.remaining <= AXIS_LIMIT_SEC)
    .sort((a, b) => a.remaining - b.remaining || (a.id < b.id ? -1 : 1));
  // Under a tight limit the harmful ones stay, as in the list.
  const shown = [...near].sort((a, b) => Number(b.harmful) - Number(a.harmful)).slice(0, maxVisible);
  const items: AxisItem[] = [];
  for (const harmful of [false, true]) {
    const row: AxisItem[] = [], added: UpcomingEvent[] = [], known: Array<{ event: UpcomingEvent; last: AxisItem }> = [];
    for (const event of shown) {
      if (event.harmful !== harmful) continue;
      const last = drawn.find(item => item.id === event.id && item.run === event.run);
      if (last) known.push({ event, last });
      else added.push(event);
    }
    let nearest = -Infinity;
    for (const { event, last } of known.sort((a, b) => a.last.x - b.last.x)) {
      const x = Math.max(nearest, Math.min(last.x, axisAim(event.remaining)));
      row.push(axisItem(event, x, last));
      nearest = x + AXIS_SPACING;
    }
    for (const event of added) {
      const x = freePlace(event, row);
      if (x !== null) row.push(axisItem(event, x));
    }
    items.push(...row.sort((a, b) => a.x - b.x));
  }
  const onAxis = new Set(items.map(item => item.id));
  // The shout's own cell counts down while it has no place here.
  const hidden = events.filter(event => !onAxis.has(event.id) && event.id !== VOICE_EVENT.id);
  const hiddenHarmful = hidden.filter(event => event.harmful).length;
  return { items, hiddenHarmful, hiddenHelpful: hidden.length - hiddenHarmful };
}

function flakesAt(state: ShieldState, now: number): Flake[] {
  return state.falling.flatMap(({ piece, startsAt }) => {
    const progress = (now - startsAt) / FALL_MS;
    return progress > 0 && progress < 1 ? [{ piece, kind: 'falling' as const, away: progress, opacity: 1 - progress * progress }] : [];
  });
}

/** The picture at `now`. `drawn` is the axis in the picture before it. */
export function shieldFrame(state: ShieldState, now: number, drawn?: readonly AxisItem[]): ShieldFrame {
  const { sample } = state;
  const rise = state.rise && now < state.rise.startedAt + RISE_MS ? riseAt(state.rise, now) : null;
  const flakes = [...flakesAt(state, now), ...rise?.flakes ?? []];
  const voice = state.voice && !state.voice.over && state.voice.endsAt > now ? state.voice : null;
  const voiceLeft = voice ? (voice.endsAt - now) / 1000 : 0;
  const effects = sample.showAxis ? [...state.events.values()].map(event => ({ ...event, remaining: Math.max(0, (endOf(event) - now) / 1000) })) : [];
  const { items, hiddenHelpful, hiddenHarmful } = layoutAxis(
    voice && sample.showAxis ? [...effects, { ...VOICE_EVENT, run: voice.run, remaining: voiceLeft }] : effects, sample.maxVisible, drawn);
  const next = items.length || !effects.length ? null : effects.reduce((a, b) => b.remaining < a.remaining ? b : a);
  const arrivals = sample.showAxis ? state.arrivals.flatMap(({ startedAt, ...arrival }) => {
    const progress = (now - startedAt) / ARRIVAL_MS;
    return progress < 1 ? [{ ...arrival, progress: clamp(progress) }] : [];
  }) : [];
  const voiceBack = state.arrivals.filter(({ id }) => id === VOICE_EVENT.id).pop();
  const glow = voiceBack ? (now - voiceBack.startedAt - GLOW_FROM_MS) / GLOW_MS : -1;
  return {
    solid: rise?.solid ?? sample.health ?? 1,
    flakes: flakes.length ? flakes : NO_FLAKES,
    flash: rise?.flash ?? 0,
    magicka: sample.magicka, stamina: sample.stamina, healthText: sample.healthText,
    axis: items.length ? items : NO_ITEMS,
    hiddenHelpful, hiddenHarmful,
    later: next && { event: next, remaining: next.remaining, others: effects.length - 1 },
    arrivals: arrivals.length ? arrivals : NO_ARRIVALS,
    voice: voice ? { run: voice.run, remaining: voiceLeft, recovered: 1 - clamp(voiceLeft / voice.totalSec) } : READY,
    voiceGlow: glow >= 0 && glow < 1 ? 1 - glow : 0,
  };
}

/** Labels show whole seconds, rounded up. */
const isSameItem = (a: AxisItem, b: AxisItem) => a.id === b.id && a.run === b.run && a.x === b.x && a.foot === b.foot && a.lift === b.lift
  && Math.ceil(a.remaining) === Math.ceil(b.remaining) && a.color === b.color && a.icon === b.icon && a.packIcon === b.packIcon && a.harmful === b.harmful;

/** The next picture with every part that looks the same taken over from the last one, so that only what changed is drawn again. */
export function keepDrawn(last: ShieldFrame, next: ShieldFrame): ShieldFrame {
  const known = new Map(last.axis.map(item => [item.id, item]));
  const items = next.axis.map(item => {
    const drawn = known.get(item.id);
    return drawn && isSameItem(drawn, item) ? drawn : item;
  });
  const axis = items.length === last.axis.length && items.every((item, i) => item === last.axis[i]) ? last.axis : items;
  const later = last.later && next.later && last.later.event.id === next.later.event.id && last.later.others === next.later.others
    && Math.ceil(last.later.remaining) === Math.ceil(next.later.remaining) ? last.later : next.later;
  return { ...next, axis, later };
}

const isCreeping = (before: number, after: number) =>
  after === before || (after < 1 && after > before - SPEND_STEP && after < before + RISE_STEP);

/** Whether two pictures differ only by motion, which may wait, and not by news. */
export function isSameScene(a: ShieldFrame, b: ShieldFrame): boolean {
  return a.healthText === b.healthText && isCreeping(a.magicka, b.magicka) && isCreeping(a.stamina, b.stamina)
    && a.flakes.length > 0 === b.flakes.length > 0
    && a.hiddenHelpful === b.hiddenHelpful && a.hiddenHarmful === b.hiddenHarmful && a.later?.event.id === b.later?.event.id
    && a.arrivals.length === b.arrivals.length && a.voice.run === b.voice.run && a.axis.length === b.axis.length
    && a.axis.every((item, i) => item.id === b.axis[i].id && item.run === b.axis[i].run);
}

/** Milliseconds from the picture `drawn` until it is out of date, or null when it still shows the vitals there are. */
export function vitalsDue({ sample }: ShieldState, drawn: ShieldFrame): number | null {
  const same = drawn.magicka === sample.magicka && drawn.stamina === sample.stamina && drawn.solid === (sample.health ?? 1);
  return same ? null : CREEP_MS;
}

/** Milliseconds until something on the shield has moved enough for a new picture, or null when nothing is moving. */
export function nextShieldFrame(state: ShieldState, now: number): number | null {
  const animating = (state.rise && now < state.rise.startedAt + RISE_MS)
    || state.falling.some(({ startsAt }) => now < startsAt + FALL_MS)
    || state.arrivals.some(({ id, startedAt }) => now < startedAt + arrivalMs(id));
  if (animating) return FRAME_MS;
  const ends = [...state.events.values()].map(endOf);
  if (state.voice && !state.voice.over) ends.push(state.voice.endsAt);
  if (!ends.length) return null;
  const nearest = (Math.min(...ends) - now) / 1000;
  // Past the limit only a minutes-and-seconds label counts down.
  if (nearest > AXIS_LIMIT_SEC) return Math.min(SLOWEST_MS, (nearest - AXIS_LIMIT_SEC) * 1000 + 1);
  return Math.max(FRAME_MS, Math.min(SLOWEST_MS, AXIS_STEP * 1000 / axisSpeed(nearest)));
}
