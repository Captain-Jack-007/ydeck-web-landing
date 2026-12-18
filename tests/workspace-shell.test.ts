import assert from "node:assert/strict";
import { en } from "@/src/i18n/dictionaries/en";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { legalCopy } from "@/components/ydeck/data/legalPages";
import { web3TemplateSlides } from "@/components/ydeck/data/templates";
import { localeContent } from "@/components/ydeck/i18n/localeContent";
import { formatMiniSlideAlt } from "@/components/ydeck/utils/formatters";
import { translations } from "@/lib/i18n";
import { detectDesktopPlatform } from "@/src/lib/desktop-platform";

/**
 * A page's source followed by the English text of every key it asks for, so a
 * test can check what the page says now that its words live in the dictionary.
 */
function withEnglish(source: string): string {
  const dictionary = en as Record<string, string>;
  const keys = [...source.matchAll(/\btn?\(\s*"([\w.]+)"/g)].map((match) => match[1]);
  const text = keys.flatMap((key) => [dictionary[key], dictionary[`${key}.one`], dictionary[`${key}.other`]]).filter(Boolean);
  return [source, ...text].join("\n");
}

function collectStrings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(collectStrings);
  if (value && typeof value === "object") {
    return Object.values(value).flatMap(collectStrings);
  }
  return [];
}

test("desktop platform detection never guesses architecture", () => {
  assert.equal(detectDesktopPlatform("MacIntel"), "macos");
  assert.equal(detectDesktopPlatform("Win32"), "windows");
  assert.equal(detectDesktopPlatform("Linux x86_64"), "unknown");
  assert.equal(detectDesktopPlatform(null), "unknown");
});

test("verified users and signed-in users enter the authenticated workspace", async () => {
  const signIn = await readFile(new URL("../app/auth/sign-in/sign-in-client.tsx", import.meta.url), "utf8");
  const verification = await readFile(new URL("../app/auth/verify-email/verify-email-client.tsx", import.meta.url), "utf8");
  assert.match(signIn, /loginWithPassword/);
  assert.match(signIn, /safeAuthReturnTo/);
  assert.match(signIn, /router\.push\(returnTo\)/);
  assert.doesNotMatch(signIn, /requestEmailCode|verifyEmailCode|Send code|Email code|challengeId/);
  assert.match(verification, /router\.push\(query\.returnTo\)/);
});

test("authentication submissions expose visible in-progress labels", async () => {
  const authFiles = [
    "../app/auth/sign-in/sign-in-client.tsx",
    "../app/auth/sign-up/sign-up-client.tsx",
    "../app/auth/verify-email/verify-email-client.tsx",
    "../app/auth/resend-verification/resend-verification-client.tsx",
    "../app/auth/forgot-password/page.tsx",
    "../app/auth/reset-password/reset-password-client.tsx",
  ];
  const authSources = await Promise.all(authFiles.map((file) => readFile(new URL(file, import.meta.url), "utf8")));
  const source = authSources.join("\n");
  assert.match(source, /loadingLabel=/);
  assert.match(source, /Signing in…/);
  assert.match(source, /Creating account…/);
  assert.match(source, /Confirming code…/);
  assert.match(source, /Sending code…/);
  assert.match(source, /Sending reset code…/);
  assert.match(source, /Updating password…/);
});

test("Desktop overview fails closed without hardcoded release data", async () => {
  const desktop = await readFile(new URL("../components/workspace/DesktopView.tsx", import.meta.url), "utf8");

  // A download URL may only come from the release endpoint. A link written into
  // the page would survive a withdrawn build and keep serving it.
  assert.equal(/https?:\/\/[^"'\s)]*\.(dmg|exe|msi|pkg|zip)/i.test(desktop), false);
  assert.doesNotMatch(desktop, /href="https?:\/\//);

  // With no build published, both rows are disabled and say so once.
  assert.match(desktop, /href=\{null\}/);
  assert.match(desktop, /<button className="dl-btn" type="button" disabled>/);
  assert.match(desktop, /t\("desktop\.dl\.windows\.detail"\)/);
  assert.equal(en["desktop.dl.windows.detail"], "Not released yet");
});

test("Desktop pairing UI preserves the browser-only security boundary", async () => {
  const pairing = await readFile(new URL("../app/desktop/pairing/pairing-client.tsx", import.meta.url), "utf8");
  const devices = withEnglish(await readFile(new URL("../app/settings/devices/page.tsx", import.meta.url), "utf8"));
  const provider = await readFile(new URL("../src/providers/device-provider.tsx", import.meta.url), "utf8");

  assert.match(pairing, /Switch account/);
  assert.match(pairing, /Sign in to connect YDeck Desktop/);
  assert.match(pairing, /Sign in/);
  assert.match(pairing, /Sign up/);
  assert.match(pairing, /Browser session could not be restored/);
  assert.match(pairing, /Retry session/);
  assert.match(pairing, /Allow this Desktop app to connect to your YDeck account\?/);
  assert.match(pairing, />\s*Allow\s*</);
  assert.match(pairing, />\s*Deny\s*</);
  assert.match(pairing, /You can return to YDeck Desktop\./);
  assert.match(pairing, /Pairing was denied\. You can close this tab\./);
  assert.match(pairing, /router\.replace\("\/desktop\/pairing"\)/);
  assert.doesNotMatch(pairing, /pairingSecret|refreshToken|accessToken|postMessage|localStorage|pairing\/status/);
  assert.match(devices, /Type REVOKE to continue/);
  assert.match(devices, /Local presentation files will not be deleted/);
  assert.match(devices, /revokeReason/);
  assert.doesNotMatch(provider, /setPairingDecision\(\{ status: "approved", response \}\);\s*await refreshDevices/);
});

test("auth bootstrap limits refresh attempts without an access token", async () => {
  const provider = await readFile(new URL("../src/providers/auth-provider.tsx", import.meta.url), "utf8");
  const client = await readFile(new URL("../src/api/client.ts", import.meta.url), "utf8");

  assert.match(provider, /bootstrapSessionAttemptedWithoutToken/);
  assert.match(provider, /bootstrapSessionPromise/);
  assert.match(provider, /hasWebRefreshSessionHint/);
  assert.match(client, /includedAccessToken &&/);
  assert.doesNotMatch(client, /refreshWebAccessToken\(\);[\s\S]*Boolean\(token\)/);
});

test("primary navigation only links to routes that exist", async () => {
  const nav = await readFile(new URL("../components/console/ConsoleNav.tsx", import.meta.url), "utf8");
  const routed = [...nav.matchAll(/href:\s*"([^"]+)"/g)].map((match) => match[1]);

  // Every href in the primary nav must resolve to a real app route.
  assert.ok(routed.length > 0, "expected the primary nav to declare routes");
  for (const href of routed) {
    const segment = href.split("/").filter(Boolean)[0];
    await readFile(new URL(`../app/${segment}/page.tsx`, import.meta.url), "utf8");
  }

  // Unbuilt destinations must be inert and labelled, never links.
  assert.match(nav, /console-nav__link--soon/);
  assert.match(nav, /aria-disabled="true"/);
  assert.doesNotMatch(nav, /href:\s*"\/knowledge"/);
  assert.doesNotMatch(nav, /href:\s*"\/activity"/);

  // Settings belongs to the account menu, not the product nav.
  assert.doesNotMatch(nav, /href:\s*"\/settings/);
});

test("agent catalogue never presents unbuilt agents as usable", async () => {
  const agents = await readFile(new URL("../src/lib/agents.ts", import.meta.url), "utf8");
  const blocks = agents.split(/\{\s*\n\s*id:/).slice(1);

  assert.ok(blocks.length >= 4, "expected several agents in the catalogue");
  for (const block of blocks) {
    if (/availability:\s*"coming_soon"/.test(block)) {
      // A coming-soon agent must not carry a destination.
      assert.doesNotMatch(block, /href:/);
    }
  }
});

test("settings brings no navigation of its own", async () => {
  const settingsUi = await readFile(new URL("../components/account/ui.tsx", import.meta.url), "utf8");

  // Settings is one section of the console. It renders the shared shell and
  // nothing else: no sidebar, no workspace switcher, no top bar, no mobile
  // drawer. Any of those reappearing is Settings becoming its own product again.
  assert.match(settingsUi, /AppShell/);
  assert.doesNotMatch(settingsUi, /<ProductTopBar \/>/);
  assert.doesNotMatch(settingsUi, /Account Center|YDeck account controls|Back to YDeck|settings-back-link/);
  assert.doesNotMatch(settingsUi, /WorkspaceSwitcher|settings-workspace-card/);
  assert.doesNotMatch(settingsUi, /settings-sidebar|settings-mobile-close/);
  assert.doesNotMatch(settingsUi, /<select[^>]*value=\{workspace\?\.id/);
});

test("settings primitives render the design system rather than a parallel one", async () => {
  const settingsUi = await readFile(new URL("../components/account/ui.tsx", import.meta.url), "utf8");

  // Settings had its own button, card, badge and empty state. Those shapes are
  // what made one product look like three, so the primitives must stay
  // wrappers over @/components/ui instead of growing a second implementation.
  assert.match(settingsUi, /from "@\/components\/ui"/);
  for (const legacy of ["account-button", "account-panel", "account-badge", "account-empty", "account-alert", "account-dialog"]) {
    assert.doesNotMatch(settingsUi, new RegExp(legacy), `${legacy} is a parallel implementation`);
  }
});

test("settings pages present product language instead of raw backend data", async () => {
  const account = await readFile(new URL("../app/settings/account/page.tsx", import.meta.url), "utf8");
  const access = await readFile(new URL("../app/settings/access/page.tsx", import.meta.url), "utf8");
  const billing = await readFile(new URL("../app/settings/billing/page.tsx", import.meta.url), "utf8");
  const devices = withEnglish(await readFile(new URL("../app/settings/devices/page.tsx", import.meta.url), "utf8"));
  const security = await readFile(new URL("../app/settings/security/page.tsx", import.meta.url), "utf8");
  const layout = await readFile(new URL("../app/settings/layout.tsx", import.meta.url), "utf8");

  assert.match(access, /permission-disclosure/);
  assert.doesNotMatch(access, /permissions\.join\(", "\)/);
  assert.doesNotMatch(account, /permission-disclosure/);
  // Billing shows credits, not the old slide and report counters.
  assert.match(billing, /<CreditsPanel \/>/);
  assert.doesNotMatch(billing, /summary\.usage|formatMetric/);
  assert.match(devices, /Approve and return/);
  assert.doesNotMatch(devices, /<span>4<\/span>|<span>5<\/span>/);
  assert.match(security, /security-posture/);
  // Sessions are grouped per browser, not listed per sign-in.
  assert.match(security, /visibleGroups/);
  assert.match(security, /groupSessions/);
  assert.doesNotMatch(security, /<StatusSummary>|Show password fields/);
  assert.match(layout, /settings-production\.css/);
  assert.match(account, /searchParams\.get\("action"\) !== "delete-account"/);
  assert.match(account, /setDeleteDialogOpen\(true\)/);
  assert.match(account, /securityStatus !== "ready" \|\|/);
  assert.match(account, /security\.passwordConfigured && !currentPassword/);
});

test("workspace bootstrap trusts the backend current workspace", async () => {
  const provider = await readFile(new URL("../src/providers/workspace-provider.tsx", import.meta.url), "utf8");
  const api = await readFile(new URL("../src/api/workspace/index.ts", import.meta.url), "utf8");
  const devices = await readFile(new URL("../src/providers/device-provider.tsx", import.meta.url), "utf8");

  assert.ok(provider.indexOf("getAuthoritativeCurrentWorkspace") < provider.indexOf("listWorkspaces()"));
  assert.match(provider, /attempt < 2/);
  assert.match(provider, /mergeAuthoritativeWorkspace/);
  assert.doesNotMatch(provider, /list\.length === 0[\s\S]*setStatus\("empty"\)/);
  assert.match(api, /Array\.isArray|normalizeWorkspaceList/);
  assert.match(devices, /Promise\.allSettled\(\[refreshAccount\(\), refreshWorkspace\(\)\]\)/);
  assert.doesNotMatch(provider, /No workspace selected/);
});

test("profile failures use one contained recovery surface", async () => {
  const profile = await readFile(new URL("../app/settings/profile/page.tsx", import.meta.url), "utf8");
  const settingsUi = await readFile(new URL("../components/account/ui.tsx", import.meta.url), "utf8");
  assert.match(profile, /<RecoveryState/);
  assert.doesNotMatch(profile, /Approved avatar URL|Avatar source/);
  assert.doesNotMatch(profile, /avatarUrl:/);
  assert.doesNotMatch(profile, /Regional preferences|preferredLanguage|timeZone|localePreview/);
  assert.match(settingsUi, /settings-recovery__message/);
  assert.match(settingsUi, /<ErrorDetails/);
  assert.doesNotMatch(profile, /<Panel title="Profile unavailable"/);
});

test("Account Center data sources fail independently", async () => {
  const accountProvider = await readFile(new URL("../src/providers/account-provider.tsx", import.meta.url), "utf8");
  const billingProvider = await readFile(new URL("../src/providers/billing-provider.tsx", import.meta.url), "utf8");
  const profile = await readFile(new URL("../app/settings/profile/page.tsx", import.meta.url), "utf8");
  const security = await readFile(new URL("../app/settings/security/page.tsx", import.meta.url), "utf8");
  const plans = await readFile(new URL("../app/settings/plans/page.tsx", import.meta.url), "utf8");

  assert.match(accountProvider, /Promise\.allSettled/);
  assert.match(accountProvider, /setProfileStatus\("error"\)/);
  assert.match(accountProvider, /setSecurityStatus\("error"\)/);
  assert.match(accountProvider, /setSessionsStatus\("error"\)/);
  assert.match(profile, /profileStatus === "error"/);
  assert.match(security, /sessionsStatus === "error"/);

  assert.match(billingProvider, /plansStatus/);
  assert.match(billingProvider, /summaryStatus/);
  assert.match(billingProvider, /Promise\.allSettled\(\[refreshPlans\(\), refreshSummary\(\)\]\)/);
  assert.match(plans, /plansStatus === "error"/);
  assert.match(plans, /summaryStatus === "error"/);
});

test("Desktop pairing and session revocation require deliberate actions", async () => {
  const devices = withEnglish(await readFile(new URL("../app/settings/devices/page.tsx", import.meta.url), "utf8"));
  const security = withEnglish(await readFile(new URL("../app/settings/security/page.tsx", import.meta.url), "utf8"));
  const accountApi = await readFile(new URL("../src/api/account/index.ts", import.meta.url), "utf8");

  assert.match(devices, /const \[pairingOpen, setPairingOpen\] = useState\(false\)/);
  assert.match(devices, /Enter pairing code/);
  assert.match(devices, /pairingOpen \? <form/);
  assert.match(devices, /settings\.devices\.device\.revokedReason", \{ reason: device\.revokeReason/);

  assert.match(security, /Revoke other sessions/);
  assert.match(security, /This session remains active/);
  assert.match(accountApi, /\/sessions\/revoke-others/);
});

test("every signed-in screen uses one shell with the same navigation", async () => {
  const shell = await readFile(new URL("../components/console/AppShell.tsx", import.meta.url), "utf8");
  const nav = await readFile(new URL("../components/console/nav.ts", import.meta.url), "utf8");
  const workspaceRoute = await readFile(new URL("../app/workspace/page.tsx", import.meta.url), "utf8");
  const consoleShell = await readFile(new URL("../components/console/ConsoleShell.tsx", import.meta.url), "utf8");

  // The approved mock puts a sidebar on every signed-in screen, Home included.
  assert.match(workspaceRoute, /AppShell/);
  // Ported from the mock: its own class names, not a parallel set.
  // Inside an agent or Settings the same sidebar also carries side--agent.
  assert.match(shell, /className=\{`side\$\{ownNav \? " side--agent" : ""\}`\}/);
  assert.match(shell, /className="nav"/);
  // The profile button sits at the foot of every sidebar, like a chat app.
  assert.match(shell, /className="me-wrap"/);

  // /workspace must guard like every other route. Guarding itself lost the
  // returnTo param and crashed the router before it was initialised.
  assert.match(workspaceRoute, /RequireAuth/);

  // Sections no longer bring their own chrome.
  assert.match(consoleShell, /AppShell/);

  // The profile menu carries the workspace switcher; the sidebar the live agent status.
  assert.match(shell, /selectWorkspace/);
  assert.match(shell, /resolveAgentStatus/);

  // Nav groups follow the mock.
  for (const label of ["Sales Agent", "Desktop", "Workspace"]) {
    assert.ok(nav.includes(label), `expected nav group ${label}`);
  }

  // No internal identifiers in navigation copy.
  assert.doesNotMatch(nav, /ydeck\.sales-operator|sales\.operator\.v1|instagram_enabled|channel\.manage/);
});

test("main workspace leads with workspace state, not the Desktop product", async () => {
  const portal = await readFile(new URL("../components/workspace/DesktopView.tsx", import.meta.url), "utf8");
  const workspace = await readFile(new URL("../components/workspace/ProductWorkspace.tsx", import.meta.url), "utf8");
  const portalRoute = await readFile(new URL("../app/desktop-portal/page.tsx", import.meta.url), "utf8");
  const portalSource = portal;

  // Home is the workspace dashboard; the Desktop product moved to its own route.
  assert.match(workspace, /HomeView/);
  assert.doesNotMatch(workspace, /DesktopView/);
  assert.match(portalRoute, /DesktopView/);

  // The mock's Desktop overview: Beta pill, both download rows, the four-step
  // path and the two summary cards. The old marketing hero, walkthrough video
  // and six-icon capability grid are not in the mock and must not come back.
  assert.match(portalSource, /pill info">\{t\("desktop\.beta"\)\}/);
  assert.match(portalSource, /label=\{t\("desktop\.dl\.mac"\)\}/);
  assert.match(portalSource, /label=\{t\("desktop\.dl\.windows"\)\}/);
  assert.match(portalSource, /t\("desktop\.steps\.title"\)/);
  assert.match(portalSource, /t\("desktop\.caps\.title"\)/);
  assert.deepEqual(
    [en["desktop.beta"], en["desktop.dl.mac"], en["desktop.dl.windows"], en["desktop.steps.title"], en["desktop.caps.title"]],
    ["Beta", "Download for macOS", "Windows", "From source to deck", "What Desktop does"],
  );
  const rendered = portalSource.slice(portalSource.indexOf("export function DesktopView"));
  assert.doesNotMatch(rendered, /<video|poster=|Core capabilities|Desktop access/i);

  assert.doesNotMatch(workspace, /GenerationComposer|TemplateDirectionCarousel|RecentPresentations/);
  assert.doesNotMatch(portalSource, /Cloud Mode|Create a presentation|Recent presentations|Starting prompts/);
});

test("Home reports real state and never invents activity", async () => {
  const dashboard = await readFile(new URL("../components/workspace/HomeView.tsx", import.meta.url), "utf8");
  const attention = await readFile(new URL("../src/lib/workspace-attention.ts", import.meta.url), "utf8");

  // Figures come from providers, not literals.
  assert.match(dashboard, /useSalesOperatorChannels/);
  assert.match(dashboard, /useDevices/);
  assert.match(dashboard, /useBilling/);

  // No activity endpoint exists, so the section must be an empty state.
  assert.match(dashboard, /t\("home\.activity\.empty\.title"\)/);
  assert.equal(en["home.activity.empty.title"], "Nothing to supervise yet");
  assert.doesNotMatch(dashboard, /\b\d{2,}\s*(runs|conversations|tokens|messages)\b/i);
  assert.doesNotMatch(dashboard, /1\.8M|142 runs/);

  // Routine setup must not be dressed up as a fault.
  assert.match(attention, /tone: "info"/);
  assert.doesNotMatch(attention, /could not be completed safely/);
});

test("root route renders the public landing instead of the protected workspace", async () => {
  const home = await readFile(new URL("../components/HomePageClient.tsx", import.meta.url), "utf8");
  const rootPage = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  const authReturn = await readFile(new URL("../src/lib/auth-return.ts", import.meta.url), "utf8");

  assert.match(rootPage, /HomePageClient/);
  assert.match(rootPage, /detectServerLocale/);
  assert.match(rootPage, /searchParams/);
  assert.match(home, /YDeckPage/);
  assert.doesNotMatch(home, /initialLocale="en"/);
  assert.doesNotMatch(home, /ProductWorkspace/);
  assert.match(authReturn, /DEFAULT_AUTH_RETURN_TO = "\/workspace"/);
});

test("public landing navigation exposes sign-in and a sign-up path for Try Sales Agent", async () => {
  const landing = await readFile(
    new URL("../components/ydeck/YDeckPage.tsx", import.meta.url),
    "utf8",
  );

  assert.match(landing, /href="\/auth\/sign-in"/);
  assert.match(landing, /"\/auth\/sign-up"/);
  const landingCopy = await readFile(
    new URL("../components/ydeck/landingCopy.ts", import.meta.url),
    "utf8",
  );
  assert.match(landingCopy, /try: "Try Sales Agent"/);
  // Availability wording must stay bound to verified product state.
  assert.match(landingCopy, /beta: "Beta available"/);
  assert.doesNotMatch(landingCopy, /Telegram[^}]*live: true/);
});

test("waitlist intake stays focused and fixes the initial locale before hydration", async () => {
  const waitlistPage = await readFile(new URL("../app/waitlist/page.tsx", import.meta.url), "utf8");
  const waitlistClient = await readFile(new URL("../components/WaitlistPageClient.tsx", import.meta.url), "utf8");
  const styles = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");

  assert.match(waitlistPage, /document\.documentElement\.lang/);
  assert.doesNotMatch(waitlistClient, /Back to landing|back-link|waitlistPage\.back/);
  assert.match(styles, /@media \(min-width: 1121px\)[\s\S]*\.waitlist-page \{[\s\S]*overflow: hidden;/);
  assert.match(styles, /\.dedicated \{[\s\S]*overflow: auto;/);
});

test("Uzbek landing, waitlist, and legal copy avoid old English fallback phrases", () => {
  const uzbekCopy = collectStrings([
    localeContent.uz,
    translations.uz,
    legalCopy.uz,
  ]).join("\n");
  const forbiddenPhrases = [
    "Reporting Skills",
    "Use cases",
    "Pilot workflow",
    "Approved report packs",
    "Mining Monthly Operations Review",
    "Previous Ops Reports",
    "Production Export",
    "Downtime + Safety",
    "Corporate Template",
    "Structure detected",
    "KPI mapping",
    "Input check",
    "Draft reporting skill",
    "Human review required",
    "Human review kerak",
    "Draft skill tayyor",
    "PPTX output beta",
    "PDF planned",
    "Reporting Audit so‘rash",
    "recurring reporting process",
    "source materials",
    "Reporting workflow review",
    "Draft skill assessment",
    "recurring report workflow",
    "Reporting frequency",
    "dostup",
    "public launch",
    "generated reporting draft",
    "sensitive source materials supported",
  ];

  for (const phrase of forbiddenPhrases) {
    assert.doesNotMatch(uzbekCopy, new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }

  assert.equal(localeContent.uz.nav.links[2][0], "Hisobot skill’lari");
  assert.equal(localeContent.uz.nav.links[3][0], "Qo‘llanish sohalari");
  assert.equal(localeContent.uz.hero.title, "Takroriy hisobotlarni kompaniyangizning ishchi xotirasiga aylantiring.");
  assert.equal(localeContent.uz.agent.status, "Design partner piloti");
  assert.equal(translations.uz.waitlistForm.submit, "Hisobot auditini so‘rash");
  assert.equal(legalCopy.uz.pages.terms.title, "Pilotga kirish shartlari.");
});

test("Russian landing, waitlist, metadata, and legal copy avoid mixed English fallback phrases", async () => {
  const rootPage = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  const russianMetadataSource = rootPage.match(/ru: \{[\s\S]*?\n  \},\n  uz:/)?.[0] ?? "";
  const russianCopy = collectStrings([
    localeContent.ru,
    translations.ru,
    legalCopy.ru,
  ]).join("\n");
  const forbiddenPhrases = [
    "Приватный AI",
    "приватный AI",
    "Reporting Skills",
    "Пилотный workflow",
    "пилотных workflow",
    "Approved report packs",
    "Mining Monthly Operations Review",
    "Previous Ops Reports",
    "Production Export",
    "Downtime + Safety",
    "Corporate Template",
    "KPI mapping",
    "Draft reporting skill",
    "Draft skill готов",
    "PPTX output beta",
    "PDF planned",
    "review перед повтором",
    "Source checks",
    "одному prompt",
    "Риски review",
    "company reporting skill",
    "report packs",
    "company skill",
    "generic no-code",
    "human review",
    "Review draft skill",
    "narrative patterns",
    "planned PDF",
    "human approval",
    "mining, industrial reporting, accounting",
    "Пилотный workflow",
    "Discovery workflow",
    "bottlenecks",
    "safety summaries",
    "incident follow-up",
    "corrective actions",
    "cash flow",
    "budget-versus-actual",
    "source-backed commentary",
    "executive reporting packs",
    "Private execution",
    "human control",
    "Desktop beta foundation",
    "private/local generation",
    "BYOK-style",
    "Reporting runtime",
    "source mapping",
    "PDF delivery",
    "source materials",
    "Verification direction",
    "Human control",
    "Long-term vision",
    "Report pack",
    "Source data",
    "Skill draft",
    "reporting workflows",
    "marketplace шаблонов",
    "design partners",
    "production skills",
    "Pilot example",
    "Inputs:",
    "Outputs:",
    "Mining pilot",
    "Industrial workflow",
    "Finance pilot",
    "Executive reporting",
    "Accounting workflow",
    "recurring reporting workflows",
    "review draft reporting skill",
    "monthly operations reports",
    "Excel exports",
    "1C data",
    "manager comments",
    "PowerPoint template",
    "company method",
    "reviewed output",
    "pilot intake",
    "monthly reports",
    "source files",
    "KPI definitions",
    "reviewed reporting skill",
    "AI reporting product",
    "reusable reporting skills",
    "planned direction",
    "PDF reports",
    "editable beta output",
    "planned report engine",
    "approval required",
    "Trust Model",
    "Mining operations",
    "Accounting firms",
    "Enterprise finance",
    "Design partner pilot",
    "evidence, consistency",
    "reporting drafts",
    "reusable skills",
    "Editable PPTX",
    "reporting audit",
    "recurring report workflow",
    "generated reporting draft",
    "private reporting pilots",
    "reporting workflows",
    "certification claims",
    "report packs",
  ];

  for (const phrase of forbiddenPhrases) {
    assert.doesNotMatch(russianCopy, new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }

  assert.equal(localeContent.ru.nav.links[2][0], "Отчетные навыки");
  assert.equal(localeContent.ru.nav.join, "Пилот");
  assert.equal(localeContent.ru.hero.title, "Превратите повторяющиеся отчеты в рабочую память компании.");
  assert.equal(localeContent.ru.agent.status, "Пилот с дизайн-партнером");
  assert.equal(translations.ru.waitlistForm.fields.presentationType, "Регулярный отчетный процесс");
  assert.equal(legalCopy.ru.pages.terms.title, "Условия пилотного доступа.");
  assert.doesNotMatch(formatMiniSlideAlt(web3TemplateSlides[0], "ru"), /reporting workflow/);
  assert.match(russianMetadataSource, /YDeck — рабочее пространство ИИ-агентов/);
  assert.doesNotMatch(russianMetadataSource, /приватный AI/);
  assert.doesNotMatch(russianMetadataSource, /report packs, исходные данные/);
  assert.doesNotMatch(russianMetadataSource, /reporting skills/);
});



test("status pills show labels, never raw API identifiers", async () => {
  // "active", "owner", "past_due" are backend vocabulary. Rendering them
  // directly put lowercase identifiers on screen beside sentence-case copy.
  for (const page of ["access", "devices", "invoices"]) {
    const source = await readFile(new URL(`../app/settings/${page}/page.tsx`, import.meta.url), "utf8");
    assert.doesNotMatch(
      source,
      /<StatusBadge[^>]*>\{(?:\w+\??\.)+(?:status|role)\s*(?:\?\?|\})/,
      `${page} renders a raw status or role into a pill`,
    );
  }
});

test("no route renders a console inside another console", async () => {
  // A page that mounts AppShell under a layout that already mounts one renders
  // two sidebars and offsets the content by a full sidebar width. It is
  // invisible in a quick look and wrecks any pixel comparison.
  const { readdir } = await import("node:fs/promises");
  const appDir = new URL("../app/", import.meta.url);

  async function walk(dir: URL, segments: string[] = []): Promise<void> {
    const entries = await readdir(dir, { withFileTypes: true });
    const names = entries.map((entry) => entry.name);

    if (names.includes("page.tsx")) {
      const page = await readFile(new URL("page.tsx", dir), "utf8");
      const pageHasShell = /\b(AppShell|ConsoleShell)\b/.test(page);
      if (pageHasShell) {
        // Walk up for an ancestor layout that also mounts a shell.
        for (let depth = segments.length; depth >= 0; depth -= 1) {
          const layoutUrl = new URL(`${segments.slice(0, depth).join("/")}${depth ? "/" : ""}layout.tsx`, appDir);
          const layout = await readFile(layoutUrl, "utf8").catch(() => null);
          if (layout && /\b(AppShell|ConsoleShell)\b/.test(layout)) {
            assert.fail(`/${segments.join("/")} mounts a shell under a layout that already does`);
          }
        }
      }
    }

    for (const entry of entries) {
      if (entry.isDirectory()) await walk(new URL(`${entry.name}/`, dir), [...segments, entry.name]);
    }
  }

  await walk(appDir);
});


test("every page in the navigation is a real page, with no Next tag", async () => {
  const shell = await readFile(new URL("../components/console/AppShell.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(shell, /className="nx"/);
  const nav = await readFile(new URL("../components/console/nav.ts", import.meta.url), "utf8");
  assert.doesNotMatch(nav, /planned/);
});


test("finished pages are always on: no page switch hides them", async () => {
  // The switches were removed once the live server served every page. A page
  // the person may not use is hidden by permission alone.
  const { existsSync } = await import("node:fs");
  for (const file of ["../middleware.ts", "../src/lib/features.ts", "../src/providers/features-provider.tsx"]) {
    assert.equal(existsSync(new URL(file, import.meta.url)), false, `${file} should stay removed`);
  }
  for (const route of ["conversations", "leads", "knowledge", "agent"]) {
    const page = await readFile(new URL(`../app/sales-operator/${route}/page.tsx`, import.meta.url), "utf8");
    assert.doesNotMatch(page, /notFound|FEATURE_|resolveFeatures/, `${route} must not be switched off`);
  }
  const activity = await readFile(new URL("../app/activity/page.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(activity, /notFound|FEATURE_|resolveFeatures/);
});

test("the sidebar never links to a page that does not exist", async () => {
  // The rollout flag governs when a page appears, not whether it was built. In
  // development every flag is on, so an unbuilt page showed in the sidebar and
  // led to a 404.
  const { readdir } = await import("node:fs/promises");
  const nav = await readFile(new URL("../components/console/nav.ts", import.meta.url), "utf8");

  for (const [, href] of nav.matchAll(/href: "(\/[^"]+)"/g)) {
    if (href.startsWith("/settings") || href === "/workspace") continue;
    const marked = new RegExp(`href: "${href}"[^}]*built: false`).test(nav);
    const segments = href.replace(/^\//, "").split("/");
    const exists = await readdir(new URL(`../app/${segments.join("/")}`, import.meta.url))
      .then((entries) => entries.includes("page.tsx"))
      .catch(() => false);

    assert.equal(
      exists, !marked,
      exists
        ? `${href} exists but is marked built: false`
        : `${href} has no page.tsx and must be marked built: false`,
    );
  }
});

test("viewers cannot reach Conversations, by nav or by URL", async () => {
  // The brief said viewers have no access. Hiding the nav item alone is not
  // enough: the URL is typed, pasted and bookmarked.
  const nav = await readFile(new URL("../components/console/nav.ts", import.meta.url), "utf8");
  assert.match(nav, /permission: "sales_operator\.conversation\.read"/);
  assert.match(nav, /!item\.permission \|\| permissions\.includes\(item\.permission\)/);

  const view = await readFile(new URL("../components/sales-operator/ConversationsView.tsx", import.meta.url), "utf8");
  assert.match(view, /hasPermission\("sales_operator\.conversation\.read"\)/);
  assert.match(view, /notFound\(\);/);

  // notFound() throws, so it must sit below every hook: throwing above a
  // useState leaves the render with fewer hooks than the one before it.
  const lastHook = Math.max(
    view.lastIndexOf("useState("),
    view.lastIndexOf("useEffect("),
    view.lastIndexOf("useCallback("),
    view.lastIndexOf("useMemo("),
  );
  assert.ok(view.indexOf("notFound();") > lastHook, "the permission guard must come after every hook");
});

test("the reply window is shown before someone types, not after a send fails", async () => {
  const view = await readFile(new URL("../components/sales-operator/ConversationsView.tsx", import.meta.url), "utf8");
  assert.match(view, /const windowClosed = replyWindow \? replyWindow\.isOpen === false : false;/);
  // Absent is unknown, not closed — Telegram has no window at all.
  assert.doesNotMatch(view, /!replyWindow\?\.isOpen/);
  assert.match(view, /disabled=\{!heldByMe \|\| windowClosed/);
});

test("opening a conversation marks it read for this person", async () => {
  const view = await readFile(new URL("../components/sales-operator/ConversationsView.tsx", import.meta.url), "utf8");
  assert.match(view, /markConversationRead\(workspaceId, currentId\)/);
  const api = await readFile(new URL("../src/api/sales-operator/conversations.ts", import.meta.url), "utf8");
  assert.match(api, /\/read`/);
});
