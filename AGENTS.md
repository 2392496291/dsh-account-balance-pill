# Repository guide

This repository is the **DSH API-key balance + session cost** plugin. It is a no-build DSH Profile Bundle: the files in `lib/` are the source and the artifacts the host loads. There is no `src/` or bundler step.

## Runtime map

- `lib/index.js` — host half. Registers two authenticated GET routes via `ctx.connection.fetch.register`:
  - `/api/account-balance-pill.balance` reads `DEEPSEEK_API_KEY` with `ctx.credentials.resolve` and calls `https://api.deepseek.com/user/balance`; the browser never receives the key.
  - `/api/account-balance-pill.session-cost?session=<id>` folds live session events with `lib/cost.js`.
  - `inject = ["connection", "credentials"]`. Do not reintroduce `ctx.connection.rpc.handle` or add a `webServer` dependency; the earlier RPC design failed during plugin activation.
- `lib/client.js` — lazy-CJS browser half. Registers two `conversation.composer.dock` entries:
  - `balance` order `-10`: clickable link to `https://platform.deepseek.com/usage`.
  - `session-cost` order `-9`: cost-only label (for example `本会话 ¥7.85`). Total tokens and the breakdown stay in the native hover tooltip. Standard session props include `sessionId`.
- `lib/cost.js` — pure cost fold. Usage comes from `assistant/message` events (`data.usage`, `data.message.source`); samples replace by `(turn, step)`. Token totals include unpriced custom-model tokens; cost totals only include priced routes.
- `lib/pricing-catalog.js` — generated price snapshot for shipped third-party providers. DeepSeek rates live in `lib/cost.js`.
- `cordis.patch.yml` — bundle insert layer.

## Verification

Run `npm test` (Node 24, no dependencies). It runs cost, host-route, client-render tests and `scripts/validate.mjs`. The tests use synthetic events and mocked Cordis context; they never call the DeepSeek API.

For runtime changes: install the plugin from this directory with the plugin manager, then fully restart DSH. The installed profile generation is a copy, so editing this directory alone does not update a running host. Check the real bar with an active session; verify the balance click and the session cost tooltip.

## Contract notes

- Label: cost only when a priced total exists; fall back to `本会话 <tokens> tok` when only custom models are present.
- Never expose the API key, session contents, or other credentials in a route response. The balance route returns sanitized rows only.
- Cost is an estimate from list prices, not a bill. Do not label it as exact spend.
- `DEEPSEEK_API_KEY` is optional for the cost pill; with no key the balance pill hides and cost still works for priced models.
- The repo currently uses the working name `dsh-account-balance-pill`; npm has unrelated packages with this name. Do not publish to npm without resolving the name.
