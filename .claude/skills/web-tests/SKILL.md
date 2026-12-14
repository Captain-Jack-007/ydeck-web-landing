---
name: web-tests
description: Child skill of ydeck-web. Use to write or run tests for the web landing and console - node unit tests, smoke tests, visual regression captures, typecheck and build - and to produce the verification part of a report.
---

# Web tests (child of ydeck-web)

```bash
node --import tsx --test tests/<file>.test.ts   # focused first
npm test                                        # tests/*.test.ts + tests/visual/*.test.ts
npm run typecheck
npm run build
npm run visual                                  # build, serve on :3010, capture screenshots
git diff --check
```

- Unit tests live in `tests/<area>.test.ts`; visual tooling in `tests/visual/` (captures, masks, fixtures); smoke helpers in `tests/smoke/` (`real-api.ts` hits a real server, run it only with the owner's say-so).
- Screenshots and captures are evidence, not source: do not commit new ones unless they are deliberate baselines named in the PR.
- No real emails, tokens or customer data in fixtures. This repo is public.
- Report exact commands with pass/fail and anything not run.
