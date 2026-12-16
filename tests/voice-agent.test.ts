import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { afterEach, test } from "node:test";
import { NAV, listedAgentGroups, visibleNav } from "@/components/console/nav";
import {
  addVoiceAgentErrorKey,
  ENGINE_KEYS,
  LANGUAGE_KEYS,
  ROLE_KEYS,
  engineKey,
  ROLE_TEXT_KEYS,
  VOICE_TEST_ERROR_KEYS,
  formatDuration,
  outcomeKey,
  voiceTestErrorKey,
} from "@/components/voice-agent/words";
import { YDeckApiError, clearApiAccessToken } from "@/src/api/client";
import * as voiceApi from "@/src/api/voice-agent";
import { en } from "@/src/i18n/dictionaries/en";
import { microphoneProblem } from "@/src/lib/voice/recorder";
import { SPEECH_SAMPLE_RATE, base64ToBytes, downsample, encodeWav, level, toPcm16 } from "@/src/lib/voice/wav";
import { LiveUpload } from "@/src/lib/voice/liveUpload";
import { tabFor } from "@/src/lib/workspace-tabs";
import { AGENTS, groupAgents, resolveAgentStatus } from "@/src/lib/agents";
import { ru } from "@/src/i18n/dictionaries/ru";
import { uzLatn } from "@/src/i18n/dictionaries/uz-Latn";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  clearApiAccessToken();
});

/** Capture the requests a call makes and answer each with `body`. */
function captureFetch(body: unknown = {}) {
  const calls: { url: string; init: RequestInit }[] = [];
  globalThis.fetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  return calls;
}

const known = (key: string) => assert.ok(key in en, `${key} is not in the dictionary`);

/* --- Recording ---------------------------------------------------------------- */

test("a recording is sent as the 16 kHz mono 16-bit WAV the speech service reads", () => {
  const samples = new Float32Array([0, 0.5, -0.5, 1, -1, 2]);
  const view = new DataView(encodeWav(samples));
  const text = (at: number, length: number) => String.fromCharCode(...new Uint8Array(view.buffer, at, length));

  assert.equal(text(0, 4), "RIFF");
  assert.equal(text(8, 4), "WAVE");
  assert.equal(text(36, 4), "data");
  assert.equal(view.getUint16(20, true), 1, "PCM");
  assert.equal(view.getUint16(22, true), 1, "mono");
  assert.equal(view.getUint32(24, true), SPEECH_SAMPLE_RATE);
  assert.equal(view.getUint16(34, true), 16, "16-bit");
  assert.equal(view.getUint32(40, true), samples.length * 2);
  assert.equal(view.byteLength, 44 + samples.length * 2);
  assert.equal(view.getInt16(44 + 3 * 2, true), 0x7fff, "full scale stays full scale");
  assert.equal(view.getInt16(44 + 4 * 2, true), -0x8000);
  assert.equal(view.getInt16(44 + 5 * 2, true), 0x7fff, "a sample past full scale is clipped, not wrapped round");
});

test("microphone audio is joined and brought down to the speech rate", () => {
  const second = new Float32Array(48_000).fill(0.25);
  const out = downsample([second.subarray(0, 20_000), second.subarray(20_000)], 48_000);
  assert.equal(out.length, 16_000, "one second stays one second");
  assert.ok(Math.abs(out[100]! - 0.25) < 1e-6);
  assert.equal(downsample([new Float32Array([0.1, 0.2])], 16_000).length, 2, "already at the speech rate");
  assert.throws(() => downsample([new Float32Array(8)], 8_000), "a rate below 16 kHz is refused rather than stretched");
});

test("the level meter is silent at silence and never passes full", () => {
  assert.equal(level(new Float32Array(0)), 0);
  assert.equal(level(new Float32Array(128)), 0);
  assert.equal(level(new Float32Array(128).fill(1)), 1);
  const quiet = level(new Float32Array(128).fill(0.05));
  assert.ok(quiet > 0 && quiet < 1);
});

test("the agent's spoken answer decodes back to its bytes", () => {
  assert.deepEqual([...base64ToBytes(Buffer.from([82, 73, 70, 70, 0, 255]).toString("base64"))], [82, 73, 70, 70, 0, 255]);
});

/* --- Server calls ------------------------------------------------------------- */

test("each Voice Agent call goes to its workspace's voice-agent address", async () => {
  const calls = captureFetch({ settings: {}, numbers: [], calls: [], nextBefore: null });
  await voiceApi.getVoiceAgentStatus("wsp 1");
  await voiceApi.getVoiceAgentSettings("wsp 1");
  await voiceApi.updateVoiceAgentSettings("wsp 1", { agentName: "Dilnoza", greetings: { uz: "Salom" } });
  await voiceApi.listVoiceCalls("wsp 1", { limit: 20, before: "2026-12-15T10:00:00.000Z" });
  await voiceApi.getVoiceCall("wsp 1", "call/1");
  await voiceApi.listVoiceNumbers("wsp 1");
  await voiceApi.startVoiceTestCall("wsp 1", { language: "ru", roleId: "sales" });
  await voiceApi.endVoiceTestCall("wsp 1", "call/1");

  const base = "/api/v1/workspaces/wsp%201/voice-agent";
  assert.deepEqual(calls.map((call) => `${call.init.method ?? "GET"} ${call.url}`), [
    `GET ${base}/status`,
    `GET ${base}/settings`,
    `PATCH ${base}/settings`,
    `GET ${base}/calls?limit=20&before=2026-12-15T10%3A00%3A00.000Z`,
    `GET ${base}/calls/call%2F1`,
    `GET ${base}/numbers`,
    `POST ${base}/test-calls`,
    `POST ${base}/test-calls/call%2F1/end`,
  ]);
  assert.deepEqual(JSON.parse(String(calls[2]!.init.body)), { agentName: "Dilnoza", greetings: { uz: "Salom" } });
  assert.deepEqual(JSON.parse(String(calls[6]!.init.body)), { language: "ru", roleId: "sales" });
});

test("the speech engine chosen per language is saved with the settings, and each engine has a name", async () => {
  const speech = {
    uz: { listen: "open" as const, speak: "open" as const },
    ru: { listen: null, speak: "aisha" as const },
    en: { listen: null, speak: null },
  };
  const calls = captureFetch({ settings: {} });
  await voiceApi.updateVoiceAgentSettings("wsp", { speech });
  assert.deepEqual(JSON.parse(String(calls[0]!.init.body)), { speech });

  assert.deepEqual(voiceApi.VOICE_SPEECH_ENGINES, ["aisha", "open"]);
  for (const engine of voiceApi.VOICE_SPEECH_ENGINES) known(ENGINE_KEYS[engine]);
  assert.equal(engineKey("open"), "voice.engine.open");
  assert.equal(engineKey("mock"), null);
  for (const key of ["voice.settings.engines", "voice.settings.engineDefault", "voice.settings.engineDefaultNow", "voice.settings.engineNotSetUp", "voice.settings.enginesNote"]) known(key);
});

test("a spoken turn is uploaded as a file with its language", async () => {
  const calls = captureFetch({ heard: true });
  const wav = new Blob([encodeWav(new Float32Array(1600))], { type: "audio/wav" });
  await voiceApi.sendVoiceTestTurn("wsp", "call1", wav, { language: "uz" });

  assert.equal(calls[0]!.url, "/api/v1/workspaces/wsp/voice-agent/test-calls/call1/turns");
  assert.equal(calls[0]!.init.method, "POST");
  const form = calls[0]!.init.body as FormData;
  assert.ok(form instanceof FormData, "sent as multipart, not JSON");
  assert.equal((form.get("audio") as File).name, "speech.wav");
  assert.equal((form.get("audio") as File).size, 44 + 1600 * 2);
  assert.equal(form.get("language"), "uz");
});

test("a streamed turn passes on the transcript and each spoken sentence as they arrive", async () => {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const lines = [
    { type: "heard", transcript: "Narxi qancha?" },
    { type: "audio", index: 0, text: "Tonnasi uch million.", audio: { mimeType: "audio/wav", base64: "UklGRg==", durationSeconds: 1 } },
    { type: "audio", index: 1, text: "Yana savol bormi?", audio: { mimeType: "audio/wav", base64: "UklGRg==", durationSeconds: 1 } },
    { type: "done", turn: { callId: "call1", heard: true, transcript: "Narxi qancha?", reply: "Tonnasi uch million. Yana savol bormi?", language: "uz", audio: null, timings: { listenMs: 600, thinkMs: 900, speakMs: 300, firstAudioMs: 1900, totalMs: 2300 } } },
  ].map((line) => `${JSON.stringify(line)}\n`).join("");
  globalThis.fetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    const bytes = new TextEncoder().encode(lines);
    // Split mid-line, as the network can.
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes.slice(0, 37));
        controller.enqueue(bytes.slice(37));
        controller.close();
      },
    });
    return new Response(body, { status: 200, headers: { "Content-Type": "application/x-ndjson; charset=utf-8" } });
  }) as typeof fetch;
  const events: string[] = [];
  const wav = new Blob([encodeWav(new Float32Array(1600))], { type: "audio/wav" });
  const turn = await voiceApi.streamVoiceTestTurn("wsp", "call1", wav, {
    language: "uz",
    onEvent: (event) => events.push(event.type === "heard" ? `heard ${event.transcript}` : `audio ${event.index}`),
  });
  assert.deepEqual(events, ["heard Narxi qancha?", "audio 0", "audio 1"]);
  assert.equal(turn.reply, "Tonnasi uch million. Yana savol bormi?");
  assert.equal(voiceApi.turnLatencyMs(turn), 1900, "latency is how long until the agent started speaking");
  assert.equal(new Headers(calls[0]!.init.headers).get("Accept"), "application/x-ndjson");
  assert.ok(calls[0]!.init.body instanceof FormData);
});

test("a streamed turn that fails partway is an error, and an older server's whole answer still works", async () => {
  const failing = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(`${JSON.stringify({ type: "heard", transcript: "Salom" })}\n${JSON.stringify({ type: "error", error: { code: "VOICE_SPEECH_UNAVAILABLE", message: "No answer" } })}\n`));
      controller.close();
    },
  });
  await assert.rejects(voiceApi.readTurnLines(failing, () => undefined), (error: unknown) => error instanceof YDeckApiError && error.code === "VOICE_SPEECH_UNAVAILABLE");

  const cut = new ReadableStream<Uint8Array>({ start(controller) { controller.enqueue(new TextEncoder().encode(`${JSON.stringify({ type: "heard", transcript: "Salom" })}\n`)); controller.close(); } });
  await assert.rejects(voiceApi.readTurnLines(cut, () => undefined), (error: unknown) => error instanceof YDeckApiError);

  globalThis.fetch = (async () => new Response(JSON.stringify({ callId: "c", heard: true, transcript: "Salom", reply: "Salom!", language: "uz", audio: { mimeType: "audio/wav", base64: "UklGRg==", durationSeconds: 1 }, timings: { listenMs: 1000, thinkMs: 2000, speakMs: 1500 } }), { status: 200, headers: { "Content-Type": "application/json" } })) as typeof fetch;
  const events: unknown[] = [];
  const turn = await voiceApi.streamVoiceTestTurn("wsp", "c", new Blob([]), { onEvent: (event) => events.push(event) });
  assert.equal(turn.audio?.base64, "UklGRg==");
  assert.deepEqual(events, []);
  assert.equal(voiceApi.turnLatencyMs(turn), 4500);
});

test("a server without Voice Agent reads as unavailable, not as a failure to retry", () => {
  assert.equal(voiceApi.isVoiceAgentUnavailable("NOT_FOUND", 404), true);
  assert.equal(voiceApi.isVoiceAgentUnavailable("FORBIDDEN", 403), true);
  assert.equal(voiceApi.isVoiceAgentUnavailable("INTERNAL_ERROR", 500), false);
});

/* --- Words --------------------------------------------------------------------- */

test("every error the server or the microphone can give has its own message", () => {
  const serverCodes = [
    "VOICE_SPEECH_NOT_CONFIGURED", "VOICE_SPEECH_BALANCE", "VOICE_SPEECH_UNAVAILABLE",
    "VOICE_AUDIO_TOO_SHORT", "VOICE_AUDIO_TOO_LONG", "VOICE_AUDIO_INVALID",
    "VOICE_TEST_CALL_NOT_FOUND", "VOICE_TEST_CALL_FULL", "VOICE_REPLY_UNAVAILABLE",
    "TEST_CHAT_LIMIT_REACHED", "RATE_LIMITED",
  ];
  for (const code of serverCodes) {
    const key = voiceTestErrorKey(new YDeckApiError({ code, message: "x", status: 400 }));
    assert.notEqual(key, "voice.test.error.generic", `${code} falls back to the generic message`);
    known(key);
  }
  for (const key of Object.values(VOICE_TEST_ERROR_KEYS)) known(key);
  assert.equal(voiceTestErrorKey(new YDeckApiError({ code: "SOMETHING_NEW", message: "x", status: 500 })), "voice.test.error.generic");
  assert.equal(voiceTestErrorKey(new Error("boom")), "voice.test.error.generic");

  for (const kind of ["unsupported", "denied", "missing", "failed"] as const) {
    const error = Object.assign(new Error(kind), { microphone: kind });
    assert.equal(microphoneProblem(error), kind);
    assert.equal(voiceTestErrorKey(error), `voice.test.mic.${kind}`);
  }
});

test("languages, roles and outcomes all have words, and a call's length reads like a clock", () => {
  for (const key of [...Object.values(LANGUAGE_KEYS), ...Object.values(ROLE_KEYS), ...Object.values(ROLE_TEXT_KEYS)]) known(key);
  for (const outcome of ["answer", "case", "lead", "callback_request", "handoff"]) {
    const key = outcomeKey(outcome);
    assert.ok(key, `${outcome} has no words`);
    known(key);
  }
  assert.equal(formatDuration(0), "0:00");
  assert.equal(formatDuration(65), "1:05");
  assert.equal(formatDuration(3_725), "1:02:05");
});

/* --- Workspace ---------------------------------------------------------------- */

test("Voice Agent opens as a workspace tab of its own, separate from Sales Agent", async () => {
  const voice = tabFor("/voice-agent");
  assert.equal(voice?.kind, "agent");
  assert.equal(tabFor("/voice-agent/calls")?.id, voice?.id, "its sections open inside its own tab");
  assert.notEqual(voice?.id, tabFor("/sales-operator")?.id);

  const layout = await readFile("app/voice-agent/layout.tsx", "utf8");
  assert.match(layout, /VoiceAgentShell/);
  assert.match(layout, /RequireAuth/, "the workspace is only for people who are signed in");
});

test("the sidebar shows each section only to people who may use it", () => {
  const group = NAV.find((entry) => entry.tool?.href === "/voice-agent");
  assert.ok(group, "Voice Agent is in the console's navigation");
  const hrefs = group.items.map((item) => item.href);
  for (const href of ["/voice-agent", "/voice-agent/test", "/voice-agent/calls", "/voice-agent/roles", "/voice-agent/channels", "/voice-agent/knowledge", "/voice-agent/settings"]) {
    assert.ok(hrefs.includes(href), `${href} is missing from the sidebar`);
  }

  const itemsFor = (permissions: string[]) => visibleNav(permissions).find((entry) => entry.tool?.href === "/voice-agent")?.items.map((item) => item.href) ?? [];
  const member = itemsFor(["voice.call.read"]);
  assert.ok(member.includes("/voice-agent/calls"));
  assert.ok(!member.includes("/voice-agent/test"), "a test call spends the workspace's allowance, so it needs settings permission");
  assert.ok(!member.includes("/voice-agent/settings"));
  assert.ok(itemsFor(["voice.call.read", "voice.settings.manage"]).includes("/voice-agent/test"));
  assert.deepEqual(itemsFor([]), [], "someone without voice permissions sees none of it");
});

/* --- Adding Voice Agent to a workspace ----------------------------------------------- */

test("adding and removing Voice Agent call the workspace's install address", async () => {
  const calls = captureFetch({ added: true, addedAt: "2026-12-15T20:00:00.000Z" });
  await voiceApi.addVoiceAgent("ws 1");
  await voiceApi.removeVoiceAgent("ws 1");
  assert.equal(calls.length, 2);
  assert.match(calls[0]!.url, /\/api\/v1\/workspaces\/ws%201\/voice-agent\/install$/);
  assert.equal(calls[0]!.init.method, "POST");
  assert.match(calls[1]!.url, /\/voice-agent\/install$/);
  assert.equal(calls[1]!.init.method, "DELETE");
});

test("a server that says nothing about adding counts Voice Agent as added, as before", () => {
  assert.equal(voiceApi.isVoiceAgentAdded({}), true, "an older server had no add step");
  assert.equal(voiceApi.isVoiceAgentAdded({ added: true }), true);
  assert.equal(voiceApi.isVoiceAgentAdded({ added: false }), false);
  assert.equal(voiceApi.isVoiceAgentAdded(null), false, "no answer is not an added agent");
});

test("the sidebar lists Voice Agent only once the workspace has added it", () => {
  const groups = visibleNav(["voice.call.read", "voice.settings.manage", "sales_operator.conversation.read", "sales_operator.channel.manage"]);
  const listed = (added: boolean | null) => listedAgentGroups(groups, { "voice-agent": added }).map((group) => group.label);
  assert.ok(listed(true).includes("Voice Agent"));
  assert.ok(!listed(false).includes("Voice Agent"), "not added: it waits on the Agents page");
  assert.ok(!listed(null).includes("Voice Agent"), "while checking it stays out, so it doesn't appear and vanish");
  for (const added of [true, false, null]) assert.ok(listed(added).includes("Sales Agent"), "Sales Agent keeps its place");
  assert.ok(listed(true).every((label) => groups.find((group) => group.label === label)?.tool), "only agents are listed");
});

test("the Agents page puts an agent that isn't added under Available to add", () => {
  const notAdded = groupAgents(AGENTS, { "voice-agent": false });
  assert.deepEqual(notAdded.toAdd.map((agent) => agent.id), ["voice-agent"]);
  assert.ok(!notAdded.inWorkspace.some((agent) => agent.id === "voice-agent"));
  assert.ok(notAdded.inWorkspace.some((agent) => agent.id === "sales-operator"));
  assert.ok(notAdded.planned.every((agent) => agent.availability === "coming_soon"));

  const added = groupAgents(AGENTS, { "voice-agent": true });
  assert.deepEqual(added.toAdd, []);
  assert.ok(added.inWorkspace.some((agent) => agent.id === "voice-agent"));
  assert.ok(groupAgents(AGENTS, { "voice-agent": null }).inWorkspace.some((agent) => agent.id === "voice-agent"), "unknown stays where it was");
  assert.deepEqual(groupAgents(AGENTS, { "sales-operator": false }).toAdd.map((agent) => agent.id), ["sales-operator"]);
});

test("the Voice Agent card says whether it is added and ready to test", () => {
  const voice = AGENTS.find((agent) => agent.id === "voice-agent")!;
  const base = { channels: [], channelsStatus: "ready", desktop: { state: "none", activeCount: 0 } as never };
  const status = (added: boolean | null, speechReady = true) => resolveAgentStatus(voice, { ...base, voice: { added, speechReady } });
  assert.equal(status(null).label, "agents.status.checking");
  assert.equal(status(false).label, "agents.status.notAdded");
  assert.equal(status(true, false).label, "agents.status.needsSetup");
  assert.equal(status(true).label, "agents.status.added");
  assert.equal(status(true).tone, "active");
  assert.equal(resolveAgentStatus(voice, base).label, "agents.status.available", "without an answer from the server it reads as before");
});

test("adding Voice Agent explains a refusal, and a test call explains a missing add", () => {
  assert.equal(addVoiceAgentErrorKey(null), null);
  assert.equal(addVoiceAgentErrorKey("FORBIDDEN"), "voiceAdd.error.owner");
  assert.equal(addVoiceAgentErrorKey("HTTP_403"), "voiceAdd.error.owner");
  assert.equal(addVoiceAgentErrorKey("HTTP_500"), "voiceAdd.error.generic");
  assert.equal(voiceTestErrorKey(new YDeckApiError({ status: 409, code: "VOICE_AGENT_NOT_ADDED", message: "x" })), "voice.test.error.notAdded");
  const keys = [
    "agents.toAdd", "agents.toAdd.text", "agents.status.added", "agents.status.voiceBrowserTests", "agents.status.voiceSpeech",
    "voice.state.notAddedDetail", "voiceAdd.title", "voiceAdd.text", "voiceAdd.action", "voiceAdd.adding", "voiceAdd.ownerOnly",
    "voiceAdd.error.owner", "voiceAdd.error.generic", "voiceRemove.title", "voiceRemove.text", "voiceRemove.action",
    "voiceRemove.confirmTitle", "voiceRemove.confirmText", "voiceRemove.error", "voice.test.error.notAdded",
  ];
  for (const key of keys) {
    known(key);
    assert.ok(key in ru, `${key} has no Russian`);
    assert.ok(key in uzLatn, `${key} has no Uzbek`);
  }
});

test("the Voice Agent workspace offers to add it, and the console keeps one status for every page", async () => {
  const shell = await readFile("components/voice-agent/VoiceAgentShell.tsx", "utf8");
  assert.match(shell, /VoiceAgentNotAdded/);
  const providers = await readFile("src/providers/app-providers.tsx", "utf8");
  assert.match(providers, /<VoiceAgentProvider>/, "the sidebar and Agents page read the same status");
  const settings = await readFile("components/voice-agent/VoiceSettings.tsx", "utf8");
  assert.match(settings, /<RemoveVoiceAgent \/>/);
});

test("Voice Agent settings let the team pick how fast the agent speaks, where the server can set it", async () => {
  const words = await import("@/components/voice-agent/words");
  assert.equal(words.DEFAULT_VOICE_SPEED, 1.2);
  assert.deepEqual(words.voiceSpeedOptions(null), [0.9, 1, 1.1, 1.2, 1.3, 1.4]);
  assert.deepEqual(words.voiceSpeedOptions(1.25), [0.9, 1, 1.1, 1.2, 1.25, 1.3, 1.4]);
  assert.equal(words.formatVoiceSpeed(1.2), "1.2×");
  assert.equal(words.formatVoiceSpeed(1), "1×");
  const settings = await readFile("components/voice-agent/VoiceSettings.tsx", "utf8");
  assert.match(settings, /draft\.speakingSpeed !== null \? \{ speakingSpeed: draft\.speakingSpeed \}/, "older servers never get a field they refuse");
  for (const key of ["voice.settings.speed", "voice.settings.speedHelp"] as const) assert.ok(key in en);
});

test("Voice Agent settings offer a voice per language from the engine that speaks it, where the server lists them", async () => {
  const settings = await readFile("components/voice-agent/VoiceSettings.tsx", "utf8");
  assert.match(settings, /draft\.voices !== null \? \{ voices: draft\.voices \}/, "older servers never get a field they refuse");
  assert.match(settings, /value\.provider === list\.provider/, "a voice from another engine is not shown as picked");
  assert.equal(typeof voiceApi.listVoiceAgentVoices, "function");
  for (const key of ["voice.settings.voice", "voice.settings.voiceDefault", "voice.settings.voiceOnlyOne", "voice.settings.voiceLoadError", "voice.settings.voiceOwnerOnly"] as const) {
    assert.ok(key in en);
    assert.ok(key in ru);
    assert.ok(key in uzLatn);
  }
});

test("only the console's content panel scrolls, so a long page never scrolls past the sidebar", async () => {
  const css = await readFile("app/console.css", "utf8");
  assert.match(css, /\.console \{\s*height: 100dvh;[\s\S]*?overflow: hidden;/);
  assert.match(css, /\.console \.view \{ position: relative; \}/, "screen-reader labels stay inside the scroll panel");
});

/* --- Listening while the caller speaks ----------------------------------------- */

test("streamed pieces are the same bytes the WAV carries after its header", () => {
  const samples = new Float32Array([0, 0.5, -0.5, 1, -1, 2]);
  const wav = new Uint8Array(encodeWav(samples));
  assert.deepEqual(Array.from(toPcm16(samples)), Array.from(wav.subarray(44)));
});

test("the recording streams in order, one piece at a time, and the session is named with the turn", async () => {
  let recorded = new Float32Array(1600);
  const sent: Array<{ offset: number; length: number }> = [];
  const upload = new LiveUpload({
    open: async () => "listen-1",
    send: async (_id, offset, bytes) => { sent.push({ offset, length: bytes.length }); return true; },
    samples: () => recorded,
    everyMs: 5,
  });
  upload.start();
  await new Promise((resolve) => setTimeout(resolve, 20));
  recorded = new Float32Array(4000);
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(upload.stop(), "listen-1");
  assert.deepEqual(sent, [{ offset: 0, length: 3200 }, { offset: 3200, length: 4800 }]);
  assert.equal(upload.sentBytes, 8000);
});

test("a server without listening, a gone session or a failed piece means the turn sends the whole recording", async () => {
  const none = new LiveUpload({ open: async () => null, send: async () => true, samples: () => new Float32Array(10), everyMs: 5 });
  none.start();
  await new Promise((resolve) => setTimeout(resolve, 15));
  assert.equal(none.stop(), null);

  const gone = new LiveUpload({ open: async () => "listen-2", send: async () => false, samples: () => new Float32Array(10), everyMs: 5 });
  gone.start();
  await new Promise((resolve) => setTimeout(resolve, 15));
  assert.equal(gone.stop(), null);

  const failing = new LiveUpload({ open: async () => "listen-3", send: async () => { throw new Error("offline"); }, samples: () => new Float32Array(10), everyMs: 5 });
  failing.start();
  await new Promise((resolve) => setTimeout(resolve, 15));
  assert.equal(failing.stop(), null);
});

test("listening opens at the call's listen address, pieces go as raw audio with their offset, and the turn names the session", async () => {
  const calls = captureFetch({ listenId: "3f1c2b8e-0000-4000-8000-000000000000", sampleRate: 16000 });
  assert.equal(await voiceApi.openVoiceTestListening("wsp", "call1", "uz"), "3f1c2b8e-0000-4000-8000-000000000000");
  assert.equal(calls[0]!.url, "/api/v1/workspaces/wsp/voice-agent/test-calls/call1/listen");
  assert.equal(calls[0]!.init.method, "POST");

  assert.equal(await voiceApi.sendVoiceTestListeningAudio("wsp", "call1", "abc", 3200, new Uint8Array(10)), true);
  assert.equal(calls[1]!.url, "/api/v1/workspaces/wsp/voice-agent/test-calls/call1/listen/abc/audio?offset=3200");
  const body = calls[1]!.init.body as Blob;
  assert.equal(body.type, "application/octet-stream");
  assert.equal(body.size, 10);

  const wav = new Blob([encodeWav(new Float32Array(1600))], { type: "audio/wav" });
  await voiceApi.streamVoiceTestTurn("wsp", "call1", wav, { language: "uz", listenId: "abc", onEvent: () => undefined });
  assert.equal((calls[2]!.init.body as FormData).get("listenId"), "abc");

  globalThis.fetch = (async () => new Response(JSON.stringify({ error: { code: "VOICE_LISTEN_NOT_FOUND", message: "gone" } }), { status: 404, headers: { "content-type": "application/json" } })) as typeof fetch;
  assert.equal(await voiceApi.sendVoiceTestListeningAudio("wsp", "call1", "abc", 0, new Uint8Array(2)), false);
});
