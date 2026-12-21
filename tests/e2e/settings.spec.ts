import { test, expect } from '@playwright/test';
import { button, TEST_EMAIL, fresh } from './helpers';
test.beforeEach(async ({ page, request }) => fresh(page, request));
test('show account, real sync status and version', async ({ page }) => {
  await button(page, 'Beállítások').click();
  const panel = page.getByRole('dialog');
  await expect(panel.locator('.email')).toHaveText(TEST_EMAIL);
  await expect(panel.locator('.email')).toHaveCSS('font-size', '19px');
  await expect(panel.locator('#sync-detail')).toHaveCSS('font-size', '19px');
  await expect(panel.locator('#sync-detail')).toHaveAttribute('data-tone', 'synced');
  if (await page.evaluate(() => document.fullscreenEnabled))
    await expect(button(page, 'Teljes képernyő')).toBeVisible();
  await expect(panel).toContainText('Szinkronizálva');
  await expect(panel).toContainText(/v\d+\.\d+\.\d+/);
  await expect(button(page, 'Kijelentkezés')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).not.toBeVisible();
  await button(page, 'Beállítások').click();
  await expect(panel).toBeVisible();
});
test('theme and compact rows persist across reloads', async ({ page }) => {
  const theme = page.locator('#theme');
  const before = await theme.getAttribute('aria-label');
  await theme.click();
  await button(page, 'Beállítások').click();
  await page.getByRole('switch', { name: 'Sűrűbb sorok' }).click();
  await page.reload();
  await expect(theme).not.toHaveAttribute('aria-label', before!);
  await button(page, 'Beállítások').click();
  await expect(page.getByRole('switch', { name: 'Sűrűbb sorok' })).toHaveAttribute(
    'aria-checked',
    'true'
  );
});

for (const mode of ['standalone', 'fullscreen']) {
  test('hide fullscreen action when installed in ' + mode, async ({ page }) => {
    await page.addInitScript((mode) => {
      const original = window.matchMedia.bind(window);
      window.matchMedia = (query) =>
        query.includes('(display-mode: ' + mode + ')') ? original('all') : original(query);
      Object.defineProperty(document, 'fullscreenEnabled', { value: true });
    }, mode);
    await page.reload();
    await button(page, 'Beállítások').click();
    await expect(button(page, 'Kijelentkezés')).toBeVisible();
    await expect(button(page, 'Teljes képernyő')).toHaveCount(0);
  });
}
