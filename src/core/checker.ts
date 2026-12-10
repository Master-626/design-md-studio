import type { CheckResult, Finding } from './types';

export const MAX_SOURCE_BYTES = 250 * 1024;

/** Original, deliberately small heuristics. Each rule contributes at most once. */
export const CHECK_RULES = [
  { id: 'purple-blue-gradient', title: 'The familiar purple-to-blue gradient', points: 22, severity: 'high', fix: 'Choose one purposeful accent and let type, spacing, or imagery create the hierarchy.' },
  { id: 'uniform-card-grid', title: 'An equal-weight card grid', points: 16, severity: 'high', fix: 'Give the most important idea more space, or try a list, an editorial split, or a comparison.' },
  { id: 'default-inter', title: 'One familiar typeface everywhere', points: 10, severity: 'medium', fix: 'Choose type for the subject and introduce a deliberate contrast between headings and body text.' },
  { id: 'pill-overload', title: 'Too many rounded silhouettes', points: 10, severity: 'medium', fix: 'Reserve pill shapes for one role and use a smaller, consistent radius for larger surfaces.' },
  { id: 'colored-glow', title: 'A decorative colored glow', points: 10, severity: 'medium', fix: 'Replace the glow with a clear edge or a quiet shadow that explains the surface depth.' },
  { id: 'gradient-headline', title: 'A gradient-filled headline', points: 12, severity: 'medium', fix: 'Use a solid, readable heading color and make the words carry the emphasis.' },
  { id: 'blurred-orbs', title: 'Blurred floating decoration', points: 8, severity: 'low', fix: 'Remove the orb or replace it with a visual that explains something about the product.' },
  { id: 'generic-copy', title: 'A cluster of stock promises', points: 7, severity: 'low', fix: 'Name the actual task, the intended reader, and a specific outcome in plain language.' },
  { id: 'centered-stack', title: 'The same centered rhythm throughout', points: 5, severity: 'low', fix: 'Use alignment and composition to distinguish the hero, evidence, features, and pricing.' },
] as const satisfies ReadonlyArray<{ id: string; title: string; points: number; severity: Finding['severity']; fix: string }>;

type RuleId = typeof CHECK_RULES[number]['id'];
interface Declaration { property: string; value: string; index: number }
interface Block { selector: string; declarations: Declaration[] }
interface Attribute { name: string; value: string; index: number }
interface Context { blocks: Block[]; text: string }
interface Evidence { text: string; index: number }

const spaces = (text: string): string => text.replace(/[^\n\r]/g, ' ');

/** Comments are ignored without treating comment markers inside strings as comments. */
function stripCSSComments(css: string): string {
  let output = '';
  let quote = '';
  for (let i = 0; i < css.length; i += 1) {
    const char = css[i]!;
    if (quote) {
      output += char;
      if (char === '\\' && i + 1 < css.length) output += css[++i];
      else if (char === quote) quote = '';
    } else if (char === '"' || char === "'") {
      quote = char;
      output += char;
    } else if (char === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      const stop = end < 0 ? css.length : end + 2;
      output += spaces(css.slice(i, stop));
      i = stop - 1;
    } else output += char;
  }
  return output;
}

/** A bounded lexical scan of declarations; not a browser or a CSS cascade engine. */
function scanCSS(input: string, offset = 0, inlineSelector?: string): Block[] {
  const css = stripCSSComments(input);
  const result: Block[] = [];
  const stack: Array<Block & { segment: number }> = [];
  if (inlineSelector) stack.push({ selector: inlineSelector, declarations: [], segment: 0 });
  let rootSegment = 0;
  let quote = '';
  let parentheses = 0;
  const declaration = (block: typeof stack[number], end: number): void => {
    const segment = css.slice(block.segment, end);
    const match = /^\s*([-a-zA-Z][\w-]*)\s*:\s*([\s\S]*)$/.exec(segment);
    if (!match) return;
    const property = match[1]!.toLowerCase();
    const value = match[2]!.trim().replace(/\s*!important\s*$/i, '').trim();
    if (value) block.declarations.push({ property, value, index: offset + block.segment + segment.indexOf(match[1]!) });
  };
  for (let i = 0; i < css.length; i += 1) {
    const char = css[i]!;
    if (quote) {
      if (char === '\\') i += 1;
      else if (char === quote) quote = '';
      continue;
    }
    if (char === '"' || char === "'") { quote = char; continue; }
    if (char === '(') { parentheses += 1; continue; }
    if (char === ')') { parentheses = Math.max(0, parentheses - 1); continue; }
    if (parentheses > 0) continue;
    const current = stack[stack.length - 1];
    if (char === '{') {
      const from = current?.segment ?? rootSegment;
      stack.push({ selector: css.slice(from, i).trim(), declarations: [], segment: i + 1 });
    } else if (char === ';') {
      if (current) { declaration(current, i); current.segment = i + 1; }
      else rootSegment = i + 1;
    } else if (char === '}') {
      if (current) {
        declaration(current, i);
        if (current.declarations.length) result.push(current);
        stack.pop();
      }
      const parent = stack[stack.length - 1];
      if (parent) parent.segment = i + 1;
      else rootSegment = i + 1;
    }
  }
  // A style attribute has no closing brace. Incomplete stylesheet blocks are ignored.
  if (inlineSelector && stack.length === 1) {
    const current = stack[0]!;
    declaration(current, css.length);
    if (current.declarations.length) result.push(current);
  }
  return result;
}

function decodeEntities(value: string): string {
  const names: Record<string, string> = { quot: '"', apos: "'", amp: '&', lt: '<', gt: '>', nbsp: ' ' };
  return value.replace(/&(#x[\da-f]+|#\d+|quot|apos|amp|lt|gt|nbsp);/gi, (whole, name: string) => {
    if (name.startsWith('#')) {
      const numeric = name[1]?.toLowerCase() === 'x' ? Number.parseInt(name.slice(2), 16) : Number.parseInt(name.slice(1), 10);
      return numeric > 0 && numeric <= 0x10ffff ? String.fromCodePoint(numeric) : whole;
    }
    return names[name.toLowerCase()] ?? whole;
  });
}

function attributesIn(text: string, offset: number): Attribute[] {
  const attributes: Attribute[] = [];
  let index = 0;
  while (index < text.length) {
    while (index < text.length && /[\s/>]/.test(text[index]!)) index += 1;
    const start = index;
    while (index < text.length && !/[\s=/>]/.test(text[index]!)) index += 1;
    const name = text.slice(start, index).toLowerCase();
    while (index < text.length && /\s/.test(text[index]!)) index += 1;
    if (text[index] !== '=') { if (index === start) index += 1; continue; }
    index += 1;
    while (index < text.length && /\s/.test(text[index]!)) index += 1;
    const quote = text[index] === '"' || text[index] === "'" ? text[index++]! : '';
    const valueStart = index;
    if (quote) while (index < text.length && text[index] !== quote) index += 1;
    else while (index < text.length && !/[\s>]/.test(text[index]!)) index += 1;
    const value = decodeEntities(text.slice(valueStart, index));
    if (quote && index < text.length) index += 1;
    if (name) attributes.push({ name, value, index: offset + start });
  }
  return attributes;
}

function contextFor(source: string): Context {
  const isHTML = /^\s*(?:<!doctype\b|<!--|<[a-z][\w:-]*\b)/i.test(source);
  if (!isHTML) return { blocks: scanCSS(source), text: '' };
  const active = source.replace(/<!--[\s\S]*?(?:-->|$)/g, spaces);
  const blocks: Block[] = [];
  const textParts: string[] = [];
  const tags = /<\/?([a-z][\w:-]*)\b/gi;
  const inert = new Set(['script', 'template', 'textarea', 'pre', 'code', 'noscript']);
  let cursor = 0;
  let match: RegExpExecArray | null;
  while ((match = tags.exec(active))) {
    let end = tags.lastIndex;
    let quote = '';
    for (; end < active.length; end += 1) {
      const char = active[end]!;
      if (quote) { if (char === quote) quote = ''; }
      else if (char === '"' || char === "'") quote = char;
      else if (char === '>') break;
    }
    // An unterminated tag consumes the rest without repeatedly rescanning it.
    if (end === active.length) {
      textParts.push(active.slice(cursor, match.index), spaces(active.slice(match.index)));
      cursor = active.length;
      break;
    }
    const name = match[1]!.toLowerCase();
    const closing = match[0].startsWith('</');
    let stop = end + 1;
    if (!closing && (inert.has(name) || name === 'style')) {
      const closingTag = new RegExp(`</${name}\\s*>`, 'gi');
      closingTag.lastIndex = stop;
      const close = closingTag.exec(active);
      if (name === 'style' && close) blocks.push(...scanCSS(active.slice(stop, close.index), stop));
      stop = close ? closingTag.lastIndex : active.length;
    } else if (!closing) {
      const style = attributesIn(active.slice(tags.lastIndex, end), tags.lastIndex).find((attribute) => attribute.name === 'style');
      if (style) blocks.push(...scanCSS(style.value, style.index, name));
    }
    textParts.push(active.slice(cursor, match.index), spaces(active.slice(match.index, stop)));
    cursor = stop;
    tags.lastIndex = stop;
  }
  textParts.push(active.slice(cursor));
  return { blocks, text: textParts.join('') };
}

function hueFromRGB(red: number, green: number, blue: number): { hue: number; saturation: number } {
  const r = red / 255, g = green / 255, b = blue / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), delta = max - min;
  if (delta === 0) return { hue: 0, saturation: 0 };
  const lightness = (max + min) / 2;
  let hue = max === r ? ((g - b) / delta) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
  hue *= 60;
  return { hue: (hue + 360) % 360, saturation: delta / (1 - Math.abs(2 * lightness - 1)) };
}

function huesIn(value: string): Array<{ hue: number; saturation: number }> {
  const named: Record<string, string> = { blue: '#0000ff', purple: '#800080', indigo: '#4b0082', violet: '#ee82ee', rebeccapurple: '#663399', royalblue: '#4169e1', blueviolet: '#8a2be2', mediumslateblue: '#7b68ee', dodgerblue: '#1e90ff', darkviolet: '#9400d3' };
  const colors = value.toLowerCase().match(/#[\da-f]{3,8}\b|rgba?\([^)]{1,100}\)|hsla?\([^)]{1,100}\)|\b(?:blue|purple|indigo|violet|rebeccapurple|royalblue|blueviolet|mediumslateblue|dodgerblue|darkviolet)\b/g) ?? [];
  const result: Array<{ hue: number; saturation: number }> = [];
  for (let color of colors) {
    color = named[color] ?? color;
    if (color.startsWith('#')) {
      let hex = color.slice(1);
      if (hex.length === 3 || hex.length === 4) hex = hex.split('').map((char) => char + char).join('');
      if (hex.length === 6 || hex.length === 8) result.push(hueFromRGB(Number.parseInt(hex.slice(0, 2), 16), Number.parseInt(hex.slice(2, 4), 16), Number.parseInt(hex.slice(4, 6), 16)));
    } else if (color.startsWith('hsl')) {
      const channels = color.match(/-?\d*\.?\d+%?/g) ?? [];
      if (channels.length >= 3) result.push({ hue: ((Number.parseFloat(channels[0]!) % 360) + 360) % 360, saturation: Number.parseFloat(channels[1]!) / 100 });
    } else {
      const channels = color.match(/\d*\.?\d+%?/g) ?? [];
      if (channels.length >= 3) {
        const rgb = channels.slice(0, 3).map((channel) => Number.parseFloat(channel) * (channel.endsWith('%') ? 2.55 : 1));
        result.push(hueFromRGB(rgb[0]!, rgb[1]!, rgb[2]!));
      }
    }
  }
  return result;
}

const isPurple = (color: { hue: number; saturation: number }): boolean => color.saturation > 0.25 && color.hue >= 250 && color.hue <= 320;
const isBlue = (color: { hue: number; saturation: number }): boolean => color.saturation > 0.25 && color.hue >= 195 && color.hue < 250;
const hasInter = (value: string): boolean => /(?:^|[\s,'"])inter(?:[\s,'"]|$)/i.test(value);
const pxLengths = (value: string): number[] => Array.from(value.matchAll(/(-?(?:\d*\.)?\d+)(px|rem|em)\b/gi), (match) => Number(match[1]) * (match[2]!.toLowerCase() === 'px' ? 1 : 16));
const evidenceFor = (declaration: Declaration): Evidence => ({ text: `${declaration.property}: ${declaration.value}`, index: declaration.index });

function visibleCSSValue(value: string): string {
  let result = '';
  let quote = '';
  let urlDepth = 0;
  for (let i = 0; i < value.length; i += 1) {
    const char = value[i]!;
    if (quote) {
      result += ' ';
      if (char === '\\' && i + 1 < value.length) { result += ' '; i += 1; }
      else if (char === quote) quote = '';
    } else if (char === '"' || char === "'") {
      quote = char;
      result += ' ';
    } else if (urlDepth) {
      if (char === '(') urlDepth += 1;
      else if (char === ')') urlDepth -= 1;
      result += ' ';
    } else if (value.slice(i, i + 4).toLowerCase() === 'url(') {
      urlDepth = 1;
      result += '    ';
      i += 3;
    } else result += char;
  }
  return result;
}

/** Score a source string locally. Source is never rendered, executed, or fetched. */
export function checkDesign(source: string): CheckResult {
  if (typeof source !== 'string') throw new TypeError('Paste HTML or CSS as text.');
  if (source.length > MAX_SOURCE_BYTES || new TextEncoder().encode(source).length > MAX_SOURCE_BYTES) throw new Error('This file is too large. Use HTML or CSS up to 250 KB.');
  const context = contextFor(source);
  const declarations = context.blocks.flatMap((block) => block.declarations);
  const variables = new Map(declarations.filter((declaration) => declaration.property.startsWith('--')).map((declaration) => [declaration.property, declaration.value]));
  const resolve = (value: string): string => {
    let current = value;
    for (let depth = 0; depth < 4; depth += 1) {
      let projectedLength = current.length;
      const next = current.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^)]*))?\)/g, (whole, name: string, fallback?: string) => {
        const replacement = variables.get(name) ?? fallback ?? whole;
        const expandedLength = projectedLength + replacement.length - whole.length;
        if (expandedLength > MAX_SOURCE_BYTES) return whole;
        projectedLength = expandedLength;
        return replacement;
      });
      if (next === current) break;
      current = next;
    }
    return current;
  };
  const matching = (block: Block, property: string): Declaration | undefined => block.declarations.find((declaration) => declaration.property === property);
  const evidence = new Map<RuleId, Evidence>();
  const first = (id: RuleId, item: Evidence): void => { if (!evidence.has(id)) evidence.set(id, item); };

  for (const declaration of declarations) {
    const value = visibleCSSValue(resolve(declaration.value));
    if ((declaration.property === 'background' || declaration.property === 'background-image') && /(?:linear|radial|conic)-gradient\(/i.test(value)) {
      const colors = huesIn(value);
      if (colors.some(isPurple) && colors.some(isBlue)) first('purple-blue-gradient', evidenceFor(declaration));
    }
    if ((declaration.property === 'box-shadow' || declaration.property === 'filter') && pxLengths(value).some((length) => length >= 24) && huesIn(value).some((color) => isPurple(color) || isBlue(color))) first('colored-glow', evidenceFor(declaration));
  }

  const headingFonts = context.blocks.filter((block) => /(?:^|[\s,>+~.#[\]-])(?:h[1-6]|heading|title)(?:$|[\s,.:#[\]>+~-])/i.test(block.selector)).flatMap((block) => block.declarations).filter((declaration) => declaration.property === 'font-family');
  const contrastingHeading = headingFonts.some((declaration) => !hasInter(resolve(declaration.value)));
  const rounded: Declaration[] = [];
  const pillSelectors = new Set<string>();
  const centered: Declaration[] = [];
  for (const block of context.blocks) {
    const family = matching(block, 'font-family');
    if (family && hasInter(resolve(family.value)) && /(?:^|[\s,])(?:html|body|:root|\*)(?:$|[\s,.:>])/i.test(block.selector) && !contrastingHeading) first('default-inter', evidenceFor(family));

    const columns = matching(block, 'grid-template-columns');
    if (columns && /card|feature|tile|grid/i.test(block.selector)) {
      const value = resolve(columns.value).toLowerCase();
      const repeated = /repeat\(\s*(?:[3-9]|\d{2,})\s*,\s*(?:minmax\(\s*0(?:px)?\s*,\s*)?1fr\s*\)?\s*\)/.test(value);
      const equal = /^(?:1fr\s+){2,}1fr$/.test(value.trim());
      if (repeated || equal) first('uniform-card-grid', evidenceFor(columns));
    }

    const radius = matching(block, 'border-radius');
    if (radius) {
      const value = resolve(radius.value);
      const lengths = pxLengths(value);
      if (lengths.length && lengths.every((length) => length >= 24)) rounded.push(radius);
      if (lengths.length && lengths.every((length) => length >= 999)) {
        for (const selector of block.selector.split(',')) pillSelectors.add(selector.trim());
      }
    }

    const background = matching(block, 'background') ?? matching(block, 'background-image');
    const clip = matching(block, 'background-clip') ?? matching(block, '-webkit-background-clip');
    const fill = matching(block, '-webkit-text-fill-color') ?? matching(block, 'color');
    if (clip?.value.toLowerCase() === 'text' && fill?.value.toLowerCase() === 'transparent' && background && /gradient\(/i.test(visibleCSSValue(resolve(background.value)))) first('gradient-headline', evidenceFor(clip));

    const filter = matching(block, 'filter');
    const position = matching(block, 'position');
    if (filter && /\bblur\(/i.test(filter.value) && pxLengths(filter.value).some((length) => length >= 24) && position && /^(absolute|fixed)$/i.test(position.value) && (/blob|orb|glow/i.test(block.selector) || radius?.value === '50%')) first('blurred-orbs', evidenceFor(filter));

    const align = matching(block, 'text-align');
    if (align?.value.toLowerCase() === 'center' && /body|main|hero|feature|pricing|section|testimonial|h[1-6]/i.test(block.selector)) centered.push(align);
  }
  if (pillSelectors.size >= 2 || rounded.length >= 3) first('pill-overload', evidenceFor(rounded[0] ?? declarations.find((declaration) => declaration.property === 'border-radius')!));
  if (centered.length >= 3) first('centered-stack', evidenceFor(centered[0]!));

  const stockPhrases = [/unlock your potential/gi, /\bseamless(?:ly)?\b/gi, /\brevolutioni[sz]e\b/gi, /\bgame[ -]chang(?:er|ing)\b/gi, /\bnext[ -]generation\b/gi, /\bsupercharge\b/gi, /\belevate\b/gi, /\beffortless(?:ly)?\b/gi, /transform your/gi, /\bpowered by ai\b/gi];
  const phrases = stockPhrases.flatMap((pattern) => {
    const match = pattern.exec(context.text);
    return match ? [{ phrase: match[0], index: match.index }] : [];
  });
  if (phrases.length >= 3) first('generic-copy', { text: phrases.map((phrase) => `“${phrase.phrase}”`).join(', '), index: phrases[0]!.index });

  const findings = CHECK_RULES.flatMap((rule): Finding[] => {
    const match = evidence.get(rule.id);
    if (!match) return [];
    return [{ ...rule, evidence: match.text.replace(/\s+/g, ' ').trim().slice(0, 180), line: source.slice(0, match.index).split('\n').length }];
  });
  const score = Math.min(100, findings.reduce((total, finding) => total + finding.points, 0));
  const level: CheckResult['level'] = score < 25 ? 'Considered' : score < 50 ? 'Familiar' : score < 75 ? 'Generic' : 'Highly generic';
  return { score, level, findings, scannedCharacters: source.length };
}
