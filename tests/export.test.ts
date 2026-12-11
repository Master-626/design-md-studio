import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { parseDesign } from '../src/core/design';
import { exportAgentRules, exportCSS, exportDesignJSON, exportTailwindV3, exportTailwindV4 } from '../src/core/export';
import { PRESETS } from '../src/core/presets';

const document = PRESETS.find((preset) => preset.id === 'warm-paper')!.document;

test('JSON export preserves every preset as a complete versioned design', () => {
  for (const { document } of PRESETS) {
    assert.deepEqual(JSON.parse(exportDesignJSON(document)), document);
  }
});

test('JSON export validates tokens and retains Markdown whitespace and Unicode', () => {
  const custom = structuredClone(document);
  custom.rationale = '# 设计\r\nKeep "quotes" and trailing spaces.  \r\n';
  custom.tokens.colors.accent = '#AABBCC';
  const json = exportDesignJSON(custom);
  custom.tokens.colors.accent = '#aabbcc';
  assert.deepEqual(JSON.parse(json), custom);
  assert.ok(json.endsWith('\n'));
  custom.tokens.colors.accent = 'red';
  assert.throws(() => exportDesignJSON(custom), /six-digit hex/);
});

test('CSS export contains all token families, a calculated scale and reduced motion', () => {
  const css = exportCSS(document);
  assert.match(css, /--color-accent: #a44b32;/);
  assert.match(css, /--color-accent-text: #fffaf2;/);
  assert.match(css, /--font-heading: Georgia, serif;/);
  assert.match(css, /--text-lg: 20px;/);
  assert.match(css, /--space-6: 48px;/);
  assert.match(css, /--container-width: 1160px;/);
  assert.match(css, /--radius-large: 16px;/);
  assert.match(css, /--shadow-elevated:/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /--motion-duration: 0ms/);
  assert.doesNotMatch(css, /@import|https?:\/\//);
});

test('Tailwind v3 export is executable ESM configuration with exact token values', () => {
  const snippet = exportTailwindV3(document);
  const config = runInNewContext(snippet.replace('export default ', 'result = '), {}) as { theme: { extend: Record<string, Record<string, unknown>> } };
  assert.equal(config.theme.extend.colors?.accent, '#a44b32');
  assert.equal(config.theme.extend.colors?.['accent-text'], '#fffaf2');
  assert.equal(config.theme.extend.spacing?.['6'], '48px');
  assert.equal(config.theme.extend.maxWidth?.page, '1160px');
  assert.equal(config.theme.extend.transitionDuration?.design, '220ms');
  assert.equal(config.theme.extend.fontWeight?.display, '400');
  assert.equal(config.theme.extend.fontWeight?.heading, undefined, 'weight utilities must not collide with the font-heading family utility');
  assert.match(snippet, /motion-reduce:transition-none/);
});

test('Tailwind v4 export uses theme namespaces and includes motion fallback', () => {
  const css = exportTailwindV4(document);
  assert.match(css, /@import "tailwindcss";/);
  assert.match(css, /@theme \{/);
  assert.match(css, /--spacing-6: 48px;/);
  assert.match(css, /--container-page: 1160px;/);
  assert.match(css, /--text-lg--line-height: 1.65;/);
  assert.match(css, /--font-weight-display: 400;/);
  assert.match(css, /--shadow-card:/);
  assert.match(css, /--default-transition-duration: 0ms;/);
  assert.doesNotMatch(css, /var\(--color-accent\)/);
});

test('agent rules carry a complete parseable snapshot and safely enclose Markdown fences', () => {
  const custom = structuredClone(document);
  custom.rationale = '## Rationale\n\n```html\n<section>Own content</section>\n```\n';
  const rules = exportAgentRules(custom);
  assert.match(rules, /Read DESIGN.md at the repository root/);
  assert.match(rules, /prefers-reduced-motion/);
  const opening = '````markdown\n';
  const start = rules.indexOf(opening) + opening.length;
  const end = rules.lastIndexOf('\n````\n');
  assert.ok(start >= opening.length && end > start);
  assert.deepEqual(parseDesign(rules.slice(start, end)), custom);
});

test('all exports reject unsafe tokens and ignore markup in document names', () => {
  const custom = structuredClone(document);
  custom.name = '*/ </style><script>alert(1)</script>';
  for (const exportFn of [exportCSS, exportTailwindV3, exportTailwindV4]) assert.doesNotMatch(exportFn(custom), /<script>/);
  custom.tokens.motion.easing = 'url(https://example.invalid)';
  for (const exportFn of [exportCSS, exportTailwindV3, exportTailwindV4, exportAgentRules]) assert.throws(() => exportFn(custom), /easing/);
});
