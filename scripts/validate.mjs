import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));

assert.equal(pkg.name, "dsh-account-balance-pill");
assert.equal(pkg.type, "module");
assert.equal(pkg.license, "MIT");
assert.equal(pkg.dsh?.bundle?.patch, "./cordis.patch.yml");
assert.equal(pkg.dsh?.client?.platform, "web");
assert.ok(Array.isArray(pkg.dsh?.client?.inject));
assert.equal(pkg.exports?.["."], "./lib/index.js");
assert.equal(pkg.exports?.["./client"], "./lib/client.js");

const requiredFiles = [
  "lib/index.js",
  "lib/client.js",
  "lib/cost.js",
  "lib/pricing-catalog.js",
  "cordis.patch.yml",
  "LICENSE",
  "THIRD_PARTY_NOTICES.md",
];
for (const relative of requiredFiles) {
  assert.ok(fs.existsSync(path.join(root, relative)), `missing ${relative}`);
  assert.ok(pkg.files.includes(relative), `${relative} must be listed in package.json files`);
}

const patch = fs.readFileSync(path.join(root, "cordis.patch.yml"), "utf8");
assert.match(patch, /insert:/);
assert.match(patch, /name:\s*dsh-account-balance-pill/);

const host = fs.readFileSync(path.join(root, "lib/index.js"), "utf8");
assert.match(host, /const inject = \["connection", "credentials"\]/);
assert.match(host, /\/api\/account-balance-pill\.balance/);
assert.match(host, /\/api\/account-balance-pill\.session-cost/);
assert.doesNotMatch(host, /connection\.rpc/);
assert.doesNotMatch(host, /webServer/);

const client = fs.readFileSync(path.join(root, "lib/client.js"), "utf8");
assert.match(client, /id: "dsh-account-balance-pill"/);
assert.match(client, /conversation\.composer\.dock/);
assert.match(client, /"data-composer-stat": "balance"/);
assert.match(client, /"data-composer-stat": "session-cost"/);
assert.match(client, /https:\/\/platform\.deepseek\.com\/usage/);
assert.match(client, /flexShrink: 0/);

const docs = ["README.md", "README.zh.md", "docs/cost-accounting.md", "docs/verification.md", "example_img/bottom-bar.png"];
for (const relative of docs) {
  assert.ok(fs.existsSync(path.join(root, relative)), `missing repository document ${relative}`);
}

console.log(`repository layout OK (${pkg.name} ${pkg.version})`);
