/**
 * Visual diff gate: the app against the approved mock.
 *
 * TEST-ONLY. For each screen and mock state this renders the mock route and the
 * app route side by side at the same size with the same data, compares them
 * pixel by pixel, and writes a mock | app | diff strip to docs/redesign/diff/.
 *
 * The mock is the source for console layout, so this is the thing that decides
 * whether a screen is done. A screen passes at <= 3% differing pixels.
 *
 * Two regions are excluded because the app deliberately does not have them:
 * the top-bar search box (no search endpoint) and the avatar (real initials).
 *
 *   npx tsx tests/visual/compare.ts [--only desktop] [--threshold 3]
 */
import fs from "node:fs";
import path from "node:path";
import { chromium, type Browser, type Page, type Route } from "playwright";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";
import { STATES, withChannelCase, withRole, withTakeover, type ChannelCase, type RoleCase, type TakeoverCase } from "./fixtures/mock-data";

const BASE = process.env.YDECK_BASE_URL ?? "http://localhost:3005";
const MOCK = `file://${path.resolve("docs/redesign/ydeck-console.html")}`;
const OUT = "docs/redesign/diff";
const VIEWPORT = { width: 1440, height: 900 };

/** The mock's own "now". Fixture timestamps are relative to this instant, and
 *  the timezone is pinned so the greeting does not depend on the machine. */
const FIXED_TIME = new Date("2026-10-01T14:30:00.000Z");
const TIMEZONE = "UTC";

const arg = (flag: string) => {
  const index = process.argv.indexOf(flag);
  return index > 0 ? process.argv[index + 1] : undefined;
};
const ONLY = arg("--only");
const THRESHOLD = Number(arg("--threshold") ?? 3);

/**
 * A state to compare, named after the mock's own toggles.
 *
 * `workspace` is the "Workspace data" toggle, `channel` the "Instagram" one and
 * `role` the "Your role" one — so a state name here can be reproduced by hand
 * in the mock's panel.
 */
type State = {
  name: string;
  workspace: "sample" | "new";
  channel?: ChannelCase;
  role?: RoleCase;
  takeover?: TakeoverCase;
  /**
   * Make every conversation write answer 409, so the conflict path is captured
   * rather than described. The server returns this when someone else already
   * holds the conversation.
   */
  conflict?: boolean;
};

type Screen = {
  name: string;
  /** The mock's hash route. */
  hash: string;
  /** The app's path. */
  route: string;
  states: State[];
};

const ws = (workspace: "sample" | "new"): State => ({ name: workspace, workspace });

const SCREENS: Screen[] = [
  { name: "desktop", hash: "#desktop", route: "/desktop-portal", states: [ws("new"), ws("sample")] },
  { name: "home", hash: "#home", route: "/workspace", states: [ws("new"), ws("sample")] },
  {
    name: "channels",
    hash: "#channels",
    route: "/sales-operator/channels",
    states: [
      ws("new"),
      ws("sample"),
      { name: "expiring", workspace: "sample", channel: "expiring" },
      { name: "error", workspace: "sample", channel: "error" },
      { name: "not-enabled", workspace: "sample", channel: "gated" },
      { name: "cannot-load", workspace: "sample", channel: "unreachable" },
      { name: "member", workspace: "sample", role: "member" },
    ],
  },
  {
    name: "conversations",
    hash: "#conversations",
    route: "/sales-operator/conversations",
    states: [
      ws("sample"),
      ws("new"),
      { name: "taken-over-by-me", workspace: "sample", takeover: "me" },
      { name: "taken-over-by-other", workspace: "sample", takeover: "someone-else" },
      { name: "conflict", workspace: "sample", takeover: "someone-else", conflict: true },
      { name: "viewer", workspace: "sample", role: "member" },
    ],
  },
  { name: "leads", hash: "#leads", route: "/sales-operator/leads", states: [ws("sample"), ws("new")] },
  { name: "activity", hash: "#activity", route: "/activity", states: [ws("sample"), ws("new")] },
  { name: "devices", hash: "#devices", route: "/settings/devices", states: [ws("new"), ws("sample")] },
  { name: "security", hash: "#security", route: "/settings/security", states: [ws("new"), ws("sample")] },
  { name: "agents", hash: "#agents", route: "/agents", states: [ws("sample")] },
  { name: "members", hash: "#members", route: "/settings/access", states: [ws("sample")] },
  { name: "billing", hash: "#billing", route: "/settings/billing", states: [ws("sample")] },
  { name: "profile", hash: "#profile", route: "/settings/profile", states: [ws("sample")] },
];

/** The fixture for a state, with the channel and role cases applied. */
function stateData(state: State) {
  let data = STATES[state.workspace];
  if (state.channel) data = withChannelCase(data, state.channel);
  if (state.role) data = withRole(data, state.role);
  if (state.takeover) data = withTakeover(data, state.takeover);
  return data;
}

/**
 * A region excluded from the comparison, with the reason it exists.
 *
 * Every mask is temporary except the two global ones. Each carries the server
 * capability that will fill it; when that ships, delete the mask and re-run the
 * gate rather than leaving a hole in the comparison.
 *
 * Masks are applied to BOTH images and drawn on the diff strip, so a reader can
 * see exactly what was not compared.
 */
type Mask = {
  label: string;
  reason: string;
  /** null for permanent exclusions. */
  todo: string | null;
  /** Screens and states this applies to; omitted means everywhere. */
  screens?: string[];
  states?: string[];
  /** A fixed region, for chrome that cannot move. */
  box?: [number, number, number, number];
  /**
   * Elements to mask, measured at capture time. A fixed rectangle breaks as
   * soon as anything above it changes height — and the blocks these cover sit
   * below an attention list whose height depends on the server's own text.
   * The union of the two measured boxes is masked in both images, so neither
   * side can leak through the other's gap.
   */
  mockSelector?: string;
  appSelector?: string;
};

export const MASKS: Mask[] = [
  {
    box: [1100, 8, 290, 48],
    label: "top-bar search",
    reason: "The console has no search box: there is no search endpoint.",
    todo: null,
  },
  {
    box: [1370, 8, 60, 48],
    label: "account avatar",
    reason: "The mock shows fixed initials; the app shows the signed-in user's.",
    todo: null,
  },
  {
    mockSelector: "#kpis, .sec-h:has(+ #kpis)",
    appSelector: "[data-mask='kpis']",
    label: "Sales Agent results KPI row",
    reason:
      "Conversation totals, agent-handled share and median first reply. The overview endpoint "
      + "exposes conversation and lead counts but not the handled share or reply latency, and the "
      + "mock's four-figure row cannot be filled honestly from what exists.",
    todo: "GET .../sales-operator/analytics (exists server-side, entitlement-gated, not yet exposed)",
    screens: ["home"],
    states: ["sample"],
  },
  {
    mockSelector: ".card:has(.chart-wrap)",
    appSelector: "[data-mask='chart']",
    label: "conversations-per-day chart",
    reason: "Daily resolved-vs-handed series. No endpoint returns a time series today.",
    todo: "GET .../sales-operator/analytics",
    screens: ["home"],
    states: ["sample"],
  },
];

/** Union of the bounding boxes of everything matching `selector`. */
async function measure(page: Page, selector: string | undefined): Promise<[number, number, number, number] | null> {
  if (!selector) return null;
  return page.evaluate((sel) => {
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (const node of document.querySelectorAll(sel)) {
      const rect = node.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      left = Math.min(left, rect.left);
      top = Math.min(top, rect.top);
      right = Math.max(right, rect.right);
      bottom = Math.max(bottom, rect.bottom);
    }
    if (!Number.isFinite(left)) return null;
    // A little slack for shadows and antialiasing at the edges.
    return [Math.floor(left) - 2, Math.floor(top) - 2, Math.ceil(right - left) + 4, Math.ceil(bottom - top) + 4];
  }, selector) as Promise<[number, number, number, number] | null>;
}

/** The box actually masked: fixed, or the union of both measured boxes. */
function unionBox(
  a: [number, number, number, number] | null,
  b: [number, number, number, number] | null,
): [number, number, number, number] | null {
  if (!a) return b;
  if (!b) return a;
  const x = Math.min(a[0], b[0]);
  const y = Math.min(a[1], b[1]);
  return [x, y, Math.max(a[0] + a[2], b[0] + b[2]) - x, Math.max(a[1] + a[3], b[1] + b[3]) - y];
}

function masksFor(screen: string, state: string) {
  return MASKS.filter(
    (mask) => (!mask.screens || mask.screens.includes(screen)) && (!mask.states || mask.states.includes(state)),
  );
}

function apiResponse(pathname: string, state: ReturnType<typeof stateData>): unknown {
  if (pathname === "/api/v1/auth/refresh") return { accessToken: "fixture-token" };
  if (pathname === "/api/v1/me") return state.user;
  if (pathname === "/api/v1/workspaces") return [state.workspace];
  if (pathname === "/api/v1/workspaces/current") {
    return {
      workspace: state.workspace,
      membership: { role: state.workspace.role, status: "active" },
      permissions: state.permissions,
    };
  }
  if (pathname === "/api/v1/plans") return [];
  if (pathname === "/api/v1/account/devices") return { devices: state.devices };
  if (pathname === "/api/v1/account/sessions") return { sessions: state.sessions };
  if (pathname === "/api/v1/account/security") return state.security;
  if (pathname === "/api/v1/account/profile") return state.user;
  if (pathname.endsWith("/billing")) return state.billing;
  if (pathname.endsWith("/members")) return { members: state.members };
  if (pathname.includes("/invoices")) return state.invoices;
  if (pathname.endsWith("/sales-operator/channels")) return { connections: state.channels };
  if (pathname.endsWith("/sales-operator/overview")) return state.overview ?? {};

  if (pathname.endsWith("/sales-operator/activity")) {
    return { activity: state.activityEvents, page: { hasMore: false, nextCursor: null } };
  }
  if (pathname.endsWith("/sales-operator/leads")) {
    return { leads: state.leadRows, page: { hasMore: false, nextCursor: null } };
  }
  if (pathname.endsWith("/sales-operator/conversations")) {
    return { conversations: state.conversations, page: { hasMore: false, nextCursor: null } };
  }
  const conversationDetail = pathname.match(/\/sales-operator\/conversations\/([^/]+)$/);
  if (conversationDetail) {
    const conversation = state.conversations.find((item) => item.id === conversationDetail[1]);
    if (!conversation) return {};
    return {
      conversation,
      messages: CONVERSATION_MESSAGES[conversation.id] ?? [],
      messagesPage: { hasMore: false, nextCursor: null },
      lead: (state.leads as Record<string, unknown>)[conversation.id] ?? null,
      handoff: null,
      pendingSuggestion: PENDING_DRAFTS[conversation.id] ?? null,
      channelAccount: null,
    };
  }
  return {};
}

/**
 * Thread messages, mirroring the mock's CONVS. Kept beside the fixtures rather
 * than inside them because only the harness needs them.
 */
const CONVERSATION_MESSAGES: Record<string, unknown[]> = {
  tm: [
    msg("m1", "customer", "Hi, I want the Bergen dining set for my restaurant, 6 sets. Can you do 15% off?"),
    msg("m2", "ai_agent", "Thanks, Timur! The Bergen set is in stock in oak. For 6 sets I can connect you with our manager about volume pricing."),
    msg("m3", "system", "Escalated · discount above policy (max 5%)", "system_event"),
    msg("m4", "customer", "Ok, please quickly, I need to decide today"),
  ],
  sa: [
    msg("m5", "customer", "My order #4471 was supposed to arrive Monday. Still nothing. This is the second time I write."),
    msg("m6", "ai_agent", "I am sorry, Sevara. I can see order #4471. I am bringing in our delivery team now so a person can sort this out."),
    msg("m7", "system", "Escalated · complaint, customer asked twice", "system_event"),
  ],
  jb: [
    msg("m8", "customer", "Can I speak to a real person please?"),
    msg("m9", "ai_agent", "Of course. I have let the team know; someone will reply here shortly."),
    msg("m10", "system", "Handoff requested by customer", "system_event"),
  ],
  dk: [msg("m11", "customer", "Can I pay in instalments?")],
};

const PENDING_DRAFTS: Record<string, unknown> = {
  dk: msg("d1", "ai_agent", "Yes, you can pay in 6 or 12 monthly instalments.", "text", "pending"),
};

function msg(
  id: string,
  actor: string,
  text: string,
  kind = "text",
  suggestionStatus: string | null = null,
) {
  return {
    id, actor, kind, text,
    direction: actor === "customer" ? "inbound" : "outbound",
    attachments: [],
    sentAt: "2026-10-01T14:20:00.000Z",
    deliveryStatus: actor === "customer" ? "received" : "sent",
    suggestionStatus,
    safeErrorCode: null,
  };
}

/** Fonts settled, motion off, caret hidden — anything that moves is noise. */
const FREEZE = `
  *, *::before, *::after {
    animation-duration: 0s !important;
    animation-delay: 0s !important;
    transition-duration: 0s !important;
    transition-delay: 0s !important;
    caret-color: transparent !important;
  }
`;

async function shootMock(browser: Browser, screen: Screen, state: State, masks: Mask[]) {
  const context = await browser.newContext({
    viewport: VIEWPORT, colorScheme: "light", deviceScaleFactor: 1, timezoneId: TIMEZONE,
  });
  const page = await context.newPage();
  await page.goto(MOCK, { waitUntil: "load" });
  await page.addStyleTag({ content: FREEZE });

  // Drive the mock through its own controls rather than its internals.
  await page.evaluate((toggles) => {
    const panel = document.querySelector<HTMLElement>(".mock-panel");
    if (panel) panel.hidden = false;
    for (const [key, value] of toggles) {
      document.querySelector<HTMLElement>(`button[data-act="mock"][data-k="${key}"][data-v="${value}"]`)?.click();
    }
  }, [
    ["wsKey", state.workspace],
    ["ch", state.channel ?? "healthy"],
    ["role", state.role ?? "owner"],
  ] as [string, string][]);
  await page.evaluate((hash) => { window.location.hash = hash; }, screen.hash);
  await page.evaluate(() => {
    const panel = document.querySelector<HTMLElement>(".mock-panel");
    if (panel) panel.hidden = true;
    const button = document.querySelector<HTMLElement>(".mock-btn");
    if (button) button.style.visibility = "hidden";
  });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);

  const buffer = await page.screenshot();
  const boxes = new Map<string, [number, number, number, number] | null>();
  for (const mask of masks) boxes.set(mask.label, await measure(page, mask.mockSelector));
  await context.close();
  return { buffer, boxes };
}

async function shootApp(browser: Browser, screen: Screen, state: State, masks: Mask[]) {
  const data = stateData(state);
  const context = await browser.newContext({
    viewport: VIEWPORT, colorScheme: "light", deviceScaleFactor: 1, timezoneId: TIMEZONE,
  });
  await context.addCookies([{ name: "ydeck_csrf", value: "fixture", url: BASE }]);
  const page = await context.newPage();

  // The mock is written as "Good afternoon"; the app greets by the real clock,
  // so without this the comparison fails differently depending on when it runs.
  // Fixture timestamps are relative to this same instant.
  await page.clock.install({ time: FIXED_TIME });

  // Only the API. A broader pattern routes RSC payloads through Playwright and
  // leaves the app stuck loading.
  await page.route("**/api/v1/**", async (route: Route) => {
    const { pathname } = new URL(route.request().url());

    if (state.conflict && route.request().method() === "POST" && pathname.includes("/conversations/")) {
      await route.fulfill({
        status: 409,
        contentType: "application/json",
        body: JSON.stringify({
          error: {
            code: "CONVERSATION_ALREADY_TAKEN_OVER",
            message: "Another team member has already taken over this conversation.",
            details: { retryable: false, currentRevision: 3 },
            requestId: "req_conflict",
            retryable: false,
          },
        }),
      });
      return;
    }

    // "Can't load" is a failing channels request, not a different payload.
    if (state.channel === "unreachable" && pathname.endsWith("/sales-operator/channels")) {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ code: "CLOUD_UNAVAILABLE", requestId: "req_7f3a91c2" }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(apiResponse(pathname, data)),
    });
  });

  await page.goto(`${BASE}${screen.route}`, { waitUntil: "domcontentloaded" }).catch(() => {});
  await page.addStyleTag({ content: FREEZE });
  await settle(page);

  const buffer = await page.screenshot();
  const boxes = new Map<string, [number, number, number, number] | null>();
  for (const mask of masks) boxes.set(mask.label, await measure(page, mask.appSelector));
  await context.close();
  return { buffer, boxes };
}

async function settle(page: Page) {
  // Wait for the rendered text to stop changing, rather than for particular
  // words to disappear.
  //
  // The previous version waited only until "Checking" was gone and no skeleton
  // was on screen. Those clear when the channels request lands, but billing,
  // members and the overview arrive after it — so on a loaded machine the
  // screenshot was taken mid-load, and Home rendered the setup checklist
  // instead of the attention list it would settle into a few seconds later.
  // That is a harness bug that reads exactly like a regression in the page.
  const started = Date.now();
  const deadline = started + 45_000;
  // A page that has not started loading is also perfectly stable, so stability
  // alone is not enough: Conversations screenshots as an empty inbox within a
  // second or two. Nothing is accepted before this floor.
  const floor = 8_000;
  let previous = "";
  let stableFor = 0;

  while (Date.now() < deadline) {
    const current = await page
      .evaluate(() => {
        if (document.querySelector(".ui-skeleton, .account-skeleton-card, .workspace-loading")) return "__loading__";
        // The agent pill reads "Checking" while the channels request is in
        // flight — a real loading state, not settled content.
        if (/\bChecking\b/.test(document.body.innerText)) return "__loading__";
        return document.body.innerText;
      })
      .catch(() => "__error__");

    if (Date.now() - started >= floor && current !== "__loading__" && current !== "__error__" && current.trim() && current === previous) {
      stableFor += 1;
      // Two matching samples in a row: the DOM has stopped moving.
      if (stableFor >= 2) break;
    } else {
      stableFor = 0;
    }
    previous = current;
    await page.waitForTimeout(400);
  }

  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
}

/** Paint a region flat in both images so it cannot contribute to the diff. */
function maskRegions(png: PNG, masks: { box: [number, number, number, number] }[], colour: [number, number, number] = [0, 0, 0]) {
  for (const { box: [x, y, width, height] } of masks) {
    for (let row = Math.max(0, y); row < Math.min(y + height, png.height); row += 1) {
      for (let column = Math.max(0, x); column < Math.min(x + width, png.width); column += 1) {
        const index = (png.width * row + column) << 2;
        png.data[index] = colour[0];
        png.data[index + 1] = colour[1];
        png.data[index + 2] = colour[2];
        png.data[index + 3] = 255;
      }
    }
  }
}

/** Outline each masked region on the diff so it is visible, not silent. */
function outlineMasks(png: PNG, masks: { box: [number, number, number, number] }[]) {
  const plot = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= png.width || y >= png.height) return;
    const index = (png.width * y + x) << 2;
    png.data[index] = 255;
    png.data[index + 1] = 170;
    png.data[index + 2] = 0;
    png.data[index + 3] = 255;
  };
  for (const { box: [x, y, width, height] } of masks) {
    for (let column = x; column < x + width; column += 1) {
      // Dashed, so a mask outline is never mistaken for a real difference.
      if (Math.floor(column / 6) % 2 === 0) { plot(column, y); plot(column, y + height - 1); }
    }
    for (let row = y; row < y + height; row += 1) {
      if (Math.floor(row / 6) % 2 === 0) { plot(x, row); plot(x + width - 1, row); }
    }
  }
}

function compare(mockBuffer: Buffer, appBuffer: Buffer, file: string, masks: (Mask & { box: [number, number, number, number] })[]) {
  const mock = PNG.sync.read(mockBuffer);
  const app = PNG.sync.read(appBuffer);
  const width = Math.min(mock.width, app.width);
  const height = Math.min(mock.height, app.height);

  // Crop both to the common area so a height difference does not read as a
  // total mismatch; the size difference is reported separately.
  const crop = (source: PNG) => {
    const target = new PNG({ width, height });
    PNG.bitblt(source, target, 0, 0, width, height, 0, 0);
    return target;
  };
  const left = crop(mock);
  const right = crop(app);
  maskRegions(left, masks);
  maskRegions(right, masks);

  const diff = new PNG({ width, height });
  const differing = pixelmatch(left.data, right.data, diff.data, width, height, {
    threshold: 0.12,
    includeAA: false,
  });

  // mock | app | diff, side by side.
  const strip = new PNG({ width: width * 3 + 24, height });
  strip.data.fill(255);
  PNG.bitblt(left, strip, 0, 0, width, height, 0, 0);
  PNG.bitblt(right, strip, 0, 0, width, height, width + 12, 0);
  PNG.bitblt(diff, strip, 0, 0, width, height, width * 2 + 24, 0);
  // Draw the boxes on all three panels so the exclusions are visible.
  for (const offset of [0, width + 12, width * 2 + 24]) {
    outlineMasks(strip, masks.map((mask) => ({
      ...mask,
      box: [mask.box[0] + offset, mask.box[1], mask.box[2], mask.box[3]] as [number, number, number, number],
    })));
  }

  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, PNG.sync.write(strip));

  return {
    percent: (differing / (width * height)) * 100,
    mockHeight: mock.height,
    appHeight: app.height,
  };
}

async function main() {
  const browser = await chromium.launch({ channel: "chrome" });
  const screens = ONLY ? SCREENS.filter((screen) => screen.name === ONLY) : SCREENS;
  const results: { screen: string; state: string; percent: number; file: string; note: string }[] = [];

  for (const screen of screens) {
    for (const state of screen.states) {
      const masks = masksFor(screen.name, state.name);
      const mockShot = await shootMock(browser, screen, state, masks);
      const appShot = await shootApp(browser, screen, state, masks);
      const file = path.join(OUT, `${screen.name}__${state.name}.png`);

      // A selector mask covers the union of where the block sits in each page,
      // so neither side can leak through a gap in the other.
      const resolved = masks
        .map((mask) => ({
          ...mask,
          box: mask.box ?? unionBox(mockShot.boxes.get(mask.label) ?? null, appShot.boxes.get(mask.label) ?? null),
        }))
        .filter((mask): mask is Mask & { box: [number, number, number, number] } => Boolean(mask.box));

      const { percent, mockHeight, appHeight } = compare(mockShot.buffer, appShot.buffer, file, resolved);
      const temporary = resolved.filter((mask) => mask.todo).length;
      const note = [
        mockHeight === appHeight ? "" : ` (mock ${mockHeight}px tall, app ${appHeight}px)`,
        temporary ? ` [${temporary} temporary mask${temporary > 1 ? "s" : ""}]` : "",
      ].join("");
      results.push({ screen: screen.name, state: state.name, percent, file, note });
      console.log(`  ${screen.name} / ${state.name}: ${percent.toFixed(2)}% -> ${file}${note}`);
    }
  }

  await browser.close();

  const failed = results.filter((result) => result.percent > THRESHOLD);
  console.log(`\n${results.length} comparisons, gate ${THRESHOLD}%`);
  if (failed.length) {
    console.log("OVER THRESHOLD:");
    for (const result of failed) console.log(`  ${result.screen} / ${result.state}: ${result.percent.toFixed(2)}%`);
    process.exitCode = 1;
  } else {
    console.log("all screens within threshold");
  }
}

// Only when run directly: scripts/write-masks-doc.mjs imports MASKS from here,
// and an import must not launch a browser.
if (process.argv[1] && /compare\.ts$/.test(process.argv[1])) {
  void main();
}
