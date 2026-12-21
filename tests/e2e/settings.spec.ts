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
  const credits = panel.locator('[data-cmd="logout"] + footer');
  await expect(credits).toHaveText('Készítette: panora.hu 2026');
  const link = credits.getByRole('link', { name: 'panora.hu' });
  await expect(link).toHaveAttribute('href', 'https://panora.hu');
  await expect(link).toHaveCSS('text-decoration-line', 'underline');
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    const green = colorScheme === 'light' ? 'rgb(25, 115, 66)' : 'rgb(131, 221, 166)';
    await expect(panel.locator('.email')).toHaveCSS('color', green);
    await expect(panel.locator('#sync-detail')).toHaveCSS('color', green);
  }
  await page.keyboard.press('Escape');
  await expect(panel).not.toBeVisible();
  await button(page, 'Beállítások').click();
  await expect(panel).toBeVisible();
});
test('theme and compact rows persist across reloads', async ({ page }) => {
  const theme = page.locator('#theme');
  await theme.click();
  await expect(button(page, 'Automatikus')).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Sötét').click();
  await button(page, 'Beállítások').click();
  await expect(page.locator('#theme-pref')).toContainText('Sötét');
  await page.getByRole('switch', { name: 'Sűrűbb sorok' }).click();
  await page.reload();
  await expect(theme).toHaveAttribute('aria-label', 'Téma: Sötét');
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

test('track OS colors without losing the open editor, retain manual choice until reset', async ({
  page,
}) => {
  const theme = page.locator('#theme');
  const meta = page.locator('meta[name="theme-color"]');
  async function check(dark: boolean) {
    await expect(meta).toHaveAttribute('content', dark ? '#211d19' : '#f6f0e5');
    const rgb = dark ? 'rgb(33, 29, 25)' : 'rgb(246, 240, 229)';
    for (const selector of ['html', 'body', '.paper'])
      await expect(page.locator(selector)).toHaveCSS('background-color', rgb);
  }
  await page.emulateMedia({ colorScheme: 'light' });
  await check(false);
  await theme.click();
  await expect(page.locator('.theme-option')).toHaveCount(3);
  await button(page, 'Bezárás').click();
  await expect(theme).toHaveAttribute('aria-label', 'Téma: Automatikus');
  await page.locator('#create').click();
  await button(page, 'Új jegyzet').click();
  const field = page.locator('#inlineText');
  await field.fill('Piszkozat');
  await page.emulateMedia({ colorScheme: 'dark' });
  await check(true);
  await expect(field).toBeFocused();
  await expect(field).toHaveValue('Piszkozat');
  await button(page, 'Mégsem').click();
  await theme.click();
  await button(page, 'Világos').click();
  await check(false);
  await page.reload();
  await check(false);
  await page.locator('#settings').click();
  await page.locator('#theme-pref').click();
  await expect(button(page, 'Világos')).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Automatikus').click();
  await expect(page.locator('#theme-pref')).toContainText('Automatikus');
  await check(true);
  await page.reload();
  await page.emulateMedia({ colorScheme: 'light' });
  await check(false);
  await page.emulateMedia({ colorScheme: 'dark' });
  await check(true);
});
test('automatic mode reads the OS theme on a new launch after a manual choice', async ({
  page,
  context,
}) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.locator('#theme').click();
  await button(page, 'Világos').click();
  await page.locator('#theme').click();
  await button(page, 'Automatikus').click();
  await expect(page.locator('#theme')).toHaveAttribute('aria-label', 'Téma: Automatikus');
  const url = page.url();
  await page.close();
  const reopened = await context.newPage();
  await reopened.emulateMedia({ colorScheme: 'dark' });
  await reopened.goto(url);
  await expect(reopened.locator('.paper')).toHaveCSS('background-color', 'rgb(33, 29, 25)');
  await reopened.locator('#theme').click();
  await expect(button(reopened, 'Automatikus')).toHaveAttribute('aria-pressed', 'true');
});
test('installed app requests the system status bar and no browser chrome', async ({
  page,
  request,
}) => {
  test.skip(!process.env.NOTIZZ_TEST_PORT, 'Needs production manifest');
  const manifestUrl = await page.locator('link[rel=manifest]').getAttribute('href');
  const response = await request.get(new URL(manifestUrl!, page.url()).href);
  const manifest = await response.json();
  expect(manifest.display).toBe('standalone');
  expect(manifest).not.toHaveProperty('theme_color');
});
