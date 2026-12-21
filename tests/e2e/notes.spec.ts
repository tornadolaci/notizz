import { test, expect } from '@playwright/test';
import { fresh, button, writeNote, serverCards } from './helpers';

test.beforeEach(async ({ page, request }) => fresh(page, request));
test('mint paper uses inline fields and cancellation creates no empty note', async ({
  page,
  request,
}) => {
  await page.locator('#create').click();
  await button(page, 'Új jegyzet').click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.locator('#inlineText')).toBeFocused();
  await button(page, 'Mégsem').click();
  await expect(page.locator('.welcome')).toBeVisible();
  expect(await serverCards(request)).toEqual([]);
});
test('edit content and optional title, keep line breaks and escape text', async ({
  page,
  request,
}) => {
  await writeNote(page, 'Terv', 'Leves');
  await button(page, 'Szerkesztés').click();
  await page.locator('#inlineTitle').fill('');
  await page.locator('#inlineTitle').press('Enter');
  await expect(page.locator('#inlineText')).toBeFocused();
  const text = 'Recept\n2 < 3 & 4 > 1';
  await page.locator('#inlineText').fill(text);
  await button(page, 'Mentés').click();
  await expect.poll(async () => (await serverCards(request))[0]?.text).toBe(text);
  await page.reload();
  await expect(page.locator('.title')).toHaveText('Recept');
  await expect(page.locator('.note-text')).toHaveText(text);
});
test('keep drafts while switching, cancel and delete a note', async ({ page, request }) => {
  await writeNote(page, 'A', 'Egy');
  await writeNote(page, 'B', 'Kettő');
  await button(page, 'Szerkesztés').click();
  await page.locator('#inlineText').fill('Piszkozat');
  await button(page, 'A').click();
  await button(page, 'B').click();
  await expect(page.locator('#inlineText')).toHaveValue('Piszkozat');
  await button(page, 'Mégsem').click();
  await expect(page.locator('.note-text')).toHaveText('Kettő');
  await button(page, 'B – műveletek').click();
  await button(page, 'Jegyzet törlése').click();
  await button(page, 'Törlés').click();
  await expect.poll(async () => (await serverCards(request)).map((c) => c.name)).toEqual(['A']);
});
test('share target saves a note and returns home', async ({ page, request }) => {
  await page.goto('./#/share-target?title=Men%C3%BC&text=Alma');
  await expect(page.locator('.note-text')).toHaveText('Alma');
  await expect.poll(async () => (await serverCards(request))[0]?.name).toBe('Menü');
  await page.goBack();
  await expect(page.locator('.chooser button')).toHaveCount(1);
  expect(await serverCards(request)).toHaveLength(1);
});
