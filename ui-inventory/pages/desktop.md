# `/desktop`

**Type:** redirect only — no UI.
**File:** `app/desktop/page.tsx`
**Behaviour:** server-side `redirect("/desktop/pairing")`.
**Access:** no guard on the redirect itself; the destination enforces access.
**Evidence:** [code] + [observed] (returns 200, lands on destination).

No sections, elements, functions or states. Exists so the bare path resolves.
