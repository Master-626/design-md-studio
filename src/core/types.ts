/** Canonical, versioned schema shared by the editor, parser and exporters. */
export interface DesignDocument {
  version: 1;
  name: string;
  tokens: {
    colors: {
      background: string;
      surface: string;
      text: string;
      muted: string;
      accent: string;
      accentText: string;
      border: string;
    };
    typography: {
      heading: string;
      body: string;
      mono: string;
      base: number;
      ratio: number;
      weight: number;
      lineHeight: number;
    };
    spacing: { unit: number; section: number; container: number };
    radii: { small: number; medium: number; large: number };
    shadows: { card: string; elevated: string };
    motion: { duration: number; easing: string };
  };
  rationale: string;
}

export interface Preset {
  id: string;
  label: string;
  description: string;
  document: DesignDocument;
}

export interface Finding {
  id: string;
  title: string;
  severity: 'high' | 'medium' | 'low';
  points: number;
  evidence: string;
  fix: string;
  line?: number;
}

export interface CheckResult {
  score: number;
  level: 'Considered' | 'Familiar' | 'Generic' | 'Highly generic';
  findings: Finding[];
  scannedCharacters: number;
}
