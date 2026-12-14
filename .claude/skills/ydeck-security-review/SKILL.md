---
name: ydeck-security-review
description: Child skill of ydeck-web. Use before opening or merging any pull request in this public repo, and whenever a change touches dependencies, Next/PostCSS/Tailwind config, middleware, auth, billing redirects, environment variables or the waitlist API. Checks the diff for injected code, secrets and anything that should not be public.
---

# Security review (web, public repo)

`main` deploys to production on Vercel and the repo is public, so this review runs before the PR and again before merge.

## 1. Automated check

Run the cloud server's scanner from this repo's root:

```bash
node ~/ydeck-ecosystem/ydeck-main-server/scripts/security-scan.mjs
```

Known finding on `main` (December 2026): `.env.development` is committed on purpose and holds feature-flag defaults only. It must never gain a secret or URL. Any other finding blocks the PR.

## 2. Read the diff (`git diff main...HEAD`) for

- **Injected code**: obfuscated JavaScript (`_0x…`, `global.i=`), `createRequire` plus process spawning in `postcss.config.*`, `next.config.*`, `tailwind.config.*` or any `*.config.*`; `eval`/`new Function` on fetched data; base64-decoded env values; `.vscode` auto-run tasks; font files that are not fonts.
- **Unexplained edits** to `middleware.ts`, any config file, `package.json` scripts, `.gitignore`.
- **Secrets and private data**: no keys, tokens, service-role keys, connection strings, internal hostnames, customer names, real emails or unreleased plans in code, fixtures, screenshots, docs or the PR body.
- **Client exposure**: only `NEXT_PUBLIC_*` values that are safe for the public reach the browser.
- **Auth and redirects**: no open redirects; billing hosts allow-listed; tokens never in URLs or logs.
- **Dependencies**: from the npm registry, needed, lockfile change explained.

## 3. Verdict

**pass**, **pass with notes** or **block**, with file and line for each finding.
