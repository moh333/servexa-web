# Servexa Portal: visual design pass

Scope: `apps/portal`, plus the shared components that only the portal renders
(`DataTable`, `ConfirmDialog`, `PageHeader`, `Tabs`). `apps/app` is untouched,
and so is everything the phone app draws: the shared `Button` gains
props but its existing classes keep their existing styles. The portal
restyles them from its own stylesheet.

This document has three parts: the plan as first drafted, a review of that
draft, and the plan as built. The review is part of the record, so the
reasoning behind each decision stays visible.

---

## Part 1: first draft (kept for the record)

- Colour: brand palette plus a red/amber/green status set. Primary = Action
  Forest. Cards white with `shadow-sm`, 12px radius.
- Type: Cairo throughout, 16px base, one scale for both scripts.
- Today: a hero card for "visits today" and five smaller stat cards beside it.
- Needs attention: four cards with a coloured top border, a count, and the
  top five items, ordered by severity.
- Activity: stacked bars, teal over orange, with a legend.
- Section labels: small uppercase tracked labels above each band title.

## Part 2: review

Each item below is something I would have produced for any admin dashboard.
What changed, and why:

| Draft | Problem | Changed to |
|---|---|---|
| Hero card plus five stat cards | The same six-card wall with one card enlarged. The manager still has to add the numbers up to know whether the day is going well. | **A one-sentence verdict** ("On schedule", "2 visits running late"), worked out from the board: a visit still `scheduled` after its time is late. Under it, a single segmented rule of the day's visits (done / on site / to come / late / skipped), and supporting numbers as one line of text, with no cards. |
| Four attention cards with coloured top borders | Identical cards with tinted borders. Urgency is carried by colour alone, and a contract with 3 days left looks like one with 28. | **One ranked worklist** whose layout follows urgency, plus the **lapse runway**, the one distinctive element (see below). Overdue visits and lapsed contracts head the band in full sentences. The uncovered-devices count drops to a single line at the foot. |
| Stacked teal/orange bars with a legend | The preventive/corrective split has to be decoded from the legend, and orange collides with the warning colour used on the same page. | **Diverging bars**: preventive grows up from the baseline, corrective hangs below it. The ratio is the shape of the chart. Headline: "Preventive share: 78%", compared with the previous six weeks. Corrective is Clinical Ink / slate, not orange, so amber means "warning" everywhere on the page. |
| `shadow-sm` on every card | The default "soft grey shadow under everything". | **Cards have no shadow.** A card is set apart by its tone and a hairline. Shadow is reserved for things that float above the page: popovers, menus, dialogs. |
| Cairo, one scale | Cairo's Latin is an afterthought. One scale makes Arabic look a size smaller than English. | **IBM Plex Sans Arabic + IBM Plex Sans**, designed as one family. A separate size and line-height scale per script, chosen by `:lang()`. |
| Uppercase tracked labels | A default. Arabic has no case, so the labels look different in each locale. | **Sentence case** everywhere. Hierarchy comes from size and weight only. |
| Dark mode = the brand teal on a saturated teal-black | The existing dark surfaces (#081F1E / #0E2E2C) are saturated, which tires the eye over a long session. | **Low-saturation pine** surfaces. Every value is picked for dark, not dimmed from light. |
| `meta · strings · with dots`, `View all →` | Defaults. | Meta values are separate elements with their own weight. Link text describes where it goes ("All 14 expiring contracts"), with no arrow. |

## Part 3: the plan as built

### 3.1 Colour

Two layers in one file, `apps/portal/src/styles/tokens.css`, the only place
in the portal where a colour literal may appear. `scripts/check-portal-colors.mjs`
enforces this as part of `npm run lint`.

**Primitives** are named for what they are. The brand values are fixed, and
the rest are extensions of them:

| Primitive | Value | Origin |
|---|---|---|
| `--brand-forest` | #205947 | Action Forest (fixed) |
| `--brand-teal` | #20B5A4 | Servexa Teal (fixed) |
| `--brand-ink` | #153B3A | Clinical Ink (fixed) |
| `--brand-slate` | #526E6B | Slate Teal (fixed) |
| `--brand-mist` | #B9D1CE | Mist Teal (fixed) |
| `--brand-pine` | #103A38 | Deep Pine (fixed) |
| `--brand-canvas` | #F7F8FA | Clinical Canvas (fixed) |
| `--forest-strong` / `--forest-deeper` | #1A4A3B / #143A2E | forest hover / active |
| `--teal-bright` / `--teal-deep` / `--teal-glow` | #3CC6B5 / #17897C / #6FDCCD | teal hover (dark), chart teal (light), focus (dark) |
| `--pine-night` … `--pine-rim` | #0B1918 … #3E5B58 | dark surface ramp |
| `--mist-50` … `--mist-400` | #F0F3F3 … #869B98 | light neutral ramp, teal-tinted |
| `--red-*`, `--amber-*`, `--green-*` | see token file | status ramps, picked per theme |

**Semantic tokens** are what components read:
`--surface-page|card|sunken|raised|overlay`, `--text-strong|default|muted|subtle`,
`--line-hairline|strong|focus`, `--action-primary-*`, `--action-secondary-*`,
`--action-ghost-*`, `--action-danger-*`, `--action-success-*`,
`--status-danger|warning|success|neutral-{text,surface,line,mark}`,
`--chart-preventive|corrective`, `--focus-ring`.

The shared token names (`--color-primary`, `--surface`, `--border`, …) are
re-pointed at the semantic tokens, so shared components and the existing
module CSS change with them.

**Measured contrast (WCAG 2.x relative luminance):**

| Pair | Light | Dark |
|---|---|---|
| Body text on page | #153B3A/#F7F8FA **11.50** | #E3ECEA/#0B1918 **14.96** |
| Body text on card | #153B3A/#FFFFFF **12.22** | #E3ECEA/#10221F **13.74** |
| Body text on raised (dialog, popover) | **12.22** | #E3ECEA/#172D2A **12.08** |
| Muted text on page | #526E6B/#F7F8FA **5.20** | #9AB0AD/#0B1918 **7.88** |
| Muted text on card | **5.52** | **7.23** |
| Muted text on sunken (table header) | #526E6B/#F0F3F3 **4.95** | #9AB0AD/#0D1D1B **7.60** |
| Muted text on raised | **5.52** | #9AB0AD/#172D2A **6.36** |
| Primary label on fill | #FFFFFF/#205947 **8.14** | #0B1918/#20B5A4 **7.04** |
| Primary label on hover | #FFFFFF/#1A4A3B **10.06** | #0B1918/#3CC6B5 **8.52** |
| Danger label on fill | #FFFFFF/#B42318 **6.57** | #1A0605/#E5675C **5.99** |
| Danger label on hover | #FFFFFF/#991B13 **8.33** | #1A0605/#EC7F75 **7.33** |
| Danger fill against card (boundary) | **6.57** | #E5675C/#10221F **5.06** |
| Danger fill against dialog surface | **6.57** | #E5675C/#172D2A **4.45** |
| Danger text on card | #B42318 **6.57** | #FF9C92/#10221F **8.20** |
| Danger text on danger surface | #B42318/#FDEDEB **5.79** | #FF9C92/#3A1714 **7.94** |
| Warning text on card | #8A4A00 **6.86** | #F2B661 **9.16** |
| Success text on success surface | #17653F/#E5F4EB **6.22** | #7FD6A4/#123524 **7.73** |
| Focus ring on page / card / raised / sunken | #205947: **7.66 / 8.14 / 8.14 / 7.29** | #6FDCCD: **10.97 / 10.07 / 8.85 / 10.59** |
| Chart preventive on card | #17897C **4.28** | #2EC4B2 **7.60** |
| Chart corrective on card | #153B3A **12.22** | #5A7774 **3.40** |
| Preventive vs corrective | **2.85** | **2.23** (plus position: above vs below the baseline) |

**Danger, chosen separately for each theme.** Light: #B42318, a deep brick
red. Under white text it reads as serious without the neon of #DC2626, and it
measures 6.57:1 both as a fill and as text. Dark: the obvious #DC2626 with
white text measures under 4.5:1, and on pine it vibrates. I chose a coral
fill, #E5675C, with near-black text (5.99:1). It is still clearly red and
stands 5.06:1 off the card, but in a dark room it reads as a warning rather
than an alarm. Danger text in dark is a lighter salmon, #FF9C92 (8.20:1).

**Primary vs success.** Primary is a solid fill. Success is a tinted
"completion" style: green-tinted fill, deep green label, built-in check. A
"Complete visit" button never looks like "Save", in either theme, and the
difference is form as well as hue.

### 3.2 Type

Families: `IBM Plex Sans` for Latin, `IBM Plex Sans Arabic` for Arabic.
The Arabic locale's stack leads with Plex Sans Arabic, whose own Latin is
harmonised with it, so references and serials inside Arabic text do not
change face. Figures use `font-variant-numeric: tabular-nums` in the
proportional face. There is no monospace anywhere.

**Two scales, one set of names.** Arabic glyphs sit on a smaller visual body
than Latin at the same nominal size, and need room above and below for
ascenders, descenders and dots. Each step is therefore defined twice, and
`:root:lang(ar)` swaps the values:

| Token | Latin size / line | Arabic size / line | Use |
|---|---|---|---|
| `--type-caption` | 12 / 16 | 13 / 20 | table meta, axis labels |
| `--type-small` | 13 / 18 | 14 / 22 | table cells, labels, buttons (sm) |
| `--type-body` | 14 / 20 | 15 / 24 | body, inputs, buttons (md) |
| `--type-body-lg` | 16 / 24 | 17 / 28 | dialog message, verdict detail |
| `--type-title-sm` | 16 / 22 | 17 / 26 | card and dialog titles |
| `--type-title` | 20 / 26 | 21 / 32 | band titles |
| `--type-page` | 24 / 30 | 25 / 36 | page titles |
| `--type-figure` | 32 / 36 | 32 / 40 | big numbers (Latin digits in both) |
| `--type-verdict` | 28 / 34 | 28 / 42 | the Today verdict |

Figures keep the same size in both locales because the digits are Latin in
both (`-u-nu-latn`); only their line height grows. Weights: 400 body, 500
labels, 600 titles and emphasis. Arabic never goes above 600, because Plex
Arabic Bold closes up the counters at small sizes. Latin may use 700 for
figures.

### 3.3 Elevation and surface

Lightness and line set surfaces apart, with shadow kept for the few things
that float:

| Element | Light | Dark | Shadow |
|---|---|---|---|
| Page | canvas #F7F8FA | #0B1918 | none |
| Card / band container | #FFFFFF + hairline | #10221F + hairline | **none** |
| Table header | sunken #F0F3F3, solid, sticky, strong bottom rule | #0D1D1B (darker than its card, so it reads as a header rather than a lid) | none |
| Popover / menu | #FFFFFF + strong line | #172D2A + strong line | tight two-layer: 0 1px 2px + 0 6px 16px |
| Dialog | #FFFFFF, footer sunken | #172D2A | large soft: 0 24px 48px, over a scrim |
| Needs-attention band | warm-tinted container with a 3px inline-start rule in danger | same, dark values | none |

The attention band is the only container with a tint, which gives it priority
without shadow. Radii: 6px for controls, 8px for cards, 12px for dialogs.
Instrument panels, not pillows.

### 3.4 The memorable element: the lapse runway

Expiring contracts are drawn on a horizontal scale from **today** (inline
start) to the end of the tenant's alert window (inline end). The scale is
calibrated like the dial of the equipment the company services, with ticks
at 7, 14 and the window's end. Each contract is a mark positioned by days
left:

- **Position:** a contract lapsing in 3 days sits at the very start of the
  scale, by the "today" line. One with 28 days sits near the far end.
- **Weight:** marks in the first week are filled and tall. Marks in the
  second week are outlined. Later ones are short ticks.
- **Wording:** the list beside the scale groups the contracts by
  "This week", "Next week" and "Later". Rows in the first group show the day
  name ("lapses Thursday"), not "3 days".
- **Colour last:** danger, warning and neutral reinforce the three groups.

Everything else stays disciplined: neutral surfaces, one accent, no
decoration.

### 3.5 Buttons

One component, `Button`, with `variant` = primary | secondary | ghost | danger |
success, `size` = sm (32px visual, 36px hit) | md (36px) | lg (44px),
`iconOnly` (requires `aria-label`, enforced in the type), `loading`, and
`pressed` (toggle chips, renders `aria-pressed`). Inside dialogs the
footer buttons are `lg`, the 44px tablet target.

States, all from tokens, in both themes: default, hover, active (one step
darker), focus-visible, disabled, loading.

- Focus: `outline: 2px solid var(--focus-ring); outline-offset: 2px`. The
  offset leaves a surface-coloured gap, so the ring shows against the
  button's own fill and against every surface (ratios above).
- Disabled: secondary-style fill and muted label, no opacity trick, so it
  never looks like a faded primary.
- Loading: the label is kept for width, a spinner replaces the icon, and the
  button has `aria-busy`.

Danger is never the default focus. `ConfirmDialog` with `tone="danger"`
focuses Cancel on open, and its confirm button uses `danger`.

The sweep: every action `<button>` in the portal goes through `Button`.
Composite-widget items are not actions and get their own shared primitives
with their own roles: menu items (`role="menuitem"`), tabs (`role="tab"`),
calendar day cells (`role="gridcell"`) and table sort headers.

### 3.6 Data tables

- Rows: 44px high (cell padding 10px block, 12px inline), `--type-small`.
- Numbers: `tabular-nums`, aligned `end` in both directions. A numeric
  column is marked `numeric: true` and gets `direction: ltr` inside the cell,
  so digits never reorder. Dates use one format everywhere (`formatDate`, short month).
- Text cells: single line, ellipsis, with the full value in `title`.
- Hover: a one-step tint (`--surface-row-hover`). Keyboard: rows are
  focusable only when they navigate. Focus inside a row tints it and draws a
  2px inline-start focus rule.
- Header: sticky, solid sunken background, strong bottom rule, so content
  never shows through it.
- Skeleton rows: the same 44px row and the same cell padding, so nothing
  moves when data arrives.

### 3.7 Motion

150ms on `color`, `background-color`, `border-color`, `box-shadow` and
`outline-color` only. Never on layout. `prefers-reduced-motion: reduce`
removes transitions and the skeleton pulse.

## Part 4: Measured in the browser

Read from computed styles in the built portal (Chromium, both themes), not
from the token file. Every value matched the computed figures above.

| Pair | Light | Dark |
|---|---|---|
| Body text on page / card / sunken / raised | 11.50 / 12.22 / 10.95 / 12.22 | 14.96 / 13.74 / 14.44 / 12.08 |
| Muted text on page / card / sunken / raised | 5.20 / 5.52 / 4.95 / 5.52 | 7.88 / 7.23 / 7.60 / 6.36 |
| Subtle text on card (large or non-essential only) | 4.05 | 5.32 |
| Focus ring on page / card / sunken / raised | 7.66 / 8.14 / 7.29 / 8.14 | 10.97 / 10.07 / 10.59 / 8.85 |
| Primary label: default / hover / active | 8.14 / 10.06 / 12.54 | 7.04 / 8.52 / 5.43 |
| Secondary label: default / hover / active | 12.22 / 10.95 / 10.41 | 12.69 / 11.17 / 10.23 |
| Ghost label on card: default / hover / active | 8.14 / 6.94 / 6.13 | 10.07 / 7.60 / 6.44 |
| Danger label: default / hover / active | 6.57 / 8.33 / 10.33 | 5.99 / 7.33 / 4.99 |
| Danger fill against card / sunken / dialog | 6.57 / 5.89 / 6.57 | 5.06 / 5.32 / 4.45 |
| Success label: default / hover / active | 6.22 / 5.67 / 4.38 | 7.73 / 6.50 / 4.34 |
| Disabled label (any variant, non-interactive) | 3.63 | 4.91 |
| Secondary button border on card (non-text, 3:1 target) | 2.79 | 2.24 |

The success fill is a tint (1.14 light, 1.23 dark against card); its border
and check icon carry the shape. The secondary border is below 3:1 in both
themes: the button is still identified by its label (12.22 / 12.69) and the
32 to 44px target, so it is decoration, not the only cue.
