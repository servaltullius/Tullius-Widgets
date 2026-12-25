import { AILMENTS, type Ailment, type Ailments } from './shieldAilment';
import { AXIS_CLASP, AXIS_END, AXIS_LIMIT_SEC, AXIS_ROWS, AXIS_SPACING, axisSpeed, axisX, HEALTH_PIECES } from './shieldGeometry';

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
export type UpcomingEvent = AxisEvent & Run & { remaining: number };

export interface ShieldSample {
  /** 0–1 in steps worth drawing, or null while the rim does not show resources. */
  health: number | null;
  /** The same as it was reported, to tell how much was gained at once. */
  healthExact: number | null;
  magicka: number;
  stamina: number;
  /** The number in the middle, which is drawn at once whenever it changes. */
  healthText: number | null;
  ailments: Ailments;
  /** What is left of a pool in points, or null while it is whole or no matter. */
  magickaText: number | null;
  staminaText: number | null;
  events: readonly TimedAxisEvent[];
  /** Seconds until the shout is back; null without a shout or outside the HUD. */
  voiceSec: number | null;
  showAxis: boolean;
  /** Which effects the player wants listed. One that is gone after a change was hidden and did not end. */
  filter: string;
  maxVisible: number;
}

interface Arrival { id: string; harmful: boolean; color: string; startedAt: number }
/** Health gained at once, as shares of the rim. */
interface Healing { from: number; to: number; startedAt: number }
/** `goneAt` is when it was first missing from the packets, or null while it lasts. */
interface Ailing { kind: Ailment; goneAt: number | null }
interface VoiceState extends Run { reportedSec: number; endsAt: number; totalSec: number; over: boolean }

export interface ShieldState {
  sample: ShieldSample;
  falling: ReadonlyArray<{ piece: number; startsAt: number }>;
  healing: Healing | null;
  events: ReadonlyMap<string, TimedAxisEvent & Run>;
  /** Events that already reached the shield but are still in the plugin's packets, with their end. */
  arrived: ReadonlyMap<string, number>;
  arrivals: readonly Arrival[];
  voice: VoiceState | null;
  /** When the shout came back, or null while it is cooling or was never used. */
  voiceBackAt: number | null;
  /** The ailments shown, in the order of AILMENTS. */
  ailing: readonly Ailing[];
}

/** A piece of iron that broke off: `away` 0 is in place, 1 far from the rim. */
export interface Flake { piece: number; away: number; opacity: number }
export interface AxisItem extends UpcomingEvent {
  /** Where the icon is, and where its time is on the bar. */
  x: number;
  foot: number;
  /** The row it hangs in, an index of AXIS_ROWS. An icon stays in its row. */
  row: number;
  /** How far it hangs from the bar. In the first row it falls to LANDED_LIFT as the clasp pulls it in during the last second. */
  lift: number;
}

export interface ShieldFrame {
  /** Share of the health rim covered by fixed iron. */
  solid: number;
  flakes: readonly Flake[];
  /** Brief light over the iron a potion or a spell just brought back. */
  flash: { from: number; to: number; strength: number } | null;
  magicka: number;
  stamina: number;
  healthText: number | null;
  magickaText: number | null;
  staminaText: number | null;
  axis: readonly AxisItem[];
  /** Past the end of the axis, one of either kind at most: the first of those without a place on it. */
  waiting: readonly UpcomingEvent[];
  hiddenHelpful: number;
  hiddenHarmful: number;
  /** With nothing near enough for the axis: the next long effect to end, and how many follow it. */
  later: { event: AxisEvent; remaining: number; others: number } | null;
  arrivals: ReadonlyArray<{ id: string; harmful: boolean; color: string; progress: number }>;
  voice: Run & { remaining: number; recovered: number };
  voiceGlow: number;
  ailments: Ailments;
  /** 1 while any of them lasts, then falling to 0. */
  ailmentStrength: number;
}

const FALL_MS = 750;
const HEAL_MS = 500;
const ARRIVAL_MS = 900;
const GLOW_MS = 1150;
/** Hits of fire come with gaps between them. An ailment gone for less than this has not ended. */
const AILMENT_HOLD_MS = 600;
const AILMENT_FADE_MS = 300;
/** More health than this gained at once is worth a light; slower healing just grows the iron. */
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
const LANDED_LIFT = 14;
/** A new icon takes the far row once it would stand this much closer to its time there. */
const FAR_ROW_GAIN = 8;

const NO_FLAKES: readonly Flake[] = [];
const NO_ITEMS: readonly AxisItem[] = [];
const NO_EVENTS: readonly UpcomingEvent[] = [];
const NO_ARRIVALS: ShieldFrame['arrivals'] = [];
const READY = { run: -1, remaining: 0, recovered: 1 };
const snap = (x: number) => Math.round(x / AXIS_STEP) * AXIS_STEP;
const clamp = (value: number) => Math.max(0, Math.min(1, value));
/** The latest possible end: as packets narrow it down an icon only ever moves toward the shield. */
const endOf = (event: TimedAxisEvent) => event.latest;
const ranOut = (event: TimedAxisEvent, now: number) => now >= event.earliest - EARLY_MS && now <= event.latest + END_TOLERANCE_MS;
const voiceRanOut = (voice: VoiceState, now: number) => !voice.over && Math.abs(voice.endsAt - now) <= END_TOLERANCE_MS;
const arrivalOf = ({ id, harmful, color }: AxisEvent, now: number): Arrival => ({ id, harmful, color, startedAt: now });

export function initialShieldState(sample: ShieldSample, now: number): ShieldState {
  const empty: ShieldState = { sample: { ...sample, health: null }, falling: [], healing: null, events: new Map(), arrived: new Map(), arrivals: [], voice: null, voiceBackAt: null, ailing: [] };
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

function advanceHealth(state: ShieldState, { health, healthExact }: ShieldSample, now: number): Pick<ShieldState, 'falling' | 'healing'> {
  const { health: before, healthExact: exactBefore } = state.sample;
  if (before === null || exactBefore === null || health === null || healthExact === null) return { falling: [], healing: null };
  const falling = state.falling.filter(({ startsAt }) => now < startsAt + FALL_MS);
  if (health < before) {
    const lost = Array.from({ length: HEALTH_PIECES }, (_, piece) => piece)
      .filter(piece => { const middle = (piece + 0.5) / HEALTH_PIECES; return health < middle && middle <= before; })
      .map(piece => ({ piece, startsAt: now + (HEALTH_PIECES - 1 - piece) % 4 * 50 }));
    return { falling: [...falling.filter(({ piece }) => !lost.some(l => l.piece === piece)), ...lost], healing: null };
  }
  return { falling, healing: healthExact - exactBefore > RISE_STEP ? { from: before, to: health, startedAt: now } : state.healing };
}

const heldUntil = ({ goneAt }: Ailing) => goneAt === null ? Infinity : goneAt + AILMENT_HOLD_MS;
/** When the last ailment is over and the rim starts to fade: never while one lasts, long ago without any. */
const rimHeldUntil = (ailing: readonly Ailing[]) => Math.max(...ailing.map(heldUntil));

/** One that is over leaves its place to the others at once. The last one fades. */
function advanceAilments(ailing: readonly Ailing[], suffered: Ailments, now: number): readonly Ailing[] {
  const known = AILMENTS.flatMap((kind): Ailing[] => {
    const last = ailing.find(one => one.kind === kind);
    if (suffered.includes(kind)) return [last?.goneAt === null ? last : { kind, goneAt: null }];
    return last ? [last.goneAt === null ? { kind, goneAt: now } : last] : [];
  });
  const end = rimHeldUntil(known);
  const next = now < end + AILMENT_FADE_MS ? known.filter(one => heldUntil(one) > now || heldUntil(one) === end) : [];
  return next.length === ailing.length && next.every((one, i) => one === ailing[i]) ? ailing : next;
}

export function advanceShield(state: ShieldState, sample: ShieldSample, now: number): ShieldState {
  const { showAxis } = sample;
  const events = new Map<string, TimedAxisEvent & Run>();
  const arrived = new Map([...state.arrived].filter(([, end]) => now < end + END_TOLERANCE_MS));
  for (const next of sample.events) {
    const end = state.arrived.get(next.id);
    // Slow time may hold the last second for a while: the end moves on with it.
    if (end !== undefined && next.earliest <= end + RENEWED_MS) arrived.set(next.id, Math.max(end, next.earliest));
    else {
      arrived.delete(next.id);
      events.set(next.id, narrow(state.events.get(next.id), next, now));
    }
  }
  const arrivals = state.arrivals.filter(({ startedAt }) => showAxis && now < startedAt + ARRIVAL_MS);
  if (showAxis === state.sample.showAxis && sample.filter === state.sample.filter) {
    for (const [id, event] of state.events) {
      if (!events.has(id) && !arrived.has(id) && ranOut(event, now)) arrivals.push(arrivalOf(event, now));
    }
  }
  const voice = advanceVoice(state.voice, sample.voiceSec, now);
  const isBack = state.voice !== null && !voice && sample.voiceSec !== null && voiceRanOut(state.voice, now);
  const voiceBackAt = isBack ? now : sample.voiceSec === null || (voice && !voice.over) ? null : state.voiceBackAt;
  return settleShield({ sample, ...advanceHealth(state, sample, now), events, arrived, arrivals, voice, voiceBackAt, ailing: state.ailing }, now);
}

/** Ends what has run its course without waiting for another packet. */
export function settleShield(state: ShieldState, now: number): ShieldState {
  const over = [...state.events.values()].filter(event => now >= event.latest + LATE_PACKET_MS);
  const voiceOver = state.voice !== null && !state.voice.over && now >= state.voice.endsAt + LATE_PACKET_MS;
  const ailing = advanceAilments(state.ailing, state.sample.ailments, now);
  if (!over.length && !voiceOver && ailing === state.ailing) return state;
  const events = new Map(state.events), arrived = new Map(state.arrived), arrivals = [...state.arrivals];
  for (const event of over) {
    events.delete(event.id);
    arrived.set(event.id, event.latest);
    if (ranOut(event, now)) arrivals.push(arrivalOf(event, now));
  }
  // The reported value stays known, so a repeated packet does not start the shout over.
  const voice = voiceOver && state.voice ? { ...state.voice, over: true } : state.voice;
  const voiceBackAt = voiceOver && state.voice && voiceRanOut(state.voice, now) ? now : state.voiceBackAt;
  return { ...state, events, arrived, arrivals, voice, voiceBackAt, ailing };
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
function freePlace(event: UpcomingEvent, items: readonly AxisItem[]): { row: number; x: number } | null {
  const aim = axisAim(event.remaining);
  const cost = ({ row, x }: { row: number; x: number }) => Math.abs(x - aim) + row * FAR_ROW_GAIN;
  const places = AXIS_ROWS.flatMap((_, row) => {
    const others = items.filter(item => item.row === row);
    return [aim, ...others.flatMap(({ x }) => [x + AXIS_SPACING, x - AXIS_SPACING])].filter(x =>
      x <= AXIS_END && x >= Math.max(LANDING_X, aim - AXIS_SPACING) && others.every(other =>
        Math.abs(other.x - x) >= AXIS_SPACING && (x >= aim || other.x < x || other.remaining >= event.remaining))).map(x => ({ row, x }));
  });
  return places.length ? places.reduce((a, b) => cost(b) < cost(a) ? b : a) : null;
}

/**
 * Without a free place those that end sooner step toward the shield, so that the new icon still
 * gets onto the bar. Null where one would stand more than two icons ahead of its time.
 */
function makeRoom(event: UpcomingEvent, items: readonly AxisItem[]): AxisItem[] | null {
  const rooms = AXIS_ROWS.flatMap((_, row) => {
    const others = items.filter(item => item.row === row).sort((a, b) => b.x - a.x);
    const sooner = others.findIndex(other => other.remaining <= event.remaining), split = sooner < 0 ? others.length : sooner;
    const placed: AxisItem[] = [];
    let limit = split ? others[split - 1].x - AXIS_SPACING : AXIS_END, shift = 0;
    for (const item of [axisItem(event, { row, x: axisAim(event.remaining) }), ...others.slice(split)]) {
      const x = Math.min(item.x, limit);
      if (x < Math.max(LANDING_X, axisAim(item.remaining) - 2 * AXIS_SPACING)) return [];
      placed.push({ ...item, x });
      shift += item.x - x;
      limit = x - AXIS_SPACING;
    }
    return [{ shift, items: [...items.filter(item => item.row !== row), ...others.slice(0, split), ...placed] }];
  });
  return rooms.length ? rooms.reduce((a, b) => b.shift < a.shift ? b : a).items : null;
}

function axisItem(event: UpcomingEvent, { row, x }: { row: number; x: number }, last?: AxisItem): AxisItem {
  const { remaining } = event, hanging = AXIS_ROWS[row];
  // From the far row it would fall through the icons of the near one.
  const landing = row === 0 && remaining < 1 ? LANDED_LIFT + (hanging - LANDED_LIFT) * Math.sqrt(remaining) : hanging;
  return { ...event, row, x, lift: Math.min(last?.lift ?? Infinity, landing), foot: Math.min(last?.foot ?? Infinity, axisAim(remaining)) };
}

const bySoonest = (a: UpcomingEvent, b: UpcomingEvent) => a.remaining - b.remaining || (a.id < b.id ? -1 : 1);

const drawnAs = (event: UpcomingEvent, drawn: readonly AxisItem[]) => drawn.find(item => item.id === event.id && item.run === event.run);

/**
 * One side of the bar, at most `room` icons of `events`, soonest first. Those already `drawn` keep
 * their row and their order in it and only move toward the shield, however the packets correct their
 * ends. A new one takes a free place. The first harmful one longer than the bar waits past its end.
 */
function layoutSide(events: readonly UpcomingEvent[], room: number, drawn: readonly AxisItem[]): { items: AxisItem[]; waiting: UpcomingEvent[] } {
  // Those that get no place leave theirs under the limit to the ones after them.
  for (let candidates = room; ; candidates++) {
    const chosen = events.slice(0, candidates);
    let items: AxisItem[] = [];
    const known = chosen.flatMap(event => { const last = drawnAs(event, drawn); return last ? [{ event, last }] : []; });
    const nearest = AXIS_ROWS.map(() => -Infinity);
    for (const { event, last } of known.sort((a, b) => a.last.x - b.last.x)) {
      const x = Math.max(nearest[last.row], Math.min(last.x, axisAim(event.remaining)));
      items.push(axisItem(event, { row: last.row, x }, last));
      nearest[last.row] = x + AXIS_SPACING;
    }
    for (const event of chosen) {
      if (items.length >= room || event.remaining > AXIS_LIMIT_SEC || drawnAs(event, drawn)) continue;
      const place = freePlace(event, items);
      items = place ? [...items, axisItem(event, place)] : makeRoom(event, items) ?? items;
    }
    const waiting = items.length < room ? chosen.filter(event => event.remaining > AXIS_LIMIT_SEC && !items.some(item => item.id === event.id)).slice(0, 1) : [];
    if (candidates >= events.length || items.length + waiting.length >= room) return { items: items.sort((a, b) => a.x - b.x || a.row - b.row), waiting };
  }
}

/** Places the icons and counts the rest. Long effects of the player's own are only counted: they are no news. */
export function layoutAxis(events: readonly UpcomingEvent[], maxVisible: number, drawn: readonly AxisItem[] = NO_ITEMS) {
  // An icon stays on the axis even if slow time puts its end a moment past the last minute again.
  const side = (harmful: boolean) => events.filter(event => event.harmful === harmful
    && (harmful || event.remaining <= AXIS_LIMIT_SEC || drawnAs(event, drawn))).sort(bySoonest);
  // Under a tight limit the harmful ones stay, as in the list.
  const below = layoutSide(side(true), maxVisible, drawn);
  const above = layoutSide(side(false), maxVisible - below.items.length - below.waiting.length, drawn);
  const items = [...above.items, ...below.items], waiting = [...above.waiting, ...below.waiting];
  const shown = new Set([...items, ...waiting].map(({ id }) => id));
  const count = (harmful: boolean) => events.filter(event => event.harmful === harmful && !shown.has(event.id)).length;
  return { items, waiting, hiddenHarmful: count(true), hiddenHelpful: count(false) };
}

function flakesAt(state: ShieldState, now: number): Flake[] {
  return state.falling.flatMap(({ piece, startsAt }) => {
    const progress = (now - startsAt) / FALL_MS;
    return progress > 0 && progress < 1 ? [{ piece, away: progress, opacity: 1 - progress * progress }] : [];
  });
}

/** The picture at `now`. `drawn` is the axis in the picture before it. */
export function shieldFrame(state: ShieldState, now: number, drawn?: readonly AxisItem[]): ShieldFrame {
  const { sample } = state;
  const flakes = flakesAt(state, now), { healing } = state;
  const light = healing ? 1 - (now - healing.startedAt) / HEAL_MS : 0;
  const voice = state.voice && !state.voice.over && state.voice.endsAt > now ? state.voice : null;
  const voiceLeft = voice ? (voice.endsAt - now) / 1000 : 0;
  const effects = sample.showAxis ? [...state.events.values()].map(event => ({ ...event, remaining: Math.max(0, (endOf(event) - now) / 1000) })) : [];
  const { items, waiting, hiddenHelpful, hiddenHarmful } = layoutAxis(effects, sample.maxVisible, drawn);
  // A harmful effect is never left to the count, not even without the axis.
  const next = items.length ? null : waiting.find(event => event.harmful) ?? [...effects].sort(bySoonest)[0] ?? null;
  const arrivals = sample.showAxis ? state.arrivals.flatMap(({ startedAt, ...arrival }) => {
    const progress = (now - startedAt) / ARRIVAL_MS;
    return progress < 1 ? [{ ...arrival, progress: clamp(progress) }] : [];
  }) : [];
  const fading = clamp((now - rimHeldUntil(state.ailing)) / AILMENT_FADE_MS);
  const glow = state.voiceBackAt === null ? 1 : (now - state.voiceBackAt) / GLOW_MS;
  return {
    solid: sample.health ?? 1,
    flakes: flakes.length ? flakes : NO_FLAKES,
    flash: healing && light > 0 ? { from: healing.from, to: healing.to, strength: 0.7 * light } : null,
    magicka: sample.magicka, stamina: sample.stamina, healthText: sample.healthText, magickaText: sample.magickaText, staminaText: sample.staminaText,
    axis: items.length ? items : NO_ITEMS,
    waiting: items.length && waiting.length ? waiting : NO_EVENTS,
    hiddenHelpful, hiddenHarmful,
    later: next && { event: next, remaining: next.remaining, others: effects.length - 1 },
    arrivals: arrivals.length ? arrivals : NO_ARRIVALS,
    voice: voice ? { run: voice.run, remaining: voiceLeft, recovered: 1 - clamp(voiceLeft / voice.totalSec) } : READY,
    voiceGlow: Math.max(0, 1 - glow),
    ailments: fading < 1 ? state.ailing.map(({ kind }) => kind) : [],
    ailmentStrength: 1 - fading,
  };
}

/** Labels show whole seconds, rounded up. */
const isSameLabel = (a: UpcomingEvent, b: UpcomingEvent) => a.id === b.id && a.run === b.run && Math.ceil(a.remaining) === Math.ceil(b.remaining)
  && a.color === b.color && a.icon === b.icon && a.packIcon === b.packIcon && a.harmful === b.harmful;
const isSameItem = (a: AxisItem, b: AxisItem) => isSameLabel(a, b) && a.x === b.x && a.foot === b.foot && a.lift === b.lift && a.row === b.row;

const isSameAilments = (a: Ailments, b: Ailments) => a.length === b.length && a.every((kind, i) => kind === b[i]);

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
  const waiting = next.waiting.length === last.waiting.length && next.waiting.every((event, i) => isSameLabel(event, last.waiting[i])) ? last.waiting : next.waiting;
  const ailments = isSameAilments(last.ailments, next.ailments) ? last.ailments : next.ailments;
  return { ...next, axis, waiting, later, ailments };
}

const isCreeping = (before: number, after: number) =>
  after === before || (after < 1 && after > before - SPEND_STEP && after < before + RISE_STEP);

/** Whether two pictures differ only by motion, which may wait, and not by news. */
export function isSameScene(a: ShieldFrame, b: ShieldFrame): boolean {
  return a.healthText === b.healthText && isSameAilments(a.ailments, b.ailments) && isCreeping(a.magicka, b.magicka) && isCreeping(a.stamina, b.stamina)
    && a.flakes.length > 0 === b.flakes.length > 0
    && a.hiddenHelpful === b.hiddenHelpful && a.hiddenHarmful === b.hiddenHarmful && a.later?.event.id === b.later?.event.id
    && a.arrivals.length === b.arrivals.length && a.voice.run === b.voice.run && a.axis.length === b.axis.length
    && a.axis.every((item, i) => item.id === b.axis[i].id && item.run === b.axis[i].run)
    && a.waiting.length === b.waiting.length && a.waiting.every((event, i) => event.id === b.waiting[i].id && event.run === b.waiting[i].run);
}

/** Milliseconds from the picture `drawn` until it is out of date, or null when it still shows the vitals there are. */
export function vitalsDue({ sample }: ShieldState, drawn: ShieldFrame): number | null {
  const same = drawn.magicka === sample.magicka && drawn.stamina === sample.stamina && drawn.solid === (sample.health ?? 1)
    && drawn.magickaText === sample.magickaText && drawn.staminaText === sample.staminaText;
  return same ? null : CREEP_MS;
}

/** Milliseconds until something on the shield has moved enough for a new picture, or null when nothing is moving. */
export function nextShieldFrame(state: ShieldState, now: number): number | null {
  const fadesAt = rimHeldUntil(state.ailing);
  const animating = (state.healing && now < state.healing.startedAt + HEAL_MS)
    || state.falling.some(({ startsAt }) => now < startsAt + FALL_MS)
    || state.arrivals.some(({ startedAt }) => now < startedAt + ARRIVAL_MS)
    || (state.voiceBackAt !== null && now < state.voiceBackAt + GLOW_MS)
    || (now >= fadesAt && now < fadesAt + AILMENT_FADE_MS);
  if (animating) return FRAME_MS;
  const ends = Math.min(...state.ailing.map(heldUntil).filter(end => end > now)) - now;
  // The shout's cell counts whole seconds: the next picture is due as one is over.
  const counting = state.voice && !state.voice.over ? Math.min(SLOWEST_MS, Math.max(FRAME_MS, (state.voice.endsAt - now) % 1000 + 1)) : Infinity;
  const due = Math.min(ends, counting, state.events.size ? eventsDue(state, now) : Infinity);
  return due < Infinity ? due : null;
}

/** Milliseconds until the first effect to end has moved by one step. */
function eventsDue(state: ShieldState, now: number): number {
  const nearest = (Math.min(...[...state.events.values()].map(endOf)) - now) / 1000;
  // Past the limit only a minutes-and-seconds label counts down.
  if (nearest > AXIS_LIMIT_SEC) return Math.min(SLOWEST_MS, (nearest - AXIS_LIMIT_SEC) * 1000 + 1);
  return Math.max(FRAME_MS, Math.min(SLOWEST_MS, AXIS_STEP * 1000 / axisSpeed(nearest)));
}
