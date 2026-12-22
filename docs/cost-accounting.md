# Cost accounting

The session pill is an **estimate**, computed from the session's own durable usage samples and the list prices this repository ships. It is not an invoice.

## What is counted

- Only `assistant/message` events that carry `data.usage` and a `data.message.source` with both `provider` and `model` are used.
- The source is folded per provider/model route, so a session that switches models is priced leg by leg.
- A repeat for the same `(turn, step)` replaces the previous sample rather than adding to it.
- Buckets are `inputTokens`, `outputTokens`, `cacheReadTokens`, `cacheWriteTokens`.
- **Total tokens** are all four buckets summed. Unpriced routes still contribute their tokens to this total; they simply contribute no money.

The host keeps one incremental fold state per live session and reads only new events after the last offset. States are capped at 64 entries (least-recently-used eviction) and cleared when DSH reports `session/disposed`. A fresh process rebuilds state from the session log.

## DeepSeek routes

The shipped DeepSeek routes are `deepseek-official` and `deepseek-account`; both are priced in CNY. Rates below are CNY per 1M tokens, off-peak / peak.

| Model key | Input | Cache read | Cache write | Output |
|---|---:|---:|---:|---:|
| `deepseek-flash` (V4.1-Flash) | 1 / 2 | 0.02 / 0.04 | 1 / 2 | 4 / 8 |
| `deepseek-v4-pro` | 4.5 / 9 | 0.15 / 0.3 | 4.5 / 9 | 13.5 / 27 |

The retired ids `deepseek-v4-flash`, `deepseek-v4-flash-vision-exp`, `deepseek-v41-flash`, `deepseek-chat`, and `deepseek-reasoner` are accepted by the API and currently resolve to the V4.1-Flash rates above. Cache writes have no separate DeepSeek rate and inherit the cache-miss input rate.

**Peak windows** are Beijing time (UTC+8), Monday–Friday, 09:00–12:00 and 14:00–18:00. Everything else is off-peak. After 2026-08-23, Saturdays and Sundays are off-peak all day. The implementation does not contain a statutory-holiday calendar; it uses the weekday/time rule only.

The fold retains the rate eras in force at each event's timestamp:

- Before 2026-08-17 (Beijing), flat legacy rates applied.
- 2026-08-17 through 2026-09-09, the V4 peak/off-peak rates applied.
- From 2026-09-10, the V4.1-Flash table above applies.

This keeps a long session spanning a price change attributable to the correct era. The authoritative tables and cutover constants are in [`lib/cost.js`](../lib/cost.js).

## Third-party shipped providers

[`lib/pricing-catalog.js`](../lib/pricing-catalog.js) is a generated snapshot of the built-in third-party provider rates from the `@earendil-works/pi-ai` catalog shipped with DSH. Rates are USD per 1M tokens as `[input, output, cacheRead, cacheWrite]`; the fold prices each provider at the catalog rates for its route. There is no live exchange-rate conversion: a CNY total and a USD total are reported separately.

Regenerate the snapshot after a DSH upgrade; the script reads the running DSH installation's own pi-ai data and does not fetch prices from the network:

```sh
ELECTRON_RUN_AS_NODE=1 "<dsh>" scripts/gen-catalog.mjs "$DSH_INSTALL_DIR"
```

## Custom routes

A provider or model that is not in the shipped tables is **unpriced**, not priced at zero:

- Its tokens count in the total.
- No money is shown for it.
- The tooltip reports how many custom routes were skipped and how many tokens are excluded from cost.

This is deliberate: an unknown custom endpoint has no list price the plugin can verify.

## Example

A single session with three samples (off-peak `deepseek-flash` 1,000,000 input + 1,000,000 cache-read + 100,000 output; peak `deepseek-flash` 500,000 input + 50,000 output; and 250 tokens from a custom route):

- Tokens: 2,650,250
- Estimated cost: **CNY 2.82**
- Unpriced: 250 tokens (`strata-windows/qwen4-35b-a3b-compact`)

This is the scenario used in `test/plugin.test.mjs`.

## Known limits

- List prices are a snapshot; provider discounts, free tiers, rounding policy, taxes, and real invoice adjustments are not applied.
- The fold relies on the usage/source shape of `assistant/message`; if a future DSH release changes that event schema, the report can become empty or undercount until adapted.
- The UI label rounds to a compact display. The native tooltip shows the full token count, token breakdown, model rows, and peak/off-peak amounts.
- The balance pill is separate: it reads the DeepSeek **API-key** balance via `DEEPSEEK_API_KEY`, not the OAuth account balance of other plugins. A session cost is not deducted from the displayed balance by this plugin.
