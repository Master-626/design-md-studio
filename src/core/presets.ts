import type { Preset } from './types';

/** Original starting points. Every preset is a complete, independent document. */
export const PRESETS: Preset[] = [
  {
    id: 'swiss-editorial',
    label: 'Swiss Editorial',
    description: 'A clear hierarchy. A confident red.',
    document: {
      version: 1,
      name: 'Swiss Editorial',
      tokens: {
        colors: { background: '#f6f6f2', surface: '#ffffff', text: '#191a18', muted: '#62645e', accent: '#b83026', accentText: '#ffffff', border: '#d9dbd4' },
        typography: { heading: 'system-ui, sans-serif', body: 'system-ui, sans-serif', mono: 'ui-monospace, monospace', base: 16, ratio: 1.25, weight: 700, lineHeight: 1.6 },
        spacing: { unit: 8, section: 88, container: 1200 },
        radii: { small: 0, medium: 2, large: 4 },
        shadows: { card: 'none', elevated: '0 8px 24px rgba(25, 26, 24, 0.06)' },
        motion: { duration: 160, easing: 'ease-out' },
      },
      rationale: '# Swiss Editorial\n\n## Point of view\nMake hierarchy visible before adding decoration. A large, direct heading and a restrained red accent should give each page one clear entry point.\n\n## Composition\nUse a consistent eight-pixel rhythm. Align text to a shared left edge, vary section widths, and let one idea dominate each viewport. Keep borders fine and corners nearly square.\n\n## Voice and interaction\nWrite short, concrete labels. Reserve the accent for the primary action and selected states. Use quiet, quick transitions; honor reduced-motion preferences.\n',
    },
  },
  {
    id: 'brutalist-mono',
    label: 'Brutalist Mono',
    description: 'Plainspoken type. Unapologetic edges.',
    document: {
      version: 1,
      name: 'Brutalist Mono',
      tokens: {
        colors: { background: '#f5f5ef', surface: '#ffffff', text: '#141414', muted: '#595954', accent: '#d5ed38', accentText: '#141414', border: '#242424' },
        typography: { heading: 'ui-monospace, monospace', body: 'ui-monospace, monospace', mono: 'ui-monospace, monospace', base: 15, ratio: 1.2, weight: 700, lineHeight: 1.65 },
        spacing: { unit: 6, section: 72, container: 1120 },
        radii: { small: 0, medium: 0, large: 0 },
        shadows: { card: '4px 4px 0 #242424', elevated: '8px 8px 0 #242424' },
        motion: { duration: 0, easing: 'linear' },
      },
      rationale: '# Brutalist Mono\n\n## Point of view\nShow the structure. Monospaced text, visible rules, square edges, and hard offset shadows make the interface feel like a useful working object.\n\n## Composition\nKeep a compact six-pixel rhythm. Favor numbered sections and explicit labels over decoration. Use the yellow-green accent sparingly and pair it with dark text.\n\n## Voice and interaction\nUse everyday verbs. Controls should react immediately without animated movement. Keep content readable at narrow widths and never hide meaning behind an icon.\n',
    },
  },
  {
    id: 'warm-paper',
    label: 'Warm Paper',
    description: 'Quiet warmth. A little editorial character.',
    document: {
      version: 1,
      name: 'Warm Paper',
      tokens: {
        colors: { background: '#f5f1e9', surface: '#fffcf6', text: '#282720', muted: '#6e6a60', accent: '#a44b32', accentText: '#fffaf2', border: '#ded8cc' },
        typography: { heading: 'Georgia, serif', body: 'system-ui, sans-serif', mono: 'ui-monospace, monospace', base: 16, ratio: 1.25, weight: 400, lineHeight: 1.65 },
        spacing: { unit: 8, section: 80, container: 1160 },
        radii: { small: 4, medium: 8, large: 16 },
        shadows: { card: '0 2px 8px rgba(40, 39, 32, 0.03)', elevated: '0 16px 40px rgba(40, 39, 32, 0.08)' },
        motion: { duration: 220, easing: 'ease-out' },
      },
      rationale: '# Warm Paper\n\n## Point of view\nA useful space can feel human. Pair an expressive serif with an unfussy reading face, warm off-white surfaces, and one earthy accent. Leave room for the content to breathe.\n\n## Composition\nUse generous margins and varied section layouts. Give the lead story a larger scale than supporting details. Prefer subtle rules, paper-like surfaces, and short lines of text over decorative effects.\n\n## Voice and interaction\nBe specific, kind, and direct. Use the accent for decisions, keep supporting text legible, and make motion brief. Always honor reduced-motion preferences.\n',
    },
  },
  {
    id: 'industrial-grid',
    label: 'Industrial Grid',
    description: 'Measured spacing. Built for clarity.',
    document: {
      version: 1,
      name: 'Industrial Grid',
      tokens: {
        colors: { background: '#edf0ec', surface: '#fafcf8', text: '#23342e', muted: '#5c6b62', accent: '#235844', accentText: '#ffffff', border: '#c6d0c7' },
        typography: { heading: 'system-ui, sans-serif', body: 'system-ui, sans-serif', mono: 'ui-monospace, monospace', base: 15, ratio: 1.2, weight: 600, lineHeight: 1.6 },
        spacing: { unit: 4, section: 64, container: 1280 },
        radii: { small: 2, medium: 4, large: 8 },
        shadows: { card: 'none', elevated: '0 4px 12px rgba(35, 52, 46, 0.08)' },
        motion: { duration: 140, easing: 'ease-in-out' },
      },
      rationale: '# Industrial Grid\n\n## Point of view\nTreat the page like a well-made instrument. Cool mineral colors, exact alignment, compact labels, and visible boundaries should make the content easy to scan.\n\n## Composition\nBuild from a four-pixel rhythm. Let content determine the layout: use a wide lead panel, narrow notes, and ruled lists where they fit. Keep decoration subordinate to function.\n\n## Voice and interaction\nName the action and its result. Use monospaced text for values and metadata, keep green accents meaningful, and use brief transitions with a reduced-motion fallback.\n',
    },
  },
];
