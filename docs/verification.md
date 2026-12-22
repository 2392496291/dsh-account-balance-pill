# Verification

## Automated checks

`npm test` runs with Node 24 and has no install-time or test-time third-party dependencies:

1. `test/plugin.test.mjs`
   - Folds synthetic off-peak, peak, and custom-provider `assistant/message` samples; asserts token buckets, CNY cost, unpriced tokens, and peak/off-peak row amounts.
   - Registers the host routes with a mocked Cordis context and a fake live session; asserts the cost route payload, 400 for a missing session, and 404 for an unknown session. It does not call the DeepSeek API.
   - Loads `lib/client.js` in a VM with a minimal fake React; asserts both composer-dock registrations, the balance link target, the balance label, the cost-only label, and token details in the tooltip.
2. `scripts/validate.mjs`
   - Checks package/manifest/export wiring, required runtime files, bundle patch, route paths, and repository docs.

The GitHub Actions workflow runs the same command on ubuntu-latest with Node 24.

## What was checked in a real DSH install

Environment used during development:

- DSH Desktop 0.13.2 (macOS arm64), host runtime `0.2.2-alpha.2`, Node 24.21 host runtime.
- The plugin was installed as a profile generation and DSH was fully restarted.
- The real bottom bar showed the API-key balance pill and the session cost pill with the existing turn/token/context stats. `example_img/bottom-bar.png` is a crop of that live bar; the amounts change with the account and session.
- Hovering the session cost pill displays the native tooltip with the total token count, input/cache/output breakdown, provider/model rows, peak/off-peak amounts, the no-custom-model note, and the update time. The label itself intentionally shows cost only; existing DSH token statistics remain the at-a-glance token readout.
- Clicking the balance pill opens `https://platform.deepseek.com/usage` through the desktop host's external-link handler.
- The authenticated host routes were exercised against an isolated DSH web host: the balance route returned sanitized rows, and the session-cost route returned `404 unknown-session` for a non-live id while booting without plugin activation errors.

The isolated host and live plugin checks are manual integration checks, not part of CI. CI cannot test the balance route because it needs a real `DEEPSEEK_API_KEY` and must not contact the DeepSeek API from the repository pipeline.

## Reproduce

```sh
npm test
```

To exercise the real bar:

1. Install this repository into a DSH profile (see the README).
2. Fully restart DSH so the installed generation loads.
3. Open a conversation and let at least one assistant reply complete.
4. Check the two pills, the cost tooltip, and the balance click.

No session contents, API keys, or credentials are included in this repository or its test fixtures.
