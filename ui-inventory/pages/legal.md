# `/privacy`, `/terms`, `/security`, `/data-deletion`

**Files:** `app/privacy/page.tsx`, `app/terms/page.tsx`, `app/data-deletion/page.tsx` (each uses
`LegalDocument`); `app/security/page.tsx` uses `LegalPage` + `legalCopy`.
**Access:** public. **Evidence:** **[observed]** — `screenshots/privacy__default.png`

Dark theme (`ydeck-page`, `bg-ydeck-black`), Tailwind utilities — a **third** visual system,
separate from both the console tokens and the landing tokens.

Structure: header with logo, long-form sections, contact block (`LegalContactDetails`), footer with
legal links. Localised through `legalCopy`/`legalPages`. Required for the Meta app review.
