import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

import { applyUsageDelta, computeCost, createCostState } from "../lib/cost.js";

const clientSource = fs.readFileSync(new URL("../lib/client.js", import.meta.url), "utf8");

const OFFPEAK = Date.UTC(2026, 11, 19, 12, 0, 0); // Saturday 20:00 Beijing
const PEAK = Date.UTC(2026, 11, 22, 2, 0, 0); // Tuesday 10:00 Beijing

function assistantEvent({ turn, step, provider, model, usage, time }) {
  return {
    type: "assistant/message",
    time,
    data: {
      turn,
      step,
      usage,
      message: { source: { provider, model } },
    },
  };
}

const sampleEvents = [
  assistantEvent({
    turn: 1,
    step: 1,
    provider: "deepseek-official",
    model: "deepseek-flash",
    time: OFFPEAK,
    usage: {
      inputTokens: 1_000_000,
      outputTokens: 100_000,
      cacheReadTokens: 1_000_000,
      cacheWriteTokens: 0,
    },
  }),
  assistantEvent({
    turn: 1,
    step: 2,
    provider: "deepseek-official",
    model: "deepseek-flash",
    time: PEAK,
    usage: {
      inputTokens: 500_000,
      outputTokens: 50_000,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
    },
  }),
  assistantEvent({
    turn: 1,
    step: 3,
    provider: "strata-windows",
    model: "qwen4-35b-a3b-compact",
    time: OFFPEAK,
    usage: {
      inputTokens: 200,
      outputTokens: 50,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
    },
  }),
];

test("cost fold prices peak/off-peak DeepSeek usage and keeps unpriced tokens in the total", () => {
  const state = createCostState();
  applyUsageDelta(state, sampleEvents);
  const report = computeCost(state);

  assert.equal(report.tokens.inputTokens, 1_500_200);
  assert.equal(report.tokens.outputTokens, 150_050);
  assert.equal(report.tokens.cacheReadTokens, 1_000_000);
  assert.equal(report.tokens.tokens, 2_650_250);

  assert.equal(report.totals.length, 1);
  assert.equal(report.totals[0].currency, "CNY");
  assert.ok(Math.abs(report.totals[0].cost - 2.82) < 1e-9, `unexpected cost ${report.totals[0].cost}`);

  assert.equal(report.unpricedTokens, 250);
  assert.deepEqual(report.unpriced, ["strata-windows/qwen4-35b-a3b-compact"]);

  const row = report.rows.find((entry) => entry.provider === "deepseek-official");
  assert.ok(row);
  assert.equal(row.model, "deepseek-flash");
  assert.equal(row.peakTokens, 550_000);
  assert.equal(row.offpeakTokens, 2_100_000);
});

test("host registers both authenticated routes and computes the live session cost", async () => {
  const routes = new Map();
  const session = { id: "session-test", events: sampleEvents };
  const sessions = { list: () => [session] };
  const ctx = {
    credentials: { resolve: async () => undefined },
    connection: {
      fetch: {
        register(route) {
          routes.set(route.path, route);
        },
      },
    },
    effect() {},
    on() {},
    get(name) {
      return name === "sessions" ? sessions : undefined;
    },
    logger: { warn() {} },
  };

  const host = await import("../lib/index.js");
  assert.deepEqual(host.inject, ["connection", "credentials"]);
  host.apply(ctx);

  assert.deepEqual([...routes.keys()].sort(), [
    "/api/account-balance-pill.balance",
    "/api/account-balance-pill.session-cost",
  ]);

  const cost = routes.get("/api/account-balance-pill.session-cost");
  const response = await cost.fetch({
    url: "http://127.0.0.1/api/account-balance-pill.session-cost?session=session-test",
  });
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.ok, true);
  assert.equal(payload.sessionId, "session-test");
  assert.equal(payload.estimated, true);
  assert.equal(payload.tokens.tokens, 2_650_250);
  assert.ok(Math.abs(payload.totals[0].cost - 2.82) < 1e-9);
  assert.equal(payload.unpricedTokens, 250);
  assert.equal(payload.events, sampleEvents.length);

  const missing = await cost.fetch({
    url: "http://127.0.0.1/api/account-balance-pill.session-cost",
  });
  assert.equal(missing.status, 400);
  const unknown = await cost.fetch({
    url: "http://127.0.0.1/api/account-balance-pill.session-cost?session=missing",
  });
  assert.equal(unknown.status, 404);
});

function createClientTestContext() {
  let loaded = null;
  const head = { children: [], appendChild(node) { this.children.push(node); } };
  const sandbox = {
    window: {
      __ModuleLoader__: {
        load(descriptor) {
          loaded = descriptor;
        },
      },
      addEventListener() {},
      removeEventListener() {},
    },
    document: {
      visibilityState: "visible",
      addEventListener() {},
      removeEventListener() {},
      head,
      getElementById() {
        return null;
      },
      createElement() {
        return { id: "", textContent: "", remove() {} };
      },
    },
    Symbol,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    AbortController,
    console,
  };
  vm.runInNewContext(clientSource, sandbox, { filename: "client.js" });
  assert.ok(loaded, "client module did not register");
  return loaded;
}

function createFakeReact(preset) {
  let stateIndex = 0;
  return {
    reset(values) {
      preset = values;
      stateIndex = 0;
    },
    memo(fn) {
      return fn;
    },
    useState(initial) {
      const index = stateIndex++;
      return [index < preset.length ? preset[index] : initial, () => {}];
    },
    useEffect() {},
    createElement(type, props, ...children) {
      return { type, props, children };
    },
  };
}

function textsOf(node, texts = []) {
  if (node === null || node === undefined) return texts;
  if (typeof node === "string" || typeof node === "number") {
    texts.push(String(node));
    return texts;
  }
  if (typeof node === "object") {
    if (node.props && typeof node.props.title === "string") texts.push(node.props.title);
    for (const child of node.children ?? []) textsOf(child, texts);
  }
  return texts;
}

test("client registers the balance and cost entries and renders the intended labels", () => {
  const loaded = createClientTestContext();
  const react = createFakeReact([]);
  const exports = loaded.factory((id) => {
    if (id !== "react") throw new Error(`unexpected require: ${id}`);
    return react;
  });
  const registrations = [];
  const ctx = {
    effect() {},
    locale: { getSnapshot: () => ({ active: "zh-CN" }) },
    slots: {
      inject(_name, fn) {
        fn();
      },
      register(spec, component) {
        registrations.push({ spec, component });
        return () => {};
      },
    },
  };
  exports.apply(ctx);

  assert.deepEqual(
    registrations.map(({ spec }) => [spec.id, spec.order]),
    [
      ["balance", -10],
      ["session-cost", -9],
    ],
  );

  const balanceEntry = registrations.find(({ spec }) => spec.id === "balance");
  react.reset([
    {
      isAvailable: true,
      balanceInfos: [
        { currency: "CNY", totalBalance: "74.90", grantedBalance: "0.00", toppedUpBalance: "74.90" },
      ],
    },
    false,
  ]);
  const balanceTree = balanceEntry.component();
  assert.equal(balanceTree.type, "a");
  assert.equal(balanceTree.props.href, "https://platform.deepseek.com/usage");
  assert.equal(balanceTree.props.target, "_blank");
  assert.match(textsOf(balanceTree).join("\n"), /余额 ¥74\.90/);

  const costEntry = registrations.find(({ spec }) => spec.id === "session-cost");
  react.reset([
    {
      ok: true,
      sessionId: "session-test",
      rows: [
        {
          provider: "deepseek-official",
          model: "deepseek-flash",
          currency: "CNY",
          tokens: 181_630_891,
          cost: 7.85393864,
          peakTokens: 0,
          offpeakTokens: 181_630_891,
          peakCost: 0,
          offpeakCost: 7.85393864,
        },
      ],
      totals: [{ currency: "CNY", cost: 7.85393864 }],
      tokens: {
        inputTokens: 2_022_670,
        outputTokens: 562_589,
        cacheReadTokens: 179_045_632,
        cacheWriteTokens: 0,
        tokens: 181_630_891,
      },
      unpriced: [],
      unpricedTokens: 0,
    },
    false,
  ]);
  const costTree = costEntry.component({ sessionId: "session-test" });
  const costTexts = textsOf(costTree);
  assert.ok(costTexts.includes("本会话 ¥7.85"), "cost label should show cost only");
  assert.match(costTexts.join("\n"), /总 token: 181,630,891/);
  assert.match(costTexts.join("\n"), /deepseek-official\/deepseek-flash/);
});
