import { expect, test } from '@playwright/test';
import { savedSettings } from './hud';

test('settings stay locked until the first state and onboarding dismissal saves after external deletion', async ({ page }) => {
  await page.addInitScript(() => {
    window.requestSettings = () => undefined;
    window.__e2eSaves = [];
    window.onSettingsChanged = payload => window.__e2eSaves?.push(payload);
  });
  await page.goto('/');
  await page.waitForFunction(() => typeof window.settingsState === 'function');
  await page.evaluate(() => window.toggleSettings?.());
  await expect(page.getByRole('status').filter({ hasText: '설정 불러오는 중' })).toBeVisible();
  await expect(page.locator('.tw-w-nav-item')).toHaveCount(0);

  await page.evaluate(() => window.settingsState?.(JSON.stringify({
    gen: 1, kind: 'file', external: false,
    body: JSON.stringify({ schemaVersion: 8, general: { compactLayout: 'cluster', onboardingSeen: true } }),
  })));
  await expect(page.locator('.tw-w-nav-item').first()).toBeVisible();
  await page.evaluate(() => window.closeSettings?.());
  await page.evaluate(() => window.settingsState?.(JSON.stringify({ gen: 2, kind: 'missing', external: true })));
  const notice = page.getByText('설정 파일이 게임 밖에서 바뀌어 다시 불러왔습니다.');
  await expect(notice).toHaveCount(0);
  const dismiss = page.getByRole('button', { name: '다시 보지 않기' });
  await expect(dismiss).toBeVisible();
  expect(await savedSettings(page)).toEqual([]);
  await dismiss.click();
  await expect(dismiss).toHaveCount(0);
  await expect.poll(() => savedSettings(page)).toMatchObject([
    { baseGen: 2, loadedFile: false, general: { onboardingSeen: true } },
  ]);

  await page.evaluate(() => window.toggleSettings?.());
  await expect(notice).toBeVisible();
  await page.evaluate(() => window.closeSettings?.());
  await expect(page.getByTestId('settings-backup-banner')).toHaveCount(0);
});
