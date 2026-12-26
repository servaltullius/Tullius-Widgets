import { expect, test } from '@playwright/test';
import { PREVIEW_PORT } from '../playwright.config';
import { sendSettings, sendStats, widget } from './hud';
import { clusterFile, peaceful } from './newInstall';

// The shipped build in the order the game uses: the page loads first, and only then does the
// plugin add its functions. Until the plugin sends a value there is nothing to compare one with.
for (const layout of ['cluster', 'free'] as const) {
  test(`the shipped build shows no change for the first stats of the game (${layout})`, async ({ page }) => {
    const said: string[] = [];
    page.on('console', message => said.push(message.text()));
    await page.goto(`http://127.0.0.1:${PREVIEW_PORT}/`);
    await page.evaluate(() => { window.requestSettings = () => undefined; });
    const file = clusterFile();
    await sendSettings(page, { ...file, general: { ...file.general, compactLayout: layout } });
    await expect(page.locator('[data-widget-item-id]')).toHaveCount(0);

    // Collected from the start, as a change is gone again after two seconds.
    await page.evaluate(() => {
      const seen: string[] = [];
      Object.assign(window, { __changes: seen });
      new MutationObserver(() => {
        document.querySelectorAll('.cluster-delta, [data-compact-delta]').forEach(({ textContent }) => {
          if (textContent && !seen.includes(textContent)) seen.push(textContent);
        });
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
    });
    const changes = () => page.evaluate(() => (window as unknown as { __changes: string[] }).__changes);
    const withGold = (gold: number) => ({ ...peaceful, playerInfo: { ...peaceful.playerInfo, gold } });
    await sendStats(page, withGold(300));
    await expect(layout === 'cluster' ? page.locator('.cluster-level') : widget(page, 'player.gold')).toBeVisible();
    await sendStats(page, withGold(350));
    await expect.poll(changes).toEqual(['+50']);
    expect(said.filter(text => text.includes('mock'))).toEqual([]);
  });
}
