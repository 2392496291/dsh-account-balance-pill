/**
 * Host half of the balance + session-cost pills.
 *
 * Authenticated routes only; the browser never sees the API key:
 * - `/api/account-balance-pill.balance` reads the stored DeepSeek API-key
 *   balance and returns only sanitized balance rows.
 * - `/api/account-balance-pill.session-cost?session=<id>` folds the live
 *   session's own `assistant/message` usage events into an estimated cost.
 *
 * The session-cost fold is adapted from azkbzxf/dsh-account-balance-pill
 * (MIT). Unlike that plugin's loopback-only endpoint, these routes live under
 * the DSH connection's authenticated `/api` carrier.
 */

import { applyUsageDelta, computeCost, createCostState } from "./cost.js";

const API_KEY_REF = "DEEPSEEK_API_KEY";
const BALANCE_URL = "https://api.deepseek.com/user/balance";
const ROUTE = "/api/account-balance-pill.balance";
const SESSION_COST_ROUTE = "/api/account-balance-pill.session-cost";
const MAX_CACHED_SESSIONS = 64;

async function readBalance(ctx) {
  const credential = await ctx.credentials.resolve(API_KEY_REF);
  const apiKey = credential?.value;
  if (typeof apiKey !== "string" || apiKey.trim() === "") {
    return { ok: true, value: null };
  }

  try {
    const response = await fetch(BALANCE_URL, {
      method: "GET",
      headers: {
        accept: "application/json",
        authorization: `Bearer ${apiKey.trim()}`,
      },
    });
    if (!response.ok) {
      return {
        ok: false,
        error: {
          code: "balance/http",
          message: `DeepSeek balance request failed (HTTP ${response.status})`,
          details: { status: response.status },
        },
      };
    }
    const body = await response.json();
    const infos = Array.isArray(body?.balance_infos) ? body.balance_infos : [];
    return {
      ok: true,
      value: {
        isAvailable: body?.is_available === true,
        balanceInfos: infos
          .filter((row) => row && typeof row === "object")
          .map((row) => ({
            currency: typeof row.currency === "string" ? row.currency : "",
            totalBalance: String(row.total_balance ?? "0"),
            grantedBalance: String(row.granted_balance ?? "0"),
            toppedUpBalance: String(row.topped_up_balance ?? "0"),
          })),
      },
    };
  } catch (error) {
    return {
      ok: false,
      error: {
        code: "balance/network",
        message: error instanceof Error ? error.message : "DeepSeek balance request failed",
        details: {},
      },
    };
  }
}

/** Enumerate a live session's events from an offset. */
function liveSessionEvents(session, from) {
  if (Array.isArray(session.events)) {
    return { count: session.events.length, events: session.events.slice(from) };
  }
  const total = typeof session.seq === "number" ? session.seq : 0;
  if (typeof session.eventAt !== "function") return { count: 0, events: [] };
  const events = [];
  for (let seq = from; seq < total; seq += 1) {
    const event = session.eventAt(seq);
    if (event !== undefined) events.push(event);
  }
  return { count: total, events };
}

/** Drop the least-recently-used fold states once the cache is over its bound. */
function trimCache(costStates, keep) {
  if (costStates.size <= MAX_CACHED_SESSIONS) return;
  for (const id of costStates.keys()) {
    if (costStates.size <= MAX_CACHED_SESSIONS) break;
    if (id === keep) continue;
    costStates.delete(id);
  }
}

/** Fold the events added since the last read for one live session. */
function foldSessionCost(sessions, sessionId, costStates) {
  if (sessions === undefined || sessions === null || typeof sessions.list !== "function") return null;
  let session = null;
  for (const candidate of sessions.list()) {
    if (candidate.id === sessionId) {
      session = candidate;
      break;
    }
  }
  if (session === null) return null;

  let state = costStates.get(sessionId);
  if (state === undefined) state = createCostState();
  costStates.delete(sessionId);
  costStates.set(sessionId, state);

  const { count, events } = liveSessionEvents(session, state.consumed);
  if (state.consumed > count) {
    state = createCostState();
    costStates.set(sessionId, state);
    applyUsageDelta(state, liveSessionEvents(session, 0).events);
    state.consumed = count;
  } else if (state.consumed < count) {
    applyUsageDelta(state, events);
    state.consumed = count;
  }
  trimCache(costStates, sessionId);

  return { ...computeCost(state), events: count };
}

/** Services used by the host-side routes. */
const inject = ["connection", "credentials"];

/** Register the authenticated balance and session-cost routes. */
function apply(ctx) {
  const costStates = new Map();
  ctx.effect(() => () => costStates.clear(), "account-balance-pill: session cost cache");
  if (typeof ctx.on === "function") {
    ctx.on("session/disposed", (session) => {
      if (session !== null && session !== undefined && typeof session.id === "string") {
        costStates.delete(session.id);
      }
    });
  }

  ctx.connection.fetch.register({
    path: ROUTE,
    methods: ["GET"],
    requestBody: "buffered",
    fetch: async () => {
      const result = await readBalance(ctx);
      return Response.json(result, {
        status: result.ok ? 200 : 502,
        headers: { "cache-control": "no-store" },
      });
    },
  });

  ctx.connection.fetch.register({
    path: SESSION_COST_ROUTE,
    methods: ["GET"],
    requestBody: "buffered",
    fetch: async (request) => {
      try {
        const url = new URL(request.url, "http://127.0.0.1");
        const sessionId = url.searchParams.get("session");
        if (sessionId === null || sessionId === "") {
          return Response.json(
            { ok: false, error: "missing-session", message: "?session=<id> is required" },
            { status: 400, headers: { "cache-control": "no-store" } },
          );
        }
        const report = foldSessionCost(ctx.get("sessions"), sessionId, costStates);
        if (report === null) {
          return Response.json(
            { ok: false, error: "unknown-session", message: `session "${sessionId}" is not live` },
            { status: 404, headers: { "cache-control": "no-store" } },
          );
        }
        return Response.json(
          { ok: true, sessionId, estimated: true, updatedAt: Date.now(), ...report },
          { status: 200, headers: { "cache-control": "no-store" } },
        );
      } catch (error) {
        ctx.logger?.warn?.(`account-balance-pill: session cost failed: ${String(error)}`);
        return Response.json(
          { ok: false, error: "internal", message: error instanceof Error ? error.message : String(error) },
          { status: 500, headers: { "cache-control": "no-store" } },
        );
      }
    },
  });
}

export { apply, inject };
