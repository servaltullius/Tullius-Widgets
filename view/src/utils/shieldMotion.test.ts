import { describe, expect, it } from 'vitest';
import { AILMENTS } from './shieldAilment';
import { AXIS_END, AXIS_HANG, AXIS_ROWS, AXIS_SPACING, axisX, healthStep } from './shieldGeometry';
import { advanceShield, initialShieldState, isSameScene, keepDrawn, layoutAxis, nextShieldFrame, settleShield, shieldFrame, vitalsDue, type AxisItem, type ShieldFrame, type ShieldSample, type ShieldState, type TimedAxisEvent } from './shieldMotion';

/** Mulberry32: spreads out from the first value on, even for the small seeds used here. */
function randomizer(seed: number) {
  let state = seed;
  return () => {
    state = state + 0x6d2b79f5 | 0;
    let value = Math.imul(state ^ state >>> 15, 1 | state);
    value = value + Math.imul(value ^ value >>> 7, 61 | value) ^ value;
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}
const event = (id: string, now: number, remainingSec: number, harmful = false): TimedAxisEvent => {
  const whole = Math.ceil(remainingSec);
  return { id, icon: 'armor', packIcon: 'armor', harmful, color: '#fff', earliest: now + (whole - 1) * 1000, latest: now + whole * 1000 };
};
const sample = (extra: Partial<ShieldSample> = {}): ShieldSample => ({ health: 1, healthExact: extra.health === undefined ? 1 : extra.health, magicka: 1, stamina: 1, healthText: null, ailments: [], magickaText: null, staminaText: null, events: [], voiceSec: null, showAxis: true, filter: 'all', maxVisible: 6, ...extra });
const quiet = (state: ShieldState, now: number) => nextShieldFrame(state, now) === null;

describe('shield news', () => {
  const change = (before: Partial<ShieldSample>, after: Partial<ShieldSample>) => {
    const from = initialShieldState(sample(before), 0), drawn = shieldFrame(from, 0);
    const state = advanceShield(from, sample(after), 5000);
    return { waits: isSameScene(drawn, shieldFrame(state, 5000)), due: vitalsDue(state, drawn) };
  };
  it('lets a vital creep up, but not drop, jump or become whole', () => {
    for (const pool of ['magicka', 'stamina'] as const) {
      expect(change({ [pool]: 0.5 }, { [pool]: 0.52 })).toEqual({ waits: true, due: 250 });
      expect(change({ [pool]: 0.5 }, { [pool]: 0.48 }).waits).toBe(false);
      expect(change({ [pool]: 0.5 }, { [pool]: 0.6 }).waits).toBe(false);
      expect(change({ [pool]: 0.98 }, { [pool]: 1 }).waits).toBe(false);
      expect(change({ [pool]: 0.5 }, { [pool]: 0.5 })).toEqual({ waits: true, due: null });
    }
  });
  it('draws the plates together with the number in the middle', () => {
    expect(change({ health: 0.5, healthText: 50 }, { health: 0.504, healthText: 50 })).toEqual({ waits: true, due: 250 });
    expect(change({ health: 0.5, healthText: 50 }, { health: 0.51, healthText: 51 }).waits).toBe(false);
    expect(change({ health: null }, { health: null })).toEqual({ waits: true, due: null });
  });
});
describe('shield ailments', () => {
  /** What shows at each moment while packets come every 100 ms, `present` saying what each of them reports. */
  function watch(present: (now: number) => ShieldSample['ailments'], until: number) {
    let state = initialShieldState(sample({ ailments: present(0) }), 0);
    const seen: Array<{ now: number; ailments: ShieldFrame['ailments']; strength: number }> = [];
    for (let now = 0; now <= until; now += 100) {
      state = advanceShield(state, sample({ ailments: present(now) }), now);
      const { ailments, ailmentStrength: strength } = shieldFrame(state, now);
      seen.push({ now, ailments, strength });
    }
    return seen;
  }
  it('shows with the packet that brings it, and is news as it comes and goes', () => {
    const before = initialShieldState(sample(), 0), drawn = shieldFrame(before, 0);
    expect(drawn.ailments).toEqual([]);
    const hit = advanceShield(before, sample({ ailments: ['frost'] }), 100), picture = shieldFrame(hit, 100);
    expect(picture).toMatchObject({ ailments: ['frost'], ailmentStrength: 1 });
    expect([isSameScene(drawn, picture), isSameScene(picture, drawn)]).toEqual([false, false]);
    const both = shieldFrame(advanceShield(hit, sample({ ailments: ['fire', 'frost'] }), 200), 200);
    expect(both).toMatchObject({ ailments: ['fire', 'frost'], ailmentStrength: 1 });
    expect([isSameScene(both, picture), isSameScene(picture, both)]).toEqual([false, false]);
    // They stand still while they last: nothing to draw until the packets change.
    expect(quiet(hit, 100)).toBe(true);
    expect(quiet(hit, 60000)).toBe(true);
    const later = shieldFrame(advanceShield(hit, sample({ ailments: ['frost'] }), 200), 200);
    expect(keepDrawn(picture, later).ailments).toBe(picture.ailments);
  });
  it('does not flicker between two hits, and fades out in a few pictures at the end', () => {
    for (const { now, ailments, strength } of watch(now => now < 3000 && now % 600 < 200 ? ['fire'] : [], 4000)) {
      // The last packet with fire is at 2500, so the first without it is at 2600.
      if (now <= 3200) expect({ now, ailments, strength }).toEqual({ now, ailments: ['fire'], strength: 1 });
      else if (now < 3500) expect(strength).toBeCloseTo(1 - (now - 3200) / 300);
      else expect(ailments).toEqual([]);
    }
    const gone = advanceShield(initialShieldState(sample({ ailments: ['fire'] }), 0), sample(), 1000);
    expect([1000, 1590, 1600, 1890, 1900].map(now => nextShieldFrame(gone, now))).toEqual([600, 10, 100, 100, null]);
  });
  it('shows all there are, and lets each one go in its own time', () => {
    // Hits of fire over a poison that lasts. The first packet after the last hit is at 1000.
    const seen = watch(now => now < 1000 && now % 400 < 200 ? ['fire', 'poison'] : ['poison'], 3000);
    for (const { now, ailments, strength } of seen) {
      expect({ now, ailments, strength }).toEqual({ now, ailments: now < 1600 ? ['fire', 'poison'] : ['poison'], strength: 1 });
    }
    // Packets come slower out of a fight. The place is free again without waiting for the next of them.
    let state = advanceShield(initialShieldState(sample({ ailments: AILMENTS }), 0), sample({ ailments: ['frost'] }), 100);
    for (let now = 110; now < 1200; now += 10) {
      if (now < 700) expect(nextShieldFrame(state, now)).toBe(700 - now);
      state = now === 690 ? advanceShield(state, sample({ ailments: ['frost'] }), now) : settleShield(state, now);
      expect({ now, ...shieldFrame(state, now) }).toMatchObject({ now, ailments: now < 700 ? AILMENTS : ['frost'], ailmentStrength: 1 });
    }
    expect(settleShield(state, 5000)).toBe(state);
    expect(quiet(state, 5000)).toBe(true);
  });
  it('fades only what is there at the end', () => {
    const together = watch(now => now < 500 ? ['fire', 'frost'] : [], 2000);
    expect(together.filter(({ strength }) => strength > 0 && strength < 1).map(({ now, ailments }) => [now, ailments])).toEqual([1200, 1300].map(now => [now, ['fire', 'frost']]));
    const apart = watch(now => now < 500 ? ['fire', 'frost'] : now < 800 ? ['frost'] : [], 2000);
    expect(apart.map(({ ailments }) => ailments.join(' '))).toEqual(
      Array.from({ length: 21 }, (_, i) => i < 11 ? 'fire frost' : i < 17 ? 'frost' : ''));
    expect(apart.filter(({ strength }) => strength === 1).pop()!.now).toBe(1400);
    // Another one that comes while the rim fades has it for itself, in full and at once.
    const back = watch(now => now < 500 ? ['fire'] : now < 1200 ? [] : ['frost'], 2000);
    expect(back.slice(11, 13)).toEqual([{ now: 1100, ailments: ['fire'], strength: 1 }, { now: 1200, ailments: ['frost'], strength: 1 }]);
  });
});
describe('shield health pieces', () => {
  it('drops exactly the pieces a hit takes and shows the new health at once', () => {
    let state = initialShieldState(sample(), 0);
    expect(quiet(state, 0)).toBe(true);
    state = advanceShield(state, sample({ health: 0.5 }), 1000);
    expect(shieldFrame(state, 1000).solid).toBe(0.5);
    expect(state.falling.map(f => f.piece)).toEqual([8, 9, 10, 11, 12, 13, 14, 15]);
    expect(shieldFrame(state, 1300).flakes.length).toBeGreaterThan(0);
    expect(shieldFrame(state, 1901).flakes).toHaveLength(0);
    expect(quiet(state, 1901)).toBe(true);
  });
  it('has the iron back at once for a potion, under a short light, and grows quietly for slow healing', () => {
    let state = initialShieldState(sample({ health: 0.2 }), 0);
    state = advanceShield(state, sample({ health: 0.85 }), 0);
    expect(shieldFrame(state, 0)).toMatchObject({ solid: 0.85, flakes: [], flash: { from: 0.2, to: 0.85 } });
    expect(quiet(state, 499)).toBe(false);
    expect(shieldFrame(state, 500).flash).toBeNull();
    expect(quiet(state, 500)).toBe(true);
    state = advanceShield(state, sample({ health: 0.87 }), 900);
    expect(shieldFrame(state, 900)).toMatchObject({ solid: 0.87, flakes: [], flash: null });
    expect(quiet(state, 900)).toBe(true);
  });
  it('judges a gain by the reported health, not by the steps the rim is drawn in', () => {
    const lit = (before: number, after: number) => {
      const at = (healthExact: number) => sample({ health: healthStep(healthExact), healthExact });
      return shieldFrame(advanceShield(initialShieldState(at(before), 0), at(after), 0), 0).flash !== null;
    };
    expect([lit(0.4, 0.461), lit(0.17, 0.2299), lit(0.941, 1)]).toEqual([true, false, false]);
    for (let seed = 1; seed <= 300; seed++) {
      const random = randomizer(seed), before = random(), after = before + random() * (1 - before);
      if (Math.abs(after - before - 0.06) > 1e-9) expect(lit(before, after), `${before} to ${after}`).toBe(after - before > 0.06);
    }
  });
  it('puts the light of a potion out when a hit lands under it', () => {
    let state = initialShieldState(sample({ health: 0.2 }), 0);
    state = advanceShield(state, sample({ health: 0.9 }), 0);
    state = advanceShield(state, sample({ health: 0.4 }), 200);
    expect(shieldFrame(state, 201)).toMatchObject({ solid: 0.4, flash: null });
    expect(shieldFrame(state, 201).flakes.length).toBeGreaterThan(0);
  });
  it('never shows any other health than the reported one, whatever happens', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const random = randomizer(seed);
      let state = initialShieldState(sample({ health: random() }), 0), now = 0, health = 0;
      for (let i = 0; i < 30; i++) {
        now += 20 + random() * 600;
        health = random() < 0.2 ? 1 : random();
        state = advanceShield(state, sample({ health }), now);
        const { solid, flash } = shieldFrame(state, now);
        expect(solid).toBe(health);
        if (flash) expect(flash.to).toBeLessThanOrEqual(health);
      }
      expect(shieldFrame(state, now + 1000)).toMatchObject({ solid: health, flakes: [], flash: null });
    }
  });
  it('neither falls nor flies when the rim stops showing resources', () => {
    const state = advanceShield(initialShieldState(sample({ health: 0.3 }), 0), sample({ health: null }), 100);
    expect(shieldFrame(state, 100)).toMatchObject({ solid: 1, flakes: [] });
    expect(advanceShield(state, sample({ health: 0.3 }), 200).falling).toHaveLength(0);
  });
});

describe('shield time axis', () => {
  it('moves an icon only toward the shield, within a second of the truth, and lands it once', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const random = randomizer(seed);
      const end = 2000 + random() * 50000;
      let now = 0, state = initialShieldState(sample({ events: [event('a', 0, end / 1000)] }), 0);
      let last = Infinity, landings = 0, wasLanding = false, backward = 0, early = 0, late = 0;
      const look = () => {
        const frame = shieldFrame(state, now);
        const item = frame.axis.find(i => i.id === 'a');
        if (item) {
          const error = item.remaining * 1000 - Math.max(0, end - now);
          backward = Math.max(backward, item.remaining - last);
          early = Math.min(early, error);
          late = Math.max(late, error);
          last = item.remaining;
        }
        const landing = frame.arrivals.length > 0;
        if (landing && !wasLanding) landings++;
        wasLanding = landing;
      };
      while (now < end + 3000) {
        const packet = now + 80 + random() * 450;
        for (; now < packet; now += 37) { state = settleShield(state, now); look(); }
        const left = (end - now) / 1000;
        state = advanceShield(state, sample({ events: left > 0.1 ? [event('a', now, left)] : [] }), now);
        look();
      }
      expect(landings, `seed ${seed}`).toBe(1);
      expect(backward).toBeLessThanOrEqual(1e-6);
      expect(early).toBeGreaterThanOrEqual(-1e-6);
      expect(late).toBeLessThanOrEqual(1000);
      expect(quiet(state, now)).toBe(true);
    }
  });
  /** Coins are 26px wide. */
  function touching(frame: ShieldFrame) {
    const spots = frame.axis.map(({ id, x, lift, harmful }) => ({ id, x, y: lift * (harmful ? 1 : -1) }));
    return spots.flatMap((a, i) => spots.slice(i + 1).filter(b => Math.hypot(a.x - b.x, a.y - b.y) < 26).map(b => a.id + ' ' + b.id));
  }
  it('never lets icons touch or go back, and lights up once for exactly what ran out, whatever happens', () => {
    // Collected and compared once: a million calls of expect take most of a minute.
    const problems: string[] = [];
    const seen = { landed: 0, dispelled: 0, hidden: 0, renewed: 0, slowed: 0, held: 0, crowded: 0 };
    for (let seed = 1; seed <= 100; seed++) {
      const random = randomizer(seed);
      // Slow Time and the like: the effects run at a fraction of the clock.
      const speed = random() < 0.3 ? 0.3 + random() * 0.7 : 1;
      let now = 0, next = 0, filter = 'all', state = initialShieldState(sample(), 0), frame = shieldFrame(state, 0);
      const world = new Map<string, { end: number; harmful: boolean }>();
      const lit = new Set<string>(), due = new Set<string>();
      const look = () => {
        const before = new Map(frame.axis.map(item => [item.id, item]));
        const drawn: ShieldFrame = shieldFrame(state, now, frame.axis);
        const check = (fine: boolean, what: string) => { if (!fine) problems.push(`seed ${seed} at ${Math.round(now)}: ${what}`); };
        check(!touching(drawn).length, 'icons touch: ' + touching(drawn));
        for (const item of drawn.axis) {
          const last = before.get(item.id);
          check(item.x <= AXIS_END, item.id + ' is past the end');
          if (!last || last.run !== item.run) continue;
          check(item.x <= last.x && item.foot <= last.foot && item.lift <= last.lift && item.row === last.row, item.id + ' goes back');
          if (item.remaining > last.remaining) seen.held++;
        }
        for (const { id, run } of drawn.waiting) check(before.get(id)?.run !== run, id + ' leaves the axis to wait again');
        if (drawn.hiddenHelpful + drawn.hiddenHarmful) seen.crowded++;
        for (const { id, startedAt } of state.arrivals) {
          const light = id + '@' + startedAt;
          if (lit.has(light)) continue;
          lit.add(light);
          // While the game runs slow, the last known end can come a moment before the real one.
          const early = (world.get(id)?.end ?? Infinity) - now < 1000;
          if (early) world.delete(id);
          check(early || due.delete(id), id + ' lights up without having run out');
        }
        frame = drawn;
      };
      while (now < 40000) {
        const packet = now + 80 + random() * 450;
        for (; now < packet; now += 50) { state = settleShield(state, now); look(); }
        for (const [id, effect] of world) {
          effect.end += (1 - speed) * (now - (packet - 300));
          const left = effect.end - now;
          if (left <= 0) { world.delete(id); if (filter === 'all' || effect.harmful) due.add(id); }
          else if (left > 2500 && random() < 0.01) { world.delete(id); seen.dispelled++; }
          else if (left > 4000 && random() < 0.01) { effect.end = now + left + 3000 + random() * 20000; seen.renewed++; }
        }
        if (now < 25000 && random() < 0.25) {
          // A potion with several effects ends them all at once.
          const end = now + 1000 + random() * (random() < 0.5 ? 8000 : 62000), harmful = random() < 0.4;
          for (let i = random() < 0.3 ? 3 : 1; i > 0; i--) world.set('e' + next++, { end, harmful: i === 3 ? !harmful : harmful });
        }
        if (random() < 0.03) { filter = filter === 'all' ? 'debuffs' : 'all'; due.clear(); seen.hidden++; }
        if (speed < 1) seen.slowed++;
        const events = [...world].filter(([, effect]) => filter === 'all' || effect.harmful).map(([id, effect]) => event(id, now, (effect.end - now) / 1000, effect.harmful));
        state = advanceShield(state, sample({ events, filter }), now);
        look();
      }
      if (due.size) problems.push(`seed ${seed}: ${[...due]} ran out in the dark`);
      seen.landed += lit.size;
    }
    expect(problems.slice(0, 5)).toEqual([]);
    expect(Math.min(...Object.values(seen)), JSON.stringify(seen)).toBeGreaterThan(50);
  });
  it('keeps the drawn order when a packet tells two ends apart', () => {
    let state = initialShieldState(sample({ events: ['a', 'b', 'c'].map(id => event(id, 0, 12)) }), 0);
    const first = shieldFrame(state, 0);
    state = advanceShield(state, sample({ events: [event('a', 100, 12), event('b', 100, 12), event('c', 100, 11)] }), 100);
    const places = (axis: readonly AxisItem[]) => axis.map(item => [item.id, item.row, item.x]);
    expect(places(first.axis)).toEqual([['a', 0, 294], ['b', 1, 294], ['c', 0, 322]]);
    expect(places(shieldFrame(state, 100, first.axis).axis)).toEqual([['a', 0, 292], ['b', 1, 292], ['c', 0, 320]]);
  });
  it('holds an icon whose end slips a little, and moves it back when it was renewed', () => {
    const start = initialShieldState(sample({ events: [event('a', 0, 5)] }), 0);
    const before = shieldFrame(start, 1000);
    const after = (seconds: number) => shieldFrame(advanceShield(start, sample({ events: [event('a', 1010, seconds)] }), 1010), 1010, before.axis).axis[0];
    expect(after(5)).toMatchObject({ x: before.axis[0].x, foot: before.axis[0].foot, remaining: 5 });
    expect(after(20).x).toBeGreaterThan(before.axis[0].x + 40);
  });
  it('does not take an effect hidden by a setting for one that ran out', () => {
    const events = (now: number) => [event('a', now, 1 - now / 1000)];
    let state = advanceShield(initialShieldState(sample({ events: events(0) }), 0), sample({ filter: 'debuffs' }), 100);
    expect(state.arrivals).toHaveLength(0);
    state = advanceShield(state, sample({ events: events(200) }), 200);
    state = advanceShield(state, sample(), 1000);
    expect(state.arrivals).toHaveLength(1);
    // The light of the first run is out of sight with the axis, and so is its timer.
    state = advanceShield(state, sample({ showAxis: false }), 1100);
    expect(quiet(state, 1100)).toBe(true);
    const axisOff = advanceShield(initialShieldState(sample({ events: events(0) }), 0), sample({ showAxis: false }), 900);
    expect(quiet(axisOff, 900)).toBe(true);
  });
  it('lands an effect once even if hiding it comes between its end and the packet that drops it', () => {
    const late = (now: number) => sample({ events: [event('a', now, 0.1)] });
    let state = settleShield(initialShieldState(sample({ events: [event('a', 0, 2)] }), 0), 2401);
    state = advanceShield(state, sample({ filter: 'debuffs' }), 2450);
    state = advanceShield(state, late(2500), 2500);
    expect(settleShield(advanceShield(state, sample(), 2600), 4000).arrivals).toHaveLength(1);
  });
  it('lands an effect without waiting for a packet, and only once if a late one still lists it', () => {
    let state = settleShield(initialShieldState(sample({ events: [event('a', 0, 2)] }), 0), 2401);
    expect(shieldFrame(state, 2401)).toMatchObject({ axis: [], arrivals: [{ id: 'a' }] });
    state = advanceShield(state, sample({ events: [event('a', 2500, 0.2)] }), 2500);
    expect(shieldFrame(state, 2500).axis).toHaveLength(0);
    state = advanceShield(state, sample(), 2900);
    expect(state.arrivals).toHaveLength(1);
    expect(quiet(settleShield(state, 5000), 5000)).toBe(true);
  });
  it('lands an effect once while slow time holds its last second', () => {
    for (const interval of [500, 1000]) {
      let state = initialShieldState(sample({ events: [event('a', 0, 1)] }), 0), landings = 0;
      const seen = new Set<number>();
      const look = () => { for (const { startedAt } of state.arrivals) if (!seen.has(startedAt)) { seen.add(startedAt); landings++; } };
      for (let now = 50; now <= 6000; now += 50) {
        state = settleShield(state, now); look();
        if (now % interval === 0) { state = advanceShield(state, sample({ events: now < 4000 ? [event('a', now, 1)] : [] }), now); look(); }
      }
      expect(landings, `a packet every ${interval} ms`).toBe(1);
      // Once it is really over, the same effect used again is a new one.
      expect(shieldFrame(advanceShield(state, sample({ events: [event('a', 6000, 9)] }), 6000), 6000).axis).toHaveLength(1);
    }
  });
  it('tells a dispelled effect from one that ran out', () => {
    const state = initialShieldState(sample({ events: [event('a', 0, 20)] }), 0);
    expect(shieldFrame(advanceShield(state, sample(), 5000), 5000).arrivals).toHaveLength(0);
    expect(shieldFrame(advanceShield(state, sample(), 19800), 19800).arrivals).toHaveLength(1);
  });
  it('starts over when an effect is renewed', () => {
    let state = initialShieldState(sample({ events: [event('a', 0, 10)] }), 0);
    state = advanceShield(state, sample({ events: [event('a', 8000, 10)] }), 8000);
    expect(shieldFrame(state, 8000).axis[0].remaining).toBe(10);
    expect(shieldFrame(state, 8000).arrivals).toHaveLength(0);
  });
  it('follows the shout from its last changed value and lights up when it is back', () => {
    let state = initialShieldState(sample({ voiceSec: 20 }), 0);
    // A partial packet repeats the old value and must not push the end back.
    state = advanceShield(state, sample({ voiceSec: 20 }), 5000);
    expect(shieldFrame(state, 5000)).toMatchObject({ voice: { remaining: 15, recovered: 0.25 } });
    // The next picture is due as the number changes, with or without an effect on its way.
    expect(nextShieldFrame(state, 5600)).toBe(401);
    expect(nextShieldFrame(advanceShield(state, sample({ voiceSec: 20, events: [event('a', 5000, 50)] }), 5600), 5600)).toBe(401);
    state = advanceShield(state, sample({ voiceSec: 0 }), 20050);
    expect(shieldFrame(state, 20050)).toMatchObject({ voiceGlow: 1, voice: { remaining: 0, recovered: 1 } });
    expect(shieldFrame(state, 21200).voiceGlow).toBe(0);
    expect(quiet(advanceShield(state, sample({ voiceSec: 0 }), 21200), 21200)).toBe(true);
  });
  it('shows a shout and its return at once, and never on the axis', () => {
    for (const showAxis of [true, false]) {
      const ready = initialShieldState(sample({ showAxis, voiceSec: 0 }), 0), drawn = shieldFrame(ready, 0);
      const used = advanceShield(ready, sample({ showAxis, voiceSec: 3 }), 1000), cooling = shieldFrame(used, 1000, drawn.axis);
      expect(cooling).toMatchObject({ axis: [], later: null, hiddenHelpful: 0, voice: { remaining: 3 } });
      expect(isSameScene(drawn, cooling)).toBe(false);
      expect(isSameScene(cooling, shieldFrame(advanceShield(used, sample({ showAxis, voiceSec: 2.9 }), 1100), 1100, cooling.axis))).toBe(true);
      const back = advanceShield(used, sample({ showAxis, voiceSec: 0 }), 4000);
      expect(isSameScene(cooling, shieldFrame(back, 4000, cooling.axis))).toBe(false);
      expect(shieldFrame(back, 4000)).toMatchObject({ voiceGlow: 1, arrivals: [] });
    }
  });
  it('counts a shout as used again only when its cooldown grows', () => {
    let state = initialShieldState(sample({ voiceSec: 10 }), 0);
    // The game stood still for a moment: the cooldown goes on from where it was.
    state = advanceShield(state, sample({ voiceSec: 9.9 }), 900);
    expect(shieldFrame(state, 900).voice).toMatchObject({ run: 0, remaining: 9.9 });
    expect(shieldFrame(state, 900).voice.recovered).toBeCloseTo(0.01);
    state = advanceShield(state, sample({ voiceSec: 20 }), 1000);
    expect(shieldFrame(state, 1000).voice).toMatchObject({ run: 1000, remaining: 20, recovered: 0 });
  });
  it('does not celebrate a shout that was only unequipped', () => {
    const state = initialShieldState(sample({ voiceSec: 1 }), 0);
    expect(shieldFrame(advanceShield(state, sample({ voiceSec: null }), 500), 500).voiceGlow).toBe(0);
  });
  it('stops with the glow of a shout when its cell is hidden', () => {
    const back = advanceShield(initialShieldState(sample({ voiceSec: 1 }), 0), sample({ voiceSec: 0 }), 1000);
    expect(quiet(back, 1100)).toBe(false);
    expect(quiet(advanceShield(back, sample({ voiceSec: null }), 1100), 1100)).toBe(true);
  });
  it('brings a shout back once even if the last packet keeps repeating', () => {
    let state = settleShield(initialShieldState(sample({ voiceSec: 2 }), 0), 2401);
    expect(shieldFrame(state, 2401).voiceGlow).toBe(1);
    state = advanceShield(state, sample({ voiceSec: 2 }), 2500);
    expect(shieldFrame(state, 2500)).toMatchObject({ axis: [], voice: { remaining: 0, recovered: 1 } });
    state = advanceShield(state, sample({ voiceSec: 0 }), 2600);
    expect(shieldFrame(state, 2600).voiceGlow).toBeLessThan(0.9);
  });
  it('keeps new icons apart, near their time and on the bar, lets only what is longer than the bar wait past it and counts the others', () => {
    let crowded = 0;
    for (let seed = 1; seed <= 500; seed++) {
      const random = randomizer(seed);
      const events = Array.from({ length: Math.floor(random() * 14) }, (_, i) => ({ ...event('e' + i, 0, 1), run: 0, remaining: random() < 0.2 ? 60 + random() * 4000 : random() * 60, harmful: random() < 0.4 }));
      const maximum = 1 + Math.floor(random() * 10);
      const { items, waiting, hiddenHelpful, hiddenHarmful } = layoutAxis(events, maximum);
      const placed = new Set([...items, ...waiting].map(i => i.id));
      if (items.length > 4 && hiddenHelpful + hiddenHarmful > 0) crowded++;
      expect(placed.size).toBe(items.length + waiting.length);
      expect(placed.size).toBeLessThanOrEqual(maximum);
      expect(hiddenHarmful).toBe(events.filter(e => e.harmful && !placed.has(e.id)).length);
      expect(placed.size + hiddenHelpful + hiddenHarmful).toBe(events.length);
      // Something harmful is never left to the count alone, and a long effect of the player's own always is.
      if (hiddenHarmful) expect([...items, ...waiting].some(i => i.harmful)).toBe(true);
      expect(waiting.every(i => i.harmful && i.remaining > 60)).toBe(true);
      // The limit hides nothing while it is not reached: only a lack of room on the bar does.
      if (placed.size < maximum) {
        const free = layoutAxis(events, events.length + 1);
        expect([...free.items, ...free.waiting].map(i => i.id)).toEqual([...placed]);
      }
      for (const harmful of [true, false]) {
        const first = waiting.filter(i => i.harmful === harmful);
        expect(first.length).toBeLessThanOrEqual(1);
        if (first.length && maximum >= events.length) expect(events.filter(e => e.harmful === harmful && !placed.has(e.id) && e.remaining > 60).every(e => e.remaining >= first[0].remaining)).toBe(true);
      }
      for (const harmful of [true, false]) {
        for (const level of AXIS_ROWS.keys()) for (const [i, row] of [items.filter(i => i.harmful === harmful && i.row === level)].flatMap(row => row.map((_, i) => [i, row] as const))) {
          expect(row[i].x).toBeLessThanOrEqual(AXIS_END);
          if (i) expect(row[i].x - row[i - 1].x).toBeGreaterThanOrEqual(AXIS_SPACING);
          // Ahead of its time by two icons at most, and never in front of one that ends sooner.
          expect(row[i].x).toBeGreaterThanOrEqual((row[i].remaining < 1 ? 0 : axisX(row[i].remaining)) - 2 * AXIS_SPACING - 1);
          if (row[i].x < row[i].foot) expect(row.slice(i + 1).every(later => later.remaining >= row[i].remaining)).toBe(true);
        }
      }
    }
    expect(crowded).toBeGreaterThan(50);
  });
  it('uses the far row for what has no room in the near one, and lets few crowd ahead of their time', () => {
    const at = (id: string, remaining: number) => ({ ...event(id, 0, 1), run: 0, remaining });
    const places = (axis: readonly AxisItem[]) => axis.map(item => [item.id, item.row, item.x]);
    const drawn = layoutAxis([at('a', 12)], 6).items;
    expect(places(layoutAxis([at('a', 12), at('b', 10)], 6, drawn).items)).toEqual([['b', 1, 280], ['a', 0, 294]]);
    // A step aside too small to matter is better than the far row.
    expect(places(layoutAxis([at('a', 12), at('b', 8.5)], 6, drawn).items)).toEqual([['b', 0, 266], ['a', 0, 294]]);
    expect(places(layoutAxis([at('a', 57), at('b', 60)], 6, layoutAxis([at('a', 57)], 6).items).items)).toEqual([['a', 0, 430], ['b', 1, AXIS_END]]);
    const { items, waiting, hiddenHelpful } = layoutAxis(['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(id => at(id, 60)), 9);
    expect(places(items).map(([, row, x]) => [row, x])).toEqual([2, 1, 0].flatMap(ahead => AXIS_ROWS.map((_, row) => [row, AXIS_END - ahead * AXIS_SPACING])));
    expect(waiting).toEqual([]);
    expect(hiddenHelpful).toBe(1);
  });
  it('gives every effect of the last minute a place on the bar, cast one after another', () => {
    for (const [gap, count] of [[0, 6], [0.5, 5], [1, 5], [2, 4], [3, 4]]) {
      let drawn: readonly AxisItem[] = [];
      for (let now = 0; now < 60 + gap * count; now += 0.1) {
        const events = Array.from({ length: count }, (_, i) => ({ ...event('e' + i, 0, 1, true), run: 0, remaining: gap * i + 60 - now }))
          .filter(({ remaining }) => remaining > 0 && remaining <= 60);
        const { items, waiting, hiddenHarmful } = layoutAxis(events, 6, drawn), when = `${count} effects ${gap} s apart, at ${now.toFixed(1)}`;
        expect([items.length, waiting.length, hiddenHarmful], when).toEqual([events.length, 0, 0]);
        for (const item of items) {
          const last = drawn.find(({ id }) => id === item.id);
          if (last) expect(item.x <= last.x && item.row === last.row, when).toBe(true);
        }
        drawn = items;
      }
    }
  });
  it('hangs any two effects of one side at their own time, down to their last second', () => {
    let farthest = 0, missing = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const random = randomizer(seed), first = 1 + random() * 59;
      // The second one often ends close to the first, and often comes later.
      const ends = [first, random() < 0.5 ? Math.min(60, first + random() * 3) : 1 + random() * 59], later = random() < 0.5 ? random() * 3 : 0;
      let drawn: readonly AxisItem[] = [];
      for (let now = 0; now < Math.max(...ends); now += 0.1) {
        const events = ends.flatMap((end, i) => i && now < later || end <= now ? [] : [{ ...event('e' + i, 0, 1, true), run: 0, remaining: end - now }]);
        drawn = layoutAxis(events, 6, drawn).items;
        missing += events.length - drawn.length;
        for (const { x, foot } of drawn) farthest = Math.max(farthest, Math.abs(x - foot));
      }
    }
    expect(missing).toBe(0);
    expect(farthest).toBeLessThanOrEqual(AXIS_HANG);
  });
  it('counts only what is shown against the limit', () => {
    const at = (id: string, remaining: number, harmful = false) => ({ ...event(id, 0, 1, harmful), run: 0, remaining });
    const mine = [5, 10, 15, 25].map(remaining => at('mine' + remaining, remaining)), bad = [56, 57, 60, 90].map(remaining => at('bad' + remaining, remaining, true));
    expect(layoutAxis([...mine, ...bad], 7)).toMatchObject({ waiting: [{ id: 'bad90' }], hiddenHelpful: 1, hiddenHarmful: 0 });
    // The seventh gets no place on the bar, and leaves its share to the one that waits.
    const same = Array.from({ length: 7 }, (_, i) => at('same' + i, 60, true));
    const { items, waiting, hiddenHarmful } = layoutAxis([...same, at('bad90', 90, true)], 7);
    expect([items.length, waiting.map(i => i.id), hiddenHarmful]).toEqual([6, ['bad90'], 1]);
  });
  it('leaves an icon on the axis when slow time puts its end past the last minute again', () => {
    let state = initialShieldState(sample({ events: [event('a', 0, 61, true), event('mine', 0, 30)] }), 0), frame = shieldFrame(state, 0);
    const places: number[] = [];
    for (let now = 100; now <= 4000; now += 100) {
      state = advanceShield(state, sample({ events: [event('a', now, 61, true), event('mine', now, 30)] }), now);
      frame = shieldFrame(state, now, frame.axis);
      const item = frame.axis.find(({ id }) => id === 'a');
      expect(Boolean(item) || !places.length, `on the axis at ${now}`).toBe(true);
      if (item) places.push(item.x);
    }
    expect(places.length).toBeGreaterThan(20);
    expect(places).toEqual([...places].sort((a, b) => b - a));
  });
  it('keeps harmful effects under a tight limit', () => {
    const events = [1, 2, 3, 40].map(remaining => ({ ...event('e' + remaining, 0, remaining, remaining === 40), run: 0, remaining }));
    expect(layoutAxis(events, 1).items.map(i => i.id)).toEqual(['e40']);
    const long = { ...event('long', 0, 90, true), run: 0, remaining: 90 };
    expect(layoutAxis([...events.slice(0, 3), long], 1)).toMatchObject({ items: [], waiting: [{ id: 'long' }], hiddenHelpful: 3, hiddenHarmful: 0 });
  });
  it('names a long harmful effect past the end, and moves it onto the axis in its last minute', () => {
    const state = initialShieldState(sample({ events: [event('mine', 0, 50), event('food', 0, 900), event('slow', 0, 89, true), event('weak', 0, 200, true)] }), 0);
    const far = shieldFrame(state, 0);
    expect(far).toMatchObject({ axis: [{ id: 'mine' }], waiting: [{ id: 'slow', remaining: 89 }], hiddenHelpful: 1, hiddenHarmful: 1, later: null });
    expect(keepDrawn(far, shieldFrame(state, 400, far.axis)).waiting).toBe(far.waiting);
    expect(keepDrawn(far, shieldFrame(state, 1400, far.axis)).waiting).not.toBe(far.waiting);
    const near = shieldFrame(state, 29500, far.axis);
    expect(near).toMatchObject({ axis: [{ id: 'mine' }, { id: 'slow' }], waiting: [{ id: 'weak' }], hiddenHarmful: 0 });
    expect(isSameScene(far, near)).toBe(false);
  });
  it('tells of a harmful effect first when nothing is near enough for the axis', () => {
    const state = initialShieldState(sample({ events: [event('food', 0, 90), event('slow', 0, 300, true), event('blessing', 0, 900)] }), 0);
    expect(shieldFrame(state, 0)).toMatchObject({ axis: [], waiting: [], later: { event: { id: 'slow' }, others: 2 } });
  });
  it('stops as soon as the light of an arrival is out, and waits only for the glow of the shout', () => {
    const effect = advanceShield(initialShieldState(sample({ events: [event('a', 0, 1)] }), 0), sample(), 1000);
    expect(quiet(effect, 1890)).toBe(false);
    expect(quiet(effect, 1900)).toBe(true);
    const shout = advanceShield(initialShieldState(sample({ voiceSec: 1 }), 0), sample({ voiceSec: 0 }), 1000);
    expect(quiet(shout, 2140)).toBe(false);
    expect(quiet(shout, 2150)).toBe(true);
  });
  it('moves icons in whole steps and draws again only what looks different', () => {
    const events = [event('soon', 0, 9), event('late', 0, 50), event('bad', 0, 30, true)];
    const state = initialShieldState(sample({ events, voiceSec: 20 }), 0);
    let last = shieldFrame(state, 0);
    const redrawn: Record<string, number> = {};
    for (let now = 100; now <= 7900; now += 100) {
      const next = shieldFrame(state, now, last.axis), kept = keepDrawn(last, next);
      expect(kept.axis.map(({ id, x, foot, lift, remaining }) => [id, x, foot, lift, Math.ceil(remaining)]))
        .toEqual(next.axis.map(({ id, x, foot, lift, remaining }) => [id, x, foot, lift, Math.ceil(remaining)]));
      for (const item of kept.axis) {
        expect([item.x % 2, item.foot % 2]).toEqual([0, 0]);
        if (!last.axis.includes(item)) redrawn[item.id] = (redrawn[item.id] ?? 0) + 1;
      }
      last = kept;
    }
    // Once a second for the number, and a few times more for the steps.
    expect(redrawn.late).toBeLessThan(20);
    expect(redrawn.bad).toBeLessThan(25);
    expect(redrawn.soon).toBeLessThan(60);
  });
  it('keeps the whole axis when nothing on it looks different', () => {
    const state = initialShieldState(sample({ events: [event('a', 0, 50)] }), 0);
    const first = shieldFrame(state, 100), second = shieldFrame(state, 200);
    expect(second.axis).not.toBe(first.axis);
    expect(keepDrawn(first, second).axis).toBe(first.axis);
    expect(keepDrawn(first, { ...second, axis: [] }).axis).toEqual([]);
    const long = initialShieldState(sample({ events: [event('a', 0, 754)] }), 0);
    const label = shieldFrame(long, 100);
    expect(keepDrawn(label, shieldFrame(long, 900)).later).toBe(label.later);
    expect(keepDrawn(label, shieldFrame(long, 1100)).later).not.toBe(label.later);
  });
  it('names the next long effect when nothing is near', () => {
    const state = initialShieldState(sample({ events: [event('b', 0, 7200), event('a', 0, 754)] }), 0);
    expect(shieldFrame(state, 0)).toMatchObject({ axis: [], later: { event: { id: 'a' }, remaining: 754, others: 1 } });
    expect(nextShieldFrame(state, 0)).toBe(500);
  });
});
