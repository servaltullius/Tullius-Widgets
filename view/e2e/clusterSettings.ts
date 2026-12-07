import { expect, type Page } from '@playwright/test';
import { savedSettings, sendSettings, sendStats } from './hud';
import { peaceful } from './newInstall';

export async function category(page: Page, name: string) {
  await page.getByRole('tab').and(page.locator(`[data-category="${name}"]`)).click();
}

export async function openClusterSettings(page: Page, name: string) {
  await page.evaluate(() => window.toggleSettings?.());
  await category(page, name);
}

export async function pickSelect(page: Page, id: string, choice: string) {
  await page.getByTestId(id).click();
  await page.getByTestId(`${id}-option-${choice}`).click();
}

export async function waitForSave(page: Page, previousCount: number, expected: Record<string, unknown>, ack = true) {
  const latest = async () => (await savedSettings(page)).slice(previousCount).at(-1);
  await expect.poll(latest).toMatchObject(expected);
  const save = (await latest())!;
  if (ack) await page.evaluate(rev => window.onSettingsSyncResult?.(true, rev), save.rev as number);
  return save;
}
export async function reloadHud(page: Page, saved: object) {
  await page.reload();
  await page.waitForFunction(() => typeof window.updateSettings === 'function');
  await sendSettings(page, saved);
  await sendStats(page, peaceful);
}
