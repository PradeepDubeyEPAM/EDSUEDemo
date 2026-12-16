import { test, expect } from '@playwright/test';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const ALLOWED_DIRS = [path.join('blocks', 'contact-us-form'), 'styles'];
const CONTENT_TYPES = {
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

const AUTHORED_ROWS = [
  'Get in touch',
  'Full name',
  'Email address',
  'Phone number',
  'Send message',
  'Thanks, we will be in touch.',
  'Name is required.',
  'Email looks wrong.',
  'Phone looks wrong.',
];

const SENTINELS = ['E2E-SENTINEL-NAME', 'e2e.sentinel@example.com', '+15550009999'];

const FIXTURE_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>contact-us-form fixture</title>
  <link rel="stylesheet" href="/styles/styles.css">
  <link rel="stylesheet" href="/blocks/contact-us-form/contact-us-form.css">
</head>
<body>
  <main>
    <div>
      <div class="contact-us-form block" data-block-name="contact-us-form">
        ${AUTHORED_ROWS.map((text) => `<div><div>${text}</div></div>`).join('')}
      </div>
    </div>
  </main>
  <script type="module">
    import decorate from '/blocks/contact-us-form/contact-us-form.js';
    document.body.classList.add('appear');
    decorate(document.querySelector('.contact-us-form'));
  </script>
</body>
</html>`;

function leaks(text) {
  const needles = [
    ...SENTINELS,
    ...SENTINELS.map((s) => encodeURIComponent(s)),
    '15550009999',
  ];
  return needles.some((needle) => text.includes(needle));
}

let server;
let baseURL;

test.beforeAll(async () => {
  server = http.createServer(async (req, res) => {
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    } catch {
      res.writeHead(400).end();
      return;
    }

    if (pathname === '/fixture.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(FIXTURE_HTML);
      return;
    }

    const filePath = path.resolve(ROOT, `.${pathname}`);
    const relative = path.relative(ROOT, filePath);
    const allowed = ALLOWED_DIRS.some((dir) => relative.startsWith(`${dir}${path.sep}`));
    if (req.method !== 'GET' || !allowed) {
      res.writeHead(404).end();
      return;
    }

    try {
      const body = await fs.readFile(filePath);
      const type = CONTENT_TYPES[path.extname(filePath)] || 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': type });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  baseURL = `http://127.0.0.1:${server.address().port}`;
});

test.afterAll(async () => {
  await new Promise((resolve) => {
    server.close(resolve);
  });
});

async function openFixture(page) {
  await page.goto(`${baseURL}/fixture.html`);
  await expect(page.getByRole('button', { name: 'Send message' })).toBeVisible();
}

const nameInput = (page) => page.getByLabel('Full name');
const emailInput = (page) => page.getByLabel('Email address');
const phoneInput = (page) => page.getByLabel('Phone number');
const submitButton = (page) => page.getByRole('button', { name: 'Send message' });
const visibleErrors = (page) => page.locator('.contact-us-form-error:visible');

test.describe('contact-us-form block', () => {
  test('shows authored title, visible labels and the submit button', async ({ page }) => {
    await openFixture(page);
    await expect(page.getByRole('heading', { name: 'Get in touch' })).toBeVisible();
    await expect(page.locator('label', { hasText: 'Full name' })).toBeVisible();
    await expect(page.locator('label', { hasText: 'Email address' })).toBeVisible();
    await expect(page.locator('label', { hasText: 'Phone number' })).toBeVisible();
  });

  test('is reachable with the keyboard in field order', async ({ page }) => {
    await openFixture(page);
    const focusedName = () => page.evaluate(() => document.activeElement.name
      || document.activeElement.type);
    await page.keyboard.press('Tab');
    expect(await focusedName()).toBe('name');
    await page.keyboard.press('Tab');
    expect(await focusedName()).toBe('email');
    await page.keyboard.press('Tab');
    expect(await focusedName()).toBe('phone');
    await page.keyboard.press('Tab');
    expect(await focusedName()).toBe('submit');
  });

  test('empty submit shows three errors and focuses the first field', async ({ page }) => {
    await openFixture(page);
    await submitButton(page).click();
    await expect(visibleErrors(page)).toHaveCount(3);
    await expect(page.getByText('Name is required.')).toBeVisible();
    await expect(page.getByText('Email looks wrong.')).toBeVisible();
    await expect(page.getByText('Phone looks wrong.')).toBeVisible();
    await expect(nameInput(page)).toBeFocused();
    await expect(nameInput(page)).toHaveAttribute('aria-invalid', 'true');
    await expect(emailInput(page)).toHaveAttribute('aria-invalid', 'true');
    await expect(phoneInput(page)).toHaveAttribute('aria-invalid', 'true');
  });

  test('rejects a malformed email and phone but keeps the valid name', async ({ page }) => {
    await openFixture(page);
    await nameInput(page).fill('Ada Lovelace');
    await emailInput(page).fill('ada@example');
    await phoneInput(page).fill('abc');
    await submitButton(page).click();
    await expect(visibleErrors(page)).toHaveCount(2);
    await expect(nameInput(page)).toHaveValue('Ada Lovelace');
    await expect(emailInput(page)).toBeFocused();
  });

  test('valid submit shows the thank-you message and clears the form', async ({ page }) => {
    await openFixture(page);
    await nameInput(page).fill('Ada Lovelace');
    await emailInput(page).fill('ada@example.com');
    await phoneInput(page).fill('+1 555 123 4567');
    await submitButton(page).click();
    const status = page.getByRole('status');
    await expect(status).toBeVisible();
    await expect(status).toHaveText('Thanks, we will be in touch.');
    await expect(status).toBeFocused();
    await expect(nameInput(page)).toHaveValue('');
    await expect(emailInput(page)).toHaveValue('');
    await expect(phoneInput(page)).toHaveValue('');
    await expect(visibleErrors(page)).toHaveCount(0);
  });

  test('never sends or logs the entered values', async ({ page }) => {
    const requests = [];
    const consoleMessages = [];
    page.on('request', (request) => {
      requests.push({ url: request.url(), body: request.postData() || '' });
    });
    page.on('console', (message) => consoleMessages.push(message.text()));

    await openFixture(page);
    const pageUrl = page.url();
    const requestsBeforeInput = requests.length;

    await nameInput(page).fill(SENTINELS[0]);
    await emailInput(page).fill('not-an-email');
    await phoneInput(page).fill(SENTINELS[2]);
    await phoneInput(page).press('Enter');
    await expect(visibleErrors(page)).toHaveCount(1);

    await emailInput(page).fill(SENTINELS[1]);
    await submitButton(page).click();
    await expect(page.getByRole('status')).toBeVisible();

    await nameInput(page).fill(SENTINELS[0]);
    await emailInput(page).fill(SENTINELS[1]);
    await phoneInput(page).fill(SENTINELS[2]);
    await phoneInput(page).press('Enter');
    await expect(page.getByRole('status')).toBeVisible();

    expect(page.url()).toBe(pageUrl);
    expect(new URL(page.url()).search).toBe('');
    expect(requests.length).toBe(requestsBeforeInput);
    requests.forEach((request) => {
      expect(leaks(request.url)).toBe(false);
      expect(leaks(request.body)).toBe(false);
    });
    consoleMessages.forEach((message) => expect(leaks(message)).toBe(false));
  });

  test('fits a 320px viewport without horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await openFixture(page);
    await submitButton(page).click();
    await expect(visibleErrors(page)).toHaveCount(3);
    const overflowing = await page.evaluate(() => [...document.querySelectorAll('.contact-us-form, .contact-us-form *')]
      .filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && (rect.left < -0.5 || rect.right > window.innerWidth + 0.5);
      })
      .map((el) => el.tagName.toLowerCase() + (el.className ? `.${el.className}` : '')));
    expect(overflowing).toEqual([]);
  });
});
