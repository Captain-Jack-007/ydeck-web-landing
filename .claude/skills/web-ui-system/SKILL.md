---
name: web-ui-system
description: Design system and tokens for the YDeck web console (child of web-ui-lead). Use when changing colours, type, spacing, radii, shadows, buttons, pills, cards, tables, tabs, empty states or any shared console CSS, or when a screen needs a style that does not exist yet.
---

# Console design system

## Where it lives

- **Tokens:** `app/tokens.css` (`--yd-*`), light and dark blocks. The only place a colour, size or shadow value is written.
- **Console CSS:** `app/console.css`, scoped under `.console`. Its short names (`--fg`, `--muted`, `--line`, `--surface`, `--sel`, `--blue`...) are aliases onto the tokens. Shared parts: `.card`, `.card-h`, `.btn`, `.pill`, `.tabs`, `.empty`, `.alert`, `.page-h`, `.seg`, tables, `.wtabs` (tab bar), `.so-tool` (agent tool).
- **Other surfaces:** `app/shell.css`, `app/ui.css` with `components/ui` (gallery at `/design-gallery`, preview builds only), `app/account.css`, `app/workspace.css`.
- **Icons:** `components/console/IconSprite.tsx` (`<Icon name="i-…" />`). Add a symbol there rather than inlining SVG in a screen.

## Rules

- **No literal colours** in components or console CSS. Use a token; if none fits, add one to both light and dark blocks of `tokens.css` and run `tests/contrast.test.ts`.
- **One UI family.** Figtree for all interface text, including labels, pills, table headers and numbers (use `font-variant-numeric: tabular-nums` for figures). IBM Plex Mono only for code, IDs, keys and log lines.
- **Type scale:** 12, 13, 14.5 (body), 15 (card title), 17, 20, 24. Weights 400, 500, 600, 650 (titles), 750 (page headings). Section labels: 11-12px, 600, uppercase, `0.06em` tracking, `--faint`.
- **Spacing on the 4px grid** (`--yd-space-*`). Page padding 28px desktop, 16px phone. Card padding 16-20px. Gaps between cards 16px.
- **Radii:** controls 8-9px, cards 12px, pills full. **Shadows:** cards use `--yd-shadow-sm` or none; pop-overs `--yd-shadow-pop`. Never stack border plus heavy shadow.
- **Buttons:** one `.btn.primary` per view region; secondary `.btn`; tertiary `.btn.ghost` or `.link`. 32-36px tall.
- **Pills:** status words with a dot; tones `ok`, `warn`, `crit`, `idle`, `info` only.
- **Dark mode** comes from tokens. Check both themes for every change.
- **Motion:** 120-180ms with `--yd-ease`; respect `prefers-reduced-motion`.

## When you add or change a part

1. Change the token or the shared rule, not the screen.
2. Search for every use (`grep -rn "className=\"…" components app`) and check each still reads well.
3. Run `node --import tsx --test tests/contrast.test.ts tests/visual/*.test.ts` and `npm run typecheck`.
4. Note the change in the PR under "Design system".
