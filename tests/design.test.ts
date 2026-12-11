import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DESIGN_LIMITS, parseDesign, serializeDesign, validateDesign } from '../src/core/design';
import { PRESETS } from '../src/core/presets';
import type { DesignDocument } from '../src/core/types';

function fresh(): DesignDocument {
  return structuredClone(PRESETS.find((preset) => preset.id === 'warm-paper')!.document);
}

test('every original preset round trips through real YAML frontmatter', () => {
  for (const { document } of PRESETS) assert.deepEqual(parseDesign(serializeDesign(document)), document);
});

test('Markdown rationale preserves blank lines, YAML-like delimiters, fences, Unicode and trailing spaces', () => {
  const document = fresh();
  document.name = 'Paper: "notes" #1';
  document.rationale = '\n# Intent — 设计\n\n```yaml\naccent: "#123456"\n```\n\n---\nTrailing spaces  \n\n';
  assert.deepEqual(parseDesign(serializeDesign(document)), document);
  document.rationale = '';
  assert.deepEqual(parseDesign(serializeDesign(document)), document);
});

test('BOM and CRLF input is accepted without changing Markdown newlines', () => {
  const document = fresh();
  const source = '\uFEFF' + serializeDesign(document).replaceAll('\n', '\r\n');
  assert.equal(parseDesign(source).rationale, document.rationale.replaceAll('\n', '\r\n'));
});

test('quoted colors and YAML comments are interpreted correctly', () => {
  const document = fresh();
  const source = serializeDesign(document).replace('version: 1', 'version: 1 # schema').replace('name: Warm Paper', 'name: "A: paper # notebook"');
  assert.equal(parseDesign(source).name, 'A: paper # notebook');
  assert.equal(parseDesign(source).tokens.colors.background, document.tokens.colors.background);
});

test('serialized output has a stable canonical order and is idempotent', () => {
  const first = serializeDesign(fresh());
  assert.equal(serializeDesign(parseDesign(first)), first);
  assert.ok(first.indexOf('colors:') < first.indexOf('typography:'));
});

test('missing delimiters, duplicate keys and malformed YAML fail clearly', () => {
  assert.throws(() => parseDesign('name: Paper'), /Line 1/);
  assert.throws(() => parseDesign('---\nname: Paper'), /closing/);
  assert.throws(() => parseDesign(serializeDesign(fresh()).replace('version: 1', 'version: 1\nversion: 1')), /Line \d+.*unique/i);
  assert.throws(() => parseDesign(serializeDesign(fresh()).replace('version: 1', 'version: [1')), /Line \d+/);
});

test('YAML aliases, anchors, explicit tags and prototype keys are rejected', () => {
  const source = serializeDesign(fresh());
  assert.throws(() => parseDesign(source.replace('name: Warm Paper', 'name: &name Warm Paper')), /anchors/);
  assert.throws(() => parseDesign(source.replace('name: Warm Paper', 'name: *missing')), /aliases/);
  assert.throws(() => parseDesign(source.replace('name: Warm Paper', 'name: !!str Warm Paper')), /tags/);
  assert.throws(() => parseDesign(source.replace('name: Warm Paper', '__proto__: polluted\nname: Warm Paper')), /keys/);
  assert.throws(() => parseDesign(source.replace('name: Warm Paper', 'constructor: polluted\nname: Warm Paper')), /keys/);
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
});

test('YAML diagnostics count the opening delimiter in LF and CRLF documents', () => {
  for (const newline of ['\n', '\r\n']) {
    const source = ['---', 'version: 1', 'version: 1', '---', ''].join(newline);
    assert.throws(() => parseDesign(source), /^Error: Line 3: .*unique/i);
  }
});

test('Unicode line separators inside YAML comments do not end frontmatter', () => {
  const document = fresh();
  for (const separator of ['\u2028', '\u2029']) {
    const source = serializeDesign(document).replace('version: 1', `# Comment${separator}---\nversion: 1`);
    assert.deepEqual(parseDesign(source), document);
  }
});

test('missing, unsupported and misspelled tokens do not silently disappear', () => {
  const source = serializeDesign(fresh());
  assert.throws(() => parseDesign(source.replace('version: 1', 'version: 2')), /version must be 1/);
  assert.throws(() => parseDesign(source.replace('    base: 16', '    baseline: 16')), /Unknown field tokens.typography.baseline/);
  assert.throws(() => parseDesign(source.replace(/    base: 16\n/, '')), /Missing required field tokens.typography.base/);
  assert.throws(() => parseDesign(source.replace('name: Warm Paper', 'name: Warm Paper\nrationale: do not silently replace')), /Unknown field frontmatter.rationale/);
});

test('numeric ranges and color syntax are enforced; safe colors normalize', () => {
  const document = fresh();
  document.tokens.colors.accent = '#AABBCC';
  assert.equal(validateDesign(document).tokens.colors.accent, '#aabbcc');
  document.tokens.colors.accent = 'red';
  assert.throws(() => validateDesign(document), /six-digit hex/);
  document.tokens.colors.accent = '#123456';
  document.tokens.typography.ratio = Number.NaN;
  assert.throws(() => validateDesign(document), /ratio/);
  document.tokens.typography.ratio = 1.25;
  document.tokens.typography.weight = 450;
  assert.throws(() => validateDesign(document), /multiple of 100/);
});

test('CSS injection is rejected in every free-form CSS token family', () => {
  const document = fresh();
  for (const attack of ['serif; color:red', 'url(https://example.invalid)', '</style><script>alert(1)</script>', '"unterminated']) {
    document.tokens.typography.heading = attack;
    assert.throws(() => validateDesign(document), /font families/);
  }
  document.tokens.typography.heading = 'Georgia, serif';
  for (const attack of ['0 0 url(x)', '0 0 1px #000; color:red', '0 0 -4px #000', '0 4 10 #000', '0 0 4px rgb(999, 0, 0)', '0 0#fff', '0 0rgba(0, 0, 0, 0.1)']) {
    document.tokens.shadows.card = attack;
    assert.throws(() => validateDesign(document), /shadow/);
  }
  document.tokens.shadows.card = 'none';
  document.tokens.motion.easing = 'ease; color:red';
  assert.throws(() => validateDesign(document), /easing/);
});

test('safe font stacks, layered shadows and bounded cubic bezier are supported', () => {
  const document = fresh();
  document.tokens.typography.heading = '"Local Font", ui-serif, serif';
  document.tokens.shadows.card = '0 2px 8px rgba(0, 0, 0, 0.1), inset 0 0 1px #fff';
  document.tokens.motion.easing = 'cubic-bezier(0.2, 0, 0.3, 1)';
  assert.deepEqual(parseDesign(serializeDesign(document)), document);
  document.tokens.motion.easing = 'cubic-bezier(2, 0, 0, 1)';
  assert.throws(() => validateDesign(document), /easing/);
});

test('size limits are applied before parsing; invalid roots are rejected', () => {
  assert.throws(() => parseDesign('x'.repeat(DESIGN_LIMITS.maxCharacters + 1)), /too large/);
  assert.throws(() => parseDesign(`---\n#${'x'.repeat(DESIGN_LIMITS.maxFrontmatterCharacters)}\n---\n`), /16,000/);
  assert.throws(() => parseDesign('---\n- name\n---\n'), /mapping/);
  assert.throws(() => validateDesign(null), /mapping/);
});

test('validation returns an independent normalized copy', () => {
  const original = fresh();
  const copy = validateDesign(original);
  copy.tokens.colors.background = '#000000';
  assert.notEqual(original.tokens.colors.background, copy.tokens.colors.background);
});
