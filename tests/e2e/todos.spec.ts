import { test, expect } from '@playwright/test';
import { fresh, button, newList, writeNote, serverCards } from './helpers';

test.beforeEach(async ({ page, request }) => fresh(page, request));
test('standalone iPhone keeps form buttons stable through a keyboard resize and tap', async ({
  page,
}) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
  await page.setViewportSize({ width: 402, height: 812 });
  await page.reload();
  await page.locator('#create').click();
  await button(page, 'Új lista').click();
  const sheet = page.getByRole('dialog');
  await expect(page.locator('#listname')).toBeFocused();
  await page.setViewportSize({ width: 402, height: 443 });
  await expect(sheet).toHaveAttribute('data-keyboard', '');
  await expect(sheet).toHaveCSS('padding-bottom', '10px');
  await page.setViewportSize({ width: 402, height: 812 });
  await expect(sheet).not.toHaveAttribute('data-keyboard', '');
  // Blurring between the synthesized mouse events moves the close button on iOS.
  const close = button(page, 'Bezárás');
  await close.hover();
  await page.mouse.down();
  await expect(page.locator('#listname')).toBeFocused();
  await page.mouse.up();
  await expect(sheet).toBeHidden();
});
test('keep the item form above the keyboard when only the visual viewport moves', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 644 });
  await newList(page, 'Bolt', 'Tej');
  await button(page, 'Bolt – műveletek').click();
  await button(page, 'Tétel hozzáadása').click();
  const sheet = page.getByRole('dialog');
  await expect(page.locator('#product')).toBeFocused();
  // Replay the iPhone's layout and visual viewport dimensions. The browser
  // emulators do not show a real on-screen keyboard when a field is focused.
  async function viewport(height: number, top: number, event: 'scroll' | 'resize') {
    await page.evaluate(
      ({ height, top, event }) => {
        const v = window.visualViewport!;
        Object.defineProperties(v, {
          height: { configurable: true, value: height },
          offsetTop: { configurable: true, value: top },
        });
        v.dispatchEvent(new Event(event));
      },
      { height, top, event }
    );
  }
  await viewport(276, 0, 'resize');
  await expect(sheet).toHaveAttribute('data-keyboard', '');
  await page.locator('#product').fill('Alma');
  await page.locator('#amount').fill('2 kg');
  const bottom = () => sheet.evaluate((el) => Math.round(el.getBoundingClientRect().bottom));
  await expect.poll(bottom).toBe(276);
  expect(await sheet.evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(true);
  await viewport(276, 42, 'scroll');
  await expect.poll(bottom).toBe(318);
  await button(page, '+ Következő').click();
  await expect(page.locator('#product')).toBeFocused();
  await expect.poll(bottom).toBe(318);
  await viewport(644, 0, 'resize');
  await expect(sheet).not.toHaveAttribute('data-keyboard', '');
  await expect.poll(bottom).toBe(644);
  await button(page, 'Bezárás').click();
  await expect(page.getByRole('checkbox').last()).toContainText('Alma');
});
test('create, check rapidly, preserve order, and reload', async ({ page, request }) => {
  await newList(page, 'Heti', 'Tej', 'Kifli', 'Alma');
  const rows = page.getByRole('checkbox');
  await rows.nth(1).click();
  await rows.first().click();
  await expect(page.locator('.stats > strong')).toHaveText('2/3');
  await expect(page.locator('.left-count')).toContainText('1 hiányzik');
  await expect
    .poll(async () => (await serverCards(request))[0]?.items?.map((r) => r.done))
    .toEqual([true, true, false]);
  await page.reload();
  await expect(rows).toHaveText(['Tej', 'Kifli', 'Alma']);
  await expect(rows.first()).toBeChecked();
  await rows.first().press('Space');
  await expect(rows.first()).not.toBeChecked();
});
test('item editing only restores the focus ring for keyboard users', async ({ page }) => {
  await newList(page, 'Bolt', 'Alma');
  await expect(page.getByRole('checkbox')).not.toBeFocused();
  await button(page, 'Bolt – műveletek').click();
  await button(page, 'Tételek szerkesztése').click();
  const edit = button(page, 'Alma szerkesztése');
  await edit.click();
  await page.locator('#product').fill('Piszkozat');
  await button(page, 'Bezárás').click();
  await expect(edit).toBeVisible();
  await expect(page.locator('button:focus')).toHaveCount(0);
  await edit.click();
  await page.locator('#amount').fill('3 db');
  await button(page, 'Mentés').click();
  await expect(page.locator('.item .qty')).toHaveText('3 db');
  await expect(edit).toBeInViewport();
  await expect(page.locator('button:focus')).toHaveCount(0);
  await edit.press('Enter');
  await page.keyboard.press('Escape');
  await expect(edit).toBeFocused();
  await edit.press('Enter');
  await page.locator('#product').press('Enter');
  await expect(edit).toBeFocused();
});
test('edit quantity, keyboard delete and restore the exact row', async ({ page }) => {
  await newList(page, 'Heti', 'Tej', 'Só');
  await button(page, 'Heti – műveletek').click();
  await button(page, 'Tételek szerkesztése').click();
  await button(page, 'Tej szerkesztése').click();
  await page.locator('#amount').fill('2 l');
  await button(page, 'Mentés').click();
  await button(page, 'Tej törlése').press('Enter');
  await expect(page.locator('.item')).toHaveCount(1);
  await expect(page.locator('#toast')).toContainText('Elem törölve');
  await button(page, 'Visszavonás').click();
  await button(page, 'Kész').click();
  await expect(page.locator('.item .qty')).toHaveText('2 l');
  await expect(page.locator('.stats > strong')).toHaveText('0/2');
});
test('long press cancel and confirmed removal', async ({ page }) => {
  await newList(page, 'Bolt', 'Kenyér');
  const row = page.getByRole('checkbox');
  await row.click({ delay: 620 });
  await button(page, 'Mégsem').click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.locator('button:focus')).toHaveCount(0);
  await expect(row).not.toBeChecked();
  await row.click({ delay: 620 });
  await button(page, 'Mégsem').press('Enter');
  await expect(row).toBeFocused();
  await expect(row).not.toBeChecked();
  await row.click({ delay: 620 });
  await button(page, 'Igen').click();
  await expect(row).toHaveCount(0);
  await button(page, 'Visszavonás').click();
  await expect(row).toHaveCount(1);
});
test('list removal, undo and combined tabs with one list palette', async ({ page, request }) => {
  await newList(page, 'Bolt', 'Kifli');
  const color = () =>
    page.locator('.title').evaluate((e) => getComputedStyle(e).getPropertyValue('--accent'));
  const first = await color();
  await newList(page, 'Piac', 'Alma');
  expect(await color()).toBe(first);
  await writeNote(page, 'Menü', 'Leves');
  expect(await color()).not.toBe(first);
  await button(page, 'Piac').click();
  await button(page, 'Piac – műveletek').click();
  await button(page, 'Lista törlése').click();
  await button(page, 'Törlés').click();
  await expect(page.locator('.chooser button')).toHaveCount(2);
  await button(page, 'Visszavonás').click();
  await expect
    .poll(async () => (await serverCards(request)).map((c) => c.name))
    .toEqual(['Menü', 'Piac', 'Bolt']);
});
