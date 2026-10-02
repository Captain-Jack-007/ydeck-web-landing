# Home vs the mock

Implementation screenshots are in `docs/redesign/after/`, the mock's own in
`docs/redesign/mock/`. Filenames match exactly, so each pair opens side by side:

```
docs/redesign/mock/home__<state>__<theme>__<width>.png
docs/redesign/after/home__<state>__<theme>__<width>.png
```

States, named after the mock's own "Mock states" panel:

| State | Mock toggles | What it shows |
| --- | --- | --- |
| `your-current-state` | Workspace data → Your current state | New workspace: no channel, nothing paired, no teammate |
| `all-done` | Sample company + Instagram Healthy | Setup finished, channel working |
| `channel-error` | Sample company + Instagram Error | Channel not receiving messages |
| `auth-expiring` | Sample company + Instagram Auth expiring | Authorization inside the 7-day window |
| `repeat-pairings` | — (implementation only) | One computer paired seven times |

Each at 1440×900 and 390×844, light and dark: 20 implementation screenshots
against 16 mock ones.

Regenerate both sides with:

```
npm run build && npx next start -p 3005      # must be rebuilt first — next start serves the build from launch
npx tsx tests/visual/capture.ts --out docs/redesign/after --only home
npx tsx tests/visual/capture-mock.ts --out docs/redesign/mock
```

## Remaining differences

### Deliberate — the mock shows data the API does not have

1. **The left column is empty once setup is finished.** Everything the mock puts
   there for a working workspace — the waiting-customer list, "Sales Agent
   results", "Conversations per day" — is marked `NEXT` in the mock itself and
   needs conversation data no endpoint provides. Rather than leave half the page
   blank, the product cards spread across the full width when the left column
   has nothing in it. This is a departure from the mock's grid, and the grid
   returns the moment there is a fault, a checklist, or an activity card.

2. **No date-range selector** (Today / 7 days / 14 days). It only filters the
   charts, which do not exist here.

3. **No "Waiting" figure on the Sales Agent card.** The slot is kept and shows
   `—`, because the count needs conversation state.

4. **No search box in the top bar.** There is no search endpoint.

5. **Conversations, Leads, Agent setup and Activity log are absent from the
   sidebar**, rather than shown with a `NEXT` tag. They are gated behind
   `NEXT_PUBLIC_CONSOLE_PREVIEW` (Phase 7).

6. **Fault wording comes from the API.** The mock writes "Instagram messages are
   not arriving — last message received at 13:40"; the implementation shows the
   channel's own `safeErrorMessage`. Inventing a timestamp we do not have would
   be worse than a plainer sentence.

### Deliberate — correctness

7. **The subtitle does not claim full coverage while a channel is faulty.** The
   mock keeps "Sales Agent is handling the rest" in its error state, directly
   above a "Not receiving messages" pill. The implementation says "One thing
   needs your attention before Sales Agent is fully covered." instead. Claiming
   everything is handled during an outage is the same class of overclaim as
   naming channels that do not exist.

8. **Stale pairings are reported once, not twice.** The brief lists duplicate
   devices as a "Needs attention" fault and the mock shows the tidy-up line on
   the Desktop card. Only the Desktop card line is used, so the same fact is not
   stated in two places on one screen. A genuinely faulty device (blocked,
   revoked) still raises a fault.

### Not yet matched

9. **Numbers in the mock's sample workspace are richer** (3 computers, 412
   slides, a Business plan). That is fixture data, not layout, and the fixtures
   are deliberately obvious stand-ins.

## What changed outside Home

These apply to every console screen:

- Content area is `24px 28px` and left-aligned against the sidebar instead of
  centred, so there is no gutter between the nav and the content it belongs to.
- Status pills are sentence case, mono 11.5px, no uppercase transform.
- Console body type is 14.5px; nav items 14.5px; the page greeting 25px/750.
- Sidebar footer is a coloured status square, `Sales Agent · {status}`, and one
  sentence saying what that means.
- The Next.js dev indicator moved to the bottom right, where it no longer covers
  that footer.
- The account control is a plain circular avatar.
- Figtree is now the 300–900 variable face rather than five static instances, so
  the 650 and 750 weights render as designed instead of snapping to 700/800.
  Two files, 30 KB, replacing ten files at 160 KB.
