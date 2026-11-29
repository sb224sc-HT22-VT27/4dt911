# OptiGrid colour inventory, tokens and colour-blind modes

Line numbers refer to `src/` as of this inventory (other agents are editing, so re-grep before wiring).
Tokens in `palettes.ts` map 1:1 to CSS variables `--c-<token>` (set by `applyColorMode`).
Data/status colours become tokens; UI chrome stays in `index.css` (`--bg`, `--panel`, `--text`, ...) in every mode.

## 1. Inventory by meaning

### 1.1 UI chrome (NOT themed, identical in all modes)
| name | value | where | role |
|---|---|---|---|
| --bg | #0a0e13 | index.css:10 | page background |
| --panel | #111821 | index.css:11 | panel background (contrast surface used by the checks) |
| --panel-2 / --panel-3 | #0c1218 / #16202b | index.css:12-13 | nested surfaces |
| --border / --border-strong | #1e2a37 / #2a3a4b | index.css:14-15 | borders |
| --text / --muted / --dim | #e8eef4 / #8494a5 / #56677a | index.css:16-18 | text levels (note --dim == `others` default) |
| body gradient | #12202b | index.css:41 | page glow |
| scrims | rgba(0,0,0,.4-.7), rgba(5,8,12,.72), rgba(255,255,255,.04-.1) | App.css:67, InfoModal.css:9,22, GuideTour.css:16,24,36, TeamPanel.css:306,323, F1Card.css:85,86,133, AnalyticsPanel.css:368,372 | overlays, hover/in-team row tint |
| on-accent dark text | #041014 / #071116 | TeamPanel.css:428,478,677, F1Card.css:304, GuideTour.css:134,165, SidePanels.css:521,564, RacePlanner.tsx:35 | text on teal/light fills |
| light text | #fff, #cbd5e1 | SidePanels.css:254,686, TeamPanel.css:144,255,261, F1Card.css:132, InfoModal.css:65,133, GuideTour.css:77 | text on filled buttons / modal copy |
| brand-mark gradient | #0ea5e9 | App.css:30, SidePanels.css:564 | decoration (not data) |

### 1.2 Accent / danger (token `accent`, `danger`)
| token | current | where | role |
|---|---|---|---|
| accent | #2dd4bf | index.css:19, Header.css:51 (rgba 45,212,191,.35), F1Card.css:256 (rgba .14), api/fantasyApi.ts:99 (default avatar colour) | brand accent; stays teal in all modes except where it encodes data (`points` chip) |
| danger | #f43f5e | index.css:20, TeamPanel.css:52 (rgba 244,63,94,.08 budget-over tint), F1Card.css:261 (rgba .18 DNF chip bg), InfoModal.css:149 (#fb7185) | budget over, errors |

Budget ok has no dedicated colour (default text); over = `danger` + `budget-warning` border/tint.

### 1.3 Compare A / B (must be distinguishable: A vs B)
| token | current | where | role |
|---|---|---|---|
| compare-a | #3987e5 | CompareRow.tsx:4 (COLOR_A) and index.css:26 (--series-a); SidePanels.css:656-657 (replace bar), 684-686; TeamPanel.css:188-189 (`.team-row.link-sel` border/shadow), 700-701; AnalyticsPanel.css:170,182,228,346 (link-sel ring, label, planner stripe), 355 (rgba(57,135,229,.18) row tint) | side A / selected player |
| compare-b | #d95926 | CompareRow.tsx:5 (COLOR_B), index.css:27 (--series-b); TeamPanel.css:193-194 (`link-cmp`), 493 (`.transfer-advice.extra`); AnalyticsPanel.css:176,186,350, 360 (rgba(217,89,38,.18)) | side B / compared player |

Used as bar fills (CompareRow.tsx:31-32, TeammatesView.tsx:32-33), name dots (TeammatesView.tsx:53,58), select borders (ComparisonPanel.tsx:153,159).
Alpha tints (rgba) need `color-mix(in srgb, var(--c-compare-a) 18%, transparent)`.

### 1.4 Bubble chart / hover / selection
| token | current | where | role |
|---|---|---|---|
| team | #3987e5 | ValueBubbleChart.tsx:11 (TEAM_FILL), AnalyticsPanel.css:63 (legend dot), DriverInfoPanel.tsx:111 (hexagon series for the driver) | "your team" |
| others | #56677a | ValueBubbleChart.tsx:12 (OTHER_FILL), AnalyticsPanel.css:58,223 | other players (== --dim) |
| value | #4ade80 | AnalyticsPanel.css (`.value-star`) | top-value ★ inside the bubble |
| hover / in-team row | rgba(255,255,255,.04 / .09) | AnalyticsPanel.css:368,372 | neutral tints, not themed |
| selected / compared ring | = compare-a / compare-b | AnalyticsPanel.css:170-186 | see 1.3 |
Must be distinguishable: team vs others, value vs team, value vs others, value vs compare-a, value vs compare-b (ring drawn over bubbles that may also carry a compare ring).

### 1.5 Risk ramp (ordinal: floor < expected < ceiling)
| token | current | where |
|---|---|---|
| risk-floor | #256abf | index.css:22 (--floor), used via `--risk` index.css:63-71, F1Card.css:121 gradient, SidePanels.css:94-99,216,220, TeamPanel.css:232 |
| risk-middle | #3987e5 | index.css:23 (--expected) |
| risk-ceiling | #86b6ef | index.css:24 (--ceiling) |
Must be monotonic in lightness; floor/ceiling distinguishable. Tiles carry text labels.

### 1.6 Race planner sequential ramp (10 steps, one hue, dark = few points)
`planner-0..9`: #0d366b #104281 #184f95 #1c5cab #256abf #2a78d6 #3987e5 #5598e7 #6da7ec #86b6ef, RacePlanner.tsx:32 (const RAMP), text colour switch at step >= 5 (line 35, #071116 vs var(--text)).
Must be monotonic in lightness; cells show numbers (non-colour cue).

### 1.7 Distribution graph and hexagon
| token | current | where | role |
|---|---|---|---|
| dist | #3987e5 | DistGraph.tsx:72-73 (gradient stops), 83 (p10-p90 band), 91 (line) | density line/fill |
| dist-ghost | #8a97a8 | DistGraph.tsx:88 | dashed comparison line |
| (axis line) | #253140 | DistGraph.tsx:86 | UI chrome, not themed |
| grid-average | #8b98a9 | DriverInfoPanel.tsx:112 | hexagon grid-average series |
Hexagon series colours are passed as props to HexChart.tsx:51-71 (fill/stroke/legend swatch).

### 1.8 Diffs, transfer moves, finishes, DRS, replace
| token | current | where | role |
|---|---|---|---|
| positive | #4ade80 | SidePanels.css:696 (`.stat-diff.up`), TeamPanel.css:581-582 (`.move-tag.in` + rgba(74,222,128,.12)) | + diff, "in" move |
| negative | #f87171 | SidePanels.css:700 (`.stat-diff.down`) | - diff |
| negative-soft | #fb7185 | TeamPanel.css:531,576-577 (`.move-tag.out`, `.move-cost`), InfoModal.css:149 | "out" move / cost |
| podium | #4ade80 | F1Card.css:251-252 (`.finish-box.podium`, rgba(74,222,128,.2)) | last-5 chip P1-P3 |
| points | #2dd4bf | F1Card.css:256 (`.finish-box.points`) | last-5 chip, scored |
| dnf | #f43f5e | F1Card.css:261-262 (`.finish-box.dnf`, rgba(244,63,94,.18)) | last-5 chip DNF |
| drs | #a855f7 | SidePanels.css:235-236 (rgba(168,85,247,.08/.4)), 255 (`.drs-badge`); TeamPanel.css:198 (`.is-drs`), 244, 254, 259-260 (`.drs-btn`) | DRS purple |
| drs-soft | #c4b5fd | TeamPanel.css:246 | DRS button text |
| replace | #3987e5 | SidePanels.css:656-657,684-685 (`.replace-bar`, `.replace-btn.confirm`); TeamPanel.css:700-701 (`.team-row.is-replacing`) | replace-mode / candidate highlight (dashed border) |

Not tokenised: constructor/driver brand colours in `data/cards.ts` (lines 39-480, e.g. #1e3a8a #f97316 #dc2626 ...) are identity colours of real teams and always paired with names/numbers.

### 1.9 Pairs that must be distinguishable
| pair | threshold | non-colour cue |
|---|---|---|
| compare-a / compare-b | dE >= 15 | none yet (add A/B letters, see section 5) |
| team / others | >= 15 | none (labels/tooltips exist) |
| value / team, value / others, value / compare-a, value / compare-b | >= 15 | add star marker (section 5) |
| positive / negative | >= 15 | +/- sign |
| risk-floor / risk-ceiling, planner-0 / planner-9 | >= 15 and monotonic L | labels / numbers |
| podium / points, podium / dnf, points / dnf | >= 8 | chip text |
| drs / compare-a, compare-b, team | >= 8 | "DRS" text |
| grid-average / team | >= 8 | legend label |
| dist-ghost / dist | >= 8 | dashed line |
| replace / compare-b | >= 8 | dashed border |
| risk-floor/middle, middle/ceiling | >= 8 | tile labels |

## 2. Palettes (hex)

| token | default | protanopia = deuteranopia | tritanopia | monochrome |
|---|---|---|---|---|
| accent | #2dd4bf | same | same | same |
| danger | #f43f5e | #e8702a | #f43f5e | #f1f5f9 |
| compare-a | #3987e5 | #56b4e9 | #22d3ee | #f1f5f9 |
| compare-b | #d95926 | #e8702a | #f0506e | #6b7b8e |
| team | #3987e5 | #56b4e9 | #22d3ee | #f1f5f9 |
| others | #56677a | same | same | same |
| value | #4ade80 | #f0e442 | #fde047 | #a3afbd |
| positive | #4ade80 | #56b4e9 | #22d3ee | #f1f5f9 |
| negative | #f87171 | #e8702a | #f43f5e | #6b7b8e |
| negative-soft | #fb7185 | #f08a4b | #fb7185 | #8b98a9 |
| podium | #4ade80 | #f0e442 | #fde047 | #f1f5f9 |
| points | #2dd4bf | same | same | #a3afbd |
| dnf | #f43f5e | #e8702a | #f43f5e | #6b7b8e |
| drs / drs-soft | #a855f7 / #c4b5fd | #cc79a7 / #e8b4d0 | #f5f5f5 / #d4d4d8 | #a3afbd / #c8d2dc |
| risk floor / middle / ceiling | #256abf / #3987e5 / #86b6ef | same | same | #6b7b8e / #a3afbd / #e8eef4 |
| grid-average, dist-ghost | #8b98a9, #8a97a8 | same | same | same |
| dist, replace | #3987e5 | #56b4e9 | #22d3ee | #d0dae5, #f1f5f9 |
| planner-0..9 | blue ramp (1.6) | same | same | #484848 ... #e4e4e4 (even L steps) |

## 3. Verification

Run: `cd frontend && node src/theme/check-palettes.mjs` (Node >= 22.18 imports palettes.ts directly by type stripping; exit code 1 on failure). The default mode is the fixed current look and is only reported, not gated.
Simulation: protanopia, deuteranopia, tritanopia use Machado 2009 severity 1.0; monochrome uses luminance greys; dE is OKLab x100. Contrast is WCAG vs #111821 (planner cells excluded: filled cells with numbers). Cross-checked with `tools/validate_palette.js` for the blue/orange pair (deutan dE 23.7).

Worst colour-only pair (target >= 15) per mode: default team/others 17.0; protanopia 23.7 (risk-floor/ceiling), deuteranopia 22.2 (value/compare-b); tritanopia value/compare-a 20.9; monochrome value/compare-b 17.2. Lowest contrast anywhere: risk-floor 3.07:1.

Full output:

```

## default  (simulation: none (normal vision))
| pair | dE | need | cue | result |
|---|---|---|---|---|
| compare-a #3987e5 / compare-b #d95926 | 31.8 | 15 | - | pass |
| team #3987e5 / others #56677a | 17.0 | 15 | - | pass |
| value #4ade80 / team #3987e5 | 32.3 | 15 | - | pass |
| value #4ade80 / others #56677a | 35.0 | 15 | - | pass |
| value #4ade80 / compare-a #3987e5 | 32.3 | 15 | - | pass |
| value #4ade80 / compare-b #d95926 | 34.3 | 15 | - | pass |
| positive #4ade80 / negative #f87171 | 32.8 | 15 | - | pass |
| podium #4ade80 / points #2dd4bf | 9.6 | 8 | chip text (P1-P3 / points) | pass |
| podium #4ade80 / dnf #f43f5e | 39.9 | 8 | chip text ("DNF") | pass |
| points #2dd4bf / dnf #f43f5e | 37.2 | 8 | chip text ("DNF") | pass |
| drs #a855f7 / compare-a #3987e5 | 17.5 | 8 | "DRS" badge text | pass |
| drs #a855f7 / compare-b #d95926 | 30.4 | 8 | "DRS" badge text | pass |
| drs #a855f7 / team #3987e5 | 17.5 | 8 | "DRS" badge text | pass |
| grid-average #8b98a9 / team #3987e5 | 14.2 | 8 | legend label + dashed/hollow | pass |
| dist-ghost #8a97a8 / dist #3987e5 | 14.1 | 8 | dashed line | pass |
| replace #3987e5 / compare-b #d95926 | 31.8 | 8 | dashed border | pass |
| risk-floor #256abf / risk-middle #3987e5 | 9.5 | 8 | tile labels (Floor/Expected/Ceiling) | pass |
| risk-middle #3987e5 / risk-ceiling #86b6ef | 15.6 | 8 | tile labels (Floor/Expected/Ceiling) | pass |
| risk-floor #256abf / risk-ceiling #86b6ef | 24.2 | 15 | - | pass |
| planner-0 #0d366b / planner-9 #86b6ef | 42.6 | 15 | - | pass |
ramp risk: lightness monotonic = yes; min adjacent dE = 9.5
ramp planner: lightness monotonic = yes; min adjacent dE = 4.7
contrast vs #111821 (marks, >=3): all pass; min = 3.07
worst pair margin: risk-floor/risk-middle dE 9.5 (need 8)

## protanopia  (simulation: protanopia)
| pair | dE | need | cue | result |
|---|---|---|---|---|
| compare-a #56b4e9 / compare-b #e8702a | 25.9 | 15 | - | pass |
| team #56b4e9 / others #56677a | 25.9 | 15 | - | pass |
| value #f0e442 / team #56b4e9 | 29.0 | 15 | - | pass |
| value #f0e442 / others #56677a | 43.0 | 15 | - | pass |
| value #f0e442 / compare-a #56b4e9 | 29.0 | 15 | - | pass |
| value #f0e442 / compare-b #e8702a | 29.5 | 15 | - | pass |
| positive #56b4e9 / negative #e8702a | 25.9 | 15 | - | pass |
| podium #f0e442 / points #2dd4bf | 17.7 | 8 | chip text (P1-P3 / points) | pass |
| podium #f0e442 / dnf #e8702a | 29.5 | 8 | chip text ("DNF") | pass |
| points #2dd4bf / dnf #e8702a | 24.9 | 8 | chip text ("DNF") | pass |
| drs #cc79a7 / compare-a #56b4e9 | 13.7 | 8 | "DRS" badge text | pass |
| drs #cc79a7 / compare-b #e8702a | 16.4 | 8 | "DRS" badge text | pass |
| drs #cc79a7 / team #56b4e9 | 13.7 | 8 | "DRS" badge text | pass |
| grid-average #8b98a9 / team #56b4e9 | 10.6 | 8 | legend label + dashed/hollow | pass |
| dist-ghost #8a97a8 / dist #56b4e9 | 10.8 | 8 | dashed line | pass |
| replace #56b4e9 / compare-b #e8702a | 25.9 | 8 | dashed border | pass |
| risk-floor #256abf / risk-middle #3987e5 | 9.9 | 8 | tile labels (Floor/Expected/Ceiling) | pass |
| risk-middle #3987e5 / risk-ceiling #86b6ef | 14.6 | 8 | tile labels (Floor/Expected/Ceiling) | pass |
| risk-floor #256abf / risk-ceiling #86b6ef | 23.7 | 15 | - | pass |
| planner-0 #0d366b / planner-9 #86b6ef | 43.0 | 15 | - | pass |
ramp risk: lightness monotonic = yes; min adjacent dE = 9.9
ramp planner: lightness monotonic = yes; min adjacent dE = 4.7
contrast vs #111821 (marks, >=3): all pass; min = 3.07
worst pair margin: risk-floor/risk-middle dE 9.9 (need 8)

## deuteranopia  (simulation: deuteranopia)
| pair | dE | need | cue | result |
|---|---|---|---|---|
| compare-a #56b4e9 / compare-b #e8702a | 23.7 | 15 | - | pass |
| team #56b4e9 / others #56677a | 23.1 | 15 | - | pass |
| value #f0e442 / team #56b4e9 | 32.6 | 15 | - | pass |
| value #f0e442 / others #56677a | 45.4 | 15 | - | pass |
| value #f0e442 / compare-a #56b4e9 | 32.6 | 15 | - | pass |
| value #f0e442 / compare-b #e8702a | 22.2 | 15 | - | pass |
| positive #56b4e9 / negative #e8702a | 23.7 | 15 | - | pass |
| podium #f0e442 / points #2dd4bf | 22.0 | 8 | chip text (P1-P3 / points) | pass |
| podium #f0e442 / dnf #e8702a | 22.2 | 8 | chip text ("DNF") | pass |
| points #2dd4bf / dnf #e8702a | 17.1 | 8 | chip text ("DNF") | pass |
| drs #cc79a7 / compare-a #56b4e9 | 9.6 | 8 | "DRS" badge text | pass |
| drs #cc79a7 / compare-b #e8702a | 15.1 | 8 | "DRS" badge text | pass |
| drs #cc79a7 / team #56b4e9 | 9.6 | 8 | "DRS" badge text | pass |
| grid-average #8b98a9 / team #56b4e9 | 9.2 | 8 | legend label + dashed/hollow | pass |
| dist-ghost #8a97a8 / dist #56b4e9 | 9.3 | 8 | dashed line | pass |
| replace #56b4e9 / compare-b #e8702a | 23.7 | 8 | dashed border | pass |
| risk-floor #256abf / risk-middle #3987e5 | 9.5 | 8 | tile labels (Floor/Expected/Ceiling) | pass |
| risk-middle #3987e5 / risk-ceiling #86b6ef | 16.7 | 8 | tile labels (Floor/Expected/Ceiling) | pass |
| risk-floor #256abf / risk-ceiling #86b6ef | 25.2 | 15 | - | pass |
| planner-0 #0d366b / planner-9 #86b6ef | 42.9 | 15 | - | pass |
ramp risk: lightness monotonic = yes; min adjacent dE = 9.5
ramp planner: lightness monotonic = yes; min adjacent dE = 4.7
contrast vs #111821 (marks, >=3): all pass; min = 3.07
worst pair margin: grid-average/team dE 9.2 (need 8)

## tritanopia  (simulation: tritanopia)
| pair | dE | need | cue | result |
|---|---|---|---|---|
| compare-a #22d3ee / compare-b #f0506e | 40.9 | 15 | - | pass |
| team #22d3ee / others #56677a | 32.7 | 15 | - | pass |
| value #fde047 / team #22d3ee | 20.9 | 15 | - | pass |
| value #fde047 / others #56677a | 39.9 | 15 | - | pass |
| value #fde047 / compare-a #22d3ee | 20.9 | 15 | - | pass |
| value #fde047 / compare-b #f0506e | 30.3 | 15 | - | pass |
| positive #22d3ee / negative #f43f5e | 43.3 | 15 | - | pass |
| podium #fde047 / points #2dd4bf | 21.4 | 8 | chip text (P1-P3 / points) | pass |
| podium #fde047 / dnf #f43f5e | 32.8 | 8 | chip text ("DNF") | pass |
| points #2dd4bf / dnf #f43f5e | 42.3 | 8 | chip text ("DNF") | pass |
| drs #f5f5f5 / compare-a #22d3ee | 20.9 | 8 | "DRS" badge text | pass |
| drs #f5f5f5 / compare-b #f0506e | 39.6 | 8 | "DRS" badge text | pass |
| drs #f5f5f5 / team #22d3ee | 20.9 | 8 | "DRS" badge text | pass |
| grid-average #8b98a9 / team #22d3ee | 18.1 | 8 | legend label + dashed/hollow | pass |
| dist-ghost #8a97a8 / dist #22d3ee | 18.3 | 8 | dashed line | pass |
| replace #22d3ee / compare-b #f0506e | 40.9 | 8 | dashed border | pass |
| risk-floor #256abf / risk-middle #3987e5 | 9.4 | 8 | tile labels (Floor/Expected/Ceiling) | pass |
| risk-middle #3987e5 / risk-ceiling #86b6ef | 12.4 | 8 | tile labels (Floor/Expected/Ceiling) | pass |
| risk-floor #256abf / risk-ceiling #86b6ef | 21.6 | 15 | - | pass |
| planner-0 #0d366b / planner-9 #86b6ef | 41.1 | 15 | - | pass |
ramp risk: lightness monotonic = yes; min adjacent dE = 9.4
ramp planner: lightness monotonic = yes; min adjacent dE = 3.7
contrast vs #111821 (marks, >=3): all pass; min = 3.07
worst pair margin: risk-floor/risk-middle dE 9.4 (need 8)

## monochrome  (simulation: monochrome)
| pair | dE | need | cue | result |
|---|---|---|---|---|
| compare-a #f1f5f9 / compare-b #6b7b8e | 39.1 | 15 | - | pass |
| team #f1f5f9 / others #56677a | 46.1 | 15 | - | pass |
| value #a3afbd / team #f1f5f9 | 21.9 | 15 | - | pass |
| value #a3afbd / others #56677a | 24.2 | 15 | - | pass |
| value #a3afbd / compare-a #f1f5f9 | 21.9 | 15 | - | pass |
| value #a3afbd / compare-b #6b7b8e | 17.2 | 15 | - | pass |
| positive #f1f5f9 / negative #6b7b8e | 39.1 | 15 | - | pass |
| podium #f1f5f9 / points #a3afbd | 21.9 | 8 | chip text (P1-P3 / points) | pass |
| podium #f1f5f9 / dnf #6b7b8e | 39.1 | 8 | chip text ("DNF") | pass |
| points #a3afbd / dnf #6b7b8e | 17.2 | 8 | chip text ("DNF") | pass |
| drs #a3afbd / compare-a #f1f5f9 | 21.9 | 8 | "DRS" badge text | pass |
| drs #a3afbd / compare-b #6b7b8e | 17.2 | 8 | "DRS" badge text | pass |
| drs #a3afbd / team #f1f5f9 | 21.9 | 8 | "DRS" badge text | pass |
| grid-average #8b98a9 / team #f1f5f9 | 29.3 | 8 | legend label + dashed/hollow | pass |
| dist-ghost #8b98a9 / dist #d0dae5 | 20.9 | 8 | dashed line | pass |
| replace #f1f5f9 / compare-b #6b7b8e | 39.1 | 8 | dashed border | pass |
| risk-floor #6b7b8e / risk-middle #a3afbd | 17.2 | 8 | tile labels (Floor/Expected/Ceiling) | pass |
| risk-middle #a3afbd / risk-ceiling #e8eef4 | 19.7 | 8 | tile labels (Floor/Expected/Ceiling) | pass |
| risk-floor #6b7b8e / risk-ceiling #e8eef4 | 36.9 | 15 | - | pass |
| planner-0 #484848 / planner-9 #e4e4e4 | 51.7 | 15 | - | pass |
ramp risk: lightness monotonic = yes; min adjacent dE = 17.2
ramp planner: lightness monotonic = yes; min adjacent dE = 5.5
contrast vs #111821 (marks, >=3): all pass; min = 3.07
worst pair margin: value/compare-b dE 17.2 (need 15)

All checks passed
```

## 4. Worst pair per mode (including cue-backed pairs)
default risk-floor/middle 9.5; protanopia risk-floor/middle 9.9; deuteranopia grid-average/team 9.2; tritanopia risk-floor/middle 9.4; monochrome 17.2 (several). All cue-backed pairs are >= 8.

## 5. How to wire it

1. Startup: in `main.tsx` (or a small provider) call `applyColorMode(saved ?? 'default')` before first render; store the choice in `localStorage` (e.g. `optigrid.colorMode`). Selector: a `<select>` built from `COLOR_MODES` in the header next to the Guide button (`Header.tsx`, labels + `title={description}`).
2. `index.css`: replace `--floor/--expected/--ceiling/--series-a/--series-b` (lines 22-27) with aliases of the tokens, e.g. `--floor: var(--c-risk-floor)`, and give `:root` the default `--c-*` values as a no-JS fallback (copy DEFAULT from palettes.ts). `--accent`/`--danger` can alias `--c-accent`/`--c-danger`.
3. TS constants to token references (use `cssVar()`): `CompareRow.tsx:4-5` (COLOR_A/B -> `cssVar('compare-a'|'compare-b')`, they only feed `style`), `ValueBubbleChart.tsx:11-12`, `RacePlanner.tsx:32` (RAMP -> `cssVar('planner-i')`; `:35` text colour switch is fine, still step-based), `DistGraph.tsx:72,73,83,86-91` (SVG `stopColor`/`fill`/`stroke` accept `var()` via `style={{...}}`; gradient stops need `style={{ stopColor: cssVar('dist') }}`), `DriverInfoPanel.tsx:111-112` (HexChart colours are used in `fill`/`stroke` attributes and a legend `backgroundColor`; `var()` works in inline style, so pass `cssVar(..)` and move to `style` in HexChart.tsx:51-71 if attribute use fails).
4. CSS hex -> `var(--c-...)`: all lines listed in sections 1.3-1.8. For rgba tints use `color-mix(in srgb, var(--c-x) N%, transparent)` (N = alpha*100): SidePanels.css:235-236,656; TeamPanel.css:52,244,577,582,701; F1Card.css:251,261; AnalyticsPanel.css:355,360. Leave UI chrome and brand colours in `data/cards.ts` alone.
5. Non-colour cues to add (colour alone is not enough for these):
   - compare A/B: put "A" / "B" letters in the name dots (TeammatesView.tsx:53,58), bar ends (CompareRow, TeammatesView) and select labels; optionally striped (repeating-linear-gradient) B fills in monochrome via `[data-color-mode='monochrome']`.
   - value ring: add a small star marker next to the top-value bubble label and in the legend (AnalyticsPanel.css:42-49); ring is already thicker/outlined.
   - team vs others: team bubbles larger/with label (already labelled); legend keeps text.
   - positive/negative: keep +/- signs (stat-diff) and add up/down arrows for move-tag in/out ("IN"/"OUT" text exists).
   - finish chips: keep position number / "DNF" text; podium could add a border in monochrome.
   - DRS: keep "DRS" badge text; replace-mode: keep dashed border; grid-average and dist-ghost: keep dashed stroke + legend label.
   - risk tiles and planner cells: keep their text labels/numbers.
6. Mode-specific CSS (optional) via `[data-color-mode='monochrome']` for patterns; avoid relying on it for correctness.
7. Re-run `node src/theme/check-palettes.mjs` after any palette change; add new tokens to `TokenName`, all palettes and, if they are pair-critical, to `PAIRS`.

## Update: every coloured element follows the mode

The UI accent (buttons, active toggles, budget, race tag), the brand/Optimize gradient (`accent-2`),
the risk ramp and the race-planner ramp now have their own colours in every mode (before, some modes
reused the default teal/blue). Only neutral greys (text, borders, panels, `others`, `grid-average`)
stay the same. Planner ramps keep white text on steps 0-4 and dark text on steps 5-9 with contrast >= 4.6.
