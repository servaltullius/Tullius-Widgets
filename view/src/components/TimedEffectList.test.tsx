// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { TimedEffect } from '../types/stats';
import { TimedEffectList } from './TimedEffectList';
import { CompactIconThemeContext, STANDARD_ICON_SOURCE, type CompactIconSource } from './compact/compactIconTheme';
import { normalizeIconPacks } from '../data/iconPacks';

function buildEffects(): TimedEffect[] {
  return [
    {
      instanceId: 1,
      stableKey: 'a',
      snapshotAtMs: 0,
      sourceName: 'Oakflesh',
      effectName: 'Armor Bonus',
      remainingSec: 60,
      totalSec: 90,
      isDebuff: false,
      sourceFormId: 1,
      effectFormId: 2,
      spellFormId: 3,
      category: 'other',
      magnitude: 0,
      element: 'none',
    },
    {
      instanceId: 2,
      stableKey: 'b',
      snapshotAtMs: 0,
      sourceName: 'Flame Cloak',
      effectName: 'Fire Damage',
      remainingSec: 20,
      totalSec: 45,
      isDebuff: false,
      sourceFormId: 4,
      effectFormId: 5,
      spellFormId: 6,
      category: 'other',
      magnitude: 0,
      element: 'none',
    },
    {
      instanceId: 3,
      stableKey: 'c',
      snapshotAtMs: 0,
      sourceName: 'Weakness',
      effectName: 'Poison',
      remainingSec: 10,
      totalSec: 30,
      isDebuff: true,
      sourceFormId: 7,
      effectFormId: 8,
      spellFormId: 9,
      category: 'other',
      magnitude: 0,
      element: 'none',
    },
  ];
}

describe('TimedEffectList', () => {
  let container: HTMLDivElement;
  let root: Root | null = null;
  const reactActEnvironment = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean };

  beforeEach(() => {
    reactActEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
    vi.spyOn(Date, 'now').mockReturnValue(0);
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(async () => {
    await act(async () => {
      root?.unmount();
    });
    root = null;
    container.remove();
    vi.restoreAllMocks();
    delete reactActEnvironment.IS_REACT_ACT_ENVIRONMENT;
  });

  it('keeps the default vertical stacked layout', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(
        <TimedEffectList
          effects={buildEffects()}
          maxVisible={2}
          emptyLabel="없음"
          layout="vertical"
        />,
      );
    });

    const list = container.firstElementChild as HTMLDivElement | null;
    expect(list).toBeTruthy();
    expect(list?.classList.contains('tw-effect-list')).toBe(true);
    expect(list?.getAttribute('data-layout')).toBe('vertical');
    expect(list?.lastElementChild?.textContent).toBe('+1');
  });

  it.each([true, false])('draws poison that takes health as poison, and tells its other effects apart (cluster: %s)', async cluster => {
    const [base] = buildEffects();
    const effects: TimedEffect[] = [
      { ...base, stableKey: 'poison', isDebuff: true, category: 'health', element: 'poison', magnitude: 4, remainingSec: 10 },
      { ...base, stableKey: 'wound', isDebuff: true, category: 'health', element: 'none', magnitude: 4, remainingSec: 20 },
      { ...base, stableKey: 'tired', isDebuff: true, category: 'stamina', element: 'poison', magnitude: 4, remainingSec: 30 },
      { ...base, stableKey: 'venom', isDebuff: true, category: 'poison', element: 'poison', remainingSec: 40 },
    ];
    await act(async () => {
      root = createRoot(container);
      root.render(<TimedEffectList effects={effects} maxVisible={9} emptyLabel="없음" variant="compact" cluster={cluster} />);
    });
    const [poison, wound, tired, venom] = [...container.querySelectorAll('.tw-ceffect-row')].map(row => row.querySelector('svg')?.innerHTML);
    expect(poison).toBeTruthy();
    expect(poison).toBe(venom);
    expect(poison).not.toBe(wound);
    // One poison can take both, under one name.
    expect(tired).not.toBe(poison);
    expect(container.querySelector('.tw-ceffect-magnitude')?.textContent).toBe('−4');
  });

  it.each([
    ['lost health', 'healing', { category: 'health' }, { category: 'health', isDebuff: false }],
    ['lost stamina', 'full stamina', { category: 'stamina' }, { category: 'stamina', isDebuff: false }],
    ['a curse on the resistance to fire', 'burning', { category: 'fire' }, { category: 'health', element: 'fire' }],
  ] as const)('does not list %s as %s beside the cluster', async (_, __, harm, other) => {
    const [base] = buildEffects();
    const effects: TimedEffect[] = [harm, other].map((effect, i) => ({ ...base, stableKey: String(i), isDebuff: true, element: 'none', ...effect }));
    await act(async () => {
      root = createRoot(container);
      root.render(<TimedEffectList effects={effects} maxVisible={9} emptyLabel="없음" variant="compact" cluster />);
    });
    const icons = [...container.querySelectorAll('.tw-ceffect-row svg')].map(icon => icon.innerHTML);
    expect(icons).toHaveLength(2);
    expect(icons[0]).toBeTruthy();
    expect(icons[0]).not.toBe(icons[1]);
  });

  const [hearts, wounds] = normalizeIconPacks(JSON.stringify({ packs: [
    { id: 'hearts', icons: ['health', 'stamina'] },
    { id: 'wounds', icons: ['health', 'stamina', 'effect-wound', 'effect-tired'] },
  ] }));
  it.each<[string, CompactIconSource, { gain?: string; harm?: string }]>([
    ['the standard icons', STANDARD_ICON_SOURCE, {}],
    ['Dororong', { theme: 'dororong', pack: null }, { gain: 'dororong-mini', harm: 'dororong-mini' }],
    ['a pack without pictures of harm', { theme: 'standard', pack: hearts }, { gain: 'hearts' }],
    ['a pack with pictures of harm', { theme: 'dororong', pack: wounds }, { gain: 'wounds', harm: 'wounds' }],
  ])('does not list lost health or stamina as a gain in Free placement, with %s', async (_, source, from) => {
    const [base] = buildEffects();
    const effects = (['health', 'stamina'] as const).flatMap(category => [true, false].map((isDebuff): TimedEffect => (
      { ...base, stableKey: `${category} ${isDebuff}`, sourceName: `${category} ${isDebuff}`, isDebuff, category })));
    await act(async () => {
      root = createRoot(container);
      root.render(<CompactIconThemeContext value={source}>
        <TimedEffectList effects={effects} maxVisible={9} emptyLabel="없음" variant="compact" />
      </CompactIconThemeContext>);
    });
    const icon = (name: string) => {
      const row = [...container.querySelectorAll('.tw-ceffect-row')].find(row => row.textContent?.includes(name));
      return row?.querySelector('img')?.getAttribute('src') ?? row?.querySelector('svg')?.innerHTML;
    };
    for (const [category, harm] of [['health', 'effect-wound'], ['stamina', 'effect-tired']]) {
      const [gained, lost] = [icon(`${category} false`), icon(`${category} true`)];
      expect(lost).not.toBe(gained);
      expect(gained).toContain(from.gain ? `${from.gain}/${category}.png` : '<path');
      expect(lost).toContain(from.harm ? `${from.harm}/${harm}.png` : '<path');
    }
  });

  it('switches to horizontal wrapping layout and keeps hidden count as the last flow item', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(
        <TimedEffectList
          effects={buildEffects()}
          maxVisible={2}
          emptyLabel="없음"
          layout="horizontal"
        />,
      );
    });

    const list = container.firstElementChild as HTMLDivElement | null;
    expect(list).toBeTruthy();
    expect(list?.classList.contains('tw-effect-list')).toBe(true);
    expect(list?.getAttribute('data-layout')).toBe('horizontal');
    expect(list?.lastElementChild?.textContent).toBe('+1');
  });

  it('marks a list growing up so the most pressing effect sits at its anchored bottom, with "+N" on top', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(
        <TimedEffectList
          effects={buildEffects()}
          maxVisible={2}
          emptyLabel="없음"
          layout="vertical"
          growDirection="up"
          variant="compact"
        />,
      );
    });

    const list = container.firstElementChild as HTMLDivElement | null;
    expect(list?.classList.contains('tw-ceffect-list')).toBe(true);
    expect(list?.getAttribute('data-grow')).toBe('up');
    // The DOM keeps the priority order; the stylesheet reverses it from the bottom edge.
    expect(list?.lastElementChild?.textContent).toBe('+1');
  });

  it('renders the empty label when no effects are visible', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(
        <TimedEffectList
          effects={[]}
          maxVisible={2}
          emptyLabel="표시할 지속 효과 없음"
          layout="horizontal"
        />,
      );
    });

    expect(container.textContent).toContain('표시할 지속 효과 없음');
    expect((container.firstElementChild as HTMLDivElement | null)?.classList.contains('tw-effect-empty')).toBe(true);
  });
});
