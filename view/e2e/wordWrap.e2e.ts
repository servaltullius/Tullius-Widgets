import { expect, test, type Page } from '@playwright/test';
import { SETTINGS_CATEGORIES } from '../src/components/settings/settingsCategories';
import { openHud, sendSettings, sendStats } from './hud';
import { clusterFile, newInstall, peaceful } from './newInstall';
import { category } from './clusterSettings';

/** Words on screen that a line break cuts in two, and text that runs out of its box. */
function wrapFaults(page: Page) {
  return page.evaluate(() => {
    const cut: string[] = [], outside: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    const lineOf = (node: Node, index: number) => {
      range.setStart(node, index);
      range.setEnd(node, index + 1);
      return range.getClientRects()[0];
    };
    while (walker.nextNode()) {
      const node = walker.currentNode, text = node.textContent ?? '', box = node.parentElement!.getBoundingClientRect();
      if (!text.trim() || !box.width || !box.height) continue;
      for (const { index, 0: word } of text.matchAll(/[가-힣]{2,}/g)) {
        const first = lineOf(node, index), last = lineOf(node, index + word.length - 1);
        if (first && last && last.top > first.top + first.height / 2) cut.push(`${word} (${text.slice(0, 24)})`);
      }
      const clipped = getComputedStyle(node.parentElement!).textOverflow === 'ellipsis';
      range.selectNodeContents(node);
      const wide = range.getBoundingClientRect(), panel = node.parentElement!.closest('.tw-p-row, .tw-p-card, .tw-panel')?.getBoundingClientRect();
      if (!clipped && panel && (wide.right > panel.right + 1 || wide.left < panel.left - 1)) outside.push(text);
    }
    return [...cut.map(word => `cut: ${word}`), ...outside.map(line => `outside: ${line}`)];
  });
}

const viewports = [{ width: 1920, height: 1080 }, { width: 1280, height: 720 }, { width: 2560, height: 1440 }];

const layouts = {
  'the standard cluster': clusterFile(),
  'the shield': clusterFile({ shape: 'shield' }),
  'the free layout': { schemaVersion: 8, general: { hudStyle: 'compact', compactLayout: 'free', onboardingSeen: true, language: 'ko' } },
  'the classic style': { schemaVersion: 8, general: { hudStyle: 'classic', onboardingSeen: true, language: 'ko' } },
};

for (const [name, file] of Object.entries(layouts)) {
  test(`Korean settings text breaks between words with ${name}`, async ({ page }) => {
    await openHud(page, file);
    await sendStats(page, peaceful);
    await page.evaluate(() => window.toggleSettings?.());
    const faults: string[] = [];
    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      for (const { id } of SETTINGS_CATEGORIES) {
        await category(page, id);
        faults.push(...(await wrapFaults(page)).map(fault => `${id} at ${viewport.width}, ${fault}`));
      }
    }
    expect(faults).toEqual([]);
  });
}

test('the Korean first-run text breaks between words', async ({ page }) => {
  await newInstall(page);
  await sendSettings(page, clusterFile({}, { general: { hudStyle: 'compact', compactLayout: 'cluster', onboardingSeen: false, language: 'ko' } }));
  await expect(page.getByTestId('onboarding')).toBeVisible();
  const faults: string[] = [];
  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    faults.push(...(await wrapFaults(page)).map(fault => `at ${viewport.width}, ${fault}`));
  }
  expect(faults).toEqual([]);
});
