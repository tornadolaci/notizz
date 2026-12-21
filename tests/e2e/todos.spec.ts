import { test, expect } from '@playwright/test';
import { fresh, button, newList, writeNote, serverCards } from './helpers';

test.beforeEach(async ({ page, request }) => fresh(page, request));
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
