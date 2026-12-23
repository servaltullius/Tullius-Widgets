// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { defaultSettings } from '../../data/defaultSettings';
import { mergeWithDefaults } from '../../hooks/settingsSchema';
import { mockStats } from '../../data/mockStats';
import type { WidgetSettings } from '../../types/settings';
import type { CombatStats, EquippedItemKind } from '../../types/stats';
import { CompactHudItem } from './CompactHudItem';

const NOW_MS = Date.UTC(2026, 9, 11, 3, 5);

describe('CompactHudItem', () => {
  let container: HTMLDivElement;
  let root: Root | null = null;
  const reactActEnvironment = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean };

  beforeEach(() => {
    reactActEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root?.unmount());
    root = null;
    container.remove();
  });

  function render(itemId: string, mutate?: (stats: CombatStats, settings: WidgetSettings) => void, initial = defaultSettings) {
    const stats = structuredClone(mockStats);
    const settings = structuredClone(initial);
    mutate?.(stats, settings);
    act(() => {
      root!.render(<CompactHudItem itemId={itemId} stats={stats} settings={settings} lang="ko" nowMs={NOW_MS} />);
    });
    return container.textContent ?? '';
  }

  it('renders the weather in words', () => {
    expect(render('time.weather', stats => { stats.time.weather = 'snow'; })).toContain('눈');
    expect(render('time.weather', stats => { stats.time.weather = 'indoor'; })).toContain('실내');
  });

  it('shows the potion slot empty until a potion was used', () => {
    expect(render('equipped.potion', stats => { stats.equipped.potionCount = null; })).not.toContain('×');
    expect(render('equipped.potion', stats => {
      stats.equipped.potionCount = 3;
      stats.equipped.potionName = '체력 회복 물약';
    })).toContain('×3');
  });

  it('shows raw resistance as the main value in raw-only mode', () => {
    const text = render('resistance.fire', (stats, settings) => {
      settings.resistances.displayMode = 'rawOnly';
      stats.calcMeta.rawResistances.fire = 120;
      stats.resistances.fire = 85;
    });
    expect(text).toContain('120%');
    expect(text).not.toContain('원');
  });

  it('uses short clocks with optional dates', () => {
    expect(render('time.game', stats => { stats.time.hour = 21; stats.time.minute = 7; stats.time.snapshotAtMs = NOW_MS; })).toMatch(/게임\s*21:07/);
    expect(render('time.game', (stats, settings) => {
      settings.time.gameDisplay = 'dateTime';
      stats.time.month = 7;
      stats.time.day = 28;
      stats.time.snapshotAtMs = NOW_MS;
    })).toMatch(/^8\/28\s*\d{2}:\d{2}$/);
  });

  it('formats the time played in hours and minutes', () => {
    expect(render('time.playtime', stats => { stats.playerInfo.playtimeHours = 137.4; })).toContain('137시간 24분');
  });

  it('shows the whole game days passed, as the vanilla stats menu counts them', () => {
    expect(render('time.daysPassed', stats => { stats.time.daysPassed = 41; })).toMatch(/지난\s*41일/);
    expect(render('time.daysPassed', stats => { stats.time.daysPassed = 1234; })).toContain('1,234일');
  });

  it('shows the left slot as taken while a two-handed weapon fills both hands', () => {
    const free = mergeWithDefaults({ schemaVersion: 8, general: { compactLayout: 'free' } });
    const text = render('equipped.leftHand', stats => {
      stats.equipped.rightHand = '긴 활';
      stats.equipped.leftHand = '긴 활';
      stats.equipped.rightHandKind = 'bow';
      stats.equipped.leftHandKind = 'bow';
      stats.equipped.ammoCount = 12;
    }, free);
    expect(text).toContain('(양손)');
    expect(text).not.toContain('긴 활');
    expect(text).not.toContain('12');
    // Neither hand has a name to compare with a nameless one.
    expect(render('equipped.leftHand', stats => {
      Object.assign(stats.equipped, { rightHand: '', leftHand: '', rightHandKind: 'greatsword', leftHandKind: 'greatsword' });
    }, free)).toContain('(양손)');
    // Two identical one-handed weapons stay separate.
    expect(render('equipped.leftHand', stats => {
      stats.equipped.rightHand = '강철 검';
      stats.equipped.leftHand = '강철 검';
      stats.equipped.rightHandKind = 'sword';
      stats.equipped.leftHandKind = 'sword';
    }, free)).toContain('강철 검');
  });

  it('shows bare hands and a nameless weapon as held, not as an empty slot', () => {
    const always = structuredClone(defaultSettings);
    always.equipped.nameDisplay = 'always';
    const hand = (rightHandKind: EquippedItemKind) => render('equipped.rightHand', stats => {
      Object.assign(stats.equipped, { rightHand: '', rightHandKind });
      stats.offense.rightHandDamage = 6;
    }, always);
    expect(hand('unarmed')).toMatch(/6.*맨손|맨손.*6/);
    expect(hand('sword')).toMatch(/6.*\(이름 없음\)|\(이름 없음\).*6/);
    expect(hand('empty')).toContain('(비어 있음)');
    expect(hand('empty')).not.toContain('6');
  });

  it('marks a capped damage reduction with its raw value', () => {
    const text = render('defense.damageReduction', stats => {
      stats.defense.damageReduction = 80;
      stats.calcMeta.rawDamageReduction = 91;
      stats.calcMeta.flags.damageReductionClamped = true;
    });
    expect(text).toContain('80%');
    expect(text).toContain('원 91');
  });
});
