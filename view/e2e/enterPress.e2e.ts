import { expect, test, type Page } from '@playwright/test';
import { SETTINGS_CATEGORIES } from '../src/components/settings/settingsCategories';
import { category } from './clusterSettings';
import { openHud, savedSettings, sendStats } from './hud';
import { clusterFile, peaceful } from './newInstall';

// Enter on the settings window's controls, with the character after it dropped as in the game
// (openHud sets that up).

async function openWindow(page: Page, file: unknown) {
  await openHud(page, file);
  await sendStats(page, peaceful);
  await page.evaluate(() => window.toggleSettings?.());
}

const layouts = {
  'the cluster': clusterFile(),
  'the free layout': { schemaVersion: 8, general: { hudStyle: 'compact', compactLayout: 'free', onboardingSeen: true, language: 'ko' } },
  'the classic style': { schemaVersion: 8, general: { hudStyle: 'classic', onboardingSeen: true, language: 'ko' } },
};

for (const [name, file] of Object.entries(layouts)) {
  test(`Enter presses every button and switch once with ${name}`, async ({ page }) => {
    await openWindow(page, file);
    // Counts the presses and stops them there, so one control does not change the next one's state.
    await page.evaluate(() => {
      window.addEventListener('click', event => {
        const counts = (window as unknown as { __presses?: Element[] });
        if (!counts.__presses) return;
        counts.__presses.push(event.target as Element);
        event.preventDefault();
        event.stopImmediatePropagation();
      }, true);
    });
    const faults: string[] = [];
    let checked = 0;
    for (const { id } of SETTINGS_CATEGORIES) {
      await category(page, id);
      // Dropdowns are left out: Enter opens their menu without a press (dropdownKeyboard.e2e.ts).
      const controls = await page.locator('.tw-window').locator('button:enabled:not([aria-haspopup]), input[type="checkbox"]:enabled').all();
      for (const control of controls) {
        await control.evaluate(element => {
          (window as unknown as { __presses?: Element[] }).__presses = [];
          (element as HTMLElement).focus();
        });
        await page.keyboard.press('Enter');
        const result = await control.evaluate(element => {
          const counts = window as unknown as { __presses?: Element[] };
          const presses = counts.__presses ?? [];
          counts.__presses = undefined;
          return { own: presses.filter(target => target === element).length, all: presses.length, label: element.closest('label')?.textContent ?? element.textContent };
        });
        checked += 1;
        if (result.own !== 1 || result.all !== 1) faults.push(`${id}: ${result.label} pressed ${result.own} of ${result.all}`);
      }
    }
    expect(faults).toEqual([]);
    expect(checked).toBeGreaterThan(SETTINGS_CATEGORIES.length * 9);
  });
}

test('Enter opens the layout editor and applies it, and a held key does it once', async ({ page }) => {
  await openWindow(page, clusterFile());
  await category(page, 'layout');
  const start = page.locator('[data-layout-mode-start="true"]');
  const bar = page.locator('[data-layout-edit-bar="true"]');
  await start.focus();

  // Focus lands on the bar's Apply button, which the repeats of the held key must not press.
  await page.keyboard.down('Enter');
  await expect(bar).toBeVisible();
  await expect(page.locator('[data-layout-mode-apply="true"]')).toBeFocused();
  for (let repeat = 0; repeat < 3; repeat += 1) await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await expect(bar).toBeVisible();

  await page.keyboard.press('Enter');
  await expect(bar).toBeHidden();
  await expect(start).toBeFocused();
});

test('Enter turns a switch on and off, and Space still does', async ({ page }) => {
  await openWindow(page, clusterFile());
  await category(page, 'effects');
  const toggle = page.locator('.tw-window input[role="switch"]').first();
  const before = await toggle.isChecked();
  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(toggle).toBeChecked({ checked: !before });
  await expect.poll(async () => (await savedSettings(page)).length).toBeGreaterThan(0);
  await page.keyboard.press('Enter');
  await expect(toggle).toBeChecked({ checked: before });
  await page.keyboard.press('Space');
  await expect(toggle).toBeChecked({ checked: !before });
});

test('Enter makes a hotkey button wait and is then refused as a hotkey, not taken as a press', async ({ page }) => {
  await openWindow(page, clusterFile());
  await category(page, 'hotkeys');
  const hotkey = page.locator('[data-hotkey-field="settingsHotkey"]');
  await hotkey.focus();
  await page.keyboard.press('Enter');
  await expect(hotkey).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Enter');
  await expect(hotkey).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-hotkey-settings] [role="alert"]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(hotkey).toHaveAttribute('aria-pressed', 'false');
});
