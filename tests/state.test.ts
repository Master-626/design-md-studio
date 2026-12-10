import test from 'node:test';
import assert from 'node:assert/strict';
import { History, readSnapshot, contrastRatio } from '../src/state';
import { PRESETS } from '../src/core/presets';
import { serializeDesign } from '../src/core/design';

const document = PRESETS[2]!.document;
const initial = () => ({ document: structuredClone(document), source: serializeDesign(document) });

test('history coalesces typing while retaining its before state and isolates snapshots', () => {
  const history = new History(initial());
  const second = initial(); second.document.name = 'A';
  history.push(second, 'name', 1000);
  second.document.name = 'AB'; history.push(second, 'name', 1100);
  second.document.name = 'outside mutation';
  assert.equal(history.undo()!.document.name, document.name);
  assert.equal(history.redo()!.document.name, 'AB');
  assert.equal(history.canRedo, false);
});

test('editing after undo discards the old redo branch', () => {
  const history = new History(initial());
  const second = initial(); second.document.name = 'Second';
  history.push(second); history.undo();
  const third = initial(); third.document.name = 'Third';
  history.push(third);
  assert.equal(history.canRedo, false);
  assert.equal(history.undo()!.document.name, document.name);
});

test('invalid raw drafts restore safely with the last valid token document', () => {
  const snapshot = initial(); snapshot.source = 'unfinished YAML';
  assert.deepEqual(readSnapshot(JSON.stringify(snapshot)), snapshot);
  assert.throws(() => readSnapshot('{"document":{"tokens":{}},"source":""}'));
  assert.throws(() => readSnapshot('null'));
  assert.throws(() => readSnapshot('a'.repeat(1_500_001)));
});

test('valid saved raw source is authoritative on reload', () => {
  const snapshot = initial();
  snapshot.source = serializeDesign(PRESETS[0]!.document);
  assert.equal(readSnapshot(JSON.stringify(snapshot)).document.name, PRESETS[0]!.document.name);
});

test('a maximum-size rationale with JSON escapes survives its own persistence format', () => {
  const snapshot = initial();
  snapshot.document.rationale = '"'.repeat(100_000);
  snapshot.source = serializeDesign(snapshot.document);
  const serialized = JSON.stringify(snapshot);
  assert.ok(serialized.length > 400_000);
  assert.deepEqual(readSnapshot(serialized), snapshot);
});

test('contrast calculation matches black/white and identical color reference cases', () => {
  assert.equal(contrastRatio('#000000', '#ffffff'), 21);
  assert.equal(contrastRatio('#abcdef', '#abcdef'), 1);
  for (const preset of PRESETS) {
    const colors = preset.document.tokens.colors;
    assert.ok(contrastRatio(colors.text, colors.background) >= 7, preset.label);
    assert.ok(contrastRatio(colors.accentText, colors.accent) >= 4.5, preset.label);
  }
});
