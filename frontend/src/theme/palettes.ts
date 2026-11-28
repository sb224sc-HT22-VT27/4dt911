// Semantic colour tokens and colour-vision-deficiency palettes for OptiGrid.
// Every token maps 1:1 to a CSS custom property `--c-<token>` on :root.
// UI chrome (bg, panel, text, border) is NOT here: it stays identical in every mode.
// Validated with `node src/theme/check-palettes.mjs` (see COLORS.md).

export type ColorMode = 'default' | 'protanopia' | 'deuteranopia' | 'tritanopia' | 'monochrome';

export type PlannerToken = `planner-${0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}`;

export type TokenName =
  | 'accent' // brand/UI accent (teal); also "points" chip base
  | 'danger' // budget over, errors
  | 'compare-a' // selected player / comparison side A (bars, rings, row outlines), never the same as 'team'
  | 'compare-b' // comparison side B
  | 'team' // "your team" bubbles / hex series for the selected driver
  | 'others' // other players' bubbles
  | 'value' // top-value ring
  | 'positive' // + diffs, "in" moves
  | 'negative' // - diffs
  | 'negative-soft' // "out" moves / transfer cost text
  | 'podium' // finish chip P1-P3
  | 'points' // finish chip in points
  | 'dnf' // finish chip DNF
  | 'drs' // DRS badge / row stripe / button
  | 'drs-soft' // DRS button text on dark
  | 'risk-floor'
  | 'risk-middle'
  | 'risk-ceiling'
  | 'grid-average' // hexagon grid-average series
  | 'dist' // distribution graph line/fill
  | 'dist-ghost' // distribution graph comparison (dashed) line
  | 'replace' // replace-mode / candidate highlight
  | PlannerToken;

export type Palette = Record<TokenName, string>;

export const COLOR_MODES: { id: ColorMode; label: string; description: string }[] = [
  { id: 'default', label: 'Default', description: 'Standard colours.' },
  {
    id: 'protanopia',
    label: 'Protanopia (red-blind)',
    description: 'Blue and orange instead of green and red; yellow highlights.',
  },
  {
    id: 'deuteranopia',
    label: 'Deuteranopia (green-blind)',
    description: 'Blue and orange instead of green and red; yellow highlights.',
  },
  {
    id: 'tritanopia',
    label: 'Tritanopia (blue-blind)',
    description: 'Cyan and red instead of blue and orange; yellow highlights.',
  },
  {
    id: 'monochrome',
    label: 'Monochrome',
    description: 'Lightness steps only, for no colour perception.',
  },
];

const DEFAULT: Palette = {
  accent: '#2dd4bf',
  danger: '#f43f5e',
  'compare-a': '#e879f9',
  'compare-b': '#d95926',
  team: '#3987e5',
  others: '#56677a',
  value: '#4ade80',
  positive: '#4ade80',
  negative: '#f87171',
  'negative-soft': '#fb7185',
  podium: '#4ade80',
  points: '#2dd4bf',
  dnf: '#f43f5e',
  drs: '#a855f7',
  'drs-soft': '#c4b5fd',
  'risk-floor': '#256abf',
  'risk-middle': '#3987e5',
  'risk-ceiling': '#86b6ef',
  'grid-average': '#8b98a9',
  dist: '#3987e5',
  'dist-ghost': '#8a97a8',
  replace: '#3987e5',
  'planner-0': '#0d366b',
  'planner-1': '#104281',
  'planner-2': '#184f95',
  'planner-3': '#1c5cab',
  'planner-4': '#256abf',
  'planner-5': '#2a78d6',
  'planner-6': '#3987e5',
  'planner-7': '#5598e7',
  'planner-8': '#6da7ec',
  'planner-9': '#86b6ef',
};

// Okabe-Ito based: blue/orange axis, no red/green distinctions.
const RED_GREEN_BLIND: Palette = {
  ...DEFAULT,
  danger: '#e8702a',
  'compare-a': '#f5f5f5',
  'compare-b': '#e8702a',
  team: '#56b4e9',
  value: '#f0e442',
  positive: '#56b4e9',
  negative: '#e8702a',
  'negative-soft': '#f08a4b',
  podium: '#f0e442',
  points: '#2dd4bf',
  dnf: '#e8702a',
  drs: '#cc79a7',
  'drs-soft': '#e8b4d0',
  dist: '#56b4e9',
  replace: '#56b4e9',
};

// Tritan confusions are blue/green and yellow/violet: use the red/cyan axis plus lightness.
const TRITAN: Palette = {
  ...DEFAULT,
  danger: '#f43f5e',
  'compare-a': '#c084fc',
  'compare-b': '#f0506e',
  team: '#22d3ee',
  value: '#fde047',
  positive: '#22d3ee',
  negative: '#f43f5e',
  podium: '#fde047',
  points: '#2dd4bf',
  drs: '#f5f5f5',
  'drs-soft': '#d4d4d8',
  dist: '#22d3ee',
  replace: '#22d3ee',
};

// Achromatopsia: greys only; roles separated by lightness (OKLab L ~ 0.97 / 0.75 / 0.58 / 0.51).
const MONOCHROME: Palette = {
  ...DEFAULT,
  danger: '#f1f5f9',
  'compare-a': '#c8d2dc',
  'compare-b': '#6b7b8e',
  team: '#f1f5f9',
  others: '#56677a',
  value: '#a3afbd',
  positive: '#f1f5f9',
  negative: '#6b7b8e',
  'negative-soft': '#8b98a9',
  podium: '#f1f5f9',
  points: '#a3afbd',
  dnf: '#6b7b8e',
  drs: '#a3afbd',
  'drs-soft': '#c8d2dc',
  'risk-floor': '#6b7b8e',
  'risk-middle': '#a3afbd',
  'risk-ceiling': '#e8eef4',
  'grid-average': '#8b98a9',
  dist: '#d0dae5',
  'dist-ghost': '#8b98a9',
  replace: '#f1f5f9',
  'planner-0': '#484848',
  'planner-1': '#575757',
  'planner-2': '#686868',
  'planner-3': '#787878',
  'planner-4': '#898989',
  'planner-5': '#9b9b9b',
  'planner-6': '#adadad',
  'planner-7': '#bfbfbf',
  'planner-8': '#d1d1d1',
  'planner-9': '#e4e4e4',
};

export const PALETTES: Record<ColorMode, Palette> = {
  default: DEFAULT,
  protanopia: RED_GREEN_BLIND,
  deuteranopia: RED_GREEN_BLIND,
  tritanopia: TRITAN,
  monochrome: MONOCHROME,
};

/** `var(--c-team)` for inline styles / SVG: `style={{ fill: cssVar('team') }}`. */
export const cssVar = (token: TokenName): string => `var(--c-${token})`;

/** Sets every `--c-*` variable and `data-color-mode` on <html>. */
export function applyColorMode(mode: ColorMode): void {
  const root = document.documentElement;
  const palette = PALETTES[mode] ?? PALETTES.default;
  for (const [token, value] of Object.entries(palette)) root.style.setProperty(`--c-${token}`, value);
  root.setAttribute('data-color-mode', mode);
}

const STORAGE_KEY = 'optigrid-color-mode';

export function loadColorMode(): ColorMode {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return COLOR_MODES.find((m) => m.id === saved)?.id ?? 'default';
  } catch {
    return 'default';
  }
}

export function saveColorMode(mode: ColorMode): void {
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // storage unavailable: the choice just won't persist
  }
}
