import { expect, test, type Page } from '@playwright/test';
import { boxOf, openHud, openSettings, savedSettings } from './hud';

// Picking the classic style's own accent colour, with the colour input the game's engine lacks taken
// away: Ultralight makes a text box of <input type="color">.

const swatches = (page: Page) => page.locator('.tw-p-swatches');
const slider = (page: Page, name: string) => page.getByRole('slider', { name, exact: true });

async function openDisplaySettings(page: Page, accentColor = '') {
  await page.addInitScript(() => {
    const type = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'type')!;
    Object.defineProperty(HTMLInputElement.prototype, 'type', {
      ...type,
      set(value: string) { type.set!.call(this, value === 'color' ? 'text' : value); },
    });
  });
  await openHud(page, { general: { onboardingSeen: true, hudStyle: 'classic', accentColor, language: 'ko' } });
  await openSettings(page, /표시와 모양/);
}

async function savedColors(page: Page) {
  return (await savedSettings(page)).map(save => (save.general as { accentColor: string }).accentColor);
}
/** Saved values that are neither a colour nor '' (follow the HUD). */
async function brokenColors(page: Page) {
  return (await savedColors(page)).filter(color => color !== '' && !/^#[0-9a-f]{6}$/.test(color));
}
const lastColor = async (page: Page) => (await savedColors(page)).at(-1);

test('typing on the custom colour control saves no broken colour', async ({ page }) => {
  await openDisplaySettings(page);
  await swatches(page).locator('button, input').last().focus();
  await page.keyboard.type('a1');
  // Another setting's save carries whatever the typing left behind.
  await page.getByText('배경 투명', { exact: true }).click();
  await expect.poll(async () => (await savedSettings(page)).at(-1)?.general).toMatchObject({ transparentBg: true });
  expect(await brokenColors(page)).toEqual([]);
});

test('the custom colour is picked with the keyboard alone', async ({ page }) => {
  await openDisplaySettings(page, '#6699cc');
  await swatches(page).getByRole('button', { name: '#ffffff' }).focus();
  await page.keyboard.press('Tab');
  const custom = swatches(page).getByRole('button', { name: '직접 고르기' });
  await expect(custom).toBeFocused();
  await page.keyboard.press('Space');
  await expect(slider(page, '색상')).toHaveValue('210');
  await page.keyboard.press('Enter');
  await expect(slider(page, '색상')).toBeHidden();
  await page.keyboard.press('Enter');

  await page.keyboard.press('Tab');
  await expect(slider(page, '색상')).toBeFocused();
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Tab');
  await expect(slider(page, '채도')).toBeFocused();
  await page.keyboard.press('End');
  await page.keyboard.press('Tab');
  await expect(slider(page, '밝기')).toBeFocused();
  await page.keyboard.press('End');
  await expect.poll(() => lastColor(page)).toBe('#ff0000');
  await expect(custom).toHaveAttribute('aria-pressed', 'true');
});

test('the custom colour is picked with the mouse alone', async ({ page }) => {
  await openDisplaySettings(page);
  await swatches(page).getByRole('button', { name: '직접 고르기' }).click();
  // The row sits at the end of the category, so the sliders open below the window's edge.
  await expect(slider(page, '밝기')).toBeInViewport({ ratio: 1 });
  const hue = await boxOf(slider(page, '색상'));
  const middle = (hue.top + hue.bottom) / 2;
  await page.mouse.move(hue.left + 20, middle);
  await page.mouse.down();
  await page.mouse.move((hue.left + hue.right) / 2, middle, { steps: 5 });
  await page.mouse.up();
  await expect(slider(page, '색상')).toHaveValue('180');
  for (const name of ['채도', '밝기']) {
    const box = await boxOf(slider(page, name));
    await page.mouse.click(box.right - 2, (box.top + box.bottom) / 2);
  }
  await expect.poll(() => lastColor(page)).toBe('#00ffff');
  expect(await brokenColors(page)).toEqual([]);
});
