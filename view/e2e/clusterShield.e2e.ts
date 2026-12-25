import { expect, test, type Page } from '@playwright/test';
import { defaultClusterRow } from '../src/data/clusterRegistry';
import { defaultSettings } from '../src/data/defaultSettings';
import { boxOf, makeEffects, overlaps, savedSettings, sendSettings, sendStats, widget } from './hud';
import { clusterFile, newInstall, peaceful } from './newInstall';
import { openClusterSettings, pickSelect, waitForSave } from './clusterSettings';

const VANILLA_BARS = {
  bottomLeft: { left: 91, top: 983, right: 531, bottom: 1035 },
  bottomRight: { left: 1389, top: 983, right: 1829, bottom: 1035 },
};
const fight = { ...peaceful, isInCombat: true, weaponDrawn: true, alertData: { healthPct: 45, magickaPct: 70, staminaPct: 50 },
  timedEffects: makeEffects(9).map((effect, i) => ({ ...effect, remainingSec: 3 + i * 6 })),
  equipped: { ...peaceful.equipped, voiceCooldownSec: 21 } };
/** Everything that can be wrong with the player at once. */
const troubled = { ...fight, conditions: { burning: true, chilled: true, poisoned: true, diseases: 9, vampireStage: 4,
  afflictions: Array.from({ length: 12 }, (_, i) => ({ formId: i + 1, name: `아주 긴 이름을 가진 오래된 저주 ${i + 1}` })) },
  playerInfo: { ...peaceful.playerInfo, carryWeight: 400, magicka: 1234, magickaMax: 1500 } };
const BADGES = '.cluster-shield-badge, .cluster-shield-badge b';

/** Every box at one moment: the icons move and leave while the test runs. */
const boxesOf = (page: Page, selector: string) => page.locator(selector).evaluateAll(elements => elements.map(element => {
  const { left, top, right, bottom } = element.getBoundingClientRect();
  return { left, top, right, bottom, text: element.className + ' ' + element.textContent?.trim() };
}));

test('the settings window switches to the shield and back without touching anything else', async ({ page }) => {
  await newInstall(page);
  await openClusterSettings(page, 'layout');
  const before = (await savedSettings(page)).length;
  await pickSelect(page, 'cluster-shape-select', 'shield');
  const shield = await waitForSave(page, before, { cluster: { shape: 'shield' } });
  await expect(page.locator('.cluster-shield')).toBeVisible();
  await expect(page.locator('.cluster-band')).toHaveCount(0);
  const between = (await savedSettings(page)).length;
  await pickSelect(page, 'cluster-shape-select', 'standard');
  const standard = await waitForSave(page, between, { cluster: { shape: 'standard' } });
  await expect(page.locator('.cluster-band')).toBeVisible();
  // The save itself is numbered; everything the player chose must come back as it was.
  const choices = (save: Record<string, unknown>) => Object.fromEntries(Object.entries(save).filter(([key]) => !['rev', 'loadedFile', 'loadedRev'].includes(key)));
  expect({ ...choices(shield), cluster: { ...shield.cluster as object, shape: 'standard' } }).toEqual(choices(standard));
});

test('the shield clears the vanilla bars and stays on screen in every corner', async ({ page }) => {
  await newInstall(page);
  await sendStats(page, troubled);
  const root = widget(page, 'clusterMain');
  for (const corner of ['bottomLeft', 'bottomRight', 'topLeft', 'topRight'] as const) {
    // The third is as large as the edit mode lets the cluster be, still in its first place.
    for (const size of ['xsmall', 'large', 'edited'] as const) {
      const cluster = { shape: 'shield', anchor: corner, size: size === 'edited' ? 'medium' : size } as const;
      const row = defaultClusterRow('clusterMain', corner, cluster.size);
      await sendSettings(page, clusterFile(cluster, size === 'edited' ? { clusterLayouts: { clusterMain: { ...row, scale: 2.4 } } } : {}));
      const right = corner.endsWith('Right');
      await expect.poll(async () => (await boxOf(root))[right ? 'right' : 'left']).toBeCloseTo(right ? 1920 - 34 : 34);
      await expect(page.locator('.cluster-shield-coin').first()).toBeVisible();
      for (const box of [await boxOf(root), ...await boxesOf(page, '.cluster-shield-coin, .cluster-shield-more, .cluster-shield-pool, .cluster-chip, .cluster-shield-ailment canvas, ' + BADGES)]) {
        expect(Math.min(box.left, box.top, 1920 - box.right, 1080 - box.bottom), corner + size).toBeGreaterThanOrEqual(0);
        if (corner.startsWith('bottom')) expect(overlaps(box, VANILLA_BARS[corner as 'bottomLeft']), `${corner} ${size} ${JSON.stringify(box)}`).toBe(false);
      }
      // Mirrored, the shield stays in the corner and the axis runs toward the middle.
      const shield = await boxOf(page.locator('.cluster-shield-body')), icons = await boxesOf(page, '.cluster-shield-coin');
      expect(icons.length).toBeGreaterThan(0);
      for (const icon of icons) expect(right ? icon.left : -icon.right).toBeLessThan(right ? shield.left : -shield.right);
    }
  }
});

test('the numbers of magicka and stamina cover no flame, spike or drop', async ({ page }) => {
  test.setTimeout(60_000);
  await newInstall(page);
  const kinds = [['burning', 'fire'], ['chilled', 'frost'], ['poisoned', 'poison']] as const;
  // As wide as three digits get, and as five do.
  for (const [anchor, points] of [['bottomLeft', 288], ['topRight', 288], ['bottomLeft', 28888], ['topRight', 28888]] as const) {
    const playerInfo = { ...fight.playerInfo, magicka: points, magickaMax: points * 2, stamina: points, staminaMax: points * 2 };
    await sendSettings(page, clusterFile({ shape: 'shield', anchor, holdSeconds: 0 }));
    for (let mix = 1; mix < 8; mix++) {
      const suffered = kinds.filter((_, bit) => mix & 1 << bit), label = `${anchor} ${points} ${suffered.map(([, name]) => name).join(' ')}`;
      await sendStats(page, { ...fight, playerInfo, alertData: { healthPct: 60, magickaPct: 50, staminaPct: 50 }, conditions: Object.fromEntries(suffered.map(([condition]) => [condition, true])) });
      await expect(page.locator('.cluster-shield-ailment'), label).toHaveAttribute('data-ailment', suffered.map(([, name]) => name).join(' '));
      await expect(page.locator('.cluster-shield-pool'), label).toHaveText([`${points}`, `${points}`]);
      // Painted and bright, so not the dark backing: a part of the effect that the number would hide.
      await expect.poll(() => page.evaluate(() => {
        const canvas = document.querySelector<HTMLCanvasElement>('.cluster-shield-ailment canvas')!, paint = canvas.getContext('2d')!;
        const at = canvas.getBoundingClientRect(), ratio = canvas.width / at.width;
        return Array.from(document.querySelectorAll<HTMLElement>('.cluster-shield-pool')).flatMap(number => {
          const box = number.getBoundingClientRect(), { data } = paint.getImageData((box.left - at.left) * ratio, (box.top - at.top) * ratio, box.width * ratio, box.height * ratio);
          const hidden = data.filter((_, i) => i % 4 === 3 && data[i] > 128 && Math.max(data[i - 3], data[i - 2], data[i - 1]) > 90).length;
          return hidden ? [`${number.dataset.pool} hides ${hidden} pixels`] : [];
        });
      }), label).toEqual([]);
    }
  }
});

test('badges keep clear of each other, the numbers, the axis and the equipment, in a fight and at rest', async ({ page }) => {
  await newInstall(page);
  const rest = { ...troubled, isInCombat: false, weaponDrawn: false, timedEffects: [], alertData: { healthPct: 100, magickaPct: 100, staminaPct: 100 },
    conditions: { ...troubled.conditions, burning: false, chilled: false, poisoned: false } };
  for (const anchor of ['bottomLeft', 'bottomRight', 'topLeft', 'topRight'] as const) {
    await sendSettings(page, clusterFile({ shape: 'shield', anchor, holdSeconds: 0 }, { equipped: { nameDisplay: 'always' }, general: { ...clusterFile().general, iconTheme: 'dororong' } }));
    for (const [name, stats] of [['fight', troubled], ['rest', rest], ['one', { ...rest, conditions: { diseases: 9 }, playerInfo: peaceful.playerInfo }]] as const) {
      const label = `${anchor} ${name}`;
      await sendStats(page, stats);
      await expect(page.locator('.cluster-shield'), label).toHaveAttribute('data-resting', String(name !== 'fight'));
      await expect(page.locator('.cluster-shield-ailment'), label).toHaveCount(name === 'fight' ? 1 : 0);
      await expect(page.locator('.cluster-shield-badge'), label).toHaveCount(name === 'one' ? 1 : 4);
      await expect(page.locator('.cluster-shield-companion'), label).toHaveCount(name === 'one' ? 1 : 0);
      await expect.poll(async () => {
        const badges = await boxesOf(page, '.cluster-shield-badge'), numbers = await boxesOf(page, '.cluster-shield-badge b');
        const others = await boxesOf(page, '.cluster-shield-coin, .cluster-shield-event b, .cluster-shield-pool, .cluster-chip, .cluster-name, .cluster-shield-cell .cluster-shield-mark, .cluster-shield-cell > b, .cluster-shield-health, .cluster-shield-companion');
        // Badges are round, so the corners of their boxes may meet. A number may only cover its own.
        const nearest = (at: number, from: number, to: number) => Math.min(Math.max(at, from), to);
        const reach = ({ left, right, top, bottom }: typeof badges[number], box: typeof badges[number]) => {
          const x = (left + right) / 2, y = (top + bottom) / 2;
          return Math.hypot(nearest(x, box.left, box.right) - x, nearest(y, box.top, box.bottom) - y) - (right - left) / 2;
        };
        const covers = (a: { text: string }, b: { text: string }) => `${a.text} covers ${b.text}`;
        return [
          ...badges.flatMap((badge, i) => badges.slice(i + 1).filter(other => Math.hypot(badge.left - other.left, badge.top - other.top) < badge.right - badge.left).map(other => covers(badge, other))),
          ...numbers.map(number => ({ number, under: badges.filter(badge => reach(badge, number) < 0) })).filter(({ under }) => under.length > 1)
            .map(({ number, under }) => `${number.text} covers ${under.map(({ text }) => text).join(' and ')}`),
          ...[...badges, ...numbers].flatMap(mark => others.filter(other => overlaps(mark, other)).map(other => covers(mark, other))),
        ];
      }, label).toEqual([]);
    }
  }
});

test('the names of new afflictions move nothing, cover nothing and leave after a while', async ({ page }) => {
  test.setTimeout(60_000);
  await page.clock.install();
  await newInstall(page);
  const news = page.locator('[data-row=news]');
  const others = '.cluster-shield-body, .cluster-chip:not([data-part=affliction])';
  for (const anchor of ['bottomLeft', 'bottomRight', 'topLeft', 'topRight'] as const) {
    for (const contextRow of ['auto', 'both'] as const) {
      await sendSettings(page, clusterFile({ shape: 'shield', anchor, contextRow, holdSeconds: 0 }, { equipped: { nameDisplay: 'always' } }));
      for (const engaged of [true, false]) {
        const label = `${anchor} ${contextRow} ${engaged ? 'fight' : 'rest'}`;
        // A clock that stands still, as its digits differ in width.
        const stats = { ...troubled, time: { timeScale: 0 }, isInCombat: engaged, weaponDrawn: engaged, ...!engaged && { timedEffects: [], alertData: { healthPct: 100, magickaPct: 100, staminaPct: 100 } } };
        const conditions = engaged ? { burning: true } : {};
        await sendStats(page, { ...stats, conditions });
        await page.clock.runFor(61_000);
        await sendStats(page, { ...stats, conditions });
        await expect(page.locator('.cluster-shield'), label).toHaveAttribute('data-resting', String(!engaged));
        await expect(news, label).toHaveCount(0);
        const places = async () => (await boxesOf(page, others)).map(({ left, top, right, bottom }) => [left, top, right, bottom].map(Math.round));
        const before = await places();
        await sendStats(page, { ...stats, conditions: { ...conditions, afflictions: troubled.conditions.afflictions } });
        await expect(news.locator('.cluster-chip'), label).toHaveCount(4);
        expect(await places(), label).toEqual(before);
        const names = await boxesOf(page, '[data-row=news] .cluster-chip');
        const covered = await boxesOf(page, `${BADGES}, .cluster-shield-pool, .cluster-shield-coin, .cluster-shield-event b, .cluster-name, .cluster-chip:not([data-part=affliction])`);
        for (const name of names) {
          expect(Math.min(name.left, name.top, 1920 - name.right, 1080 - name.bottom), label).toBeGreaterThanOrEqual(0);
          expect(covered.filter(other => overlaps(name, other)).map(other => `${name.text} covers ${other.text}`), label).toEqual([]);
        }
        // The time counts while the plugin sends stats.
        for (let sent = 0; sent < 11; sent++) {
          await page.clock.runFor(500);
          await sendStats(page, { ...stats, conditions: { ...conditions, afflictions: troubled.conditions.afflictions } });
        }
        await expect(news, label).toHaveCount(0);
        await expect(page.locator('[data-badge=affliction]'), label).toHaveText('12');
      }
    }
  }
});

test('a name is cut only when the row is full', async ({ page }) => {
  await newInstall(page);
  await sendSettings(page, clusterFile({ shape: 'shield', holdSeconds: 0 }));
  let formId = 0;
  const cut = async (...names: string[]) => {
    await sendStats(page, { ...fight, conditions: { afflictions: [] } });
    await expect(page.locator('[data-row=news]')).toHaveCount(0);
    await sendStats(page, { ...fight, conditions: { afflictions: names.map(name => ({ formId: ++formId, name })) } });
    await expect(page.locator('[data-row=news] .cluster-chip')).toHaveCount(names.length);
    return page.locator('[data-row=news] .cluster-chip > span').evaluateAll(all => all.filter(e => e.scrollWidth > e.clientWidth).map(e => e.textContent));
  };
  const long = 'Desperation of the Forgotten Vale and All of Its Dragon Priests';
  expect(await cut('Weakness to Sunlight', 'Weakened')).toEqual([]);
  expect(await cut('Weakness to Sunlight', 'Weakened', 'Starving')).toEqual([]);
  expect(await cut('Starving', long, long)).toEqual([long, long]);
});

test('a list detached from the shield starts clear of it, and stays clear when it is full', async ({ page }) => {
  await newInstall(page);
  await openClusterSettings(page, 'effects');
  for (const anchor of ['bottomLeft', 'bottomRight', 'topLeft', 'topRight'] as const) {
    for (const effectsGrowDirection of ['up', 'down'] as const) {
      const label = `${anchor} ${effectsGrowDirection}`;
      await sendStats(page, { ...fight, timedEffects: [] });
      await sendSettings(page, clusterFile({ shape: 'shield', anchor, effectsGrowDirection }));
      const shield = page.locator('.cluster-shield'), list = widget(page, 'clusterEffects');
      await expect(list).toHaveCount(0);
      await expect.poll(async () => (await boxOf(shield)).top < 540, label).toBe(anchor.startsWith('top'));
      await pickSelect(page, 'cluster-effects-placement-select', 'free');
      await sendStats(page, troubled);
      await expect(list.locator('[data-effect-row], .tw-ceffect-name').first(), label).toBeVisible();
      const [from, to] = [await boxOf(shield), await boxOf(list)];
      expect(overlaps(from, to), label).toBe(false);
      for (const badge of await boxesOf(page, BADGES)) expect(overlaps(badge, to), `${label} ${badge.text}`).toBe(false);
      expect(Math.min(to.left, to.top, 1920 - to.right, 1080 - to.bottom), label).toBeGreaterThanOrEqual(0);
      // On the side the cluster grows toward, and in line with its outer edge.
      expect(to.bottom <= from.top, label).toBe(anchor.startsWith('bottom'));
      expect(anchor.endsWith('Right') ? to.right : to.left).toBeCloseTo(anchor.endsWith('Right') ? from.right : from.left, 0);
    }
  }
});

test('nothing in the shield uses a filter, and nothing covers the equipment or the health number', async ({ page }) => {
  await newInstall(page);
  await sendSettings(page, clusterFile({ shape: 'shield' }));
  await sendStats(page, fight);
  await expect(page.locator('.cluster-shield-health')).toHaveText('45%');
  const filtered = await page.locator('.cluster-shield, .cluster-shield *').evaluateAll(elements => elements
    .map(element => [element.tagName, element.isConnected, getComputedStyle(element).filter].join(' ')).filter(text => !text.endsWith(' none')));
  expect(filtered).toEqual([]);
  const health = await boxOf(page.locator('.cluster-shield-health'));
  const marks = await boxesOf(page, '.cluster-shield-cell .cluster-shield-mark, .cluster-shield-cell > b');
  expect(marks.length).toBeGreaterThanOrEqual(6);
  const others = await boxesOf(page, '.cluster-shield-coin, .cluster-shield-event b, .cluster-shield-pool, .cluster-chip');
  for (const [index, mark] of marks.entries()) {
    expect(overlaps(mark, health), 'health').toBe(false);
    for (const other of [...others, ...marks.slice(index + 1)]) expect(overlaps(mark, other)).toBe(false);
  }
  const chips = await boxesOf(page, '.cluster-chip'), icons = await boxesOf(page, '.cluster-shield-coin, .cluster-shield-event b');
  expect(chips.flatMap(chip => icons.filter(icon => overlaps(chip, icon)).map(icon => `${chip.text} under ${icon.text}`))).toEqual([]);
});

test('chips and names keep clear of the time axis in every corner, with few parts or all of them', async ({ page }) => {
  await newInstall(page);
  const parts = Object.fromEntries(Object.keys(defaultSettings.cluster.parts).map(part => [part, true]));
  const resistances = { magic: 25, fire: 45, frost: 30, shock: 20, poison: 15, disease: 100 };
  const busy = { ...fight, resistances, calcMeta: { rawResistances: { ...resistances, fire: 120, shock: 91 }, rawCritChance: 15, rawDamageReduction: 55 },
    offense: { rightHandDamage: 45, leftHandDamage: 0, critChance: 15 }, time: { hour: 14, minute: 35, weather: 'rain', timeScale: 20, daysPassed: 41 } };
  // Out of combat, with a buff still running, the other row takes the place of the combat chips.
  const calm = { ...busy, isInCombat: false, weaponDrawn: false };
  const cases = (['bottomLeft', 'bottomRight', 'topLeft', 'topRight'] as const).flatMap(anchor => [
    { anchor, contextRow: 'auto', name: 'fight', stats: busy, parts }, { anchor, contextRow: 'auto', name: 'calm', stats: calm, parts },
    { anchor, contextRow: 'both', name: 'fight', stats: busy, parts }, { anchor, contextRow: 'both', name: 'calm', stats: calm, parts },
    // One row of chips fits beside the axis, and the names must not take the place it leaves.
    { anchor, contextRow: 'auto', name: 'few', stats: fight, parts: {} }, { anchor, contextRow: 'auto', name: 'none', stats: { ...fight, timedEffects: [] }, parts: {} },
  ] as const);
  for (const { anchor, contextRow, name, stats, parts } of cases) {
    const label = [anchor, contextRow, name].join(' ');
    await sendSettings(page, clusterFile({ shape: 'shield', anchor, contextRow, parts, holdSeconds: 0 }, { equipped: { nameDisplay: 'always' } }));
    await sendStats(page, stats);
    await expect(page.locator('.cluster-shield-side'), label).toHaveAttribute('data-stacked', String(name === 'fight' || name === 'calm'));
    await expect(page.locator('.cluster-name')).toBeVisible();
    const boxes = (selector: string) => boxesOf(page, selector);
    await expect.poll(async () => {
      const axis = await boxes('.cluster-shield-coin, .cluster-shield-event b, .cluster-shield-more, .cluster-shield-tick i, .cluster-shield-pool');
      const ends = axis.filter(a => a.text.startsWith(' ')), body = await boxes('.cluster-shield-body');
      // The bar itself is painted: it runs from the shield to the last mark.
      if (ends.length) axis.push({ left: Math.min(body[0].right, ...ends.map(e => e.left)), right: Math.max(body[0].left, ...ends.map(e => e.right)), top: (body[0].top + body[0].bottom) / 2 - 5, bottom: (body[0].top + body[0].bottom) / 2 + 5, text: 'bar' });
      const outside = [...await boxes('.cluster-chip'), ...await boxes('.cluster-name')];
      const all = [...axis, ...outside];
      return [
        ...outside.flatMap(a => [...axis, ...body].filter(b => overlaps(a, b)).map(b => `${a.text} covers ${b.text}`)),
        ...outside.flatMap((a, i) => outside.slice(i + 1).filter(b => overlaps(a, b)).map(b => `${a.text} covers ${b.text}`)),
        ...all.filter(a => Math.min(a.left, a.top, 1920 - a.right, 1080 - a.bottom) < 0).map(a => `${a.text} leaves the screen`),
      ];
    }, { message: label }).toEqual([]);
  }
});
