---
name: web-ui-review
description: Visual and layout review for the YDeck web console (child of web-ui-lead). Use to screenshot console screens and critique them - hierarchy, repeated or missing headings, chrome height, alignment, density, card use, empty, loading and error states, responsive layout and consistency between screens - producing a ranked findings list.
---

# Visual and layout review

## Get the screens

- **Fixture captures** (no backend, no account): `npm run build && npx next start -p 3010`, then `VISUAL_BASE_URL=http://localhost:3010 npx tsx tests/visual/capture.ts --out /tmp/ui-review [--only <name>]`. Scenarios and their API fixtures are in that file and `tests/visual/fixtures`; add a scenario when a screen or state is missing. It needs a local Chrome.
- **No running server:** `npx tsx scripts/preview/build.ts` (added with the console redesign) writes one offline `index.html` of the console with sample data to the system temp folder, or to `$PREVIEW_OUT`. Open it in any browser; the "Sample state" menu switches between Sales Agent running and not added, and `--dev` turns on the development features.
- **The owner's screenshot** of production, if they sent one, is the most important input.

Screens to cover for a full pass: Home, Sales Agent (Workflow, Channels, and any flagged section), Agents, Members (`/settings/access`), Billing, Plans, Invoices, Devices, Profile, Security. States: populated, empty, error, no permission, loading. Light and dark, 1440 and 390 wide.

## What to look for (in this order)

1. **Where am I?** Count how many times the location is named. More than twice is a finding. There must be exactly one `h1`.
2. **Chrome budget.** Measure the height from the top of the window to the first content. Over ~120px on desktop is a finding.
3. **Primary action.** Is there one, is it the right one, is it visible without scrolling?
4. **Hierarchy.** Does the eye land on the heading, then the main content, then actions? Are titles, labels and values distinguishable by size and weight alone?
5. **Alignment and rhythm.** Shared left edges, equal gaps, cards in a row the same height, no orphan elements floating at the far right.
6. **Density and containers.** Cards wrapping a single line; empty space larger than the content; nested boxes (card in card).
7. **States.** Empty states that explain and offer the action; errors that say what to do; skeletons the shape of the content.
8. **Consistency.** Same component looks the same on every screen (pills, buttons, section labels, numbers).
9. **Responsive.** 390px: no horizontal scroll, tab bar usable, nothing cut.

## Output

A table: screen, finding, severity (blocks / weakens / polish), evidence (screenshot file and region), suggested fix. Hand fixes to `web-ui-system`; never fix in the review itself.
