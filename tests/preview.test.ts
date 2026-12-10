import assert from 'node:assert/strict';
import test from 'node:test';
import { createPreview } from '../src/preview';
import { PRESETS } from '../src/core/presets';

test('preview contains all landing sections, local anchors, and no remote resources', () => {
  for (const preset of PRESETS) {
    const html = createPreview(preset.document);
    assert.match(html, /<main>/);
    assert.match(html, /id="hero-heading"/);
    assert.match(html, /id="approach"/);
    assert.match(html, /id="pricing"/);
    assert.match(html, /<footer>/);
    assert.doesNotMatch(html, /<script\b|<iframe\b|<form\b|<img\b/i);
    assert.doesNotMatch(html, /(?:src|href)=["'](?!about:srcdoc#)/i);
    assert.match(html, /prefers-reduced-motion: reduce/);
    assert.match(html, /connect-src 'none'/);
    assert.match(html, /@media \(max-width: 620px\)/);
  }
});

test('every design token is represented in the preview styling', () => {
  const document = structuredClone(PRESETS[0]!.document);
  document.tokens.typography.base = 19;
  document.tokens.typography.ratio = 1.3;
  document.tokens.spacing.unit = 7;
  document.tokens.spacing.section = 72;
  document.tokens.spacing.container = 1120;
  document.tokens.radii.small = 3;
  document.tokens.radii.medium = 9;
  document.tokens.radii.large = 17;
  document.tokens.motion.duration = 170;
  const html = createPreview(document);
  for (const value of Object.values(document.tokens.colors)) assert.ok(html.includes(value));
  for (const name of ['heading', 'body', 'mono'] as const) assert.ok(html.includes(document.tokens.typography[name]));
  assert.match(html, /--base: 19px;/);
  assert.match(html, /--type-1: 24\.7px;/);
  assert.match(html, /--unit: 7px;/);
  assert.match(html, /--section: 72px;/);
  assert.match(html, /--container: 1120px;/);
  assert.match(html, /--radius-sm: 3px;/);
  assert.match(html, /--radius-md: 9px;/);
  assert.match(html, /--radius-lg: 17px;/);
  assert.match(html, /--duration: 170ms;/);
  for (const name of ['shadow-card', 'shadow-elevated', 'heading-weight', 'line-height', 'ease']) {
    assert.ok(html.includes(`var(--${name})`), `${name} must affect rendered content`);
  }
});

test('document metadata is escaped and rationale is never rendered as HTML', () => {
  const document = structuredClone(PRESETS[0]!.document);
  document.name = '<img src=x onerror=alert(1)> & "paper"';
  document.rationale = '<script>window.parent.postMessage("unsafe", "*")</script>';
  const html = createPreview(document);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt; &amp; &quot;paper&quot;/);
  assert.doesNotMatch(html, /<img|<script|postMessage/);
});

test('invalid CSS tokens cannot become executable preview markup', () => {
  const document = structuredClone(PRESETS[0]!.document);
  document.tokens.colors.accent = '</style><script>alert(1)</script>';
  assert.throws(() => createPreview(document));
  document.tokens.colors.accent = '#aa4400';
  document.tokens.shadows.card = 'url(https://untrusted.invalid)';
  assert.throws(() => createPreview(document));
});

test('light accent fills keep readable preview text without altering exported tokens', () => {
  const document = structuredClone(PRESETS.find((preset) => preset.id === 'brutalist-mono')!.document);
  const original = structuredClone(document);
  const html = createPreview(document);
  assert.ok(html.includes(`--accent: ${document.tokens.colors.accent};`));
  assert.ok(html.includes(`--accent-ink: ${document.tokens.colors.text};`));
  assert.deepEqual(document, original);
});
