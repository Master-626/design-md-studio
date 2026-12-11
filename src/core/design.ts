import { isAlias, isMap, isScalar, isSeq, parseDocument, stringify } from 'yaml';
import type { DesignDocument } from './types';

/** Limits apply before YAML is parsed; Markdown is never executed or rendered. */
export const DESIGN_LIMITS = Object.freeze({
  maxCharacters: 120_000,
  maxFrontmatterCharacters: 16_000,
  maxRationaleCharacters: 100_000,
});

export const FONT_OPTIONS = [
  { label: 'Editorial serif', value: 'Georgia, serif' },
  { label: 'System sans', value: 'system-ui, sans-serif' },
  { label: 'Book serif', value: 'ui-serif, serif' },
  { label: 'Monospace', value: 'ui-monospace, monospace' },
] as const;

export const EASING_OPTIONS = ['ease', 'ease-in', 'ease-out', 'ease-in-out', 'linear'] as const;

type RecordValue = Record<string, unknown>;
const FORBIDDEN_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

function mapping(value: unknown, path: string, keys: readonly string[]): RecordValue {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`${path} must be a mapping.`);
  }
  const prototype: unknown = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new Error(`${path} must be a plain mapping.`);
  }
  const result = value as RecordValue;
  for (const key of Object.keys(result)) {
    if (FORBIDDEN_KEYS.has(key) || !keys.includes(key)) {
      throw new Error(`Unknown field ${path}.${key}. Remove it or use a supported token.`);
    }
  }
  for (const key of keys) {
    if (!Object.hasOwn(result, key)) throw new Error(`Missing required field ${path}.${key}.`);
  }
  return result;
}

function stringValue(value: unknown, path: string, maximum: number): string {
  if (typeof value !== 'string') throw new Error(`${path} must be a string.`);
  if (value.length > maximum) throw new Error(`${path} must be at most ${maximum.toLocaleString('en-US')} characters.`);
  return value;
}

function color(value: unknown, path: string): string {
  const text = stringValue(value, path, 7).trim();
  if (!/^#[\da-f]{6}$/i.test(text)) {
    throw new Error(`${path} must be a quoted six-digit hex color, such as "#f4f0e8".`);
  }
  return text.toLowerCase();
}

function numberValue(value: unknown, path: string, minimum: number, maximum: number, integer = false): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < minimum || value > maximum || (integer && !Number.isInteger(value))) {
    throw new Error(`${path} must be ${integer ? 'an integer' : 'a number'} between ${minimum} and ${maximum}.`);
  }
  return value;
}

function font(value: unknown, path: string): string {
  const text = stringValue(value, path, 160).trim();
  const families = text.split(',').map((part) => part.trim());
  if (families.length > 8 || families.some((family) => {
    const unquoted = /^(?:"[A-Za-z][A-Za-z0-9 -]*"|'[A-Za-z][A-Za-z0-9 -]*')$/.test(family)
      ? family.slice(1, -1)
      : family;
    return !/^[A-Za-z][A-Za-z0-9 -]*$/.test(unquoted);
  })) {
    throw new Error(`${path} must be a safe, comma-separated list of local font families.`);
  }
  return families.join(', ');
}

function shadow(value: unknown, path: string): string {
  const text = stringValue(value, path, 240).trim().toLowerCase();
  if (text === 'none') return text;
  // Split only outside color functions. No CSS variables, URLs or arbitrary functions are accepted.
  const layers = text.split(/,(?![^()]*\))/).map((layer) => layer.trim());
  if (layers.length > 3) throw new Error(`${path} supports up to three shadow layers.`);
  for (let layer of layers) {
    if (layer.startsWith('inset ')) layer = layer.slice(6).trim();
    const colorMatch = layer.match(/(?:#[\da-f]{3}(?:[\da-f]{3})?|rgba?\([^()]*\))$/);
    if (colorMatch) {
      if (colorMatch.index === 0 || !/\s/.test(layer[(colorMatch.index ?? 0) - 1] ?? '')) {
        throw new Error(`${path} needs a space between shadow lengths and its color.`);
      }
      const shadowColor = colorMatch[0];
      if (shadowColor.startsWith('rgb')) {
        const rgba = shadowColor.startsWith('rgba(');
        const components = shadowColor.slice(rgba ? 5 : 4, -1).split(',').map((part) => part.trim());
        if (components.length !== (rgba ? 4 : 3)
          || components.some((part) => !/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(part))
          || components.slice(0, 3).some((part) => Number(part) > 255)
          || (rgba && Number(components[3]) > 1)) {
          throw new Error(`${path} has an invalid rgb/rgba shadow color.`);
        }
      }
      layer = layer.slice(0, -shadowColor.length).trim();
    }
    const lengths = layer.split(/\s+/);
    if (lengths.length < 2 || lengths.length > 4 || lengths.some((part) => {
      if (!/^-?(?:\d+(?:\.\d+)?|\.\d+)(?:px)?$/.test(part)) return true;
      const amount = Number.parseFloat(part);
      return Math.abs(amount) > 300 || (!part.endsWith('px') && amount !== 0);
    }) || (lengths.length > 2 && Number.parseFloat(lengths[2] ?? '') < 0)) {
      throw new Error(`${path} must be "none" or a valid px shadow, for example "0 4px 16px rgba(0, 0, 0, 0.08)".`);
    }
  }
  return text;
}

function easing(value: unknown, path: string): string {
  const text = stringValue(value, path, 100).trim();
  if ((EASING_OPTIONS as readonly string[]).includes(text)) return text;
  const match = text.match(/^cubic-bezier\(\s*(-?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(-?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(-?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(-?(?:\d+(?:\.\d+)?|\.\d+))\s*\)$/);
  if (match) {
    const values = match.slice(1).map(Number);
    if (values.every((n) => Math.abs(n) <= 10) && (values[0] ?? -1) >= 0 && (values[0] ?? 2) <= 1 && (values[2] ?? -1) >= 0 && (values[2] ?? 2) <= 1) return text;
  }
  throw new Error(`${path} must be a supported easing keyword or a valid cubic-bezier curve.`);
}

/** Validate and copy a document. Returned tokens contain no executable CSS or arbitrary keys. */
export function validateDesign(value: unknown): DesignDocument {
  const root = mapping(value, 'design', ['version', 'name', 'tokens', 'rationale']);
  if (root.version !== 1) throw new Error('design.version must be 1. This editor supports schema version 1.');
  const name = stringValue(root.name, 'design.name', 80).trim();
  if (!name || /[\u0000-\u001f\u007f]/.test(name)) throw new Error('design.name must be a non-empty, single-line name.');
  const tokens = mapping(root.tokens, 'tokens', ['colors', 'typography', 'spacing', 'radii', 'shadows', 'motion']);
  const colors = mapping(tokens.colors, 'tokens.colors', ['background', 'surface', 'text', 'muted', 'accent', 'accentText', 'border']);
  const typography = mapping(tokens.typography, 'tokens.typography', ['heading', 'body', 'mono', 'base', 'ratio', 'weight', 'lineHeight']);
  const spacing = mapping(tokens.spacing, 'tokens.spacing', ['unit', 'section', 'container']);
  const radii = mapping(tokens.radii, 'tokens.radii', ['small', 'medium', 'large']);
  const shadows = mapping(tokens.shadows, 'tokens.shadows', ['card', 'elevated']);
  const motion = mapping(tokens.motion, 'tokens.motion', ['duration', 'easing']);
  const weight = numberValue(typography.weight, 'tokens.typography.weight', 300, 900, true);
  if (weight % 100 !== 0) throw new Error('tokens.typography.weight must be a multiple of 100.');
  return {
    version: 1,
    name,
    tokens: {
      colors: {
        background: color(colors.background, 'tokens.colors.background'),
        surface: color(colors.surface, 'tokens.colors.surface'),
        text: color(colors.text, 'tokens.colors.text'),
        muted: color(colors.muted, 'tokens.colors.muted'),
        accent: color(colors.accent, 'tokens.colors.accent'),
        accentText: color(colors.accentText, 'tokens.colors.accentText'),
        border: color(colors.border, 'tokens.colors.border'),
      },
      typography: {
        heading: font(typography.heading, 'tokens.typography.heading'),
        body: font(typography.body, 'tokens.typography.body'),
        mono: font(typography.mono, 'tokens.typography.mono'),
        base: numberValue(typography.base, 'tokens.typography.base', 12, 24),
        ratio: numberValue(typography.ratio, 'tokens.typography.ratio', 1, 1.6),
        weight,
        lineHeight: numberValue(typography.lineHeight, 'tokens.typography.lineHeight', 1, 2.2),
      },
      spacing: {
        unit: numberValue(spacing.unit, 'tokens.spacing.unit', 2, 16, true),
        section: numberValue(spacing.section, 'tokens.spacing.section', 24, 200, true),
        container: numberValue(spacing.container, 'tokens.spacing.container', 640, 1600, true),
      },
      radii: {
        small: numberValue(radii.small, 'tokens.radii.small', 0, 64, true),
        medium: numberValue(radii.medium, 'tokens.radii.medium', 0, 64, true),
        large: numberValue(radii.large, 'tokens.radii.large', 0, 64, true),
      },
      shadows: { card: shadow(shadows.card, 'tokens.shadows.card'), elevated: shadow(shadows.elevated, 'tokens.shadows.elevated') },
      motion: {
        duration: numberValue(motion.duration, 'tokens.motion.duration', 0, 1000, true),
        easing: easing(motion.easing, 'tokens.motion.easing'),
      },
    },
    rationale: stringValue(root.rationale, 'design.rationale', DESIGN_LIMITS.maxRationaleCharacters),
  };
}

/**
 * Read YAML 1.2 frontmatter followed by unmodified Markdown. Frontmatter accepts
 * ordinary comments and quoted scalars; aliases, anchors, tags and extra fields
 * are rejected. Original YAML formatting is intentionally normalized on export.
 */
export function parseDesign(text: string): DesignDocument {
  if (text.length > DESIGN_LIMITS.maxCharacters) throw new Error('DESIGN.md is too large. Keep it below 120,000 characters.');
  const source = text.startsWith('\uFEFF') ? text.slice(1) : text;
  const opening = source.match(/^---[ \t]*\r?\n/);
  if (!opening) throw new Error('Line 1: DESIGN.md must begin with a --- YAML frontmatter delimiter.');
  const rest = source.slice(opening[0].length);
  // Match the same line endings as the opener. Unicode separators can occur inside YAML text.
  const closing = /(^|\n)---[ \t]*(?:\r?\n|$)/.exec(rest);
  if (!closing) throw new Error('Missing closing --- delimiter after the YAML design tokens.');
  const yaml = rest.slice(0, closing.index + closing[1]!.length);
  if (yaml.length > DESIGN_LIMITS.maxFrontmatterCharacters) throw new Error('YAML frontmatter must be at most 16,000 characters.');
  const rationale = rest.slice(closing.index + closing[0].length);
  let document;
  try {
    document = parseDocument(yaml, { version: '1.2', uniqueKeys: true, merge: false, prettyErrors: false });
  } catch {
    throw new Error('The YAML frontmatter is too complex or malformed. Use the supported token schema.');
  }
  const firstError = document.errors[0] ?? document.warnings[0];
  if (firstError) {
    const position = firstError.pos[0];
    const line = yaml.slice(0, position).split('\n').length + 1;
    throw new Error(`Line ${line}: ${firstError.message}`);
  }
  // Inspect the syntax tree before conversion so no alias is ever expanded.
  const pending: Array<{ node: unknown; depth: number }> = [{ node: document.contents, depth: 0 }];
  while (pending.length) {
    const item = pending.pop();
    if (!item) break;
    const { node, depth } = item;
    if (depth > 8) throw new Error('YAML mappings are nested too deeply. Use the supported token schema.');
    if (isAlias(node)) throw new Error('YAML aliases are not supported. Write each token value explicitly.');
    if (isScalar(node) || isMap(node) || isSeq(node)) {
      if (node.tag || node.anchor) throw new Error('YAML tags and anchors are not supported. Use plain token values.');
    }
    if (isMap(node)) {
      for (const pair of node.items) {
        if (!isScalar(pair.key) || typeof pair.key.value !== 'string' || FORBIDDEN_KEYS.has(pair.key.value)) {
          throw new Error('YAML keys must be supported plain text field names.');
        }
        pending.push({ node: pair.key, depth: depth + 1 }, { node: pair.value, depth: depth + 1 });
      }
    } else if (isSeq(node)) {
      for (const child of node.items) pending.push({ node: child, depth: depth + 1 });
    }
  }
  const value: unknown = document.toJS({ maxAliasCount: 0 });
  const root = mapping(value, 'frontmatter', ['version', 'name', 'tokens']);
  return validateDesign({ version: root.version, name: root.name, tokens: root.tokens, rationale });
}

/** Serialize every supported token in stable order and retain Markdown byte-for-byte. */
export function serializeDesign(value: DesignDocument): string {
  const document = validateDesign(value);
  const { rationale, ...frontmatter } = document;
  const yaml = stringify(frontmatter, { indent: 2, lineWidth: 0, singleQuote: false, aliasDuplicateObjects: false });
  return `---\n${yaml}---\n${rationale}`;
}
