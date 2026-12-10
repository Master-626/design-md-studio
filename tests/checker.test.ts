import test from 'node:test';
import assert from 'node:assert/strict';
import { checkDesign, CHECK_RULES, MAX_SOURCE_BYTES } from '../src/core/checker';
import { SAMPLE_CONSIDERED, SAMPLE_GENERIC } from '../src/core/samples';

const ids = (source: string): string[] => checkDesign(source).findings.map((finding) => finding.id);

test('the two synthetic examples have clearly different, deterministic scores', () => {
  const generic = checkDesign(SAMPLE_GENERIC);
  const considered = checkDesign(SAMPLE_CONSIDERED);
  assert.ok(generic.score >= 75);
  assert.ok(considered.score <= 20);
  assert.deepEqual(checkDesign(SAMPLE_GENERIC), generic);
  assert.equal(generic.scannedCharacters, SAMPLE_GENERIC.length);
  assert.equal(generic.score, generic.findings.reduce((sum, item) => sum + item.points, 0));
  assert.ok(generic.findings.every((finding) => finding.line && finding.line >= 1 && finding.fix.length > 10));
});

test('rule identifiers are stable, unique, weighted, and capped at 100 in total', () => {
  assert.equal(new Set(CHECK_RULES.map((rule) => rule.id)).size, CHECK_RULES.length);
  assert.equal(CHECK_RULES.reduce((sum, rule) => sum + rule.points, 0), 100);
  const repeated = checkDesign(`${SAMPLE_GENERIC}\n${SAMPLE_GENERIC}`);
  assert.equal(repeated.score, checkDesign(SAMPLE_GENERIC).score);
  assert.ok(repeated.score >= 0 && repeated.score <= 100);
});

test('detects purple-blue gradients using hex, rgb, hsl, and custom property values', () => {
  for (const value of [
    'linear-gradient(90deg,#8b5cf6,#3b82f6)',
    'linear-gradient(90deg,rgb(139 92 246),rgb(59,130,246))',
    'linear-gradient(90deg,hsl(270 80% 60%),hsl(220,80%,60%))',
    'radial-gradient(purple,royalblue)',
    'linear-gradient(90deg, #85f, #38f)',
  ]) assert.ok(ids(`.hero { background: ${value}; }`).includes('purple-blue-gradient'), value);
  assert.ok(ids(':root { --wash: linear-gradient(90deg, #8b5cf6, #3b82f6); } .hero { background: var(--wash); }').includes('purple-blue-gradient'));
  assert.ok(!ids('.hero { background: linear-gradient(90deg,#fafafa,#eee); }').includes('purple-blue-gradient'));
  assert.ok(!ids('.hero { color: purple; border-color: blue; }').includes('purple-blue-gradient'));
});

test('equal grid detection distinguishes a three-card grid from intentional asymmetric layouts', () => {
  assert.ok(ids('.feature-grid { display:grid; grid-template-columns:repeat(3, 1fr); }').includes('uniform-card-grid'));
  assert.ok(ids('.cards { grid-template-columns: 1fr 1fr 1fr; }').includes('uniform-card-grid'));
  assert.ok(ids('.cards { grid-template-columns: repeat(4, minmax(0, 1fr)); }').includes('uniform-card-grid'));
  assert.ok(!ids('.cards { grid-template-columns:2fr 1fr; }').includes('uniform-card-grid'));
  assert.ok(!ids('.cards { grid-template-columns:repeat(2, 1fr); }').includes('uniform-card-grid'));
});

test('default Inter is a whole-page heuristic, with a deliberate heading contrast escape', () => {
  assert.ok(ids('body { font-family: "Inter", sans-serif; }').includes('default-inter'));
  assert.ok(ids('html, body { font-family: Inter, sans-serif !important; }').includes('default-inter'));
  assert.ok(!ids('.caption { font-family: Inter, sans-serif; }').includes('default-inter'));
  assert.ok(!ids('body {font-family: Inter, sans-serif;} h1,h2 {font-family: Georgia,serif;}').includes('default-inter'));
  assert.ok(!ids('body {font-family: Interstate,sans-serif;}').includes('default-inter'));
});

test('pill overuse needs repeated roles; one pill is not a finding', () => {
  assert.ok(ids('.button {border-radius:9999px;} .badge {border-radius:9999px;}').includes('pill-overload'));
  assert.ok(ids('.button, .badge { border-radius:9999px; }').includes('pill-overload'));
  assert.ok(ids('.card {border-radius:32px;} .panel {border-radius:40px;} .button {border-radius:24px;}').includes('pill-overload'));
  assert.ok(!ids('.button {border-radius:9999px;}').includes('pill-overload'));
  assert.ok(!ids('.card {border-radius:4px;} .panel {border-radius:4px;} .button {border-radius:4px;}').includes('pill-overload'));
});

test('colored glow excludes a normal neutral shadow', () => {
  assert.ok(ids('.card {box-shadow:0 8px 40px rgba(139,92,246,.3);}').includes('colored-glow'));
  assert.ok(ids('.card {filter:drop-shadow(0 0 3rem purple);}').includes('colored-glow'));
  assert.ok(!ids('.card {box-shadow:0 8px 40px rgba(0,0,0,.15);}').includes('colored-glow'));
  assert.ok(!ids('.card {box-shadow:0 1px 4px purple;}').includes('colored-glow'));
});

test('gradient headline requires clipping and transparent fill in the same rule', () => {
  assert.ok(ids('h1 {background:linear-gradient(90deg,red,orange);background-clip:text;color:transparent;}').includes('gradient-headline'));
  assert.ok(ids('h1 {background-image:linear-gradient(90deg,red,orange);-webkit-background-clip:text;-webkit-text-fill-color:transparent;}').includes('gradient-headline'));
  assert.ok(!ids('h1 {background:linear-gradient(90deg,red,orange);color:black;}').includes('gradient-headline'));
  assert.ok(!ids('h1 {background-clip:text;color:transparent;}').includes('gradient-headline'));
});

test('blurred orbs require large blur, positioned decoration, and a circle or orb selector', () => {
  assert.ok(ids('.orb {position:absolute;filter:blur(64px);}').includes('blurred-orbs'));
  assert.ok(ids('.decoration {position:fixed;border-radius:50%;filter:blur(2rem);}').includes('blurred-orbs'));
  assert.ok(!ids('.orb {filter:blur(64px);}').includes('blurred-orbs'));
  assert.ok(!ids('.orb {position:absolute;filter:blur(4px);}').includes('blurred-orbs'));
});

test('copy finding requires three distinct stock phrases in visible HTML text', () => {
  assert.ok(ids('<main><h1>Unlock your potential</h1><p>A seamless and effortless day.</p></main>').includes('generic-copy'));
  assert.ok(!ids('<p>Seamless. Seamless. Seamless.</p>').includes('generic-copy'));
  assert.ok(!ids('<p>We make things easier to find.</p>').includes('generic-copy'));
  assert.ok(!ids('.hero::before { content:"unlock your potential, seamless and effortless"; }').includes('generic-copy'));
});

test('centered rhythm requires three content sections', () => {
  assert.ok(ids('.hero{text-align:center}.features{text-align:center}.pricing{text-align:center}').includes('centered-stack'));
  assert.ok(!ids('.hero{text-align:center}').includes('centered-stack'));
  assert.ok(!ids('.button{text-align:center}.badge{text-align:center}.label{text-align:center}').includes('centered-stack'));
});

test('ignores comments, scripts, code examples, template and textarea content', () => {
  const css = 'body{font-family:Inter,sans-serif}.hero{background:linear-gradient(90deg,purple,royalblue)}';
  assert.equal(checkDesign(`/* ${css} */`).score, 0);
  assert.equal(checkDesign(`<!-- <style>${css}</style> -->`).score, 0);
  assert.equal(checkDesign(`<script>const example = '<style>${css}</style>';</script>`).score, 0);
  for (const tag of ['template', 'textarea', 'pre', 'code', 'noscript']) {
    assert.equal(checkDesign(`<${tag}><style>${css}</style>Unlock your potential: seamless, effortless.</${tag}>`).score, 0);
  }
  assert.equal(checkDesign(`<script>${css}`).score, 0);
});

test('CSS content strings and URLs cannot impersonate declarations', () => {
  assert.equal(checkDesign('.x::before { content: "a; font-family:Inter; background:linear-gradient(90deg,purple,blue)"; }').score, 0);
  assert.equal(checkDesign('.x { background-image: url("data:text/plain;a; font-family:Inter"); }').score, 0);
  assert.equal(checkDesign('.x { background-image: url("data:text/plain;linear-gradient(90deg,purple,royalblue)"); }').score, 0);
  assert.equal(checkDesign('.x { background-image: url(data:text/plain;linear-gradient(90deg,purple,royalblue)); }').score, 0);
  assert.equal(checkDesign('.x { content: "/* not a comment */"; }').score, 0);
});

test('parses nested media blocks and inline styles without evaluating markup', () => {
  assert.ok(ids('@media (min-width: 60rem) { body {font-family:Inter,sans-serif;} }').includes('default-inter'));
  assert.ok(ids('<body style="font-family:&quot;Inter&quot;,sans-serif"><h1>Example</h1></body>').includes('default-inter'));
  assert.ok(ids('<div style="background:linear-gradient(90deg,purple,royalblue)"></div>').includes('purple-blue-gradient'));
  assert.equal(checkDesign('<img src="https://example.invalid/private" onerror="throw new Error(1)">').score, 0);
});

test('findings report original source line numbers and bounded evidence', () => {
  const result = checkDesign('\n\nbody {\n font-family: Inter,sans-serif;\n}');
  assert.equal(result.findings[0]?.line, 4);
  assert.ok(result.findings.every((finding) => finding.evidence.length <= 180));
});

test('empty and arbitrary text have a valid zero-score result', () => {
  assert.deepEqual(checkDesign(''), { score: 0, level: 'Considered', findings: [], scannedCharacters: 0 });
  assert.equal(checkDesign('A violet sky, a blue sea, and an effortless walk.').score, 0);
  assert.equal(checkDesign(' ').level, 'Considered');
});

test('size guard is measured in UTF-8 bytes and checked before scanning', () => {
  assert.equal(checkDesign(' '.repeat(MAX_SOURCE_BYTES)).score, 0);
  assert.throws(() => checkDesign(' '.repeat(MAX_SOURCE_BYTES + 1)), /250 KB/);
  assert.throws(() => checkDesign('字'.repeat(Math.floor(MAX_SOURCE_BYTES / 3) + 1)), /250 KB/);
});

test('bounded cyclic and expanding custom properties terminate', () => {
  assert.equal(checkDesign(':root{--a:var(--b);--b:var(--a)}body{background:var(--a)}').score, 0);
  assert.equal(checkDesign(':root{--a:var(--a) var(--a)}body{background:var(--a)}').score, 0);
  const repeated = `:root{--a:${'x'.repeat(30_000)}}body{background:${'var(--a) '.repeat(8_000)}}`;
  assert.equal(checkDesign(repeated).score, 0);
});

test('malformed repeated tags do not cause repeated scans or surface hidden examples', () => {
  assert.equal(checkDesign('<style>'.repeat(15_000)).score, 0);
  assert.equal(checkDesign('<script '.repeat(15_000)).score, 0);
  assert.equal(checkDesign('<p>'.repeat(15_000)).score, 0);
  assert.equal(checkDesign(`<p ${'a'.repeat(200_000)}>A note</p>`).score, 0);
  assert.equal(checkDesign('<div data-example="<style>body{font-family:Inter}</style>">A note</div>').score, 0);
});
