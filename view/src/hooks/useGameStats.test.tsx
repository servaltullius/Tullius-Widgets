// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useEffect } from 'react';
import { act } from 'react-dom/test-utils';
import { createRoot, type Root } from 'react-dom/client';
import { useGameStats, useGameStatsState } from './useGameStats';
import { resolveExperienceProgress } from '../utils/hudPresentation';
import type { CombatStats } from '../types/stats';
import { createStatsPayload, readPlayerInfo } from '../test-fixtures/bridgePayloads';

function Harness({ onStats }: { onStats: (stats: CombatStats) => void }) {
  const stats = useGameStats();
  useEffect(() => {
    onStats(stats);
  }, [onStats, stats]);
  return null;
}

function StateHarness({ onState }: { onState: (state: { stats: CombatStats; hasLiveStats: boolean }) => void }) {
  const state = useGameStatsState();
  useEffect(() => {
    onState(state);
  }, [onState, state]);
  return null;
}

describe('useGameStats', () => {
  let container: HTMLDivElement;
  let root: Root | null = null;
  let latest: CombatStats | null = null;

  beforeEach(() => {
    latest = null;
    container = document.createElement('div');
    document.body.appendChild(container);
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(async () => {
    await act(async () => {
      root?.unmount();
    });
    root = null;
    container.remove();
    vi.restoreAllMocks();
    // Safety: tests shouldn't leak bridge functions.
    delete window.updateStats;
    delete window.TulliusWidgetsBridge;
  });

  it('reads player activity booleans and defaults missing or invalid fields to false', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onStats={stats => { latest = stats; }} />);
    });
    await act(async () => window.updateStats?.(JSON.stringify({ weaponDrawn: true, sneaking: true, freeCamera: true })));
    expect(latest).toMatchObject({ weaponDrawn: true, sneaking: true, freeCamera: true });
    await act(async () => window.updateStats?.(JSON.stringify({ isInCombat: false, weaponDrawn: 'true', sneaking: 1 })));
    expect(latest).toMatchObject({ weaponDrawn: false, sneaking: false, freeCamera: false });
  });

  it('reads conditions from each packet, and takes missing or broken ones as all quiet', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onStats={stats => { latest = stats; }} />);
    });
    const send = async (payload: object) => { await act(async () => window.updateStats?.(JSON.stringify(payload))); return latest?.conditions; };
    const quiet = { burning: false, chilled: false, poisoned: false, diseases: 0, vampireStage: 0, afflictions: [] };
    const all = { burning: true, chilled: true, poisoned: true, diseases: 2, vampireStage: 4, afflictions: [{ formId: 0x5CEE, name: 'Curse of Stendarr' }] };
    expect(await send({ conditions: all })).toEqual(all);
    // A plugin from before this display, or one that broke: nothing may stay on the shield for good.
    expect(await send({ isInCombat: true })).toEqual(quiet);
    expect(await send({ conditions: { burning: 1, chilled: 'yes', diseases: -3, vampireStage: 2.7 } })).toEqual({ ...quiet, vampireStage: 2 });
    expect(await send({ conditions: 'fire' })).toEqual(quiet);
    const hunger = { formId: 7, name: 'Hunger' };
    expect(await send({ conditions: { afflictions: [hunger, null, 'curse', { formId: 8 }, { name: 'Nameless' }, { formId: 9, name: ' ' }, hunger] } })).toEqual({ ...quiet, afflictions: [hunger] });
    expect(await send({ conditions: { afflictions: 'curse' } })).toEqual(quiet);
  });

  it('reads what a harmful effect is made of', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onStats={stats => { latest = stats; }} />);
    });
    const timedEffects = ['poison', undefined, 'lava'].map((element, instanceId) => ({ instanceId, sourceName: 'Bite', remainingSec: 5, isDebuff: true, element }));
    await act(async () => window.updateStats?.(JSON.stringify({ timedEffects })));
    expect((latest as CombatStats | null)?.timedEffects.map(effect => effect.element)).toEqual(['poison', 'none', 'none']);
  });

  it('preserves fractional XP values from updateStats payload', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onStats={stats => { latest = stats; }} />);
    });

    expect(typeof window.updateStats).toBe('function');

    await act(async () => {
      window.updateStats?.(JSON.stringify(createStatsPayload()));
    });

    expect(latest).not.toBeNull();
    const playerInfo = readPlayerInfo(latest!);
    expect(playerInfo.experience).toBeCloseTo(1280.25, 2);
    expect(playerInfo.expToNextLevel).toBeCloseTo(619.75, 2);
    expect(playerInfo.nextLevelTotalXp).toBeCloseTo(1900.0, 2);
    expect(playerInfo.expectedLevelThreshold).toBeCloseTo(1900.0, 2);
  });

  it('keeps the threshold as the total for a pending level-up', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onStats={stats => { latest = stats; }} />);
    });

    // 2026-10-13 in-game: 565 XP of a 495 threshold read as 565/565.
    await act(async () => {
      window.updateStats?.(JSON.stringify(createStatsPayload({
        playerInfo: { level: 13, experience: 565, expToNextLevel: 0, nextLevelTotalXp: 495, expectedLevelThreshold: 495 },
      })));
    });

    const playerInfo = readPlayerInfo(latest!);
    expect(playerInfo.experience).toBe(565);
    expect(playerInfo.nextLevelTotalXp).toBe(495);
  });

  it('follows a character started from the main menu without restarting the game', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onStats={stats => { latest = stats; }} />);
    });
    let seq = 200;
    const sample = async (playerInfo: Record<string, unknown>) => {
      await act(async () => window.updateStats?.(JSON.stringify(createStatsPayload({ seq: seq++, playerInfo }))));
      return resolveExperienceProgress(latest!.playerInfo);
    };
    const sampleOnly = async (playerInfo: Record<string, unknown>) => {
      await act(async () => window.updateStats?.(JSON.stringify({ playerInfo })));
      return resolveExperienceProgress(latest!.playerInfo);
    };
    // 2026-12-26 in-game: the game holds a threshold of 0 and its menu offers a level-up.
    expect(await sample({ level: 1, experience: 0, expToNextLevel: 0, nextLevelTotalXp: 0, expectedLevelThreshold: 100 }))
      .toEqual({ currentXp: 0, totalXpForNextLevel: 100, levelUpPending: true });
    expect(await sample({ level: 1, experience: 90, expToNextLevel: 0, nextLevelTotalXp: 0, expectedLevelThreshold: 100 }))
      .toEqual({ currentXp: 90, totalXpForNextLevel: 100, levelUpPending: true });
    // A packet about something else changes nothing.
    expect(await sampleOnly({ gold: 5 })).toEqual({ currentXp: 90, totalXpForNextLevel: 100, levelUpPending: true });
    // A threshold the game holds again is used as it is.
    expect(await sample({ level: 2, experience: 90, expToNextLevel: 35, nextLevelTotalXp: 125, expectedLevelThreshold: 125 }))
      .toEqual({ currentXp: 90, totalXpForNextLevel: 125, levelUpPending: false });
  });

  it('reconstructs a legacy XP threshold from the current packet at level-up', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onStats={stats => { latest = stats; }} />);
    });
    const sample = async (playerInfo: Record<string, unknown>) => {
      await act(async () => window.updateStats?.(JSON.stringify({ playerInfo })));
      return resolveExperienceProgress(latest!.playerInfo);
    };
    expect(await sample({ experience: 99, expToNextLevel: 1 })).toEqual({
      currentXp: 99, totalXpForNextLevel: 100, levelUpPending: false,
    });
    expect(await sample({ experience: 100, expToNextLevel: 0 })).toEqual({
      currentXp: 100, totalXpForNextLevel: 100, levelUpPending: true,
    });
    expect(await sample({ experience: 100, expToNextLevel: 0, nextLevelTotalXp: 0 })).toEqual({
      currentXp: 100, totalXpForNextLevel: 100, levelUpPending: false,
    });
    expect(await sample({ experience: 565, nextLevelTotalXp: 495 })).toEqual({
      currentXp: 565, totalXpForNextLevel: 495, levelUpPending: true,
    });
    // An older plugin says nothing about the level-up, so none is claimed.
    expect(await sample({ expectedLevelThreshold: 400 })).toMatchObject({ totalXpForNextLevel: 495 });
    expect(await sample({ level: 1, experience: 0, expToNextLevel: 0 })).toEqual({
      currentXp: 0, totalXpForNextLevel: 0, levelUpPending: false,
    });
    await sample({ experience: 565, nextLevelTotalXp: 495 });
    // A packet with no XP sample must not wake the HUD.
    expect((await sample({ gold: 120 })).totalXpForNextLevel).toBe(495);
    for (const nextLevelTotalXp of [0, -100, '500', null]) {
      expect((await sample({ experience: 120, expToNextLevel: 20, nextLevelTotalXp })).totalXpForNextLevel).toBe(140);
    }
    expect((await sample({ experience: 30 })).totalXpForNextLevel).toBe(140);
  });

  it('keeps the threshold on remaining-only XP packets and bounds both sides of each resource equally', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onStats={stats => { latest = stats; }} />);
    });
    await act(async () => window.updateStats?.(JSON.stringify({ playerInfo: { nextLevelTotalXp: 850 } })));
    await act(async () => window.updateStats?.(JSON.stringify({ playerInfo: { expToNextLevel: 5, health: 130000,
      healthMax: 130000, magicka: 130000, magickaMax: 130000, stamina: 130000, staminaMax: 130000 } })));
    const player = latest!.playerInfo;
    expect(player.nextLevelTotalXp).toBe(850);
    for (const part of ['health', 'magicka', 'stamina'] as const) expect(player[part]).toBe(player[`${part}Max`]);
  });

  it('accepts updateStats from namespaced bridge handler', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onStats={stats => { latest = stats; }} />);
    });

    expect(typeof window.TulliusWidgetsBridge?.v1?.updateStats).toBe('function');

    await act(async () => {
      window.TulliusWidgetsBridge?.v1?.updateStats?.(JSON.stringify({
        playerInfo: {
          level: 77,
        },
      }));
    });

    expect(latest).not.toBeNull();
    expect(latest!.playerInfo.level).toBe(77);
  });

  it('normalizes equipped voice slot payload fields from the bridge', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onStats={stats => { latest = stats; }} />);
    });

    await act(async () => {
      window.updateStats?.(JSON.stringify(createStatsPayload({
        equipped: {
          rightHand: 'Daedric Sword',
          leftHand: 'Chain Lightning',
          voice: 'Unrelenting Force',
          voiceType: 'shout',
        },
      })));
    });

    expect(latest).not.toBeNull();
    expect(latest!.equipped).toMatchObject({
      voice: 'Unrelenting Force',
      voiceType: 'shout',
    });
  });

  it('normalizes hand kinds, enchantment charge, ammo and shout cooldown', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onStats={stats => { latest = stats; }} />);
    });

    await act(async () => {
      window.updateStats?.(JSON.stringify(createStatsPayload({
        equipped: {
          rightHand: 'Dawnguard Rune Axe', leftHand: '', rightHandKind: 'waraxe', leftHandKind: 'bogus',
          rightHandChargePct: 37.5, leftHandChargePct: -1, ammoName: '', ammoCount: -1, voiceCooldownSec: 12.5,
          rightHandPoisonCount: 3, leftHandPoisonCount: -2,
          voice: 'Fire Breath', voiceType: 'shout',
        },
      })));
    });

    expect(latest!.equipped).toMatchObject({
      rightHandKind: 'waraxe',
      leftHandKind: 'empty',
      rightHandChargePct: 37.5,
      leftHandChargePct: null,
      ammoCount: null,
      voiceCooldownSec: 12.5,
      rightHandPoisonCount: 3,
      leftHandPoisonCount: 0,
    });

    await act(async () => {
      window.updateStats?.(JSON.stringify(createStatsPayload({
        seq: 999,
        equipped: { rightHand: 'Old Bow', leftHand: 'Mystery', voice: '', voiceType: 'empty' },
      })));
    });
    expect(latest!.equipped).toMatchObject({ rightHandKind: 'other', leftHandKind: 'other', ammoCount: null, voiceCooldownSec: 0, rightHandPoisonCount: 0 });
  });

  it('keeps the kind of an item together with its name when a packet says nothing about the hands', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onStats={stats => { latest = stats; }} />);
    });
    const held = { rightHand: '', rightHandKind: 'unarmed', leftHand: 'Iron Dagger', leftHandKind: 'dagger' };
    await act(async () => window.updateStats?.(JSON.stringify(createStatsPayload({ seq: 1, equipped: held }))));
    await act(async () => window.updateStats?.(JSON.stringify({ isInCombat: true })));
    expect(latest!.isInCombat).toBe(true);
    expect(latest!.equipped).toMatchObject(held);
  });

  it('reads the weather kind and keeps the previous one for unknown values', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onStats={stats => { latest = stats; }} />);
    });

    await act(async () => {
      window.updateStats?.(JSON.stringify(createStatsPayload({ seq: 1001, time: { year: 201, month: 7, day: 28, hour: 14, minute: 35, weather: 'snow' } })));
    });
    expect(latest!.time.weather).toBe('snow');

    await act(async () => {
      window.updateStats?.(JSON.stringify(createStatsPayload({ seq: 1002, time: { year: 201, month: 7, day: 28, hour: 14, minute: 36, weather: 'meteor' } })));
    });
    expect(latest!.time.weather).toBe('snow');
  });

  it('ignores out-of-order stats payload by sequence number', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onStats={stats => { latest = stats; }} />);
    });

    await act(async () => {
      window.updateStats?.(JSON.stringify({
        schemaVersion: 1,
        seq: 10,
        playerInfo: { level: 50 },
      }));
    });

    await act(async () => {
      window.updateStats?.(JSON.stringify({
        schemaVersion: 1,
        seq: 8,
        playerInfo: { level: 1 },
      }));
    });

    expect(latest).not.toBeNull();
    expect(latest!.playerInfo.level).toBe(50);
  });

  it('keeps previous timed effects when fast payload omits timedEffects', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onStats={stats => { latest = stats; }} />);
    });

    await act(async () => {
      window.updateStats?.(JSON.stringify({
        timedEffects: [
          {
            instanceId: 987,
            sourceName: 'Test Source',
            effectName: 'Test Effect',
            remainingSec: 30,
            totalSec: 60,
            isDebuff: false,
            sourceFormId: 1,
            effectFormId: 2,
            spellFormId: 3,
          },
        ],
      }));
    });

    const firstStableKey = latest?.timedEffects[0]?.stableKey;
    expect(firstStableKey).toBeTruthy();

    await act(async () => {
      window.updateStats?.(JSON.stringify({
        playerInfo: {
          health: 123,
        },
      }));
    });

    expect(latest).not.toBeNull();
    expect(latest!.playerInfo.health).toBe(123);
    expect(latest!.timedEffects[0]?.stableKey).toBe(firstStableKey);
  });

  it('warns once when stats payload schemaVersion is newer than the UI contract', async () => {
    const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onStats={stats => { latest = stats; }} />);
    });

    await act(async () => {
      window.updateStats?.(JSON.stringify(createStatsPayload({ schemaVersion: 2, seq: 201 })));
    });

    await act(async () => {
      window.updateStats?.(JSON.stringify(createStatsPayload({ schemaVersion: 3, seq: 202 })));
    });

    expect(consoleWarn).toHaveBeenCalledTimes(1);
    expect(consoleWarn.mock.calls[0]?.[0]).toContain('schemaVersion');
  });

  it('clamps negative health/magicka/stamina values to 0', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onStats={stats => { latest = stats; }} />);
    });

    expect(typeof window.updateStats).toBe('function');

    await act(async () => {
      window.updateStats?.(JSON.stringify({
        playerInfo: {
          health: -10,
          magicka: -1,
          stamina: -250.5,
        },
      }));
    });

    expect(latest).not.toBeNull();
    expect(latest!.playerInfo.health).toBe(0);
    expect(latest!.playerInfo.magicka).toBe(0);
    expect(latest!.playerInfo.stamina).toBe(0);
  });

  it('leaves resource maxima undefined for a legacy payload', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onStats={stats => { latest = stats; }} />);
    });

    await act(async () => window.updateStats?.(JSON.stringify(createStatsPayload())));

    expect(latest!.playerInfo).toMatchObject({
      health: 300,
      healthMax: undefined,
      magickaMax: undefined,
      staminaMax: undefined,
    });
  });

  it.each([
    ['zero, negative, and string', '0', '-10', '"236"'],
    ['non-finite and null', '1e999', '-1e999', 'null'],
  ])('ignores %s resource maxima', async (_case, healthMax, magickaMax, staminaMax) => {
    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onStats={stats => { latest = stats; }} />);
    });

    await act(async () => window.updateStats?.(
      `{"playerInfo":{"healthMax":${healthMax},"magickaMax":${magickaMax},"staminaMax":${staminaMax}}}`,
    ));

    expect(latest!.playerInfo).toMatchObject({
      healthMax: undefined,
      magickaMax: undefined,
      staminaMax: undefined,
    });
  });

  it('accepts a single resource maximum independently', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onStats={stats => { latest = stats; }} />);
    });

    await act(async () => window.updateStats?.(JSON.stringify(createStatsPayload({
      playerInfo: { magicka: 101.25, magickaMax: 115.5 },
    }))));

    expect(latest!.playerInfo).toMatchObject({
      healthMax: undefined,
      magicka: 101.25,
      magickaMax: 115.5,
      staminaMax: undefined,
    });
  });

  it('preserves current and maximum values and clears maxima omitted by the next payload', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onStats={stats => { latest = stats; }} />);
    });

    await act(async () => window.updateStats?.(JSON.stringify(createStatsPayload({
      seq: 101,
      playerInfo: { health: 167.6, healthMax: 280, magicka: 115.5, magickaMax: 115.5, stamina: 190, staminaMax: 236 },
    }))));
    expect(latest!.playerInfo).toMatchObject({
      health: 167.6,
      healthMax: 280,
      magicka: 115.5,
      magickaMax: 115.5,
      stamina: 190,
      staminaMax: 236,
    });

    await act(async () => window.updateStats?.(JSON.stringify(createStatsPayload({
      seq: 102,
      playerInfo: { health: 167.6, healthMax: 340 },
    }))));
    expect(latest!.playerInfo).toMatchObject({
      health: 167.6,
      healthMax: 340,
      magickaMax: undefined,
      staminaMax: undefined,
    });

    await act(async () => window.updateStats?.(JSON.stringify(createStatsPayload({ seq: 103 }))));
    expect(latest!.playerInfo).toMatchObject({
      health: 300,
      healthMax: undefined,
      magickaMax: undefined,
      staminaMax: undefined,
    });
  });

  it('keeps the last live stats when an empty payload arrives', async () => {
    let latestState: { stats: CombatStats; hasLiveStats: boolean } | null = null;

    await act(async () => {
      root = createRoot(container);
      root.render(<StateHarness onState={state => { latestState = state; }} />);
    });

    expect(typeof window.updateStats).toBe('function');

    await act(async () => {
      window.updateStats?.(JSON.stringify(createStatsPayload({ seq: 1, playerInfo: { level: 42 } })));
    });

    await act(async () => {
      window.updateStats?.('{}');
    });

    expect(latestState).not.toBeNull();
    expect(latestState!.hasLiveStats).toBe(true);
    expect(latestState!.stats.playerInfo.level).toBe(42);
  });

  it('warns once when calcMeta caps look suspicious', async () => {
    const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const baseCalcMeta = createStatsPayload().calcMeta as Record<string, unknown>;

    await act(async () => {
      root = createRoot(container);
      root.render(<Harness onStats={stats => { latest = stats; }} />);
    });

    await act(async () => {
      window.updateStats?.(JSON.stringify(createStatsPayload({
        seq: 501,
        calcMeta: {
          ...baseCalcMeta,
          caps: {
            elementalResist: 150,
            diseaseResist: 100,
            critChance: 100,
            damageReduction: 80,
          },
        },
      })));
    });

    await act(async () => {
      window.updateStats?.(JSON.stringify(createStatsPayload({
        seq: 502,
        calcMeta: {
          ...baseCalcMeta,
          caps: {
            elementalResist: 160,
            diseaseResist: 100,
            critChance: 100,
            damageReduction: 80,
          },
        },
      })));
    });

    expect(consoleWarn).toHaveBeenCalledTimes(1);
    expect(consoleWarn.mock.calls[0]?.[0]).toContain('Suspicious stats contract metadata');
  });
});
