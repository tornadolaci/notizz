import type { APIRequestContext, Page } from '@playwright/test';
import fs from 'fs';

// Optional, isolated production build on loopback with the real PHP API.
const port = Number(process.env.NOTIZZ_TEST_PORT);
export const ORIGIN = port ? 'http://127.0.0.1:' + port : 'http://localhost:5199';
export const API_BASE = port ? ORIGIN + '/app/notizz/api' : 'http://localhost:8080/api';
const directory = process.env.NOTIZZ_TEST_DIR || 'tests/e2e/.auth';
export const TEST_EMAIL = 'e2e-playwright@example.com';
export const TEST_PASSWORD = 'e2eTitok123';
export const STATE_PATH = directory + '/state.json';
export const TOKEN_PATH = directory + '/token.txt';

export function authHeaders(): Record<string, string> {
  const token = fs.readFileSync(TOKEN_PATH, 'utf-8').trim();
  // X-Auth-Token: same channel the app uses (Authorization also works locally)
  return { 'X-Auth-Token': token };
}

/**
 * Delete every note and todo of the shared test account so each test
 * starts from a clean slate (replaces the old IndexedDB wipe).
 */
export async function resetData(request: APIRequestContext): Promise<void> {
  const headers = authHeaders();
  for (const kind of ['notes', 'todos'] as const) {
    const response = await request.get(`${API_BASE}/${kind}`, { headers });
    const items = (await response.json()) as Array<{ id: string }>;
    for (const item of items) {
      await request.delete(`${API_BASE}/${kind}/${item.id}`, { headers });
    }
  }
}

export function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true });
}
export async function fresh(page: Page, request: APIRequestContext) {
  await resetData(request);
  await page.goto('./');
  await page.locator('.welcome').waitFor();
}
export async function newList(page: Page, title: string, ...items: string[]) {
  await page.locator('#create').click();
  await button(page, 'Új lista').click();
  await page.locator('#listname').fill(title);
  await button(page, 'Létrehozás').click();
  for (const [index, name] of items.entries()) {
    await page.locator('#product').fill(name);
    await button(page, index === items.length - 1 ? 'Hozzáadás' : '+ Következő').click();
  }
}
export async function writeNote(page: Page, title: string, text: string) {
  await page.locator('#create').click();
  await button(page, 'Új jegyzet').click();
  await page.locator('#inlineTitle').fill(title);
  await page.locator('#inlineText').fill(text);
  await button(page, 'Mentés').click();
}
export async function serverCards(request: APIRequestContext) {
  const response = await request.get(API_BASE + '/sync', { headers: authHeaders() });
  if (!response.ok()) throw Error('sync HTTP ' + response.status());
  return (await response.json()).cards;
}
