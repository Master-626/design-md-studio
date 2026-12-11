import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import type { Download, Page } from '@playwright/test';

const workspaceKey = 'design-md-studio.workspace.v1';

async function openStudio(page: Page): Promise<void> {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Design with intent.' })).toBeVisible();
  await expect(page.frameLocator('#live-preview').getByRole('heading', { name: 'Make room for what matters.' })).toBeVisible();
}

async function goTo(page: Page, name: 'Studio' | 'Design check' | 'Export'): Promise<void> {
  await page.getByRole('navigation', { name: 'Workspace' }).getByRole('button', { name, exact: true }).click();
}

async function source(page: Page): Promise<string> {
  await page.getByRole('button', { name: 'Source', exact: true }).click();
  return page.getByRole('textbox', { name: 'DESIGN.md source' }).inputValue();
}

async function downloadedText(download: Download): Promise<string> {
  const path = await download.path();
  if (!path) throw new Error('Browser did not provide the downloaded file.');
  return readFile(path, 'utf8');
}

test('visual edits update DESIGN.md and the real landing-page styles', async ({ page }) => {
  await openStudio(page);
  await page.getByRole('textbox', { name: 'Canvas hex color' }).fill('#e8f0eb');
  await expect(page.frameLocator('#live-preview').locator('body')).toHaveCSS('background-color', 'rgb(232, 240, 235)');
  await page.locator('summary').filter({ hasText: 'Design rationale' }).click();
  const rationale = '# A useful beginning\n\nKeep the reading line short.\n\n- Use a steady rhythm.\n';
  await page.getByLabel('The reasons behind the choices').fill(rationale);
  const text = await source(page);
  expect(text).toContain('#e8f0eb');
  expect(text).toContain(rationale);
  await expect(page.getByRole('textbox', { name: 'DESIGN.md source' })).toHaveAttribute('aria-invalid', 'false');
});

test('valid source edits synchronize the form; invalid edits preserve the last valid preview', async ({ page }) => {
  await openStudio(page);
  const text = (await source(page)).replace(/^name:.*$/m, 'name: Morning study').replace(/^(\s+base:).*$/m, '$1 18');
  const editor = page.getByRole('textbox', { name: 'DESIGN.md source' });
  await editor.fill(text);
  await expect(page.locator('#source-status')).toHaveText('Valid document. Preview is in sync.');
  await page.getByRole('button', { name: 'Visual', exact: true }).click();
  await expect(page.getByLabel('SYSTEM NAME', { exact: true })).toHaveValue('Morning study');
  await page.locator('summary').filter({ hasText: 'Typography' }).click();
  await expect(page.getByLabel('Base size', { exact: true })).toHaveValue('18');
  await expect(page.frameLocator('#live-preview').locator('html')).toHaveCSS('font-size', '18px');
  await source(page);
  await editor.fill('---\nversion: 1\nname: [unfinished\n---\nKeep this draft.');
  await expect(editor).toHaveAttribute('aria-invalid', 'true');
  await expect(page.frameLocator('#live-preview').locator('html')).toHaveCSS('font-size', '18px');
  await page.getByRole('button', { name: 'Visual', exact: true }).click();
  await expect(page.getByLabel('SYSTEM NAME', { exact: true })).toBeDisabled();
  await goTo(page, 'Export');
  await expect(page.locator('#export-warning')).toContainText('last valid design');
  await expect(page.locator('#export-code')).toContainText('Morning study');
  await goTo(page, 'Studio');
  await source(page);
  await page.getByRole('button', { name: 'Restore last valid source' }).click();
  await expect(editor).toHaveAttribute('aria-invalid', 'false');
  await expect(editor).toHaveValue(text);
});

test('preset changes are reversible through undo and redo', async ({ page }) => {
  await openStudio(page);
  await page.getByRole('button', { name: /^Swiss Editorial/ }).click();
  await expect(page.getByLabel('SYSTEM NAME', { exact: true })).toHaveValue('Swiss Editorial');
  await expect(page.getByRole('button', { name: /^Swiss Editorial/ })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Undo edit', exact: true }).click();
  await expect(page.getByLabel('SYSTEM NAME', { exact: true })).toHaveValue('Warm Paper');
  await page.getByRole('button', { name: 'Redo edit', exact: true }).click();
  await expect(page.getByLabel('SYSTEM NAME', { exact: true })).toHaveValue('Swiss Editorial');
  await page.getByRole('button', { name: /^Industrial Grid/ }).click();
  await expect(page.getByLabel('SYSTEM NAME', { exact: true })).toHaveValue('Industrial Grid');
  await expect(page.getByRole('textbox', { name: 'Accent hex color', exact: true })).toHaveValue('#235844');
});

test('valid edits and an unfinished source draft survive a reload', async ({ page }) => {
  await openStudio(page);
  await page.getByLabel('SYSTEM NAME', { exact: true }).fill('Saved reading room');
  await page.getByRole('textbox', { name: 'Canvas hex color' }).fill('#e8f0eb');
  await page.reload();
  await expect(page.getByLabel('SYSTEM NAME', { exact: true })).toHaveValue('Saved reading room');
  await expect(page.getByRole('textbox', { name: 'Canvas hex color' })).toHaveValue('#e8f0eb');
  await source(page);
  const unfinished = '---\nversion: 1\nname: [unfinished\n---\nDo not lose this thought.';
  await page.getByRole('textbox', { name: 'DESIGN.md source' }).fill(unfinished);
  await expect(page.getByRole('textbox', { name: 'DESIGN.md source' })).toHaveAttribute('aria-invalid', 'true');
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'DESIGN.md source' })).toHaveValue(unfinished);
  await expect(page.getByRole('textbox', { name: 'DESIGN.md source' })).toHaveAttribute('aria-invalid', 'true');
  await expect(page.frameLocator('#live-preview').locator('body')).toHaveCSS('background-color', 'rgb(232, 240, 235)');
  await page.getByRole('button', { name: 'Restore last valid source' }).click();
  await expect(page.getByRole('textbox', { name: 'DESIGN.md source' })).toHaveAttribute('aria-invalid', 'false');
  expect(await page.getByRole('textbox', { name: 'DESIGN.md source' }).inputValue()).toContain('Saved reading room');
});

test('DESIGN.md imports and exports preserve the complete design and reject malformed files', async ({ page }) => {
  await openStudio(page);
  const imported = (await source(page)).replace(/^name:.*$/m, 'name: Imported field notes') + '\n## Imported note\n\nA licensed local document.\n';
  await page.locator('#design-file').setInputFiles({ name: 'local-design.md', mimeType: 'text/markdown', buffer: Buffer.from(imported) });
  await page.getByRole('button', { name: 'Visual', exact: true }).click();
  await expect(page.getByLabel('SYSTEM NAME', { exact: true })).toHaveValue('Imported field notes');
  await goTo(page, 'Export');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download', exact: true }).click()]);
  expect(download.suggestedFilename()).toBe('DESIGN.md');
  const exported = await downloadedText(download);
  expect(exported).toContain('name: Imported field notes');
  expect(exported).toContain('## Imported note\n\nA licensed local document.\n');
  await goTo(page, 'Studio');
  await page.locator('#design-file').setInputFiles({ name: 'broken.md', mimeType: 'text/markdown', buffer: Buffer.from('This has no frontmatter.') });
  await expect(page.locator('#global-notice')).toBeVisible();
  await expect(page.getByLabel('SYSTEM NAME', { exact: true })).toHaveValue('Imported field notes');
});

test('the worker checks original examples deterministically and downloads an explainable report', async ({ page }) => {
  await openStudio(page);
  await goTo(page, 'Design check');
  await page.getByRole('button', { name: 'The familiar one' }).click();
  await expect(page.locator('#score-value')).toHaveText('100');
  await expect(page.locator('#score-level')).toHaveText('Highly generic');
  await expect(page.locator('.finding').first()).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Report', exact: true }).click()]);
  const report = JSON.parse(await downloadedText(download)) as { score: number; findings: { fix: string; evidence: string }[] };
  expect(report.score).toBe(100);
  expect(report.findings.length).toBeGreaterThan(3);
  expect(report.findings.every((finding) => finding.fix.length > 0 && finding.evidence.length > 0)).toBe(true);
  await page.getByRole('button', { name: 'A considered one' }).click();
  await expect(page.locator('#score-value')).toHaveText('0');
  await expect(page.locator('#findings-count')).toHaveText('0 patterns to consider');
  await page.getByRole('button', { name: 'The familiar one' }).click();
  await expect(page.locator('#score-value')).toHaveText('100');
});

test('changed source marks the report stale until the keyboard shortcut reruns it', async ({ page }) => {
  await openStudio(page);
  await goTo(page, 'Design check');
  await page.getByRole('button', { name: 'The familiar one' }).click();
  await expect(page.locator('#score-value')).toHaveText('100');
  const editor = page.getByRole('textbox', { name: 'HTML and CSS to check' });
  await editor.fill('body { font-family: Georgia, serif; color: #242424; }');
  await expect(page.locator('#report-state')).toHaveText('SOURCE CHANGED');
  await expect(page.locator('#score-value')).toHaveText('100');
  await editor.press('Control+Enter');
  await expect(page.locator('#score-value')).toHaveText('0');
  await expect(page.locator('#report-state')).toHaveText('LOCAL CHECK COMPLETE');
});

test('untrusted checker HTML is analyzed as text and never executed or loaded', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await openStudio(page);
  await goTo(page, 'Design check');
  const malicious = '<script>window.__sourceExecuted=true;fetch("https://example.invalid/collect")</script>\n<img src="https://example.invalid/image" onerror="window.__sourceExecuted=true">\n<style>body{font-family:Inter,sans-serif}</style>';
  await page.getByRole('textbox', { name: 'HTML and CSS to check' }).fill(malicious);
  await page.getByRole('button', { name: 'Run local check' }).click();
  await expect(page.locator('#report-state')).toHaveText('LOCAL CHECK COMPLETE');
  expect(await page.evaluate(() => Reflect.get(window, '__sourceExecuted'))).toBeUndefined();
  expect(requests.some((url) => url.includes('example.invalid'))).toBe(false);
  await expect(page.locator('#findings script, #findings img')).toHaveCount(0);
  await page.locator('.finding-evidence summary').first().click();
  await expect(page.locator('.finding-evidence code').first()).toBeVisible();
});

test('HTML and CSS uploads run locally and unsupported uploads retain the previous source', async ({ page }) => {
  await openStudio(page);
  await goTo(page, 'Design check');
  const uploaded = 'body { color: #222222; font-family: Georgia, serif; }';
  await page.locator('#check-file').setInputFiles({ name: 'page.css', mimeType: 'text/css', buffer: Buffer.from(uploaded) });
  await expect(page.locator('#score-value')).toHaveText('0');
  await expect(page.getByRole('textbox', { name: 'HTML and CSS to check' })).toHaveValue(uploaded);
  await page.locator('#check-file').setInputFiles({ name: 'binary.png', mimeType: 'image/png', buffer: Buffer.from([137, 80, 78, 71]) });
  await expect(page.locator('#check-error')).toContainText('Unsupported file type');
  await expect(page.getByRole('textbox', { name: 'HTML and CSS to check' })).toHaveValue(uploaded);
});

test('all six export formats download the exact visible code and clipboard copying works', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openStudio(page);
  await page.getByLabel('SYSTEM NAME', { exact: true }).fill('Workshop system');
  await goTo(page, 'Export');
  const formats = [
    ['DESIGN.md', 'DESIGN.md'],
    ['CSS variables', 'design-tokens.css'],
    ['Tailwind v3', 'tailwind.config.mjs'],
    ['Tailwind v4', 'design-theme.css'],
    ['JSON', 'design.json'],
    ['Agent rules', 'AGENT-RULES.md'],
  ] as const;
  for (const [label, filename] of formats) {
    await page.getByRole('group', { name: 'Export format' }).getByRole('button', { name: label, exact: true }).click();
    const code = await page.locator('#export-code').textContent();
    expect(code?.length).toBeGreaterThan(100);
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download', exact: true }).click()]);
    expect(download.suggestedFilename()).toBe(filename);
    const content = await downloadedText(download);
    expect(content).toBe(code);
    if (filename === 'design.json') {
      expect(JSON.parse(content)).toMatchObject({
        version: 1,
        name: 'Workshop system',
        tokens: { colors: { accent: '#a44b32' } },
        rationale: expect.any(String),
      });
    }
  }
  await page.getByRole('button', { name: 'Copy', exact: true }).click();
  await expect(page.locator('#toast-message')).toHaveText('AGENT-RULES.md copied.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await page.locator('#export-code').textContent());
});

test('clipboard confirmation names the file copied even after switching formats', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.clipboard.writeText = () => new Promise<void>((resolve) => {
      window.addEventListener('clipboard-test-complete', () => resolve(), { once: true });
    });
  });
  await openStudio(page);
  await goTo(page, 'Export');
  await page.getByRole('button', { name: 'Copy', exact: true }).click();
  await page.getByRole('button', { name: 'CSS variables', exact: true }).click();
  await page.evaluate(() => window.dispatchEvent(new Event('clipboard-test-complete')));
  await expect(page.locator('#toast-message')).toHaveText('DESIGN.md copied.');
});

test('clipboard denial offers a usable selected-text fallback', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.clipboard, 'writeText', { value: () => Promise.reject(new DOMException('Denied', 'NotAllowedError')) });
  });
  await openStudio(page);
  await goTo(page, 'Export');
  await page.getByRole('button', { name: 'Copy', exact: true }).click();
  await expect(page.locator('#toast-message')).toContainText('Code selected');
  // Browser selections omit the final visual line break in a preformatted block.
  expect((await page.evaluate(() => window.getSelection()?.toString()))?.trimEnd()).toBe((await page.locator('#export-code').textContent())?.trimEnd());
});

test('mobile layouts fit the viewport and dialogs return keyboard focus after dismissal', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openStudio(page);
  for (const width of [375, 320]) {
    await page.setViewportSize({ width, height: 812 });
    for (const view of ['Studio', 'Design check', 'Export'] as const) {
      await goTo(page, view);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }
  }
  const opener = page.getByRole('button', { name: 'About this studio', exact: true });
  await opener.click();
  await expect(page.getByRole('dialog', { name: 'Your browser is the workspace.' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#help-dialog')).not.toBeVisible();
  await expect(opener).toBeFocused();
  await opener.click();
  await page.mouse.click(2, 2);
  await expect(page.locator('#help-dialog')).not.toBeVisible();
  await expect(opener).toBeFocused();
});

test('the sandboxed landing-page navigation stays inside the preview', async ({ page }) => {
  await openStudio(page);
  const frame = page.frameLocator('#live-preview');
  await frame.getByRole('link', { name: 'Pricing', exact: true }).click();
  await expect(frame.getByRole('heading', { name: 'Everything you need. Space for what comes next.' })).toBeVisible();
  expect(page.url()).toMatch(/\/design-md-studio\/$/);
  await expect(page.locator('#live-preview')).toHaveAttribute('sandbox', '');
  await page.getByRole('button', { name: 'Mobile preview', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Mobile preview', exact: true })).toHaveAttribute('aria-pressed', 'true');
  expect(await frame.locator('html').evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
  await frame.getByRole('link', { name: 'Back to the beginning', exact: false }).click();
  await expect(frame.getByRole('heading', { name: 'Make room for what matters.' })).toBeVisible();
});

test('reduced-motion preferences disable transitions in the studio and its preview', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openStudio(page);
  await expect(page.locator('.preview-window')).toHaveCSS('transition-duration', '0s');
  const frame = page.frameLocator('#live-preview');
  await expect(frame.getByRole('link', { name: 'Explore the approach' })).toHaveCSS('transition-duration', '0s');
  await expect(frame.locator('html')).toHaveCSS('scroll-behavior', 'auto');
});

test('reset requires a concrete choice, preserves cancelled edits, and can be undone', async ({ page }) => {
  await openStudio(page);
  await page.getByLabel('SYSTEM NAME', { exact: true }).fill('Keep this design');
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await page.getByRole('button', { name: 'Keep editing', exact: true }).click();
  await expect(page.getByLabel('SYSTEM NAME', { exact: true })).toHaveValue('Keep this design');
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await page.getByRole('button', { name: 'Reset workspace', exact: true }).click();
  await expect(page.getByLabel('SYSTEM NAME', { exact: true })).toHaveValue('Warm Paper');
  expect(await page.evaluate((key) => localStorage.getItem(key), workspaceKey)).toBeNull();
  await page.getByRole('button', { name: 'Undo edit', exact: true }).click();
  await expect(page.getByLabel('SYSTEM NAME', { exact: true })).toHaveValue('Keep this design');
});

test('a corrupted saved workspace recovers visibly and unavailable storage remains usable', async ({ page }) => {
  await openStudio(page);
  await page.evaluate((key) => localStorage.setItem(key, '{broken'), workspaceKey);
  await page.reload();
  await expect(page.locator('#global-notice')).toContainText('could not be restored');
  await expect(page.getByLabel('SYSTEM NAME', { exact: true })).toHaveValue('Warm Paper');
  await page.evaluate(() => {
    Object.defineProperty(Storage.prototype, 'setItem', { value() { throw new DOMException('Storage blocked', 'QuotaExceededError'); } });
  });
  await page.getByLabel('SYSTEM NAME', { exact: true }).fill('Session design');
  await expect(page.locator('#save-status')).toContainText('Session only');
  await goTo(page, 'Export');
  await expect(page.locator('#export-code')).toContainText('Session design');
});

test('production assets and checker workers load only from the application origin without browser errors', async ({ page, baseURL }) => {
  const errors: string[] = [];
  const requests: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => requests.push(request.url()));
  await openStudio(page);
  await goTo(page, 'Design check');
  await page.getByRole('button', { name: 'The familiar one' }).click();
  await expect(page.locator('#score-value')).toHaveText('100');
  await goTo(page, 'Export');
  await expect(page.locator('#export-code')).not.toBeEmpty();
  const httpRequests = requests.filter((url) => /^https?:/.test(url));
  expect(httpRequests.length).toBeGreaterThan(2);
  expect(baseURL).toBeDefined();
  expect(httpRequests.every((url) => url.startsWith(baseURL!))).toBe(true);
  expect(errors).toEqual([]);
});

test('returning from a cached page lifecycle starts a fresh working checker', async ({ page }) => {
  await openStudio(page);
  await goTo(page, 'Design check');
  await page.getByRole('button', { name: 'The familiar one' }).click();
  await expect(page.locator('#score-value')).toHaveText('100');
  await page.evaluate(() => {
    window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  });
  await expect(page.getByRole('button', { name: 'Run local check' })).toBeEnabled();
  await page.getByRole('button', { name: 'A considered one' }).click();
  await expect(page.locator('#score-value')).toHaveText('0');
  await expect(page.locator('#report-state')).toHaveText('LOCAL CHECK COMPLETE');
});
