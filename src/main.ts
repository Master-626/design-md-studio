import './style.css';
import shell from './shell.html?raw';
import { DESIGN_LIMITS, EASING_OPTIONS, FONT_OPTIONS, parseDesign, serializeDesign, validateDesign } from './core/design';
import { PRESETS } from './core/presets';
import { exportAgentRules, exportCSS, exportDesignJSON, exportTailwindV3, exportTailwindV4 } from './core/export';
import { CHECK_RULES, MAX_SOURCE_BYTES } from './core/checker';
import { SAMPLE_CONSIDERED, SAMPLE_GENERIC } from './core/samples';
import type { CheckResult, DesignDocument } from './core/types';
import { createPreview } from './preview';
import { hydrateIcons, icon } from './icons';
import { contrastRatio, History, readSnapshot, STORAGE_KEY } from './state';
import type { Snapshot } from './state';

type View = 'studio' | 'check' | 'export';
type Format = 'design' | 'css' | 'tailwind3' | 'tailwind4' | 'agent' | 'json';
type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

const app = document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML = shell;
const $ = <T extends HTMLElement = HTMLElement>(selector: string): T => {
  const node = document.querySelector<T>(selector);
  if (!node) throw new Error('Missing interface element: ' + selector);
  return node;
};
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};
const warm = PRESETS.find((preset) => preset.id === 'warm-paper')!;
let snapshot: Snapshot = { document: structuredClone(warm.document), source: serializeDesign(warm.document) };
let restoreNotice = '';
let storageAvailable = true;
try {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) snapshot = readSnapshot(stored);
} catch (error) {
  storageAvailable = !(error instanceof DOMException);
  restoreNotice = storageAvailable
    ? 'The saved draft could not be restored. A fresh Warm Paper system is ready; you can import a downloaded DESIGN.md.'
    : 'Browser storage is unavailable. You can keep working in this session; download your design before leaving.';
}
const history = new History(snapshot);
let currentView: View = 'studio';
let format: Format = 'design';
let sourceInvalid = false;
let sourceTimer: ReturnType<typeof setTimeout> | undefined;
let previewTimer: ReturnType<typeof setTimeout> | undefined;
let toastTimer: ReturnType<typeof setTimeout> | undefined;
let report: CheckResult | undefined;
let reportSource = '';
let requestId = 0;
let worker: Worker | undefined;
let pendingSource = '';
let currentExport = '';
const invalidFields = new Map<string, string>();
const sourceInput = $<HTMLTextAreaElement>('#design-source');
sourceInput.maxLength = DESIGN_LIMITS.maxCharacters;
const checkInput = $<HTMLTextAreaElement>('#check-source');

function notify(message: string): void {
  clearTimeout(toastTimer);
  $('#toast-message').textContent = message;
  $('#toast').hidden = false;
  $('#announcer').textContent = '';
  setTimeout(() => { $('#announcer').textContent = message; }, 20);
  toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 4200);
}

function persist(): void {
  const status = $('#save-status');
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    status.replaceChildren(make('i'), document.createTextNode('Saved in this browser'));
    status.classList.remove('storage-warning');
  } catch {
    status.textContent = 'Session only — download to keep';
    status.classList.add('storage-warning');
  }
}

function getValue(path: string): string | number {
  let value: unknown = snapshot.document;
  for (const part of path.split('.')) value = (value as Record<string, unknown>)[part];
  return value as string | number;
}

function setValue(document: DesignDocument, path: string, value: string | number): void {
  const keys = path.split('.');
  let target = document as unknown as Record<string, unknown>;
  for (const key of keys.slice(0, -1)) target = target[key] as Record<string, unknown>;
  target[keys[keys.length - 1]!] = value;
}

function fieldLabel(text: string, id: string): HTMLLabelElement {
  const label = make('label', 'field-label', text);
  label.htmlFor = id;
  return label;
}

function numberField(path: string, label: string, min: number, max: number, step: number, suffix: string): HTMLElement {
  const wrap = make('div', 'token-field');
  const id = 'field-' + path.replaceAll('.', '-');
  const holder = make('div', 'number-wrap');
  const input = make('input');
  input.type = 'number'; input.id = id; input.min = String(min); input.max = String(max); input.step = String(step);
  input.dataset.path = path;
  input.setAttribute('aria-describedby', 'field-error');
  holder.append(input, make('span', 'unit-suffix', suffix));
  wrap.append(fieldLabel(label, id), holder);
  return wrap;
}

function textField(path: string, label: string, hint = ''): HTMLElement {
  const wrap = make('div', 'token-field full-field');
  const id = 'field-' + path.replaceAll('.', '-');
  const input = make('input', 'token-text-input');
  input.id = id; input.type = 'text'; input.dataset.path = path; input.spellcheck = false;
  input.setAttribute('aria-describedby', 'field-error');
  wrap.append(fieldLabel(label, id), input);
  if (hint) wrap.append(make('p', 'field-hint', hint));
  return wrap;
}

function selectField(path: string, label: string, choices: ReadonlyArray<{ label: string; value: string }>): HTMLElement {
  const wrap = make('div', 'token-field full-field');
  const id = 'field-' + path.replaceAll('.', '-');
  const input = make('select');
  input.id = id; input.dataset.path = path;
  choices.forEach((choice) => {
    const option = make('option', '', choice.label); option.value = choice.value; input.append(option);
  });
  wrap.append(fieldLabel(label, id), input);
  return wrap;
}

function section(index: string, title: string, subtitle: string, open = false): { root: HTMLDetailsElement; body: HTMLElement } {
  const root = make('details', 'token-section'); root.open = open;
  const summary = make('summary');
  const text = make('span', 'token-section-title', title);
  const right = make('span', 'token-section-right');
  const arrow = make('span', 'summary-arrow'); arrow.innerHTML = icon('chevron');
  right.append(make('span', 'token-section-subtitle', subtitle), arrow);
  summary.append(make('span', 'section-index', index), text, right);
  const body = make('div', 'token-section-body');
  root.append(summary, body);
  return { root, body };
}

function buildFields(): void {
  const fields = $('#token-fields');
  const colors = section('01', 'Color palette', '7 colors', true);
  const colorLabels: Record<keyof DesignDocument['tokens']['colors'], string> = {
    background: 'Canvas', surface: 'Surface', text: 'Ink', muted: 'Secondary', accent: 'Accent', accentText: 'On accent', border: 'Border',
  };
  for (const [key, label] of Object.entries(colorLabels)) {
    const row = make('div', 'color-row');
    const picker = make('input', 'color-picker');
    picker.type = 'color'; picker.dataset.path = 'tokens.colors.' + key;
    picker.setAttribute('aria-label', label + ' color picker');
    const hex = make('input', 'color-hex');
    hex.type = 'text'; hex.id = 'color-' + key; hex.dataset.path = picker.dataset.path;
    hex.maxLength = 7; hex.spellcheck = false; hex.setAttribute('aria-describedby', 'field-error');
    hex.setAttribute('aria-label', label + ' hex color');
    row.append(picker, fieldLabel(label, hex.id), hex);
    colors.body.append(row);
  }
  const typography = section('02', 'Typography', 'Aa');
  typography.body.append(
    selectField('tokens.typography.heading', 'Heading family', FONT_OPTIONS),
    selectField('tokens.typography.body', 'Body family', FONT_OPTIONS),
    selectField('tokens.typography.mono', 'Code family', FONT_OPTIONS),
  );
  const typeGrid = make('div', 'field-grid');
  typeGrid.append(
    numberField('tokens.typography.base', 'Base size', 12, 24, 0.5, 'px'),
    numberField('tokens.typography.ratio', 'Scale ratio', 1, 1.6, 0.01, '×'),
    numberField('tokens.typography.weight', 'Heading weight', 300, 900, 100, ''),
    numberField('tokens.typography.lineHeight', 'Body line height', 1, 2.2, 0.05, '×'),
  );
  typography.body.append(typeGrid, make('p', 'field-hint', 'Local fonts only. Add your own installed font stack in Source.'));
  const spacing = section('03', 'Spacing & layout', 'px');
  const spacingGrid = make('div', 'field-grid');
  spacingGrid.append(numberField('tokens.spacing.unit', 'Spacing unit', 2, 16, 1, 'px'), numberField('tokens.spacing.section', 'Section space', 24, 200, 1, 'px'), numberField('tokens.spacing.container', 'Max content width', 640, 1600, 10, 'px'));
  spacing.body.append(spacingGrid);
  const radii = section('04', 'Corners & depth', '3 radii');
  const radiusGrid = make('div', 'field-grid');
  for (const key of ['small', 'medium', 'large']) radiusGrid.append(numberField('tokens.radii.' + key, key[0]!.toUpperCase() + key.slice(1) + ' radius', 0, 64, 1, 'px'));
  radii.body.append(radiusGrid, textField('tokens.shadows.card', 'Card shadow', 'Use none or a CSS shadow in px.'), textField('tokens.shadows.elevated', 'Elevated shadow'));
  const motion = section('05', 'Motion', 'ms');
  motion.body.append(numberField('tokens.motion.duration', 'Transition duration', 0, 1000, 10, 'ms'), selectField('tokens.motion.easing', 'Easing', EASING_OPTIONS.map((value) => ({ label: value === 'linear' ? 'Constant speed' : value, value }))), make('p', 'field-hint', 'The preview always honors reduced-motion preferences.'));
  const rationale = section('06', 'Design rationale', 'Markdown');
  const rationaleInput = make('textarea', 'rationale-input');
  rationaleInput.id = 'design-rationale'; rationaleInput.dataset.path = 'rationale';
  rationaleInput.maxLength = DESIGN_LIMITS.maxRationaleCharacters;
  rationaleInput.rows = 13;
  rationale.body.append(fieldLabel('The reasons behind the choices', rationaleInput.id), rationaleInput, make('p', 'field-hint', 'Markdown is preserved as text. It is never executed or rendered.'));
  fields.append(colors.root, typography.root, spacing.root, radii.root, motion.root, rationale.root);
}

function populateFields(): void {
  document.querySelectorAll<Control>('[data-path]').forEach((input) => {
    const value = String(getValue(input.dataset.path!));
    if (input instanceof HTMLSelectElement) {
      input.querySelectorAll('[data-custom]').forEach((option) => option.remove());
      if (!Array.from(input.options).some((option) => option.value === value)) {
        const option = make('option', '', value); option.value = value; option.dataset.custom = 'true'; input.append(option);
      }
    }
    input.value = value;
    input.removeAttribute('aria-invalid');
  });
  invalidFields.clear();
  $('#field-error').hidden = true;
}

function buildPresets(): void {
  const list = $('#preset-list');
  PRESETS.forEach((preset, index) => {
    const button = make('button', 'preset-card preset-' + preset.id);
    button.type = 'button'; button.dataset.preset = preset.id; button.setAttribute('aria-pressed', 'false');
    const art = make('span', 'preset-art');
    art.setAttribute('aria-hidden', 'true');
    const c = preset.document.tokens.colors;
    art.style.setProperty('--mini-bg', c.background); art.style.setProperty('--mini-ink', c.text); art.style.setProperty('--mini-accent', c.accent);
    art.append(make('i'), make('i'), make('i'), make('b', '', 'Aa'));
    const copy = make('span', 'preset-copy');
    copy.append(make('strong', '', preset.label), make('span', '', preset.description));
    const mark = make('span', 'preset-check'); mark.innerHTML = icon('check');
    button.append(art, copy, make('span', 'preset-index', '0' + (index + 1)), mark);
    button.addEventListener('click', () => applyPreset(preset.id));
    list.append(button);
  });
}

function selectedPreset(): string | undefined {
  const tokens = JSON.stringify(snapshot.document.tokens);
  return PRESETS.find((preset) => JSON.stringify(preset.document.tokens) === tokens)?.id;
}

function refreshMetadata(): void {
  const selected = selectedPreset();
  document.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.preset === selected));
  });
  const tokens = snapshot.document.tokens;
  const contrast = contrastRatio(tokens.colors.text, tokens.colors.background);
  $('#contrast-metric').textContent = 'Ink / canvas ' + contrast.toFixed(1) + ':1';
  $('#contrast-metric').title = 'Normal-text contrast: ' + (contrast >= 7 ? 'AAA threshold met' : contrast >= 4.5 ? 'AA threshold met' : 'below AA threshold') + '. This is one color pair, not a full accessibility audit.';
  $('#contrast-metric').classList.toggle('contrast-low', contrast < 4.5);
  $('#type-metric').textContent = tokens.typography.base + 'px base · ' + tokens.typography.ratio + '× scale';
  $('#spacing-metric').textContent = tokens.spacing.unit + 'px rhythm';
  $<HTMLButtonElement>('#undo-button').disabled = !history.canUndo;
  $<HTMLButtonElement>('#redo-button').disabled = !history.canRedo;
  if (currentView === 'export') renderExport();
}

function refreshPreview(immediate = false): void {
  clearTimeout(previewTimer);
  const update = () => { $<HTMLIFrameElement>('#live-preview').srcdoc = createPreview(snapshot.document); };
  if (immediate) update(); else previewTimer = setTimeout(update, 130);
}

function sourceState(valid: boolean, message = ''): void {
  sourceInvalid = !valid;
  sourceInput.setAttribute('aria-invalid', String(!valid));
  $('#source-status').textContent = valid ? 'Valid document. Preview is in sync.' : message;
  $('#source-status').classList.toggle('is-error', !valid);
  $('#restore-source').hidden = valid;
  document.querySelectorAll<Control>('[data-path]').forEach((input) => { input.disabled = !valid; });
  $('#mode-visual').title = valid ? '' : 'Visual controls are paused until the source is valid or restored.';
  $('#export-warning').hidden = valid;
  $('#export-warning').textContent = valid ? '' : 'Your source has an unfinished edit. These exports use the last valid design. Return to Source to resolve it.';
}

function commit(document: DesignDocument, group = '', raw?: string, populate = true): void {
  clearTimeout(sourceTimer);
  sourceTimer = undefined;
  snapshot = { document: validateDesign(document), source: raw ?? serializeDesign(document) };
  history.push(snapshot, group);
  if (sourceInput.value !== snapshot.source) sourceInput.value = snapshot.source;
  sourceState(true);
  if (populate) populateFields();
  refreshMetadata(); refreshPreview(); persist();
}

function applyPreset(id: string): void {
  const preset = PRESETS.find((item) => item.id === id);
  if (!preset) return;
  clearTimeout(sourceTimer);
  commit(structuredClone(preset.document));
  notify(preset.label + ' applied. Undo is available.');
}

function parseSource(): void {
  clearTimeout(sourceTimer);
  sourceTimer = undefined;
  snapshot.source = sourceInput.value;
  try {
    const document = parseDesign(snapshot.source);
    commit(document, 'source', snapshot.source);
  } catch (error) {
    history.push(snapshot, 'source');
    sourceState(false, error instanceof Error ? error.message : 'This document could not be parsed.');
    refreshMetadata(); persist();
  }
}

function setMode(mode: 'visual' | 'source'): void {
  if (sourceTimer) parseSource();
  $('#visual-editor').hidden = mode !== 'visual';
  $('#source-editor').hidden = mode !== 'source';
  $('#mode-visual').setAttribute('aria-pressed', String(mode === 'visual'));
  $('#mode-source').setAttribute('aria-pressed', String(mode === 'source'));
  if (sourceInvalid && mode === 'visual') {
    $('#field-error').hidden = false;
    $('#field-error').textContent = 'Visual controls are paused. Fix your Source or restore the last valid document there.';
  } else if (invalidFields.size === 0) $('#field-error').hidden = true;
}

function restoreHistory(next: Snapshot | undefined): void {
  if (!next) return;
  clearTimeout(sourceTimer);
  sourceTimer = undefined;
  snapshot = next;
  sourceInput.value = next.source;
  populateFields();
  try { parseDesign(next.source); sourceState(true); } catch (error) {
    sourceState(false, error instanceof Error ? error.message : 'Invalid source.'); setMode('source');
  }
  refreshMetadata(); refreshPreview(true); persist();
}

function setView(view: View, updateHash = true): void {
  if (sourceTimer) parseSource();
  currentView = view;
  (['studio', 'check', 'export'] as const).forEach((name) => { $('#view-' + name).hidden = name !== view; });
  document.querySelectorAll<HTMLButtonElement>('.main-nav [data-view]').forEach((button) => {
    if (button.dataset.view === view) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  if (updateHash && location.hash !== '#' + view) window.history.pushState(null, '', '#' + view);
  if (view === 'export') renderExport();
}

function download(content: string, filename: string, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = make('a'); link.href = url; link.download = filename;
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  notify(filename + ' downloaded.');
}

const formats: Record<Format, { filename: string; mime: string; description: string; generate: (doc: DesignDocument) => string }> = {
  design: { filename: 'DESIGN.md', mime: 'text/markdown;charset=utf-8', description: 'The complete system: validated YAML tokens followed by your Markdown rationale.', generate: serializeDesign },
  css: { filename: 'design-tokens.css', mime: 'text/css;charset=utf-8', description: 'Framework-independent custom properties, a derived type scale, and a reduced-motion override.', generate: exportCSS },
  tailwind3: { filename: 'tailwind.config.mjs', mime: 'text/javascript;charset=utf-8', description: 'Tailwind v3 compatibility. Merge this theme into your existing configuration and adjust content paths.', generate: exportTailwindV3 },
  tailwind4: { filename: 'design-theme.css', mime: 'text/css;charset=utf-8', description: 'Tailwind v4 compatibility. Theme variables and a reduced-motion override, ready for your CSS entry point.', generate: exportTailwindV4 },
  agent: { filename: 'AGENT-RULES.md', mime: 'text/markdown;charset=utf-8', description: 'A tool-independent instruction block with the full DESIGN.md snapshot. Review it before adding it to your agent instructions.', generate: exportAgentRules },
  json: { filename: 'design.json', mime: 'application/json;charset=utf-8', description: 'The schema version, system name, tokens, and Markdown rationale for scripts and build tools.', generate: exportDesignJSON },
};

function renderExport(): void {
  $('#export-warning').hidden = !sourceInvalid && invalidFields.size === 0;
  $('#export-warning').textContent = sourceInvalid || invalidFields.size
    ? 'An editor input has not been applied. These exports use the last valid design. Return to the studio to finish your edit.'
    : '';
  const data = formats[format];
  currentExport = data.generate(snapshot.document);
  $('#export-code').textContent = currentExport;
  $('#export-code-heading').textContent = data.filename;
  $('#export-description').textContent = data.description;
  $('#export-size').textContent = new TextEncoder().encode(currentExport).byteLength.toLocaleString() + ' bytes';
  $('#export-system-name').textContent = snapshot.document.name;
  const doc = snapshot.document;
  const monogram = $('#system-monogram');
  monogram.style.background = doc.tokens.colors.background;
  monogram.style.color = doc.tokens.colors.text;
  monogram.style.fontFamily = doc.tokens.typography.heading;
  monogram.style.borderRadius = Math.min(doc.tokens.radii.large, 24) + 'px';
  const index = PRESETS.findIndex((preset) => preset.id === selectedPreset());
  monogram.querySelector('span')!.textContent = index < 0 ? 'YOUR OWN PERSPECTIVE' : '0' + (index + 1) + ' / 04';
  $('#export-system-description').textContent = PRESETS.find((preset) => preset.id === selectedPreset())?.description ?? 'A system shaped around your own point of view.';
  $('#export-swatches').replaceChildren(...Object.entries(doc.tokens.colors).map(([key, value]) => {
    const swatch = make('span'); swatch.style.background = value; swatch.title = key + ': ' + value; return swatch;
  }));
  document.querySelectorAll<HTMLElement>('[data-format]').forEach((button) => { button.setAttribute('aria-pressed', String(button.dataset.format === format)); });
}

function updateCharacterCount(): void {
  const bytes = new TextEncoder().encode(checkInput.value).byteLength;
  $('#character-count').textContent = bytes.toLocaleString() + ' / ' + MAX_SOURCE_BYTES.toLocaleString() + ' bytes';
  $('#character-count').classList.toggle('is-error', bytes > MAX_SOURCE_BYTES);
  if (report) $('#report-state').textContent = reportSource === checkInput.value ? 'LOCAL CHECK COMPLETE' : 'SOURCE CHANGED';
}

function checkError(message: string): void {
  $('#check-error').textContent = message;
  $('#check-error').hidden = !message;
}

function checkerWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('./checker.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (event: MessageEvent<{ id: number; result?: CheckResult; error?: string }>) => {
    if (event.data.id !== requestId) return;
    $<HTMLButtonElement>('#run-check').disabled = false;
    $('.report-panel').setAttribute('aria-busy', 'false');
    if (event.data.error) { checkError(event.data.error); return; }
    report = event.data.result;
    reportSource = pendingSource;
    renderReport();
    notify('Check complete. Generic look signal: ' + report!.score + ' out of 100.');
  };
  worker.onerror = () => {
    $<HTMLButtonElement>('#run-check').disabled = false;
    $('.report-panel').setAttribute('aria-busy', 'false');
    checkError('The local checker could not start. Reload the page and try again.');
    worker?.terminate(); worker = undefined;
  };
  return worker;
}

function runCheck(): void {
  checkError('');
  const source = checkInput.value;
  if (!source.trim()) { checkError('Paste or upload some HTML or CSS first, or choose an example.'); return; }
  if (new TextEncoder().encode(source).byteLength > MAX_SOURCE_BYTES) { checkError('This source is too large. Keep it at or below 250 KiB (256,000 UTF-8 bytes).'); return; }
  pendingSource = source;
  $<HTMLButtonElement>('#run-check').disabled = true;
  $('.report-panel').setAttribute('aria-busy', 'true');
  $('#report-state').textContent = 'CHECKING LOCALLY';
  try { checkerWorker().postMessage({ id: ++requestId, source }); }
  catch {
    $<HTMLButtonElement>('#run-check').disabled = false;
    $('.report-panel').setAttribute('aria-busy', 'false');
    checkError('The local checker is unavailable in this browser. Try a current browser with module worker support.');
  }
}

function renderReport(): void {
  if (!report) return;
  $('#report-empty').hidden = true; $('#report-content').hidden = false;
  $('#score-value').textContent = String(report.score);
  $('#score-level').textContent = report.level;
  $('#score-dial').style.setProperty('--score', String(report.score) + '%');
  $('#score-dial').style.setProperty('--signal', report.score >= 65 ? '#ad5338' : report.score >= 30 ? '#9b7023' : '#537457');
  $('#score-explanation').textContent = report.score >= 65 ? 'Familiar choices are doing most of the talking. Give a few of them a second look.' : report.score >= 30 ? 'Some familiar patterns are present. Decide which ones are serving your content.' : 'Few familiar patterns were detected. Keep making deliberate choices.';
  $('#findings-count').textContent = report.findings.length + (report.findings.length === 1 ? ' pattern to consider' : ' patterns to consider');
  const findings = $('#findings'); findings.replaceChildren();
  if (!report.findings.length) {
    const clear = make('div', 'clear-result');
    clear.innerHTML = icon('check');
    clear.append(make('strong', '', 'Room for your own judgement.'), make('p', '', 'No rules triggered. This does not certify visual quality or accessibility; the checker only sees patterns in the supplied source.'));
    findings.append(clear);
  }
  report.findings.forEach((finding, index) => {
    const item = make('article', 'finding');
    const heading = make('div', 'finding-heading');
    const label = make('div');
    label.append(make('span', 'finding-index', String(index + 1).padStart(2, '0')), make('h4', '', finding.title));
    heading.append(label, make('span', 'finding-points severity-' + finding.severity, '+' + finding.points));
    const fix = make('p', 'finding-fix', finding.fix);
    const evidence = make('details', 'finding-evidence');
    const summary = make('summary', '', 'View evidence' + (finding.line ? ' · line ' + finding.line : ''));
    evidence.append(summary, make('code', '', finding.evidence));
    item.append(heading, fix, evidence); findings.append(item);
  });
  updateCharacterCount();
}

function loadSample(source: string): void {
  checkInput.value = source; updateCharacterCount(); runCheck();
}

async function readTextFile(file: File, maxBytes: number, extensions: RegExp): Promise<string> {
  if (!extensions.test(file.name)) throw new Error('Unsupported file type. Choose a file with the expected extension.');
  if (file.size > maxBytes) throw new Error('This file exceeds the size limit (' + maxBytes.toLocaleString() + ' bytes).');
  try { return new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()); }
  catch { throw new Error('This file is not valid UTF-8 text. Save it as UTF-8 and try again.'); }
}

async function importDesign(file: File): Promise<void> {
  try {
    const text = await readTextFile(file, 512_000, /\.(md|markdown)$/i);
    const document = parseDesign(text);
    clearTimeout(sourceTimer);
    commit(document, '', text);
    $('#global-notice').hidden = true;
    setView('studio'); notify('Imported ' + file.name + '. Undo is available.');
  } catch (error) {
    $('#global-notice').textContent = error instanceof Error ? error.message : 'Could not import this file.';
    $('#global-notice').hidden = false;
    notify('Import could not be completed. Your current design is still here.');
  }
}

async function importCheck(file: File): Promise<void> {
  try {
    checkInput.value = await readTextFile(file, MAX_SOURCE_BYTES, /\.(html?|css|txt)$/i);
    updateCharacterCount(); checkError(''); runCheck();
  } catch (error) { checkError(error instanceof Error ? error.message : 'Could not read this file.'); }
}

function openDialog(id: string): void {
  $<HTMLDialogElement>('#' + id).showModal();
}

buildFields(); buildPresets(); hydrateIcons();
sourceInput.value = snapshot.source; populateFields(); refreshMetadata(); refreshPreview(true);
try { parseDesign(snapshot.source); sourceState(true); } catch (error) {
  sourceState(false, error instanceof Error ? error.message : 'Invalid saved source.'); setMode('source');
}
if (restoreNotice) { $('#global-notice').textContent = restoreNotice; $('#global-notice').hidden = false; }
if (!storageAvailable) { $('#save-status').textContent = 'Session only — download to keep'; $('#save-status').classList.add('storage-warning'); }
checkInput.value = SAMPLE_GENERIC; updateCharacterCount();

document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((button) => {
  button.addEventListener('click', () => setView(button.dataset.view as View));
});
const viewFromHash = () => {
  const value = location.hash.slice(1);
  setView(value === 'check' || value === 'export' ? value : 'studio', false);
};
window.addEventListener('popstate', viewFromHash); window.addEventListener('hashchange', viewFromHash); viewFromHash();

$('#visual-editor').addEventListener('input', (event) => {
  const target = event.target;
  if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) || !target.dataset.path) return;
  const path = target.dataset.path;
  const next = structuredClone(snapshot.document);
  const value = target instanceof HTMLInputElement && target.type === 'number' ? (target.value === '' ? NaN : Number(target.value)) : target.value;
  setValue(next, path, value);
  try {
    const valid = validateDesign(next);
    invalidFields.delete(path); target.removeAttribute('aria-invalid');
    commit(valid, path, undefined, false);
    // Keep the hex field and color picker in sync without moving the caret.
    document.querySelectorAll<Control>('[data-path]').forEach((input) => {
      if (input !== target && input.dataset.path === path) input.value = String(getValue(path));
    });
  } catch (error) {
    invalidFields.set(path, error instanceof Error ? error.message : 'Invalid token.');
    target.setAttribute('aria-invalid', 'true');
  }
  $('#field-error').hidden = invalidFields.size === 0;
  $('#field-error').textContent = invalidFields.size ? Array.from(invalidFields.values())[0]! + ' The preview keeps the last valid value.' : '';
});
sourceInput.addEventListener('input', () => {
  clearTimeout(sourceTimer);
  snapshot.source = sourceInput.value;
  persist();
  sourceTimer = setTimeout(parseSource, 220);
});
sourceInput.addEventListener('blur', () => { if (sourceTimer) parseSource(); });
$('#mode-visual').addEventListener('click', () => setMode('visual'));
$('#mode-source').addEventListener('click', () => setMode('source'));
$('#restore-source').addEventListener('click', () => { clearTimeout(sourceTimer); commit(snapshot.document); notify('Last valid source restored.'); });
$('#undo-button').addEventListener('click', () => restoreHistory(history.undo()));
$('#redo-button').addEventListener('click', () => restoreHistory(history.redo()));
$('#preview-desktop').addEventListener('click', () => setPreviewSize(false));
$('#preview-mobile').addEventListener('click', () => setPreviewSize(true));
function setPreviewSize(mobile: boolean): void {
  $('#preview-stage').classList.toggle('mobile-stage', mobile);
  $('#preview-mobile').setAttribute('aria-pressed', String(mobile));
  $('#preview-desktop').setAttribute('aria-pressed', String(!mobile));
  $('#preview-mobile').classList.toggle('is-active', mobile);
  $('#preview-desktop').classList.toggle('is-active', !mobile);
}
$('#import-design-button').addEventListener('click', () => $<HTMLInputElement>('#design-file').click());
$('#design-file').addEventListener('change', (event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0]; if (file) void importDesign(file); input.value = '';
});
$('#check-preview-button').addEventListener('click', () => { setView('check'); loadSample(createPreview(snapshot.document)); });
$('#run-check').addEventListener('click', runCheck);
$('#sample-generic').addEventListener('click', () => loadSample(SAMPLE_GENERIC));
$('#sample-considered').addEventListener('click', () => loadSample(SAMPLE_CONSIDERED));
$('#try-example').addEventListener('click', () => loadSample(SAMPLE_GENERIC));
checkInput.addEventListener('input', () => { updateCharacterCount(); checkError(''); });
checkInput.addEventListener('keydown', (event) => { if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') { event.preventDefault(); runCheck(); } });
$('#upload-check-button').addEventListener('click', () => $<HTMLInputElement>('#check-file').click());
$('#check-file').addEventListener('change', (event) => {
  const input = event.target as HTMLInputElement; const file = input.files?.[0];
  if (file) void importCheck(file); input.value = '';
});
const dropzone = $('#check-dropzone');
dropzone.addEventListener('dragover', (event) => { event.preventDefault(); dropzone.classList.add('is-dragging'); });
dropzone.addEventListener('dragleave', () => dropzone.classList.remove('is-dragging'));
dropzone.addEventListener('drop', (event) => {
  event.preventDefault(); dropzone.classList.remove('is-dragging');
  const files = event.dataTransfer?.files;
  if (files?.length !== 1) { checkError('Drop one HTML, CSS, or text file at a time.'); return; }
  void importCheck(files[0]!);
});
$('#download-report').addEventListener('click', () => {
  if (!report) return;
  download(JSON.stringify({ formatVersion: 1, note: 'Static source heuristics, not an authorship, quality, or accessibility verdict.', ...report }, null, 2) + '\n', 'design-check.json', 'application/json;charset=utf-8');
});
$('#apply-warm-preset').addEventListener('click', () => { applyPreset('warm-paper'); setView('studio'); });
document.querySelectorAll<HTMLButtonElement>('[data-format]').forEach((button) => {
  button.addEventListener('click', () => { format = button.dataset.format as Format; renderExport(); });
});
$('#download-export').addEventListener('click', () => { const data = formats[format]; download(currentExport, data.filename, data.mime); });
$('#copy-export').addEventListener('click', async () => {
  const { filename } = formats[format];
  try { await navigator.clipboard.writeText(currentExport); notify(filename + ' copied.'); }
  catch {
    const range = document.createRange(); range.selectNodeContents($('#export-code'));
    const selection = window.getSelection(); selection?.removeAllRanges(); selection?.addRange(range);
    notify('Clipboard access is unavailable. Code selected — press Ctrl or Cmd + C.');
  }
});
$('#help-button').addEventListener('click', () => openDialog('help-dialog'));
$('#rules-button').addEventListener('click', () => openDialog('rules-dialog'));
$('#reset-button').addEventListener('click', () => openDialog('reset-dialog'));
CHECK_RULES.forEach((rule) => {
  const row = make('div', 'rule-row');
  const title = make('div'); title.append(make('h3', '', rule.title), make('span', 'rule-weight', '+' + rule.points));
  row.append(title, make('p', '', rule.fix)); $('#rules-list').append(row);
});
document.querySelectorAll<HTMLButtonElement>('[data-close]').forEach((button) => {
  button.addEventListener('click', () => $<HTMLDialogElement>('#' + button.dataset.close).close());
});
document.querySelectorAll<HTMLDialogElement>('dialog').forEach((dialog) => {
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
});
$('#confirm-reset').addEventListener('click', () => {
  clearTimeout(sourceTimer); commit(structuredClone(warm.document));
  try { localStorage.removeItem(STORAGE_KEY); $('#save-status').textContent = 'Fresh workspace'; } catch { /* session remains usable */ }
  $<HTMLDialogElement>('#reset-dialog').close();
  notify('Workspace reset. You can undo this during the session.');
});
window.addEventListener('pagehide', () => {
  if (sourceTimer) parseSource();
  worker?.terminate();
  worker = undefined;
  requestId += 1;
  $<HTMLButtonElement>('#run-check').disabled = false;
  $('.report-panel').setAttribute('aria-busy', 'false');
  if (report) updateCharacterCount();
  else $('#report-state').textContent = 'READY WHEN YOU ARE';
});
