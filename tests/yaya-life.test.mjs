// Verifies YAYA Life pure logic & security invariants. Run: node --experimental-strip-types tests/yaya-life.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const mod = await import("../lib/yaya-life.ts");

let bad = 0;
const test = (name, fn) => {
  try { fn(); console.log(`ok   ${name}`); }
  catch (e) { bad++; console.log(`FAIL ${name}: ${e.message}`); }
};

test("feature flag defaults to enabled and honors false kill switch", () => {
  delete process.env.YAYA_LIFE_ENABLED;
  delete process.env.NEXT_PUBLIC_YAYA_LIFE_ENABLED;
  assert.equal(mod.isYayaLifeEnabled(), true);
  assert.equal(mod.isYayaLifeModuleEnabled("opportunities"), true);
  process.env.YAYA_LIFE_ENABLED = "false";
  assert.equal(mod.isYayaLifeEnabled(), false);
  assert.equal(mod.isYayaLifeModuleEnabled("opportunities"), false);
  delete process.env.YAYA_LIFE_ENABLED;
  process.env.NEXT_PUBLIC_YAYA_LIFE_ENABLED = "false";
  assert.equal(mod.isYayaLifeEnabled(), false);
  delete process.env.NEXT_PUBLIC_YAYA_LIFE_ENABLED;
});

test("per-module kill switch disables only that module", () => {
  delete process.env.YAYA_LIFE_ENABLED;
  delete process.env.NEXT_PUBLIC_YAYA_LIFE_ENABLED;
  delete process.env.YAYA_LIFE_MODULE_ENTERPRISE;
  assert.equal(mod.isYayaLifeModuleEnabled("opportunities"), true);
  process.env.YAYA_LIFE_MODULE_ENTERPRISE = "false";
  assert.equal(mod.isYayaLifeModuleEnabled("enterprise"), false);
  delete process.env.YAYA_LIFE_MODULE_ENTERPRISE;
});

test("safeNextPath prevents open redirects", () => {
  assert.equal(mod.safeNextPath("/yaya-life/profile"), "/yaya-life/profile");
  assert.equal(mod.safeNextPath("https://evil.test"), null);
  assert.equal(mod.safeNextPath("//evil.test"), null);
  assert.equal(mod.safeNextPath("/\\evil.test"), null);
  assert.equal(mod.safeNextPath("/ok\r\nSet-Cookie:x"), null);
  assert.equal(mod.safeNextPath(null), null);
});

test("safeUrl allows http(s)/relative and blocks javascript:/data:", () => {
  assert.equal(mod.safeUrl("https://example.com/path"), "https://example.com/path");
  assert.equal(mod.safeUrl("/yaya-life"), "/yaya-life");
  assert.equal(mod.safeUrl("javascript:alert(1)"), "");
  assert.equal(mod.safeUrl("data:text/html,hi"), "");
  assert.equal(mod.safeUrl("//evil.test"), "");
});

test("escapeRegex neutralises regex metacharacters", () => {
  assert.equal(mod.escapeRegex("a.b*(c)?+[d]"), "a\\.b\\*\\(c\\)\\?\\+\\[d\\]");
});

test("cleanTags trims, dedupes case-insensitively, and bounds size", () => {
  assert.deepEqual(mod.cleanTags([" React ", "react", "Design", ""], 2), ["React", "Design"]);
});

test("parsePagination enforces bounds", () => {
  assert.deepEqual(mod.parsePagination(new URLSearchParams("page=2&limit=999")), { page: 2, limit: 60, skip: 60 });
  assert.deepEqual(mod.parsePagination(new URLSearchParams("page=-1&limit=0")), { page: 1, limit: 24, skip: 0 });
});

test("computeProfileCompletion scores 0 to 100", () => {
  assert.equal(mod.computeProfileCompletion(null).percent, 0);
  const full = mod.computeProfileCompletion({
    headline: "Dev", bio: "Hi", location: "PH", skills: ["TS"], interests: ["Tech"], industry: "Software", linkedinUrl: "https://linkedin.com/in/x",
  });
  assert.equal(full.percent, 100);
  assert.equal(full.missing.length, 0);
});

test("Enterprise schemas never import church finance schemas", () => {
  const src = readFileSync(join(root, "lib/yaya-life-schemas.ts"), "utf8");
  assert.ok(!src.includes("remittanceSchema") && !src.includes("paymentTransactionSchema"));
  assert.ok(src.includes("amountKobo"));
  assert.ok(src.includes("Number.isInteger"));
});

test("service worker never caches /yaya-life", () => {
  const sw = readFileSync(join(root, "public/sw.js"), "utf8");
  assert.ok(sw.includes('"/yaya-life"'));
});

process.exit(bad ? 1 : 0);
