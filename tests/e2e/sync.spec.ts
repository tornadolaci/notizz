import { test, expect } from '@playwright/test';
import { createServer, request as forward } from 'node:http';
import {
  API_BASE,
  TEST_EMAIL,
  TEST_PASSWORD,
  ORIGIN,
  authHeaders,
  button,
  fresh,
  newList,
  serverCards,
  STATE_PATH,
  writeNote,
} from './helpers';

test.beforeEach(async ({ page, request }) => fresh(page, request));

test('offline cold start, independent checks and automatic reconnect', async ({
  page,
  context,
  browser,
  request,
}) => {
  test.skip(
    !process.env.NOTIZZ_TEST_PORT,
    'Needs an installed production worker and network emulation'
  );
  test.setTimeout(30000);
  // WebKit's setOffline can reject the navigation before the worker runs.
  // Cut the test server connection instead, leaving the browser's radio online.
  const webkit = browser.browserType().name() === 'webkit';
  let offline = false;
  const proxy = createServer((req, res) => {
    if (offline) return req.socket.destroy();
    const upstream = forward(
      ORIGIN + req.url,
      { method: req.method, headers: req.headers },
      (incoming) => {
        res.writeHead(incoming.statusCode!, incoming.headers);
        incoming.pipe(res);
      }
    );
    upstream.on('error', () => res.destroy());
    req.pipe(upstream);
  });
  const primary = page.url();
  if (webkit) {
    await new Promise<void>((resolve) => proxy.listen(0, '127.0.0.1', resolve));
    const address = proxy.address();
    if (!address || typeof address === 'string') throw Error('missing test port');
    const target = 'http://127.0.0.1:' + address.port;
    // Seed the new origin before its first render. Reloading mid-install can
    // interrupt the service worker's initial precache in an ephemeral WebKit tab.
    await page.addInitScript(
      ({ target, token }) => {
        if (location.origin === target) localStorage.setItem('notizz_auth_token', token);
      },
      { target, token: authHeaders()['X-Auth-Token']! }
    );
    await page.goto(target + '/app/notizz/');
    await page.locator('.welcome').waitFor();
  }
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await newList(page, 'Bolt', 'Tej', 'Kenyér');
  await expect.poll(async () => (await serverCards(request))[0]?.items?.length).toBe(2);
  const other = await browser.newContext({ storageState: STATE_PATH });
  try {
    const second = await other.newPage();
    const url = page.url();
    await second.goto(primary);
    const rows = second.getByRole('checkbox');
    await expect(rows).toHaveCount(2);
    offline = true;
    if (!webkit) await context.setOffline(true);
    await page.close();
    const local = await context.newPage();
    const response = await local.goto(url);
    if (browser.browserType().name() === 'chromium')
      expect(response?.fromServiceWorker()).toBe(true);
    await expect(local.getByRole('checkbox')).toHaveCount(2);
    await local.getByRole('checkbox').first().click();
    await expect(local.locator('#settings')).toBeVisible();
    await local.locator('#settings').click();
    const queued = local.locator('#sync-detail');
    await expect(queued).toHaveText('A helyi módosítások elküldésre várnak.');
    await expect(queued).toHaveAttribute('data-tone', 'pending');
    await expect(queued).toHaveCSS('font-size', '19px');
    await expect(queued).toHaveCSS(
      'color',
      await local
        .locator('.menu svg')
        .first()
        .evaluate((e) => getComputedStyle(e).color)
    );
    await local.close();
    const reopened = await context.newPage();
    await reopened.goto(url);
    await expect(reopened.getByRole('checkbox').first()).toBeChecked();
    await rows.last().click();
    await expect
      .poll(async () => (await serverCards(request))[0]?.items?.map((r) => r.done))
      .toEqual([false, true]);
    offline = false;
    if (!webkit) await context.setOffline(false);
    await expect(reopened.getByRole('checkbox').last()).toBeChecked({ timeout: 7500 });
    await expect(rows.first()).toBeChecked({ timeout: 7500 });
    await expect
      .poll(async () => (await serverCards(request))[0]?.items?.map((r) => r.done))
      .toEqual([true, true]);
  } finally {
    if (webkit) {
      proxy.close();
      proxy.closeAllConnections();
    }
    await other.close();
  }
});

test('concurrent note editing preserves focus and both versions', async ({
  page,
  browser,
  request,
}) => {
  test.setTimeout(25000);
  await writeNote(page, 'Menü', 'Leves');
  await expect.poll(async () => (await serverCards(request))[0]?.text).toBe('Leves');
  const other = await browser.newContext({ storageState: STATE_PATH });
  try {
    const second = await other.newPage();
    await second.goto(page.url());
    await button(page, 'Szerkesztés').click();
    const editor = page.locator('#inlineText');
    await editor.fill('Alma');
    await button(second, 'Szerkesztés').click();
    await second.locator('#inlineText').fill('Eper');
    await button(second, 'Mentés').click();
    await writeNote(second, 'Másik', 'Kifli');
    await expect(button(page, 'Másik')).toBeVisible({ timeout: 8000 });
    await expect(editor).toBeFocused();
    await expect(editor).toHaveValue('Alma');
    await button(page, 'Mentés').click();
    await expect
      .poll(async () => (await serverCards(request)).map((c) => c.text).sort())
      .toEqual(['Alma', 'Eper', 'Kifli']);
    await expect(page.locator('.title')).toContainText('helyi másolat');
  } finally {
    await other.close();
  }
});

test('lost reply followed by undo honours the latest intention', async ({ page, request }) => {
  test.setTimeout(22000);
  await newList(page, 'Bolt', 'Tej');
  await expect.poll(async () => (await serverCards(request))[0]?.items?.length).toBe(1);
  const check = page.getByRole('checkbox');
  let lost = false;
  await page.route('**/api/sync*', async (route) => {
    if (lost || route.request().method() !== 'POST') return route.continue();
    await route.fetch();
    lost = true;
    await route.abort();
  });
  await check.click();
  await expect.poll(() => lost).toBe(true);
  await expect.poll(async () => (await serverCards(request))[0]?.items?.[0]?.done).toBe(true);
  await check.click();
  await expect
    .poll(async () => (await serverCards(request))[0]?.items?.[0]?.done, { timeout: 8500 })
    .toBe(false);
  await page.reload();
  await expect(check).not.toBeChecked();
});

test('server revocation closes a cached session', async ({ page, request }) => {
  await newList(page, 'Bolt', 'Kifli');
  await expect.poll(async () => (await serverCards(request))[0]?.items?.length).toBe(1);
  const login = await request.post(API_BASE + '/auth/login', {
    data: { email: TEST_EMAIL, password: TEST_PASSWORD },
  });
  expect(login.ok()).toBe(true);
  const { token } = await login.json();
  await page.evaluate((t) => localStorage.setItem('notizz_auth_token', t), token);
  await page.reload();
  await expect(page.getByRole('checkbox')).toHaveCount(1);
  const revoked = await request.post(API_BASE + '/auth/logout', {
    headers: { 'X-Auth-Token': token },
  });
  expect(revoked.ok()).toBe(true);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Bejelentkezés / Regisztráció' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('notizz_auth_token'))).toBeNull();
  await expect(page.locator('.chooser')).toHaveCount(0);
});
