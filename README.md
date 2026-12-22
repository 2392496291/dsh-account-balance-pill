# dsh-account-balance-pill

<p align="center">
  <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-4d6bfe">
  <img alt="Tested with DSH 0.2.2-alpha.2" src="https://img.shields.io/badge/DSH-tested%20with%200.2.2--alpha.2-4d6bfe">
  <img alt="Install from GitHub" src="https://img.shields.io/badge/install-GitHub-181717?logo=github">
  <br /><br />
  <a href="https://github.com/2392496291/dsh-account-balance-pill"><img src="https://img.shields.io/github/stars/2392496291/dsh-account-balance-pill?style=social" alt="GitHub stars"></a>
</p>

English | [中文](README.zh.md)

A **DeepSeek Harness** plugin that puts the **DeepSeek API-key balance** and the **current session's estimated cost** in the composer statistics bar. The balance is clickable and opens the DeepSeek platform usage page. Tested with DSH `0.2.2-alpha.2` (DSH Desktop `0.13.2`).

---

## Screenshot

<p align="center">
  <img src="example_img/bottom-bar.png" width="1000" alt="DSH composer statistics bar with API-key balance, session cost, turn/token statistics, and context usage">
</p>

<p align="center"><em>Live DSH composer bar: <b>余额</b> (API-key balance, clickable) and <b>本会话</b> (this session's estimated cost) sit to the left of the host's own turn, token, and context statistics.</em></p>

## Features

### Balance

- **DeepSeek API-key balance** read from `https://api.deepseek.com/user/balance`, using the credential named `DEEPSEEK_API_KEY`.
- **Click to open usage** — the balance pill is an external link to `https://platform.deepseek.com/usage`; DSH hands it to the default browser.
- The hover tooltip shows the topped-up / granted breakdown and refresh state.
- Refreshes every 10 seconds while visible, on window focus, and when the tab becomes visible. The last good value stays on screen if a request fails.
- Hides when there is no API key or no available balance row.

### Session cost

- **Current-session estimate** folded from that session's own `assistant/message` usage events; no other session or conversation is read.
- The pill shows the **cost only** — for example `本会话 ¥7.85`. Total token count and the full breakdown are in the hover tooltip, while the host's existing token statistic stays the at-a-glance token readout.
- Tooltip detail includes: total tokens, uncached input, cache read, cache write (when present), output, per-route rows, peak/off-peak token and money amounts, skipped custom routes, and the update time.
- **DeepSeek peak/off-peak accounting**: Beijing weekday peak windows and historical rate eras are preserved per event timestamp. See [Cost accounting](docs/cost-accounting.md).
- **Custom models are not guessed**: built-in routes are priced from the shipped tables; custom providers/models still contribute tokens to the total but are skipped for money. The tooltip says so.
- Refreshes every 10 seconds and on focus/visibility; the session-change and disposal lifecycle is cleaned up by the host half.

### Presentation

- Two entries in `conversation.composer.dock`, ordered before the host statistics: `balance` at `-10`, `session-cost` at `-9`.
- The plugin owns no settings page and writes no persistent configuration.
- The two pills keep their full labels when the composer gets narrow; the host's own statistics absorb the shrink.
- No telemetry, no shell commands, no native modules, no install scripts.

## Installation

This repository is not published to npm. Install the prebuilt plugin directly from GitHub:

```sh
dsh plugin --profile web add github:2392496291/dsh-account-balance-pill
```

Or from a local clone (useful while developing):

```sh
git clone https://github.com/2392496291/dsh-account-balance-pill.git
cd dsh-account-balance-pill
dsh plugin --profile web add .
```

Then start or restart the host:

```sh
dsh web
```

> **A full restart is required after installing or updating the plugin.** DSH loads the profile generation at startup; editing this directory or replacing a generation while the host is running does not refresh the client bundle in the current process. In DSH Desktop, quit completely and reopen.

For the balance pill, configure the credential reference `DEEPSEEK_API_KEY` in DSH (the same key used by the DeepSeek API provider). The cost pill does not need a key, but it prices only built-in routes.

The plugin has no build step: the files in `lib/` are both the source and the artifacts installed by DSH.

## Usage

- **Balance:** hover for the topped-up / granted split; click to open the DeepSeek API usage page.
- **Session cost:** hover for total tokens, input/cache/output breakdown, model rows, peak/off-peak amounts, skipped custom models, and the update time.
- **Tokens at a glance:** the host's existing `... tok` statistic directly to the right remains the token readout. The plugin's cost pill is intentionally cost-only.
- **Custom Qwen / local or profile-added models:** they count toward the reported token total but are not assigned a made-up price.

## Compatibility

- **Verified:** DSH `0.2.2-alpha.2`, DSH Desktop `0.13.2` on macOS arm64 (host runtime Node `24.21`).
- The client uses the `conversation.composer.dock` slot with the session-scoped `sessionId` prop; the host uses `ctx.connection.fetch.register` and `ctx.get("sessions")`.
- Other DSH releases are **unverified**. If a future release changes the composer slot props, the session event shape, or the authenticated route carrier, the plugin may need a small adaptation.
- A full DSH restart is required after installing or updating.

## Permissions, side effects & boundaries

- **Network:** the host makes exactly one outbound request — `GET https://api.deepseek.com/user/balance` — while the balance pill is mounted, at most every 10 seconds (plus focus/visibility refreshes). No other requests, no model calls, no telemetry.
- **Credentials:** the API key is read by the host with `ctx.credentials.resolve("DEEPSEEK_API_KEY")` and sent only to `api.deepseek.com` as a bearer token. It is never returned to the browser, stored by this plugin, or logged.
- **HTTP surface:** two GET routes under the authenticated DSH connection carrier:
  - `/api/account-balance-pill.balance` — sanitized balance rows (or an error).
  - `/api/account-balance-pill.session-cost?session=<id>` — the cost report for the currently live session.
  - No additional listening ports; no loopback-only unauthenticated endpoint.
- **Session data:** the host reads in-memory events for the current live session through the DSH sessions service. No other session logs are enumerated, no session contents are persisted.
- **Filesystem:** no plugin data directory, no configuration writes. Cost fold state is in memory (LRU-capped at 64 live sessions) and cleared on session disposal.
- **Shell / native:** none. No `child_process`, native modules, or downloaded binaries.
- **External link:** clicking the balance calls the desktop host's normal external-link path to open the DeepSeek platform page in the default browser.
- **No install lifecycle scripts** and no build step are required.

## Testing

```sh
npm test
```

This runs the cost-fold, host-route, and client-render tests plus `scripts/validate.mjs` (Node 24, no dependencies). The tests use synthetic events and a mocked Cordis context; they never contact the DeepSeek API. The GitHub Actions workflow runs the same command on `ubuntu-latest`.

The real-host checks are recorded in [docs/verification.md](docs/verification.md). The live checks are intentionally manual: CI cannot exercise a real `DEEPSEEK_API_KEY` or a real DSH session.

## Known limitations

- **Estimate, not a bill.** The value is computed from list prices and local usage samples; discounts, free tiers, billing rounding, taxes, and invoice adjustments are not modeled.
- **Pricing snapshot.** DeepSeek's rates are encoded in [`lib/cost.js`](lib/cost.js) with historical cutovers; the third-party catalog is a generated snapshot of the pi-ai data shipped with DSH. A provider price change requires updating the tables.
- **No statutory-holiday calendar.** Peak/off-peak follows the Beijing weekday/time rule and the weekend cutover in `lib/cost.js`.
- **API-key balance only.** This is not the OAuth account-login balance used by some other plugins. The displayed balance is the key's balance; the session estimate is not deducted from it by this plugin.
- **Current session only.** Cost is shown only for the live session selected in the composer; closed sessions are not scanned for the pill.
- **No npm package.** The package name is shared with unrelated account-balance plugins on npm; this repository is the install channel and the existing local working name is kept. See [Credits & naming](#credits--naming).

## Changelog

### 0.3.1

- Session cost pill switched to the **cost-only label**; total token count, buckets, and model rows remain in the native tooltip, while DSH's own token statistic stays visible.
- Added repository docs/tests/CI layout and README/Chinese README.
- Balance and cost pills no longer shrink away in a narrow composer.

### 0.3.0

- Added current-session token accounting and estimated cost: host route, incremental fold cache, pricing catalog, and tooltip.
- Added session-scoped client slot for the cost pill.
- Balance remains clickable; cost is an estimate for built-in routes.

### 0.2.3

- Balance pill is now an external link to the DeepSeek platform usage page.

### 0.2.0

- Switched the balance source to the DeepSeek **API-key** balance endpoint and authenticated host-side fetch routes.

## License

[MIT](LICENSE).

The session-cost fold and generated third-party pricing snapshot are adapted from [azkbzxf/dsh-account-balance-pill](https://github.com/azkbzxf/dsh-account-balance-pill) under its MIT license; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). The repository presentation is inspired by the structure of [Tkingxiao/dsh-any-background](https://github.com/Tkingxiao/dsh-any-background).

## Credits & naming

This is an independent plugin. It is **not** the npm package or GitHub repository of the same name by cheny5100 or azkbzxf. The balance half here uses the DeepSeek API-key credential and the click-through to the API platform; the cost fold is adapted from azkbzxf's MIT implementation with attribution and changes (token totals include unpriced routes; authenticated `/api` routes).

Because other npm packages use `dsh-account-balance-pill`, this project is **not published to npm**. If it is later published, the package and repository should be renamed first.
