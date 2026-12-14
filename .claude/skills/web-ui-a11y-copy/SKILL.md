---
name: web-ui-a11y-copy
description: Accessibility and UX copy for the YDeck web console (child of web-ui-lead). Use for WCAG 2.1 AA checks (contrast, focus, keyboard, landmarks, headings, labels, motion) and for console words - headings, buttons, empty states, errors, status labels - in English, Russian and Uzbek.
---

# Accessibility and UX copy

## Accessibility (WCAG 2.1 AA)

- **Contrast:** text 4.5:1, large text and control borders 3:1, in light and dark. The palette is checked by `tests/contrast.test.ts`; add any new token pair there.
- **Focus:** every interactive element shows the `:focus-visible` ring; nothing removes outlines without a replacement.
- **Keyboard:** tab bar, workspace switcher, account menu and dialogs open, move and close with the keyboard; Escape closes pop-overs and returns focus to the trigger.
- **Structure:** one `h1` per page; headings in order; `nav`, `main` and `aside` landmarks with names; `aria-current="page"` on the current nav item and tab.
- **Names:** icon-only buttons have `aria-label`; status is never colour alone (pills carry a word).
- **Targets:** at least 24x24px, 32px or more for main controls; 44px rows on phones.
- **Motion:** honour `prefers-reduced-motion`.

## Copy

- Plain, short, calm. Sentence case. Say what happened and what to do next.
- **Headings name the thing** ("Workflow", "Channels"), not the state.
- **Buttons start with a verb** and name the object when it is not obvious: "Add Sales Agent", "Connect Instagram", "Open channels".
- **Empty states:** one line on what is missing, one on why it matters, one action.
- **Errors:** what failed, whether data is safe, what to do. No codes in the main text (put them in `details`).
- **Status words** match `src/lib/agent-status.ts`. Do not invent states the server does not report. Coming-soon features say "Coming soon", never imply they work.
- **Every string goes through i18n.** Add the key to `src/i18n/dictionaries/en.ts`, `ru.ts` and `uz-Latn.ts`, then run `npm run i18n:review` and `node --import tsx --test tests/i18n.test.ts`. Check that Russian and Uzbek strings, which run 20-40% longer, still fit.

## Output

Findings in the same table format as `web-ui-review`, plus the exact new strings in all three languages.
