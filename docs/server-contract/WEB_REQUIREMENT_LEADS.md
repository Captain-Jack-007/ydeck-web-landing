# Requirement: Leads

From the web team, 6 October 2026. Everything below was checked against the
running server with `npm run seed:dev` (seeded owner, 11 leads).

Context for the shape of this request: your plans cap a workspace at 1, 3 and 10
members. These are small sales teams working Instagram DMs. On a 20-row table
their scarce resource is not reading time — it is deciding what to do next. The
asks below follow from that.

---

## 1. The agent should write `nextAction` — highest value, lowest risk

**Today:** `nextAction` exists on the model (`SalesOperator.ts:375`, max 1000
chars), is returned by `GET /leads` and `GET /leads/{id}`, is a column in
`export.csv`, and is accepted by `PATCH /leads/{id}`. The runtime never writes
it. It is `null` on all 11 seeded leads, and the only write path is a person
editing a lead by hand.

**Asked for:** the agent sets `nextAction` when it creates or re-scores a lead —
one short imperative line aimed at the salesperson, e.g.
`"Confirm volume pricing for 6 sets"`, `"Customer asked for a callback today"`,
`"Waiting on delivery date from the warehouse"`.

**Why this one first.** It turns the Leads table from a record into a worklist
without adding a generation step on read, without a per-row model call, and
without prose that can be confidently wrong about a customer. When it is wrong
it is wrong in a short, obvious, correctable way — a person can fix it in the
field that already accepts edits.

**Constraints we care about:**
- Keep it one line. If it needs a second sentence it belongs in the trail.
- A person's edit must win. `statusSetByUserId` already establishes that
  pattern for `status`; please apply the same rule here so the agent does not
  overwrite a salesperson's note.
- Leave it `null` rather than filling it with something generic. An empty cell
  is honest; "Follow up with the customer" on every row is noise.
- Please say in the response whether the agent or a person last set it, the way
  `statusSetByUserId` does — the UI should not present the agent's guess and a
  colleague's instruction identically.

## 2. Waiting time on a lead

**Today:** a lead row carries `createdAt`, `updatedAt`, `statusSetAt` and
`qualifiedAt`. There is no "how long has this been sitting" field.
`waitingSince` exists on a **conversation** but not on its lead.

**Asked for:** `lastActivityAt` and `waitingSince` on a lead row — the same
meaning they already have on a conversation.

**Why:** a lead untouched for three days is the most actionable row on the
screen, and deriving it in the browser means fetching every linked conversation
again. `?sort=recent_activity` already exists and is accepted, which suggests
the server can order by this even though it does not expose it.

## 3. We are **not** asking for an AI summary of a lead

Stated explicitly so it does not get built by implication.

A prose summary in the list competes with `interest`, `value`, `score` and
`status` for width while telling the reader less than they do, and these are
mixed-script Uzbek and Russian DMs — the case where a model is least reliable.
One wrong summary does not cost one lead; it costs trust in every summary after
it, including the ones that are right.

Where summarising **would** earn its place is the hand-off: when a person takes
over a conversation with forty messages, "here is where this got to and why the
agent stopped" saves real time at the moment it is expensive, and it is checked
immediately because the person is about to read the thread anyway. The material
for it is already in `/trail` and `escalation`. That is a separate request and
needs a product decision on what it should answer first; we are not asking for
it here.

## 4. Still blocking: Q4, the lead stage mapping

Unchanged from our last note, repeated because it is the only thing blocking
the Leads UI. Until the eleven statuses map to the five console stages, the page
shows eleven status chips and the row wraps to two lines. No code is waiting on
you — only the decision.

## 5. Smaller gaps, in priority order

| | Today | Asked for |
|---|---|---|
| `?q=` on leads | `400 BAD_REQUEST` | name / username prefix search, as `GET /conversations?q=` already does |
| `?managerId=` | `400 INVALID_REQUEST` | accept `me`, `none` or a member id, as `?assignee=` does on conversations |
| Owner's name | only `assignedManagerId` | a `assignee {id, displayName}` object, so the Owner column can show a name. We will not render a raw id, so today it reads "You" / "A teammate" / "Unassigned" |

## What we already have and are using

`customer`, `value`, `interest`, `city`, `statusSetByUserId`, `statusSetAt`,
`export.csv`, `?status=`, `?needsAttention=`, `?sort=`, and
`PATCH` with `expectedRevision`. All verified working on the seed. Thank you —
the lead row you shipped removed an extra conversations request that silently
broke past the first page.
