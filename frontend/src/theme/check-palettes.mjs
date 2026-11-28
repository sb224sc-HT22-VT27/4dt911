// Checks every colour mode in palettes.ts under the matching CVD simulation.
// Run: node src/theme/check-palettes.mjs   (Node >= 22.18 strips TS types natively)
// Math copied from /home/claude/proj/tools/validate_palette.js (Machado 2009, OKLab dE x100).
import { PALETTES } from './palettes.ts';

const SURFACE = '#111821';
const M = {
  protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritanopia: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};
const s2l = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const lin = (h) => [1, 3, 5].map((i) => s2l(parseInt(h.slice(i, i + 2), 16) / 255));
const clamp = (c) => Math.max(0, Math.min(1, c));
const lum = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const sim = (h, mode) => {
  const c = lin(h);
  if (mode === 'monochrome') { const y = lum(c); return [y, y, y]; }
  const m = M[mode];
  return m ? m.map((row) => clamp(row[0] * c[0] + row[1] * c[1] + row[2] * c[2])) : c;
};
const lab = ([r, g, b]) => {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
const dE = (a, b, mode) => 100 * Math.hypot(...lab(sim(a, mode)).map((v, i) => v - lab(sim(b, mode))[i]));
const contrast = (a, b) => { const [x, y] = [lum(lin(a)), lum(lin(b))].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// [tokenA, tokenB, needed dE, non-colour cue (null = colour only, must reach 15)]
const PAIRS = [
  ['compare-a', 'compare-b', 15, null],
  ['team', 'others', 15, null],
  ['compare-a', 'team', 8, '"A" label + solid ring (colour-only 15+ in every mode but monochrome)'],
  ['compare-a', 'others', 15, null],
  ['value', 'team', 15, null],
  ['value', 'others', 15, null],
  ['value', 'compare-a', 8, '★ marker on value bubbles'],
  ['value', 'compare-b', 15, null],
  ['positive', 'negative', 15, null],
  ['podium', 'points', 8, 'chip text (P1-P3 / points)'],
  ['podium', 'dnf', 8, 'chip text ("DNF")'],
  ['points', 'dnf', 8, 'chip text ("DNF")'],
  ['drs', 'compare-a', 8, '"DRS" badge text'],
  ['drs', 'compare-b', 8, '"DRS" badge text'],
  ['drs', 'team', 8, '"DRS" badge text'],
  ['grid-average', 'team', 8, 'legend label + dashed/hollow'],
  ['dist-ghost', 'dist', 8, 'dashed line'],
  ['replace', 'compare-b', 8, 'dashed border'],
  ['risk-floor', 'risk-middle', 8, 'tile labels (Floor/Expected/Ceiling)'],
  ['risk-middle', 'risk-ceiling', 8, 'tile labels (Floor/Expected/Ceiling)'],
  ['risk-floor', 'risk-ceiling', 15, null],
  ['planner-0', 'planner-9', 15, null],
];
const RAMPS = [['risk', ['risk-floor', 'risk-middle', 'risk-ceiling']], ['planner', Array.from({ length: 10 }, (_, i) => `planner-${i}`)]];
const EXEMPT_CONTRAST = /^planner-/; // filled cells with a number inside, not marks on the panel
const FIXED = new Set(['default']); // default must reproduce the current look: report only

let fail = 0;
for (const mode of Object.keys(PALETTES)) {
  const P = PALETTES[mode];
  const simName = mode === 'default' ? 'none (normal vision)' : mode;
  console.log(`\n## ${mode}  (simulation: ${simName})`);
  console.log('| pair | dE | need | cue | result |\n|---|---|---|---|---|');
  let worst = null;
  for (const [a, b, need, cue] of PAIRS) {
    const d = dE(P[a], P[b], mode);
    const ok = d >= need;
    if (!worst || d - need < worst.d - worst.need) worst = { a, b, d, need };
    if (!ok && !FIXED.has(mode)) fail++;
    console.log(`| ${a} ${P[a]} / ${b} ${P[b]} | ${d.toFixed(1)} | ${need} | ${cue ?? '-'} | ${ok ? 'pass' : FIXED.has(mode) ? 'below (fixed)' : 'FAIL'} |`);
  }
  for (const [name, toks] of RAMPS) {
    const Ls = toks.map((t) => lab(sim(P[t], mode))[0]);
    const mono = Ls.every((l, i) => i === 0 || l > Ls[i - 1] + 0.005);
    const steps = toks.slice(1).map((t, i) => dE(P[toks[i]], P[t], mode));
    if (!mono && !FIXED.has(mode)) fail++;
    console.log(`ramp ${name}: lightness monotonic = ${mono ? 'yes' : 'NO'}; min adjacent dE = ${Math.min(...steps).toFixed(1)}`);
  }
  const low = Object.entries(P).filter(([t]) => !EXEMPT_CONTRAST.test(t)).map(([t, h]) => [t, contrast(h, SURFACE)]).filter(([, c]) => c < 3);
  for (const [t, c] of low) if (!FIXED.has(mode)) fail++;
  console.log(`contrast vs ${SURFACE} (marks, >=3): ${low.length ? 'LOW ' + low.map(([t, c]) => `${t} ${c.toFixed(2)}`).join(', ') : 'all pass'}; min = ${Math.min(...Object.entries(P).filter(([t]) => !EXEMPT_CONTRAST.test(t)).map(([, h]) => contrast(h, SURFACE))).toFixed(2)}`);
  console.log(`worst pair margin: ${worst.a}/${worst.b} dE ${worst.d.toFixed(1)} (need ${worst.need})`);
}
console.log(fail ? `\n${fail} check(s) FAILED` : '\nAll checks passed');
process.exit(fail ? 1 : 0);
