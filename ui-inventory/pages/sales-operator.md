# `/sales-operator`

**Type:** redirect only — no UI.
**File:** `app/sales-operator/page.tsx`
**Behaviour:** server-side `redirect("/sales-operator/channels")`.
**Access:** no guard on the redirect itself; the destination enforces access.
**Evidence:** [code] + [observed] (returns 200, lands on destination).

No sections, elements, functions or states. Exists so the bare path resolves.
