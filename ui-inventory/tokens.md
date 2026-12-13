# Design tokens in use

Two separate token systems exist. The console and the public landing page do not share a palette.

## System A — console (`app/tokens.css`)

Consumed by every authenticated screen. Legacy surface-scoped names
(`--account-*`, `--settings-*`, `--so-*`, `--portal-*`, `--workspace-*`) are aliases that all
resolve to these.

### Colour

| Token | Value | Used for |
|---|---|---|
| `--yd-bg` | `#f5f6f8` | Page background |
| `--yd-surface` | `#ffffff` | Cards, panels |
| `--yd-surface-subtle` | `#f8f9fa` | Quiet areas inside a card |
| `--yd-surface-sunken` | `#eef1f4` | Wells, inset regions |
| `--yd-sidebar` | `#ffffff` | Nav chrome |
| `--yd-ink` | `#17191d` | Headings, primary text |
| `--yd-text` | `#3f4650` | Body |
| `--yd-muted` | `#656d78` | Secondary, metadata |
| `--yd-line` | `#e2e5e9` | Hairlines |
| `--yd-line-strong` | `#cbd1d8` | Emphasised dividers |
| `--yd-line-control` | `#868a8f` | Form control boundary |
| `--yd-accent` | `#bd5616` | Primary action fill |
| `--yd-accent-strong` | `#8f3e0d` | Accent text on light |
| `--yd-accent-soft` | `#fff2e8` | Selected nav, tint |
| `--yd-link` | `#0f5f8d` | Inline links |
| `--yd-success` | `#16734b` | |
| `--yd-warning` | `#8d5b0b` | |
| `--yd-danger` | `#b42318` | |

### Type

Family: `--yd-font-ui` = `"Sora", -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif`
Mono: `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`

Scale (`--yd-text-*`): `2xs` 11px · `xs` 12px · `sm` 13px · `md` 14px · `lg` 16px · `xl` 18px ·
`2xl` 20px · `3xl` 24px · `4xl` 28px · `5xl` 32px

Weights: `regular` 400 · `medium` 500 · `semibold` 600 · `bold` 700
Leading: tight 1.25 · snug 1.35 · normal 1.5 · relaxed 1.6

### Spacing, radii, elevation

Spacing (`--yd-space-1…10`): 4, 8, 12, 16, 20, 24, 32, 40, 48, 64 px
Radii: `sm` 6px · `md` 8px · `lg` 12px · `full` 999px
Shadows: `sm` `0 1px 2px rgba(16,22,31,.04)` · `md` `0 8px 24px rgba(16,22,31,.08)` ·
`pop` `0 16px 40px rgba(16,22,31,.14)`

### Layout, motion, stacking

`--yd-content-max` 1240px · `--yd-sidebar-width` 248px · `--yd-topbar-height` 64px ·
`--yd-page-pad-x` 32px · `--yd-section-gap` 28px · `--yd-card-pad` 20px
Durations 120/180/260ms, ease `cubic-bezier(0.22, 1, 0.36, 1)`, zeroed under
`prefers-reduced-motion`
z-index: dropdown 100 · sticky 200 · backdrop 300 · modal 400 · toast 500 · tooltip 600

## System B — public landing (`app/landing.css`)

| Token | Value |
|---|---|
| `--blue` | `#2140c9` (Grid Blue) |
| `--blue-deep` | `#1a33a1` |
| `--blue-ink` | `#16287e` |
| `--tint` | `#dce1f7` (Tile Tint) |
| `--ink` | `#0e1630` (Ink) |
| `--surface` | `#f7f8fc` |
| `--line` | `#e3e7f3` |

Family: Figtree. Max width 1240px. Radii 8/12/14px.

## Icons

`lucide-react` pinned at `1.17.0`. Brand glyphs (e.g. `Instagram`) are **not** available in this
version; `Camera` is used for Instagram throughout.

## Breakpoints

Console: 1020px, 760px. Landing: 1080px, 900px, 720px, 640px, 420px.
No shared breakpoint scale.

## Values used inline that are not tokens

Measured across `account.css`, `workspace.css`, `desktop-portal.css`, `sales-operator.css`,
`settings-production.css`, `console.css`:

| Property | Distinct values | Note |
|---|---|---|
| `font-size` | **78** | Mixes px and rem: `12px`, `0.72rem`, `11px`, `0.76rem`, `0.68rem`… |
| `font-weight` | **14** | 500, 600, 620, 650, 680, 700, 720, 740, 750, 760, 780, 790, 800, 850 |
| `border-radius` | **16 raw** + 6 token refs | 0, 3,4,5,6,7,8,9,10,11,12,18px, 50%, 999px, plus 2 compound corner values |
| `box-shadow` | **33** | |
| Hex colour literals | **410 distinct**, 768 occurrences | Bypass the token layer entirely |

### Inconsistencies

1. **Ten unrenderable font weights.** Sora is loaded at 300/400/500/600/700/800 only. The values
   620, 650, 680, 720, 740, 750, 760, 780, 790 and 850 round to a neighbouring weight — they imply
   a distinction the browser cannot render.
2. **Two palettes.** Console accent `#bd5616` (orange); landing accent `#2140c9` (Grid Blue). A user
   crossing from marketing into the product crosses a brand boundary.
3. **Two button systems.** `Button` component vs `.yd-btn` classes.
4. **Mixed units.** `font-size` uses both px and rem with no rule for which applies where.
5. **Radius near-duplicates.** 3/4/5px and 6/7/8/9px are used interchangeably for the same role.
6. **410 colour literals** will not follow a token change, so any re-theme is partly manual.
7. **Breakpoints differ** between console and landing.
8. **Dead CSS.** 261 `.agent-*` rules in `ydeck.css` match nothing.
