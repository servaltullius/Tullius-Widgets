import { useLayoutEffect, useState, useSyncExternalStore } from 'react';
import {
  advanceShield, initialShieldState, isSameScene, keepDrawn, nextShieldFrame, settleShield, shieldFrame, vitalsDue, type ShieldFrame, type ShieldSample,
} from '../../utils/shieldMotion';

/** Packets this close together, as in a fight, have to be kept clear of. */
const FAST_PACKETS_MS = 200;
/** Half way between two such packets. */
const CLEAR_MS = 50;

/**
 * Runs the shield's motion on its own clock, which stands still while nothing moves.
 *
 * In Prisma UI a packet's script and a picture both hold the game up, a picture by the same few
 * milliseconds however little changed. So news is drawn with the packet that brings it, and
 * motion is saved up for one picture between two packets, where the two do not add up.
 */
function createShieldClock(sample: ShieldSample) {
  let state = initialShieldState(sample, Date.now());
  let frame = shieldFrame(state, Date.now());
  let drawnAt = -Infinity, dueAt = -Infinity;
  let pushedAt = -Infinity, fast = false;
  let timer: number | undefined;
  let running = false;
  const listeners = new Set<() => void>();

  function draw(next: ShieldFrame, now: number) {
    frame = keepDrawn(frame, next);
    drawnAt = now;
    dueAt = now + (nextShieldFrame(state, now) ?? Infinity);
    for (const listener of listeners) listener();
  }

  function wait(now: number) {
    window.clearTimeout(timer);
    if (running && dueAt < Infinity) timer = window.setTimeout(tick, Math.max(0, dueAt - now, fast ? pushedAt + CLEAR_MS - now : 0));
  }

  function tick() {
    const now = Date.now();
    state = settleShield(state, now);
    draw(shieldFrame(state, now, frame.axis), now);
    wait(now);
  }

  return {
    frame: () => frame,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    push(next: ShieldSample) {
      const now = Date.now();
      state = advanceShield(state, next, now);
      fast = now - pushedAt < FAST_PACKETS_MS;
      pushedAt = now;
      const picture = shieldFrame(state, now, frame.axis);
      if (!isSameScene(frame, picture)) draw(picture, now);
      // A new event may be nearer than what the current due time was set for.
      else dueAt = Math.min(dueAt, now + (nextShieldFrame(state, now) ?? Infinity), drawnAt + (vitalsDue(state, frame) ?? Infinity));
      wait(now);
    },
    run(value: boolean) {
      running = value;
      if (running) tick();
      else window.clearTimeout(timer);
    },
  };
}

export type ShieldClock = ReturnType<typeof createShieldClock>;

export function useShieldClock(sample: ShieldSample, running: boolean): ShieldClock {
  const [clock] = useState(() => createShieldClock(sample));
  useLayoutEffect(() => { clock.push(sample); }, [clock, sample]);
  useLayoutEffect(() => {
    clock.run(running);
    return () => clock.run(false);
  }, [clock, running]);
  return clock;
}

/** One part of the picture. The component is rendered again only when `read` returns something else. */
export function useShieldPart<T>(clock: ShieldClock, read: (frame: ShieldFrame) => T): T {
  return useSyncExternalStore(clock.subscribe, () => read(clock.frame()));
}
