// @vitest-environment jsdom
import { act, useLayoutEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import { defaultSettings } from '../../data/defaultSettings';
import { normalizeIconPacks } from '../../data/iconPacks';
import { mockStats } from '../../data/mockStats';
import { IconPacksContext } from '../../hooks/useIconPacks';
import { FONTS_READY_EVENT } from '../../utils/fontsReady';
import { ringArc } from '../../utils/ringArc';
import { useClusterPresentation } from './useClusterPresentation';
import { HudWidgetItems } from '../HudWidgetItems';

describe('cluster HUD through the item renderer', () => {
  let host: HTMLDivElement, root: Root;
  let settings = structuredClone(defaultSettings), stats = structuredClone(mockStats);
  const packs = normalizeIconPacks(JSON.stringify({ packs: [{ id: 'fox', icons: ['gold','fire','slot-sword','slot-sword-left'] }, { id: 'hearts', icons: ['health','stamina','effect-tired'] }] }));
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      () => new DOMRect(34, 600, 250, 160));
    settings = structuredClone(defaultSettings);
    stats = structuredClone(mockStats);
    stats.timedEffects = [];
  });
  afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
  async function draw(editing = false, opaque = true) {
    await act(async () => root.render(<IconPacksContext.Provider value={packs}><HudWidgetItems shouldShow stats={{ ...stats }}
      settings={{ ...settings }} settingsOpen={editing} lang="ko" itemLayouts={{}} accentColor="#ffffff"
      visibility={{ opacity: opaque ? 1 : 0, itemMask: null, bypassShowWhen: null }} /></IconPacksContext.Provider>));
  }
  async function advance(ms: number) { await act(async () => vi.advanceTimersByTimeAsync(ms)); }
  const read = (selector: string) => host.querySelector(selector)?.textContent;
  it('switches from draw to combat, restarts the hold on reentry and expires without packets', async () => {
    await draw();
    expect(read('[data-row=life]')).toBeDefined();
    stats.weaponDrawn = true; await draw();
    stats.isInCombat = true; stats.weaponDrawn = false; await draw();
    stats.isInCombat = false; await draw(); await advance(2999);
    expect(read('[data-row=combat]')).toBeDefined();
    stats.weaponDrawn = true; await draw(); await advance(100);
    stats.weaponDrawn = false; await draw(); await advance(2000); await draw(true);
    expect(host.querySelectorAll('[data-row]')).toHaveLength(2);
    expect(host.querySelector('[data-folded=true]')).toBeTruthy();
    await draw(); await advance(999);
    expect(read('[data-row=life]')).toBeUndefined();
    await advance(1);
    expect(read('[data-row=life]')).toBeDefined();
    settings.cluster.switchOnWeaponDrawn = false; stats.weaponDrawn = true; await draw();
    expect(read('[data-row=life]')).toBeDefined();
  });
  it('neither starts nor carries a combat hold while both rows are enabled', async () => {
    settings.cluster.contextRow = 'both';
    stats.weaponDrawn = true; await draw();
    stats.weaponDrawn = false; await draw();
    expect(host.querySelectorAll('[data-row]')).toHaveLength(2);
    settings.cluster.contextRow = 'auto'; await draw();
    expect(read('[data-row=life]')).toBeDefined();
    expect(read('[data-row=combat]')).toBeUndefined();

    stats.weaponDrawn = true; await draw();
    stats.weaponDrawn = false; await draw();
    expect(read('[data-row=combat]')).toBeDefined();
    settings.cluster.contextRow = 'both'; await draw();
    settings.cluster.contextRow = 'auto'; await draw();
    expect(read('[data-row=life]')).toBeDefined();
    expect(read('[data-row=combat]')).toBeUndefined();
  });
  it('uses current and maximum independently, and removes the root for an empty mask', async () => {
    settings.general.freeCameraDisplay = 'vitals'; stats.freeCamera = true;
    await draw();
    expect(host.children).toHaveLength(0);
    Object.assign(settings.cluster.parts, { health: true, magicka: true, stamina: true });
    Object.assign(stats.playerInfo, { health: 167.6, healthMax: 280, magicka: 40, magickaMax: undefined, stamina: 250, staminaMax: 250 });
    await draw();
    expect(read('[data-part=health]')).toBe('168 / 280');
    expect(read('[data-part=magicka]')).toBe('40');
    expect(read('[data-part=stamina]')).toBe('250');
    expect(host.querySelectorAll('[data-widget-item-id]')).toHaveLength(1);
    for (const key of Object.keys(settings.cluster.parts) as (keyof typeof settings.cluster.parts)[]) settings.cluster.parts[key] = false;
    await draw(true);
    expect(host.querySelector('.cluster-main[data-empty=true]')).toBeTruthy();
  });
  it('does not take the healing picture of a pack for lost health', async () => {
    settings.general.iconPack = 'hearts';
    stats.isInCombat = true;
    for (const shape of ['standard', 'shield'] as const) {
      settings.cluster.shape = shape;
      stats.timedEffects = (['health', 'stamina'] as const).flatMap((category, i) => [true, false].map(isDebuff => ({
        ...mockStats.timedEffects[0], stableKey: category + isDebuff, instanceId: 2 * i + Number(isDebuff), category, element: 'none' as const, isDebuff, remainingSec: 20, snapshotAtMs: Date.now(),
      })));
      await draw();
      const art = (name: string) => host.querySelector(`[data-icon=${name}]`)?.getAttribute('src') ?? null;
      expect(art('health'), shape).toMatch(/health\.png$/);
      expect(host.querySelector('[data-icon=effect-wound] svg'), shape).toBeTruthy();
      expect(art('effect-tired'), shape).toMatch(/effect-tired\.png$/);
    }
  });
  it('packs override stats, effects and left-specific slot art in either theme', async () => {
    stats.equipped.leftHandKind = 'sword';
    stats.timedEffects = [{ ...mockStats.timedEffects[0], category: 'health', element: 'fire', isDebuff: true, snapshotAtMs: Date.now() }];
    await draw();
    expect(host.querySelector('[data-slot=rightHand] svg')).toBeTruthy();
    expect(host.querySelector('[data-icon=effect-fire] svg')).toBeTruthy();
    settings.general.iconTheme = 'dororong'; await draw();
    expect(host.querySelector('[data-slot=rightHand] img')).toBeTruthy();
    expect(host.querySelector('[data-part=gold] svg')).toBeTruthy();
    expect(host.querySelector('[data-icon=effect-fire] svg')).toBeTruthy();
    for (const theme of ['standard','dororong'] as const) {
      settings.general.iconTheme = theme; settings.general.iconPack = 'fox'; await draw();
      expect(host.querySelector('[data-part=gold] img')?.getAttribute('src')).toContain('fox/gold.png');
      expect(host.querySelector('.cluster-effects img')?.getAttribute('src')).toContain('fox/fire.png');
      expect(host.querySelector('[data-slot=leftHand] img')?.getAttribute('src')).toContain('fox/slot-sword-left.png');
      expect(host.querySelector('[data-slot=rightHand] img')?.getAttribute('src')).toContain('fox/slot-sword.png');
    }
    settings.cluster.effectsPlacement = 'free'; await draw();
    expect(host.querySelector('[data-widget-item-id=clusterEffects] img')).toBeTruthy();
    await advance(83000);
    expect(host.querySelector('[data-widget-item-id=clusterEffects]')).toBeNull();
  });
  it('shows only changed names for three seconds, including unequip and simultaneous hand swaps', async () => {
    await draw();
    stats.equipped.rightHandPoisonCount = 2; stats.equipped.potionCount = 0;
    await draw();
    expect(read('.cluster-name')).toBeUndefined();
    expect(read('[data-slot=potion]')).toContain('×0');
    stats.equipped.leftHand = 'Staff'; stats.equipped.leftHandKind = 'staff'; stats.equipped.leftHandChargePct = 16;
    stats.equipped.rightHand = 'Bow'; stats.equipped.rightHandKind = 'bow';
    await draw();
    expect(read('[data-slot=leftHand]')).toContain('16%');
    expect(read('.cluster-ammo')).toContain('—');
    expect(host.querySelectorAll('.cluster-name > div')).toHaveLength(2);
    await advance(2999); stats.equipped.ammoCount = 0; await draw(); expect(read('.cluster-ammo')).toContain('0');
    await advance(1); expect(read('.cluster-name')).toBeUndefined();
    stats.equipped.leftHand = 'Bow'; await draw(); expect(read('[data-slot=leftHand]')).toContain('양손');
    stats.equipped.voice = ''; await draw(); expect(read('.cluster-name')).toContain('비어 있음');
    settings.equipped.nameDisplay = 'never'; await draw(); expect(read('.cluster-name')).toBeUndefined();
    settings.equipped.nameDisplay = 'always'; await draw(); await advance(4000);
    expect(host.querySelectorAll('.cluster-name > div')).toHaveLength(4);
  });
  it('shows bare hands as held in both shapes, and names them', async () => {
    settings.equipped.nameDisplay = 'always';
    stats.weaponDrawn = true;
    const slot = (name: string) => host.querySelector(`[data-slot=${name}]`)?.getAttribute('data-empty');
    const names = () => [...host.querySelectorAll('.cluster-name > div')].map(name => name.textContent).slice(0, 2);
    for (const shape of ['standard', 'shield'] as const) {
      settings.cluster.shape = shape;
      // The game has bare hands in both hands at once, and in neither next to a weapon.
      stats.offense.rightHandDamage = 6;
      Object.assign(stats.equipped, { rightHand: '', rightHandKind: 'unarmed', rightHandChargePct: null, rightHandPoisonCount: 0, leftHand: '', leftHandKind: 'unarmed', leftHandChargePct: null });
      await draw();
      expect([slot('leftHand'), slot('rightHand')], shape).toEqual(['false', 'false']);
      expect(read('[data-slot=rightHand]'), shape).toContain('6');
      expect(names(), shape).toEqual(['맨손', '맨손']);
      Object.assign(stats.equipped, { rightHand: 'Iron Sword', rightHandKind: 'sword', leftHandKind: 'empty' });
      await draw();
      expect([slot('leftHand'), slot('rightHand')], shape).toEqual(['true', 'false']);
      expect(names(), shape).toEqual(['(비어 있음)', 'Iron Sword']);
    }
  });
  it('rounds resource labels before comparing or replacing their text nodes', async () => {
    settings.cluster.parts.health = true;
    Object.assign(stats.playerInfo, { health: 279.6, healthMax: 280 });
    await draw();
    const text = host.querySelector('[data-part=health] b');
    expect(text?.textContent).toBe('280');
    stats.playerInfo.healthMax = 280.4;
    await draw();
    expect(host.querySelector('[data-part=health] b')).toBe(text);
  });

  it('draws muted default art and no cooldown in empty Dororong voice and potion slots', async () => {
    settings.general.iconTheme = 'dororong';
    Object.assign(stats.equipped, { voice: '', voiceCooldownSec: 12, potionCount: null });
    await draw();
    for (const slot of ['voice', 'potion']) {
      const cell = host.querySelector('[data-slot=' + slot + ']');
      expect(cell?.querySelector('.cluster-art[data-muted=true] svg')).toBeTruthy();
      expect(cell?.querySelector('img, .cluster-slot-values, .cluster-words')).toBeNull();
    }
  });

  it('removes the detached wrapper even if the expiry callback reads an early clock', async () => {
    settings.cluster.effectsPlacement = 'free';
    const now = Date.now();
    stats.timedEffects = [{ ...mockStats.timedEffects[0], snapshotAtMs: now, remainingSec: 1 }];
    await draw();
    expect(host.querySelector('[data-widget-item-id=clusterEffects]')).toBeTruthy();
    vi.spyOn(Date, 'now').mockReturnValue(now + 949);
    await advance(950);
    expect(host.querySelector('[data-widget-item-id=clusterEffects]')).toBeNull();
  });

  it('never commits a life row when closing settings during the combat hold', async () => {
    const lifeFrames: boolean[] = [];
    function Rows({ editing }: { editing: boolean }) {
      const model = useClusterPresentation(true, settings, stats, editing)!;
      useLayoutEffect(() => { lifeFrames.push(model.life.length > 0); });
      return null;
    }
    const render = (editing: boolean) => act(async () => root.render(<Rows editing={editing} />));
    stats.isInCombat = true;
    await render(false);
    stats.isInCombat = false;
    await render(false);
    await advance(100);
    await render(true);
    lifeFrames.length = 0;
    await render(false);
    expect(lifeFrames.length).toBeGreaterThan(0);
    expect(lifeFrames).not.toContain(true);
  });

  it('expires combat hold during editing and formats gold deltas like compact counters', async () => {
    stats.isInCombat = true;
    await draw();
    stats.isInCombat = false;
    await draw();
    await draw(true);
    await advance(3001);
    settings.cluster.holdSeconds = 10;
    await draw();
    expect(host.querySelector('[data-row=combat]')).toBeNull();
    stats.playerInfo.gold += 12345;
    await draw();
    expect(read('[data-part=gold] .cluster-delta')).toBe('+12k');
  });

  it('keeps measurement subscriptions across unrelated stat packets and only replaces translated labels', async () => {
    const observe = vi.fn(), disconnect = vi.fn();
    let created = 0;
    vi.stubGlobal('ResizeObserver', class {
      observe = observe;
      disconnect = disconnect;
      constructor() { created++; }
    });
    stats.equipped.voice = '';
    stats.timedEffects = [{ ...mockStats.timedEffects[0], snapshotAtMs: Date.now() }];
    settings.equipped.nameDisplay = 'always';
    await draw();
    const observers = created;
    const subscriptions = observe.mock.calls.length;
    const listen = vi.spyOn(window, 'addEventListener');
    for (let i = 0; i < 3; i++) {
      stats.offense.rightHandDamage++;
      await draw();
    }
    expect(created).toBe(observers);
    expect(observe).toHaveBeenCalledTimes(subscriptions);
    expect(listen.mock.calls.filter(([name]) => name === FONTS_READY_EVENT)).toHaveLength(0);
    settings.equipped.nameDisplay = 'onChange';
    await draw();
    await act(async () => root.render(<IconPacksContext.Provider value={packs}><HudWidgetItems shouldShow stats={{ ...stats }}
      settings={{ ...settings }} settingsOpen={false} lang="en" itemLayouts={{}} accentColor="#ffffff" /></IconPacksContext.Provider>));
    expect(host.querySelector('.cluster-name')).toBeNull();
  });
  it('tells of diseases and a hungry vampire on a row of their own, in a fight or out of it', async () => {
    const marks = () => [...host.querySelectorAll('[data-row=conditions] .cluster-chip')].map(e => e.textContent.trim());
    const set = async (diseases: number, vampireStage: number) => {
      stats.conditions = { ...stats.conditions, diseases, vampireStage };
      await draw(); return marks();
    };
    const life = async () => { await draw(); return read('[data-row=life]'); };
    const before = await life();
    expect(await set(0, 0)).toEqual([]);
    expect(host.querySelector('[data-row=conditions]')).toBeNull();
    // A vampire who has just fed lacks nothing.
    expect(await set(0, 1)).toEqual([]);
    expect(await set(1, 0)).toEqual(['질병']);
    expect(await set(3, 4)).toEqual(['질병 ×3', '흡혈귀 4단계']);
    stats.conditions.afflictions = [{ formId: 1, name: '스텐다르의 저주' }];
    expect(await set(0, 0)).toEqual(['스텐다르의 저주']);
    stats.conditions.afflictions = [...stats.conditions.afflictions, { formId: 2, name: '굶주림' }, { formId: 3, name: '중독' }];
    expect(await set(1, 0)).toEqual(['질병', '스텐다르의 저주+2']);
    stats.conditions.afflictions = [];
    expect(read('[data-row=life]')).toBe(before);
    stats.isInCombat = true;
    expect(await set(1, 2)).toEqual(['질병', '흡혈귀 2단계']);
    expect(host.querySelector('[data-row=life]')).toBeNull();
    settings.cluster.conditions = false;
    expect(await set(1, 2)).toEqual([]);
  });
  it('keeps the marks for lasting trouble when they are all there is to show, but not in the vitals-only view', async () => {
    for (const part of Object.keys(settings.cluster.parts) as (keyof typeof settings.cluster.parts)[]) settings.cluster.parts[part] = false;
    stats.conditions = { ...stats.conditions, diseases: 0, vampireStage: 0 };
    await draw();
    expect(host.querySelector('.cluster-main')).toBeNull();
    stats.conditions = { ...stats.conditions, diseases: 1 };
    await draw();
    expect(read('[data-row=conditions]')?.trim()).toBe('질병');
    settings.general.freeCameraDisplay = 'vitals'; stats.freeCamera = true;
    await draw();
    expect(host.querySelector('[data-row=conditions]')).toBeNull();
  });
  it('draws the experience as an arc of its own length', async () => {
    for (const experience of [0, 25, 80, 100]) {
      stats.playerInfo = { ...stats.playerInfo, experience, nextLevelTotalXp: 100, expToNextLevel: 100 - experience };
      await draw();
      expect(host.querySelector('.cluster-level path')?.getAttribute('d')).toBe(ringArc(26, 24, experience));
    }
  });
  it('limits XP numbers to gains and refreshes a resumed clock immediately', async () => {
    settings.cluster.parts.realTime = true; await draw();
    expect(read('.cluster-level em')).toBeUndefined();
    stats.playerInfo.nextLevelTotalXp++; await draw(); expect(read('.cluster-level em')).toBeUndefined();
    stats.playerInfo.experience++; await draw(); expect(read('.cluster-level em')).toContain('/');
    await advance(2000); expect(read('.cluster-level em')).toBeUndefined();
    settings.experience.showNumbers = false; stats.playerInfo.experience++; await draw();
    expect(read('.cluster-level .cluster-delta')).toBe('+1');
    const time = read('[data-part=realTime]');
    await draw(false, false); await advance(60000);
    expect(read('[data-part=realTime]')).toBe(time);
    await draw(false, true);
    expect(read('[data-part=realTime]')).not.toBe(time);
  });
});
