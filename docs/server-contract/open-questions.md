# Open questions for the product team

Questions marked **Blocks** stop the named plan item (`plan.md`) from starting.

## Decisions received (2026-10-02)

| # | Decision |
|---|---|
| Q1 | **Draft, pending legal review.** Messages and customer data are kept while the workspace is active. Raw webhook payloads: 30 days. Full purge (messages, customers, contact data, channel tokens, agent trail) within 30 days of account or workspace deletion. All durations are config values. **Open:** data-localisation requirements (for example, where Uzbek or Russian customers' personal data must be stored) need legal confirmation before this is final. |
| Q2 | v1: every workspace member sees every conversation. The data model must allow per-channel restriction later (keep `connectionId` on every conversation query path; no visibility logic baked into clients). |
| Q3 | When a person is needed: send **one** holding message ("A team member will reply shortly"; editable per workspace; on by default), stop the agent for that conversation until it is handed back, create a hand-off record, notify the team. Never also send the automated answer. |
| Q4 | Draft mapping below, for approval. The detailed status stays available on the lead. |
| Q5 | An approved answer is a knowledge entry approved by an owner or admin. Automated replies may use only approved entries; drafts may cite unapproved ones but must say so. |
| Q6 | Sales Agent is included in Free and paid plans. Limits are config values: Free = 1 channel + a monthly agent-reply cap; Pro = 1 channel; Business = 3 channels. Numbers are placeholders until confirmed. |
| Q11 | Live updates use Redis pub/sub + the Socket.IO Redis adapter (multi-instance). Whether production MongoDB is a replica set is still unknown — see below. |

### Q4 — lead stage mapping (draft for approval)

| Console stage | Server statuses | Notes |
|---|---|---|
| New | `new`, `engaged`, `qualifying` | The agent moves leads within these and to `qualified`. |
| Qualified | `qualified`, `handed_off`, `appointment_booked` | `handed_off` / `appointment_booked` shown as a sub-status badge. |
| Negotiating | `negotiation` | Set by a person. |
| Won | `converted` | Terminal. |
| Lost | `lost`, `spam`, `blocked` | Terminal; `spam` / `blocked` shown as a sub-status badge and excluded from win-rate. |

Since Phase 1, a stage set by a person is never changed by the agent (`statusSetByUserId`).

### Q11 — is production MongoDB a replica set?

Not determinable from this repository or from this machine: no production connection string is available here and the audit does not connect to production. With the Redis decision, change streams are no longer required. To check on the droplet without printing the connection string:

```bash
cd /srv/ydeck/releases/prod-main
node -e "require('dotenv').config(); const {MongoClient}=require('mongodb'); MongoClient.connect(process.env.DATABASE_URL).then(async c=>{const h=await c.db().admin().command({hello:1}); console.log(h.setName ? 'replica set: '+h.setName : 'standalone'); await c.close();})"
```

## Still open

| # | Question | Why it matters | Blocks |
|---|---|---|---|
| Q4 | **Approve the lead stage mapping** in the table above. | Filters, counts and win-rate depend on it. | 4.1 |
| Q7 | **Member limits**: enforce `team_members` now? What happens to existing workspaces over the limit? | Not enforced today (L-7). | 7.2 |
| Q8 | **Can members (not admins) approve agent drafts and take over?** Today `member` has `sales_operator.conversation.reply`. | Drives permission checks on send/approve. | 2.4 |
| Q9 | **Bot disclosure**: always tell the customer they're talking to an automated assistant, or only where legally required? Meta recommends always (`meta-platform-rules.md` §8). | Affects first reply wording in en/ru/uz. | 3.4 |
| Q10 | **Human Agent tag (7-day reply window)**: apply for Meta's Human Agent feature? Requires App Review + Business Verification. | Without it, members cannot reply after 24 h. | 2.4 (optional) |
| Q12 | **Session location**: show approximate location (requires IP geolocation data/vendor) or browser/OS only? | Privacy + vendor choice. | 1.3 |
| Q13 | **Handoff setting scope**: per channel or per workspace? Mock shows it per channel. | Data model shape. | 3.1 |
| Q14 | **Notifications**: who is notified on handoff — assignee, all `reply` holders, or a configurable on-call list? Digest email wanted? | Notification fan-out. | 6.2 |
| Q15 | **Invitations for users without an account**: allow sign-up via invite link? Which roles may invite? | Accept flow + auth. | 7.1 |
| Q16 | **Instagram App Review scope**: keep `instagram_business_manage_comments` / `manage_insights` (social-intelligence flow) or submit messaging only? | Must match what the reviewer can see (`meta-platform-rules.md` §7). | — |
| Q17 | **Legacy APIs**: may we retire `/v1/devices/*` (6-digit public activation, M-4) and the `/api/*` compat routes with weaker permission checks (`routes.md` findings 2–5)? | Security clean-up vs. old Desktop builds. | 1.x follow-up |
