"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {createHash} = require("node:crypto");
const vm = require("node:vm");
const build = require("./build.cjs");
const T = require("./src/table.cjs");
const D = require("./src/document.cjs");
const read = name => fs.readFileSync(path.join(__dirname, name), "utf8").replaceAll("\r\n", "\n");
const html = read("index.html");
const sha = raw => createHash("sha256").update(raw).digest("base64");

test("the checked-in offline page is a reproducible build and has a single executable script", () => {
  assert.equal(build(), html);
  assert.doesNotMatch(html, /@@[A-Z_]+@@/);
  assert.equal((html.match(/<script\b/gi) || []).length, 1);
  assert.equal((html.match(/<style\b/gi) || []).length, 1);
  const script = html.match(/<script>([\s\S]+)<\/script>/)[1];
  const style = html.match(/<style>([\s\S]+)<\/style>/)[1];
  assert.ok(html.includes("script-src 'sha256-" + sha(script) + "'"));
  assert.ok(html.includes("style-src 'sha256-" + sha(style) + "'"));
  assert.ok(html.includes("default-src 'none'") && html.includes("connect-src 'none'"));
  assert.ok(script.includes(read("src/document.cjs")) && script.includes(read("src/table.cjs")));
  assert.ok(script.includes(read("LICENSE")));
  assert.doesNotThrow(() => new vm.Script(script));
});

test("the demo exposes no private columns, source notes or draft titles in the published table", () => {
  const result = T.publish(read("examples/after.csv"), read("examples/public.json"));
  assert.equal(result.md, read("examples/public-table.md"));
  assert.deepEqual(result.records, [0, 3, 5, 2]);
  assert.doesNotMatch(result.md, /Comets|Q&A|owner|staff note|headsets|approval|desk A|Blackout|Room confirmed/i);
  assert.deepEqual(result.rows[2], ["10:15", "A | B lab", "5"]);
});

test("the public example and downloads agree about all four cases", async () => {
  const rules = T.readRules(read("examples/public.json"));
  const next = T.publish(read("examples/after.csv"), rules);
  const prev = T.publish(read("examples/private-change.csv"), rules);
  const old = read("examples/schedule.md");
  const change = await D.review(old, rules.id, next);
  assert.deepEqual(change.positions, [[2, 2]]);
  assert.equal(change.text, read("examples/published.md"));
  assert.equal((await D.review(old, rules.id, prev)).state, "current");
  assert.equal((await D.review(read("examples/manual.md"), rules.id, next)).state, "conflict");
  assert.throws(() => T.publish(read("examples/after.csv").replace(",Seats,", ",Capacity,"), rules), {code: "missing"});
});

test("parser and published columns bind to headers, even when source columns move", () => {
  const rule = T.readRules(read("examples/public.json"));
  const before = T.publish(read("examples/before.csv"), rule);
  const update = T.publish(read("examples/private-change.csv"), rule);
  assert.deepEqual(update.md, before.md);
  assert.deepEqual(T.indexes(["Time", "Seats", "Status", "Hidden", "Workshop"], rule),
    {columns: [0, 4, 1], key: 0, filter: 2});
  for (const header of [
    ["Time", "Seats", "Status", "seats", "Workshop"],
    ["Time", "Seats", "Status", "Ｓｅａｔｓ", "Workshop"],
    ["Time", "Seats", "Status", "", "Workshop"],
    ["Time", "Seats", "Status", "Staff note ", "Workshop"]
  ]) assert.throws(() => T.indexes(header, rule), {code: "headers"});
});
