import { DESIGN_LIMITS, parseDesign, validateDesign } from './core/design';
import type { DesignDocument } from './core/types';

export const STORAGE_KEY = 'design-md-studio.workspace.v1';

export interface Snapshot { document: DesignDocument; source: string }

/** A bounded, session-only history. A brief typing burst is one undo action. */
export class History {
  private entries: Snapshot[];
  private position = 0;
  private lastGroup = '';
  private lastTime = 0;

  constructor(initial: Snapshot) { this.entries = [structuredClone(initial)]; }
  get canUndo(): boolean { return this.position > 0; }
  get canRedo(): boolean { return this.position < this.entries.length - 1; }

  push(snapshot: Snapshot, group = '', now = Date.now()): void {
    if (JSON.stringify(this.entries[this.position]) === JSON.stringify(snapshot)) return;
    const coalesce = group !== '' && group === this.lastGroup && now - this.lastTime < 800
      && this.position > 0 && !this.canRedo;
    this.entries = this.entries.slice(0, this.position + 1);
    if (coalesce) this.entries[this.position] = structuredClone(snapshot);
    else {
      this.entries.push(structuredClone(snapshot));
      if (this.entries.length > 60) this.entries.shift();
      this.position = this.entries.length - 1;
    }
    this.lastGroup = group;
    this.lastTime = now;
  }

  undo(): Snapshot | undefined {
    this.lastGroup = '';
    if (!this.canUndo) return undefined;
    return structuredClone(this.entries[--this.position]);
  }

  redo(): Snapshot | undefined {
    this.lastGroup = '';
    if (!this.canRedo) return undefined;
    return structuredClone(this.entries[++this.position]);
  }
}

/** Storage is untrusted. Invalid raw edits may survive a reload; tokens must validate. */
export function readSnapshot(serialized: string): Snapshot {
  // Both the raw source and document can contain JSON-escaped characters.
  // 220,000 user characters can occupy up to 1,320,000 JSON characters.
  if (serialized.length > 1_500_000) throw new Error('Saved workspace exceeds the size limit.');
  const saved: unknown = JSON.parse(serialized);
  if (typeof saved !== 'object' || saved === null) throw new Error('Saved workspace is invalid.');
  const value = saved as Record<string, unknown>;
  const document = validateDesign(value.document);
  if (typeof value.source !== 'string' || value.source.length > DESIGN_LIMITS.maxCharacters) {
    throw new Error('Saved source is invalid.');
  }
  // When source is valid, it is authoritative. Invalid source uses the saved valid tokens.
  let sourceDocument = document;
  try { sourceDocument = parseDesign(value.source); } catch { /* preserve the unfinished draft */ }
  return { document: sourceDocument, source: value.source };
}

export function contrastRatio(first: string, second: string): number {
  const luminance = (hex: string) => {
    const values = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
      .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    return values[0]! * 0.2126 + values[1]! * 0.7152 + values[2]! * 0.0722;
  };
  const a = luminance(first), b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
