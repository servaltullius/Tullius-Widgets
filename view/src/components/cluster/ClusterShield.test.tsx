// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultSettings } from '../../data/defaultSettings';
import { mockStats } from '../../data/mockStats';
import { HudWidgetItems } from '../HudWidgetItems';

describe('shield cluster', () => {
  let host: HTMLDivElement, root: Root;
  let settings = structuredClone(defaultSettings), stats = structuredClone(mockStats);
  let paintings = 0, colors = new Set<unknown>();
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    paintings = 0; colors = new Set();
    vi.stubGlobal('Path2D', class {});
    // jsdom has no canvas; every painting starts by clearing it.
    const context = new Proxy({} as Record<string, unknown>, {
      get: (target, key: string) => key in target ? target[key] : key === 'canvas' ? {} : key === 'clearRect' ? () => { paintings++; } : () => ({ addColorStop: () => undefined }),
      set: (target, key: string, value) => { if (key === 'fillStyle') colors.add(value); target[key] = value; return true; },
    });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never);
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
    settings = structuredClone(defaultSettings);
    settings.cluster.shape = 'shield';
    settings.equipped.nameDisplay = 'never';
    settings.cluster.holdSeconds = 0;
    stats = structuredClone(mockStats);
    stats.timedEffects = [];
    stats.playerInfo.experience = 100;
  });
  afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  async function draw({ editing = false, opacity = 1, scale }: { editing?: boolean; opacity?: 0 | 1; scale?: number } = {}) {
    await act(async () => root.render(<HudWidgetItems shouldShow stats={{ ...stats }} settings={{ ...settings }} settingsOpen={editing} lang="ko"
      itemLayouts={scale ? { clusterMain: { visible: true, x: 40, y: 900, scale, locked: false, zIndex: 1 } } : {}} accentColor="#ffffff" visibility={{ opacity, itemMask: null, bypassShowWhen: null }} />));
  }
  const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
  const find = (selector: string) => host.querySelector(selector);
  const read = (selector: string) => find(selector)?.textContent?.trim();
  const rim = (name: 'solid' | 'flakes') => Number(find('.cluster-shield-rim')?.getAttribute('data-' + name));
  const fight = () => { stats.isInCombat = true; stats.weaponDrawn = true; };
  const effect = (index: number, remainingSec: number, isDebuff = false) => ({ ...mockStats.timedEffects[0], stableKey: 'e' + index, instanceId: index, snapshotAtMs: Date.now(), remainingSec, isDebuff });

  it('replaces the band only when chosen', async () => {
    await draw();
    expect(find('.cluster-shield')).toBeTruthy();
    expect(find('.cluster-band')).toBeNull();
    settings.cluster.shape = 'standard'; await draw();
    expect(find('.cluster-shield')).toBeNull();
    expect(find('.cluster-band')).toBeTruthy();
  });
  it('has a strip to blink for a pool that ran out, also at rest', async () => {
    stats.alertData.staminaPct = 0;
    await draw();
    expect(find('.cluster-shield-pool')).toBeNull();
    expect(find('[data-resource="stamina"] canvas')).toBeTruthy();
    expect(find('[data-resource="magicka"] canvas')).toBeTruthy();
    settings.cluster.shieldResources = false; await draw();
    expect(find('[data-resource]')).toBeNull();
  });
  /** Pictures in `ms`, with a packet about every 100 ms as in a fight. Each one costs the game the same. */
  async function countPictures(ms: number, change: (packet: number) => void) {
    const picture = () => host.innerHTML + paintings;
    let pictures = 0, withPacket = 0, last = picture(), nextPacket = 0, packets = 0;
    for (let now = 0; now < ms; now += 5) {
      const packet = now >= nextPacket;
      if (packet) { change(packets++); await draw(); nextPacket += packets % 3 ? 90 : 120; }
      else await advance(5);
      if (picture() !== last) { pictures++; if (packet) withPacket++; last = picture(); }
    }
    return { pictures, withPacket, packets };
  }
  it('draws about once per packet at most, however wild the fight', async () => {
    fight();
    settings.cluster.parts.gameTime = false;
    stats.timedEffects = [effect(1, 4, true), effect(2, 9), effect(3, 30)];
    await draw();
    const { pictures, packets } = await countPictures(5000, packet => {
      stats.alertData = { ...stats.alertData, healthPct: [90, 60, 30, 80][Math.floor(packet / 7) % 4], magickaPct: 90 - packet };
    });
    expect(pictures).toBeGreaterThan(packets * 0.6);
    expect(pictures).toBeLessThanOrEqual(packets * 1.1);
  });
  it('saves slow regeneration up for a few pictures a second, between packets', async () => {
    fight();
    settings.cluster.parts.gameTime = false;
    stats.alertData = { ...stats.alertData, healthPct: 100, magickaPct: 100, staminaPct: 20 };
    await draw(); await advance(2000);
    const regained = await countPictures(5000, packet => { stats.alertData = { ...stats.alertData, staminaPct: 20 + packet * 0.6 }; });
    expect(regained.pictures).toBeGreaterThan(14);
    expect(regained.pictures).toBeLessThanOrEqual(21);
    expect(regained.withPacket).toBe(0);
    // What is spent shows with the packet that says so.
    const spent = await countPictures(80, () => { stats.alertData = { ...stats.alertData, staminaPct: 30 }; });
    expect(spent).toMatchObject({ pictures: 1, withPacket: 1 });
  });
  it('draws a far effect a few times a second and nothing at all when nothing moves', async () => {
    fight();
    settings.cluster.parts.gameTime = false;
    await draw();
    await advance(3000);
    expect((await countPictures(3000, () => undefined)).pictures).toBe(0);
    stats.timedEffects = [effect(1, 40)];
    await draw();
    const { pictures } = await countPictures(5000, () => undefined);
    expect(pictures).toBeGreaterThan(5);
    expect(pictures).toBeLessThanOrEqual(11);
  });
  it('uses nothing that Prisma UI draws differently from a browser', async () => {
    // It ignores these opacities and lets a dash pattern run on into later strokes.
    fight();
    stats.equipped = { ...stats.equipped, voice: 'Shout', voiceCooldownSec: 3 };
    stats.timedEffects = [effect(1, 2, true), effect(2, 20)];
    await draw();
    stats.alertData = { ...stats.alertData, healthPct: 40, magickaPct: 30, staminaPct: 20 };
    await draw();
    for (let i = 0; i < 40; i++) {
      await advance(100);
      expect(host.querySelectorAll('.cluster-shield :is([stroke-opacity], [fill-opacity], [stroke-dasharray])')).toHaveLength(0);
    }
  });
  it('draws the theme pictures the band draws, in every cell', async () => {
    settings.general.iconTheme = 'dororong';
    stats.equipped = { ...stats.equipped, rightHandKind: 'sword', leftHandKind: 'shield', voice: 'Shout', potionKind: 'health', potionCount: 2 };
    const pictures = () => ['voice', 'leftHand', 'rightHand', 'potion'].map(slot => find(`[data-slot=${slot}] img`)?.getAttribute('src'));
    await draw();
    const shield = pictures();
    expect(shield.every(Boolean)).toBe(true);
    settings.cluster.shape = 'standard'; await draw();
    expect(shield).toEqual(pictures());
  });
  it('rests small and wordless, and grows with numbers for a fight', async () => {
    settings.cluster.parts.gameTime = false; // the clock has a timer of its own
    await draw();
    expect(find('.cluster-shield')?.getAttribute('data-resting')).toBe('true');
    expect(read('[data-slot=rightHand]')).toBe('');
    expect(read('[data-part=level]')).toContain('42');
    expect(vi.getTimerCount()).toBe(0);
    fight(); await draw();
    expect(find('.cluster-shield')?.getAttribute('data-resting')).toBe('false');
    expect(read('[data-slot=rightHand]')).toBe('45');
    expect(read('[data-slot=potion]')).toBe('×4');
    expect(find('[data-part=level]')).toBeNull();
  });
  it('writes the true health in the same draw as the packet, through a hit and a potion', async () => {
    fight(); await draw();
    expect(find('.cluster-shield-health')).toBeNull();
    for (const [health, text] of [[18, '18%'], [83, '83%'], [0.3, '1%'], [99.4, '99%']] as const) {
      stats.alertData.healthPct = health; await draw();
      expect(read('.cluster-shield-health')).toBe(text);
    }
    await advance(2000);
    expect(rim('flakes')).toBe(0);
    expect(rim('solid')).toBeCloseTo(0.994, 2);
    expect(rim('solid')).toBeLessThan(1);
    expect(vi.getTimerCount()).toBe(0);
    stats.alertData.healthPct = 100; await draw();
    expect(find('.cluster-shield-health')).toBeNull();
  });
  it('colours the plates by the true health at once, and paints only the parts that changed', async () => {
    fight();
    const set = async (vitals: Partial<typeof stats.alertData>) => {
      paintings = 0; colors = new Set();
      stats.alertData = { ...stats.alertData, ...vitals }; await draw();
      return { paintings, red: colors.has('#ff5b45'), steel: colors.has('#cbc3b3') };
    };
    await set({ healthPct: 100, magickaPct: 100, staminaPct: 100 });
    expect(await set({})).toMatchObject({ paintings: 0 });
    expect(await set({ magickaPct: 60 })).toMatchObject({ paintings: 1 });
    // The boss once, the loose pieces for the colour, the plates for that and again as pieces come off.
    expect(await set({ healthPct: 20 })).toEqual({ paintings: 4, red: true, steel: false });
    await advance(2000);
    // A potion fills the rim in the same draw as the number.
    expect(await set({ healthPct: 90 })).toMatchObject({ red: false, steel: true });
    expect(rim('solid')).toBeCloseTo(0.9, 2);
  });
  it('tells what is left of magicka and stamina in a fight, and only while some is missing', async () => {
    const numbers = () => [...host.querySelectorAll('.cluster-shield-pool')].map(e => [e.getAttribute('data-pool'), e.textContent]);
    const set = async (magicka: number, stamina: number) => {
      Object.assign(stats.playerInfo, { magicka, stamina });
      stats.alertData = { ...stats.alertData, magickaPct: magicka / 2, staminaPct: stamina / 2 };
      await draw(); await advance(300);
    };
    await set(35.4, 12); expect(numbers()).toEqual([]);
    fight(); await set(35.4, 12); expect(numbers()).toEqual([['magicka', '35'], ['stamina', '12']]);
    // Creeping up waits for the next picture; the number and the strip change in the same one.
    await set(36.2, 200); expect(numbers()).toEqual([['magicka', '36']]);
    settings.cluster.shieldResources = false; await draw(); await advance(300); expect(numbers()).toEqual([]);
  });
  it('never leaves out a long harmful effect, not while another lands and not in the settings', async () => {
    fight();
    const slow = effect(2, 90, true);
    stats.timedEffects = [effect(1, 1), slow]; await draw();
    expect(read('[data-event=e2]')).toBe('1:30');
    await advance(950);
    stats.timedEffects = [slow]; await draw();
    expect(find('.cluster-shield-axis')?.getAttribute('data-arrivals')).toBe('1');
    for (let i = 0; i < 10; i++) { expect(read('[data-part=effects]')).toMatch(/^1:/); await advance(150); }
    expect(find('.cluster-shield-axis')).toBeNull();
    await draw({ editing: true });
    expect(find('.cluster-shield-axis')).toBeTruthy();
    expect(read('[data-part=effects]')).toMatch(/^1:/);
  });
  it('has no number on the bar where an icon that reads another one can stand', async () => {
    fight();
    const at = (element: Element) => Number(/translate\((.+?)px/.exec((element as HTMLElement).style.transform)?.[1]);
    const misread = new Set<string>();
    let index = 0, icons = 0;
    // An icon is wider than a few seconds of the bar, so those that end close together push each other off their time.
    for (const gaps of [[0, 0], [1, 1], [2, 5], [5, 12]]) {
      for (let first = 1; first <= 45; first++) {
        stats.timedEffects = [first, first + gaps[0], first + gaps[0] + gaps[1]].map(seconds => effect(index++, seconds, true));
        await draw();
        for (const icon of host.querySelectorAll('.cluster-shield-event')) {
          icons++;
          for (const mark of host.querySelectorAll('.cluster-shield-tick')) {
            const [reads, says] = [icon, mark].map(element => element.textContent?.trim().replace('s', ''));
            if (reads !== says && Math.abs(at(icon) - at(mark)) < 13) misread.add(`${reads} at ${says}`);
          }
        }
      }
    }
    expect(icons).toBeGreaterThan(400);
    expect([...misread]).toEqual([]);
  });
  it('leaves the axis alone when only the rim changes', async () => {
    fight();
    stats.alertData = { ...stats.alertData, healthPct: 100, magickaPct: 100, staminaPct: 100 };
    stats.timedEffects = [effect(1, 40)];
    await draw();
    paintings = 0;
    stats.alertData = { ...stats.alertData, magickaPct: 60 }; await draw();
    expect(paintings).toBe(1);
  });
  it('shows fire, frost and poison around the rim, painted once and gone soon after they are', async () => {
    fight(); await draw(); await advance(2000);
    const shown = () => find('.cluster-shield-ailment')?.getAttribute('data-ailment') ?? null;
    const suffer = async (conditions: Partial<typeof stats.conditions>) => {
      paintings = 0; stats.conditions = { ...mockStats.conditions, ...conditions }; await draw();
      return [shown(), paintings];
    };
    expect(await suffer({ poisoned: true })).toEqual(['poison', 1]);
    expect(await suffer({ poisoned: true })).toEqual(['poison', 0]);
    expect(await suffer({ poisoned: true, chilled: true, burning: true })).toEqual(['fire frost poison', 1]);
    await advance(5000);
    expect([shown(), paintings]).toEqual(['fire frost poison', 1]);
    // Its neighbours fill the place of the one that is over, in one more painting.
    expect(await suffer({ chilled: true, burning: true })).toEqual(['fire frost poison', 0]);
    await advance(650); expect([shown(), paintings]).toEqual(['fire frost', 1]);
    expect(await suffer({ burning: true })).toEqual(['fire frost', 0]);
    await advance(650); expect([shown(), paintings]).toEqual(['fire', 1]);
    expect(await suffer({})).toEqual(['fire', 0]);
    await advance(550); expect([shown(), paintings]).toEqual(['fire', 0]);
    await advance(450); expect(shown()).toBeNull();
    expect(paintings).toBe(2);
    expect(vi.getTimerCount()).toBe(0);
  });
  it('grows for fire that has not hurt yet, and rests again afterwards', async () => {
    settings.cluster.parts.gameTime = false;
    await draw();
    const resting = () => find('.cluster-shield')?.getAttribute('data-resting');
    expect(resting()).toBe('true');
    stats.conditions = { ...stats.conditions, burning: true }; await draw();
    expect(resting()).toBe('false');
    stats.conditions = { ...stats.conditions, burning: false }; await draw(); await advance(1000);
    expect(resting()).toBe('true');
  });
  it('marks lasting trouble with badges, and says nothing about a vampire who has fed', async () => {
    const badges = () => [...host.querySelectorAll('.cluster-shield-badge')].map(e => [e.getAttribute('data-badge'), e.textContent.trim()]);
    const set = async (diseases: number, vampireStage: number, carryWeight = 100) => {
      stats.conditions = { ...stats.conditions, diseases, vampireStage };
      stats.playerInfo = { ...stats.playerInfo, carryWeight, maxCarryWeight: 300 };
      await draw(); return badges();
    };
    expect(await set(0, 0)).toEqual([]);
    expect(await set(0, 1)).toEqual([]);
    expect(await set(1, 2)).toEqual([['disease', ''], ['vampire', '2']]);
    expect(await set(3, 4, 301)).toEqual([['disease', '3'], ['vampire', '4'], ['encumbered', '']]);
    // They are no reason for the shield to grow.
    expect(find('.cluster-shield')?.getAttribute('data-resting')).toBe('true');
    settings.cluster.conditions = false;
    stats.conditions.burning = true;
    expect(await set(3, 4, 301)).toEqual([['encumbered', '']]);
    expect(find('.cluster-shield-ailment')).toBeNull();
  });
  describe('with afflictions', () => {
    const curse = { formId: 1, name: '스텐다르의 저주' }, hunger = { formId: 2, name: '굶주림' };
    const names = () => [...host.querySelectorAll('[data-row=news] .cluster-chip')].map(e => e.textContent.trim());
    const badge = () => read('[data-badge=affliction]');
    const suffer = async (...afflictions: typeof curse[]) => { stats.conditions = { ...stats.conditions, afflictions }; await draw(); };
    /** With a packet twice a second, as the plugin sends while the HUD is not behind a menu. */
    const watch = async (ms: number) => { for (let at = 0; at < ms; at += 500) { await advance(500); await draw(); } };
    it('names a new one for five seconds, and marks it until it is gone', async () => {
      await suffer();
      expect([names(), badge()]).toEqual([[], undefined]);
      await suffer(curse);
      expect([names(), badge()]).toEqual([['스텐다르의 저주'], '']);
      await watch(4500); expect(names()).toEqual(['스텐다르의 저주']);
      await watch(500); expect([names(), badge()]).toEqual([[], '']);
      // Only the new one is news.
      await suffer(curse, hunger);
      expect([names(), badge()]).toEqual([['굶주림'], '2']);
      await suffer();
      expect([names(), badge()]).toEqual([[], undefined]);
    });
    it('names those that a save brings along', async () => {
      await suffer(curse, hunger);
      expect(names()).toEqual(['스텐다르의 저주', '굶주림']);
    });
    it('does not repeat itself for one that comes and goes, but does after a minute', async () => {
      await suffer(curse); await watch(5000);
      await suffer(); await advance(5000); await suffer(curse);
      expect([names(), badge()]).toEqual([[], '']);
      await watch(65_000); expect(names()).toEqual([]);
      await suffer(); await advance(60_000); await suffer(curse);
      expect(names()).toEqual(['스텐다르의 저주']);
    });
    it('keeps the name for when the player can see it', async () => {
      stats.conditions = { ...stats.conditions, afflictions: [curse] };
      for (let i = 0; i < 20; i++) { await draw({ opacity: 0 }); await advance(500); }
      await draw(); expect(names()).toEqual(['스텐다르의 저주']);
      await watch(5000); expect(names()).toEqual([]);
    });
    it('keeps the name through a menu, which stops the packets', async () => {
      await suffer(curse); await advance(120_000);
      await draw(); expect(names()).toEqual(['스텐다르의 저주']);
      await watch(5000); expect(names()).toEqual([]);
    });
    it('does not repeat itself after the marks were off for a while', async () => {
      await suffer(curse); await watch(5000);
      settings.cluster.conditions = false; await watch(500); await advance(90_000); await draw();
      settings.cluster.conditions = true; await draw();
      expect([names(), badge()]).toEqual([[], '']);
    });
    it('names three at once and counts the others', async () => {
      await suffer(...[1, 2, 3, 4, 5].map(formId => ({ formId, name: '저주 ' + formId })));
      expect(names()).toEqual(['저주 1', '저주 2', '저주 3', '+2']);
      expect(badge()).toBe('5');
    });
    it('says nothing with the marks turned off', async () => {
      settings.cluster.conditions = false;
      await suffer(curse);
      expect([names(), badge()]).toEqual([[], undefined]);
    });
  });
  it('does not appear for a disease alone when all its parts are off', async () => {
    for (const part of Object.keys(settings.cluster.parts) as (keyof typeof settings.cluster.parts)[]) settings.cluster.parts[part] = false;
    settings.cluster.shieldResources = false;
    stats.conditions = { ...stats.conditions, diseases: 1 };
    await draw();
    expect(find('.cluster-shield')).toBeNull();
  });
  it('shows only the vitals when the free camera asks for that', async () => {
    settings.general.freeCameraDisplay = 'vitals';
    stats.freeCamera = true; stats.conditions = { burning: true, chilled: true, poisoned: true, diseases: 2, vampireStage: 4, afflictions: [{ formId: 1, name: '저주' }] };
    await draw();
    expect(find('.cluster-shield-rim')).toBeTruthy();
    expect(find('.cluster-shield-ailment, .cluster-shield-badge, [data-row=news]')).toBeNull();
  });
  it('does not show lost health as healing', async () => {
    fight();
    stats.timedEffects = [{ ...effect(1, 9, true), category: 'health', element: 'none' }, { ...effect(2, 20), category: 'health', element: 'none' }];
    await draw();
    const icon = (id: string) => find(`[data-event=${id}] svg`)?.innerHTML;
    expect(icon('e1')).toBeDefined();
    expect(icon('e1')).not.toBe(icon('e2'));
  });
  it('shows poison on the axis as poison, not as the health it takes', async () => {
    fight();
    stats.timedEffects = [{ ...effect(1, 9, true), category: 'health', element: 'poison' }, { ...effect(2, 20, true), category: 'health', element: 'none' }];
    await draw();
    const color = (id: string) => (find(`[data-event=${id}]`) as HTMLElement).style.color;
    const icon = (id: string) => find(`[data-event=${id}] svg`)?.innerHTML;
    expect(color('e1')).not.toBe(color('e2'));
    expect(icon('e1')).not.toBe(icon('e2'));
    const poison = icon('e1');
    // A poison that stops the player shows that instead.
    stats.timedEffects = [{ ...effect(3, 9, true), category: 'paralysis', element: 'poison' }];
    await draw();
    expect(icon('e3')).toBeDefined();
    expect(icon('e3')).not.toBe(poison);
  });
  it('leaves health to the game when the rim does not show resources', async () => {
    settings.cluster.shieldResources = false;
    fight(); stats.alertData.healthPct = 20; await draw();
    expect(find('.cluster-shield-health')).toBeNull();
    expect(rim('solid')).toBe(1);
  });
  it('puts timed effects on the axis, harmful ones below, and lands them', async () => {
    fight();
    stats.timedEffects = [effect(1, 9, true), effect(2, 31), effect(3, 7200)];
    stats.equipped.voiceCooldownSec = 21;
    await draw();
    expect([...host.querySelectorAll('[data-event]')].map(e => [e.getAttribute('data-event'), e.getAttribute('data-harmful'), e.textContent.trim()]))
      .toEqual([['e2', 'false', '31'], ['e1', 'true', '9']]);
    expect(read('[data-slot=voice]')).toBe('21s');
    expect(read('.cluster-shield-more')).toBe('+1');
    expect(find('.cluster-effects')).toBeNull();
    stats.timedEffects = [...stats.timedEffects, effect(4, 89, true)]; await draw();
    expect(read('[data-event=e4]')).toBe('1:29');
    stats.timedEffects = stats.timedEffects.slice(0, 3); await draw();
    await advance(8950);
    stats.timedEffects = [effect(2, 23), effect(3, 7191)]; await draw();
    expect(find('.cluster-shield-axis')?.getAttribute('data-arrivals')).toBe('1');
    expect(find('[data-event=e1]')).toBeNull();
    await advance(1000);
    expect(find('.cluster-shield-axis')?.getAttribute('data-arrivals')).toBe('0');
  });
  it('draws every canvas again, just as sharp, when the HUD changes size', async () => {
    fight(); stats.timedEffects = [effect(1, 9)];
    let scale = 1;
    vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLCanvasElement) {
      return { width: parseFloat(this.style.width) * scale } as DOMRect;
    });
    for (scale of [1, 2, 0.75]) {
      paintings = 0; await draw({ scale });
      const canvases = [...host.querySelectorAll('canvas')];
      expect(paintings).toBeGreaterThanOrEqual(canvases.length);
      expect(canvases.length).toBeGreaterThan(5);
      for (const canvas of canvases) expect(canvas.width).toBe(Math.ceil(parseFloat(canvas.style.width) * scale));
    }
  });
  it('keeps every icon in place while packets arrive and the axis moves', async () => {
    fight(); stats.timedEffects = [effect(1, 30), effect(2, 12, true)]; await draw();
    const icons = [...host.querySelectorAll('.cluster-shield .cluster-icon svg')];
    expect(icons.length).toBeGreaterThan(8);
    for (let i = 0; i < 5; i++) { stats.playerInfo.health--; stats.alertData.healthPct -= 5; await draw(); await advance(100); }
    expect(icons.every(icon => icon.isConnected)).toBe(true);
  });
  it('names a long effect beside the shield instead of showing an empty axis', async () => {
    stats.timedEffects = [effect(1, 754), effect(2, 7200)]; await draw();
    expect(find('.cluster-shield-axis')).toBeNull();
    expect(read('[data-part=effects]')).toBe('12:34 +1');
    expect(find('.cluster-shield')?.getAttribute('data-resting')).toBe('true');
  });
  it('keeps detached effects in their own list and counts the shout in its cell', async () => {
    settings.cluster.effectsPlacement = 'free';
    fight(); stats.timedEffects = [effect(1, 9, true)]; stats.equipped.voiceCooldownSec = 12; await draw();
    expect(find('.cluster-shield-axis')).toBeNull();
    expect(find('[data-widget-item-id=clusterEffects] .cluster-effects')).toBeTruthy();
    expect(read('[data-slot=voice]')).toContain('12s');
  });
  it('counts a shout in one place, its own cell, from the first second to the last', async () => {
    fight(); stats.timedEffects = [effect(1, 50)];
    for (const seconds of [90, 53, 20, 4, 1]) {
      // A cooldown cut short may wait for the next picture, half a second at most.
      stats.equipped.voiceCooldownSec = seconds; await draw(); await advance(500);
      expect(read('[data-slot=voice]')).toBe(`${seconds}s`);
      expect(find('[data-slot=voice] .cluster-icon')).toBeNull();
      expect(host.querySelectorAll('[data-event]')).toHaveLength(1);
    }
    stats.equipped.voiceCooldownSec = 0; await draw();
    expect(read('[data-slot=voice]')).toBe('');
    expect(find('[data-slot=voice] .cluster-icon')).toBeTruthy();
  });
  it('counts a shout from the very packet that brings it', async () => {
    settings.cluster.effectsPlacement = 'free';
    fight(); stats.equipped.voiceCooldownSec = 0; await draw();
    stats.equipped = { ...stats.equipped, voiceCooldownSec: 20 }; await draw();
    expect(read('[data-slot=voice]')).toContain('20s');
  });
  it('leaves no timer behind when effects are switched off in their last second', async () => {
    settings.cluster.parts.gameTime = false;
    fight(); stats.timedEffects = [effect(1, 1)]; await draw(); await advance(300);
    settings.cluster.parts = { ...settings.cluster.parts, effects: false }; await draw();
    expect(vi.getTimerCount()).toBe(0);
  });
  it('writes every changed number into a new element, because Prisma UI cuts off text that grows in place', async () => {
    fight();
    Object.assign(stats.equipped, { rightHand: 'Bow', leftHand: 'Bow', rightHandKind: 'bow', leftHandKind: 'bow', ammoCount: 99, rightHandPoisonCount: 9, potionCount: 9 });
    stats.offense.rightHandDamage = 99; stats.alertData.healthPct = 9; stats.timedEffects = [effect(1, 9)];
    const numbers = ['.cluster-shield-health', '[data-slot=potion] b', '.cluster-shield-ammo b', '[data-slot=rightHand] b', '[data-slot=rightHand] small', '[data-event=e1] b'];
    await draw();
    const before = numbers.map(find);
    expect(before.every(Boolean)).toBe(true);
    Object.assign(stats.equipped, { ammoCount: 100, rightHandPoisonCount: 10, potionCount: 10 });
    stats.offense.rightHandDamage = 100; stats.alertData.healthPct = 78; stats.timedEffects = [effect(1, 15)]; await draw();
    expect(numbers.map(read)).toEqual(['78%', '×10', '100', '100', '10', '15']);
    for (const [i, selector] of numbers.entries()) expect(find(selector), selector).not.toBe(before[i]);
  });
  it('shows every fact the standard slots show', async () => {
    fight();
    Object.assign(stats.equipped, { rightHand: 'Bow', leftHand: 'Bow', rightHandKind: 'bow', leftHandKind: 'bow', ammoCount: 5, rightHandPoisonCount: 2, rightHandChargePct: 12 });
    await draw();
    expect(read('.cluster-shield-ammo')).toBe('5');
    expect(read('[data-slot=rightHand] small')).toBe('2');
    expect(find('[data-slot=rightHand] .cluster-charge i')?.getAttribute('style')).toContain('--c-warn');
    expect(host.querySelectorAll('[data-slot=voice] [data-unlocked=true]')).toHaveLength(2);
    stats.equipped.ammoCount = null; await draw();
    expect(find('.cluster-shield-ammo[data-danger=true]')?.textContent).toBe('—');
    Object.assign(stats.equipped, { rightHand: 'Staff', leftHand: '', rightHandKind: 'staff', leftHandKind: 'empty' });
    stats.offense.rightHandDamage = 0; await draw();
    expect(read('[data-slot=rightHand] b')).toBe('12%');
    expect(find('[data-slot=leftHand]')?.getAttribute('data-empty')).toBe('true');
  });
  it('marks too much weight and a waiting level, unless those parts are off', async () => {
    Object.assign(stats.playerInfo, { carryWeight: 301, maxCarryWeight: 300, experience: 90000 }); await draw();
    expect(find('[data-badge=encumbered]')).toBeTruthy();
    expect(read('[data-part=level]')).toContain('레벨업');
    Object.assign(settings.cluster.parts, { carryWeight: false, level: false }); await draw();
    expect(find('[data-badge=encumbered]')).toBeNull();
    expect(find('[data-part=level]')).toBeNull();
  });
  it('honours the free camera and the part switches', async () => {
    settings.general.freeCameraDisplay = 'vitals'; stats.freeCamera = true;
    stats.alertData.healthPct = 50; stats.timedEffects = [effect(1, 9)]; await draw();
    expect(read('.cluster-shield-health')).toBe('50%');
    expect(find('[data-slot], [data-event], .cluster-chip')).toBeNull();
  });
  it('stops its clock while hidden and picks up the present when shown', async () => {
    settings.cluster.parts.gameTime = false;
    fight(); stats.timedEffects = [effect(1, 30)]; await draw({ opacity: 0 });
    expect(vi.getTimerCount()).toBe(0);
    const hidden = read('[data-event=e1]');
    await advance(10000);
    expect(read('[data-event=e1]')).toBe(hidden);
    await draw();
    expect(read('[data-event=e1]')).toBe('20');
  });
  it('previews the axis while the layout is edited', async () => {
    await draw({ editing: true });
    expect(find('.cluster-shield-axis')).toBeTruthy();
    expect(find('.cluster-shield')?.getAttribute('data-engaged')).toBe('true');
  });
});
