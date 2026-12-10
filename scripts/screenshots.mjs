import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '@playwright/test';
import { PRESETS } from '../src/core/presets.ts';
import { SAMPLE_GENERIC } from '../src/core/samples.ts';
import { createPreview } from '../src/preview.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const docs = resolve(root, 'docs');
const port = 4175;
const origin = 'http://127.0.0.1:' + port;
const address = origin + '/design-md-studio/';
let server;
let browser;
let serverOutput = '';

try {
  await mkdir(docs, { recursive: true });
  server = spawn(process.execPath, [resolve(root, 'node_modules/vite/bin/vite.js'), 'preview',
    '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
    cwd: root, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let spawnError;
  server.on('error', (error) => { spawnError = error; });
  for (const stream of [server.stdout, server.stderr]) {
    stream.on('data', (data) => { serverOutput = (serverOutput + data.toString()).slice(-10_000); });
  }
  let ready = false;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (spawnError) throw spawnError;
    if (server.exitCode !== null) throw new Error('Preview server exited:\n' + serverOutput);
    try {
      const response = await fetch(address);
      if (response.ok) { ready = true; break; }
    } catch { /* wait for the process to bind */ }
    await delay(200);
  }
  if (!ready) throw new Error('Preview server did not start. Run npm run build first.\n' + serverOutput);
  browser = await chromium.launch({
    ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}),
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  const context = await browser.newContext({ viewport: { width: 1512, height: 1120 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.goto(address, { waitUntil: 'networkidle' });
  await page.frameLocator('#live-preview').getByRole('heading', { level: 1 }).waitFor();
  await page.screenshot({ path: resolve(docs, 'studio.png'), fullPage: true, animations: 'disabled' });

  await page.getByRole('button', { name: 'Design check', exact: true }).click();
  await page.getByRole('button', { name: 'The familiar one', exact: false }).click();
  await page.locator('#score-value').filter({ hasText: /^100$/ }).waitFor();
  await page.screenshot({ path: resolve(docs, 'checker.png'), fullPage: true, animations: 'disabled', style: '#toast { visibility: hidden; }' });

  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await page.getByRole('button', { name: 'CSS variables', exact: true }).click();
  await page.screenshot({ path: resolve(docs, 'export.png'), fullPage: true, animations: 'disabled', style: '#toast { visibility: hidden; }' });

  const mobile = await context.newPage();
  await mobile.setViewportSize({ width: 390, height: 844 });
  await mobile.goto(address, { waitUntil: 'networkidle' });
  await mobile.frameLocator('#live-preview').getByRole('heading', { level: 1 }).waitFor();
  // Ensure the below-the-fold iframe is composited before the full-page capture.
  await mobile.locator('#live-preview').scrollIntoViewIfNeeded();
  await mobile.screenshot({ path: resolve(docs, 'mobile-preview.png'), animations: 'disabled' });
  await mobile.screenshot({ path: resolve(docs, 'mobile.png'), fullPage: true, animations: 'disabled' });

  const examples = await context.newPage();
  await examples.setViewportSize({ width: 1200, height: 900 });
  // These are repository-owned synthetic fixtures, never uploaded user input.
  await examples.setContent(SAMPLE_GENERIC, { waitUntil: 'load' });
  await examples.screenshot({ path: resolve(docs, 'before.png'), animations: 'disabled' });
  const warm = PRESETS.find((preset) => preset.id === 'warm-paper');
  await examples.setContent(createPreview(warm.document), { waitUntil: 'load' });
  await examples.screenshot({ path: resolve(docs, 'after.png'), animations: 'disabled' });
  if (pageErrors.length) throw new Error('Browser errors during screenshots: ' + pageErrors.join('; '));
  console.log('Wrote docs/studio.png, checker.png, export.png, mobile.png, mobile-preview.png, before.png, and after.png.');
} finally {
  await browser?.close();
  if (server && server.exitCode === null) server.kill();
}
