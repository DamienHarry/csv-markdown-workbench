"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {spawnSync} = require("node:child_process");
const T = require("./src/table.cjs");
const D = require("./src/document.cjs");
const cli = require("./table.cjs");
const read = file => fs.readFileSync(path.join(__dirname, "examples", file), "utf8");
const rules = T.readRules(read("public.json"));
const old = read("schedule.md"), now = read("published.md");
const source = read("after.csv");
const output = T.publish(source, rules);
const is = code => error => error instanceof T.TableError && error.code === code;
const review = (raw, data = output) => D.review(raw, rules.id, data);

function temporary(t) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "csv-markdown-"));
  t.after(() => fs.rmSync(cwd, {recursive: true, force: true}));
  return cwd;
}
function run(args, cwd = __dirname) {
  const result = spawnSync(process.execPath, [path.join(__dirname, "table.cjs"), ...args],
    {encoding: "utf8", timeout: 15000, cwd});
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  return result;
}

test("select by name in publication order, filter exact status and sort by a visible key", () => {
  assert.equal(output.md, read("public-table.md"));
  assert.deepEqual(output.columns, [3, 2, 1]);
  assert.deepEqual(output.records, [0, 3, 5, 2]);
  assert.deepEqual(output.counts, {format: "csv-table-check/1", inputRows: 5, publishedRows: 3,
    inputColumns: 6, publishedColumns: 3, tableBytes: 136});
  assert.doesNotMatch(output.md, /Owner|Staff note|Status|Draft|Hold|Comets|Q&A|Ari|Jin|headsets|approval/);
  assert.match(output.md, /10:15 \| A &#124; B lab \| 5/);
  assert.deepEqual(output.markers, [":---", ":---", "---:"]);
});

test("different input order, added internal fields and hidden changes can leave the result identical", async () => {
  const a = T.publish(read("before.csv"), rules);
  const b = T.publish(read("private-change.csv"), rules);
  assert.equal(a.md, b.md);
  assert.equal((await review(old, b)).state, "current");
  assert.equal((await review(old, b)).text, old);
  const extra = source.replace("Ari,18,Comets", "Ari,18,NEVER_PUBLISH").replace("Room confirmed", "PRIVATE_NOTE");
  assert.equal(T.publish(extra, rules).md, output.md);
});

test("quoted empty strings, final empty cells, text IDs and exact matches", () => {
  assert.deepEqual(T.readTable('x,y\n"",""\n"first",'), [["x", "y"], ["", ""], ["first", ""]]);
  assert.deepEqual(T.readTable("x\na\n\n"), [["x"], ["a"], [""]]);
  assert.deepEqual(T.readTable('x\n"one ""two""\r\nthree"\r\n'), [["x"], ['one "two"\nthree']]);
  assert.throws(() => T.readTable('x,y\n"a\nb",2\nend'), e => is("width")(e) && e.record === 3);
  const raw = "Name,Keep\n002,yes\n001,yes \n10,YES\n01,yes\n2,yes";
  const rule = {...rules, columns: ["Name"], filter: {column: "Keep", equals: "yes"}, key: "Name"};
  assert.deepEqual(T.publish(raw, rule).rows.flat(), ["Name", "002", "01", "2"]);
  assert.deepEqual(T.publish(raw, {...rule, key: null}).rows.flat(), ["Name", "002", "01", "2"]);
  assert.deepEqual(T.publish(raw, {...rule, filter: null}).rows.flat(), ["Name", "001", "002", "01", "10", "2"]);
});

test("rules never redirect a removed or ambiguous column by position", () => {
  for (const col of ["Seats", "Time", "Status"]) {
    assert.throws(() => T.publish(source.replace(col, "NewName"), rules), is("missing"));
  }
  for (const bad of ["Seats", "SEATS", "Ｓｅａｔｓ", "", " Staff", "  ", '"staff\nnote"']) {
    assert.throws(() => T.publish(source.replace("Owner", bad), rules), is("headers"));
  }
  assert.throws(() => T.publish(source.replaceAll("Public", "public"), rules), is("noRows"));
  assert.throws(() => T.publish(source.replace("09:30", "10:15"), rules), is("keys"));
  assert.throws(() => T.publish(source.replace("09:30", ""), rules), is("keys"));
  assert.equal(T.publish(source.replace("13:00", "10:15"), rules).md, output.md);
});

test("arbitrary property names stay data and rule strings may contain colons and escaped quotes", () => {
  const r = {...rules, id: "tasks", key: "constructor", columns: ["__proto__", "constructor"],
    filter: {column: "toString", equals: 'ok:"yes"'}};
  const csv = 'constructor,__proto__,toString\n024,hello,"ok:""yes"""\n1,PRIVATE,No';
  assert.deepEqual(T.publish(csv, "\uFEFF" + JSON.stringify(r)).rows, [r.columns, ["hello", "024"]]);
  assert.equal({}.hello, undefined);
});

test("reject unknown or duplicate JSON keys, hidden sort fields, blank filters and malformed settings", () => {
  const change = obj => T.readRules(JSON.stringify({...rules, ...obj}));
  for (const obj of [
    {format: "v2"}, {future: false}, {align: "right"}, {delimiter: "__proto__"}, {column: "Seats"},
    {columns: []}, {columns: ["Time", "Time"]}, {columns: ["Time", " A"]}, {key: "Staff note"},
    {key: false}, {filter: {column: "Time", equals: ""}}, {filter: {column: "Time", equals: "   "}},
    {filter: {...rules.filter, extra: false}}, {filter: "Public"}
  ]) assert.throws(() => change(obj), is("rule"));
  for (const id of ["", "a b", "a--b", "$", "#name", "x".repeat(49), "my\nid", "0", null]) {
    assert.throws(() => change({id}), is("id"));
  }
  for (const text of [
    "[]", "{broken",
    read("public.json").replace('"columns":', '"co\\u006cumns":["Owner"],"columns":'),
    read("public.json").replace('"equals":', '"equals":"Hold","equals":')
  ]) assert.throws(() => T.readRules(text), is("rule"));
  assert.throws(() => T.readRules(" ".repeat(T.limits.rules + 1)), is("ruleSize"));
});

test("escape auto-linked addresses, table separators and markup, keeping literal data legible", () => {
  const input = "www.example.org _row_www.example.org https://example.org/ email@demo.test\n";
  const out = T.escapeCell(input);
  assert.doesNotMatch(out, /www\.|https:|email@|<a |<script|<img/);
  assert.equal(out.replaceAll(/<\/?span>/g, "").replaceAll("<br>", "\n").replaceAll("&#95;", "_"), input);
  assert.equal(T.escapeCell("  \t! "), "&#32;&#32;&#9;&#33;&#32;");
  assert.equal(T.escapeCell("<br>"), "&lt;br&gt;");
  assert.equal(T.escapeCell("  "), "&#32;&#32;");
  const long = "x".repeat(16383) + input.repeat(200) + "  ";
  assert.equal(T.escapeCell(long), "x".repeat(16383) + out.repeat(200) + "&#32;&#32;");
});

test("UTF-8, logical records and independent limits on data, columns, cells, lines and output", () => {
  assert.throws(() => T.decode(Buffer.from([0xfe])), is("data"));
  assert.throws(() => T.decode(Buffer.alloc(T.limits.bytes + 1)), is("limits"));
  for (const bad of ["X\nbad\0", "X\n\uD800"]) assert.throws(() => T.readTable(bad), is("data"));
  assert.equal(T.decode(Buffer.from("\ufeffabc")), "\ufeffabc");
  assert.throws(() => T.readTable("A".repeat(T.limits.chars + 1)), is("limits"));
  assert.equal(T.readTable("a\n".repeat(50001)).length, 50001);
  assert.throws(() => T.readTable("a\n".repeat(50002)), is("limits"));
  assert.equal(T.readTable(",".repeat(199))[0].length, 200);
  assert.throws(() => T.readTable(",".repeat(200)), is("limits"));
  assert.throws(() => T.readTable("a,b,c,d,e,f\n".repeat(41667)), is("limits"));
  assert.throws(() => T.makeTable([["A"], [" ".repeat(1_700_000)]]), is("output"));
  assert.throws(() => D.locate("\n".repeat(T.limits.lines + 1), rules.id), is("document"));
});

test("update a changed seat count, report the position, preserve prose and recognize a second run", async () => {
  const result = await review(old);
  assert.equal(result.state, "stale");
  assert.equal(result.text, now);
  assert.deepEqual(result.positions, [[2, 2]]);
  assert.deepEqual(result.counts.comparison, {changedCells: 1, changedRows: 1, alignmentChanged: false});
  assert.doesNotMatch(JSON.stringify(result.counts), /Workshop|Time|Seats|10:15|sha256|owner|\.csv/);
  const second = await review(now);
  assert.equal(second.state, "current");
  assert.equal(second.text, now);
  assert.equal(second.counts.comparison.changedCells, 0);
});

test("a blank block can be filled, an unsigned or edited block is never overwritten", async () => {
  const initial = D.initial(rules.id);
  const blank = await review(initial);
  assert.equal(blank.state, "empty");
  assert.equal(blank.text, await D.block(rules.id, output.md));
  assert.equal((await review(blank.text)).state, "current");
  for (const raw of [
    read("manual.md"), old.replace(" | 12 |", " | 12  |"), old.replace("Sky maps", "Edited"),
    old.replace(/ sha256=[a-f0-9]{64}/, ""), initial.replace("\n", "\nHuman note\n"),
    old.replace(/sha256=[a-f0-9]{64}/, "sha256=" + "0".repeat(64))
  ]) {
    const blocked = await review(raw);
    assert.equal(blocked.state, "conflict");
    assert.equal(blocked.text, null);
  }
});

test("preserve BOM, mixed paragraph endings, final newline state, Unicode and unrelated blocks", async () => {
  const other = await D.block("other", output.md);
  const body = await D.block(rules.id, T.publish(read("before.csv"), rules).md);
  for (const before of ["", "\uFEFF", "\uFEFF前言 🌗\r\n\n", other + "\n\n"]) {
    for (const after of ["", "\n", "\r\n\r\n尾声\n", "\n\n" + other]) {
      if (before.startsWith(other) && after.endsWith(other)) continue;
      const original = before + body.replaceAll("\n", "\r\n") + after;
      const patch = await review(original);
      assert.equal(patch.text, before + (await D.block(rules.id, output.md)).replaceAll("\n", "\r\n") + after);
      assert.equal((await review(patch.text)).text, patch.text);
    }
  }
  const mixed = old.replace(" | 12 |\n", " | 12 |\r\n");
  assert.equal((await review(mixed, T.publish(read("before.csv"), rules))).text, mixed);
});

test("reserved marker text in common examples is not an instruction to replace a table", async () => {
  const pair = D.initial(rules.id);
  for (const [a, b] of [
    ["\x60\x60\x60md", "\x60\x60\x60"], ["~~~~ example", "~~~~"], ["---", "---"], ["+++", "+++"],
    ["<pre>", "</pre>"], ["<script type='example'>", "</script>"], ["<textarea>", "</textarea>"]
  ]) {
    const sample = a + "\n\n" + pair + "\n\n" + b;
    assert.equal((await review(sample)).state, "missing");
    assert.equal((await review(sample + "\n\n" + old)).text, sample + "\n\n" + now);
  }
  const other = old.replaceAll("workshops", "different");
  assert.equal((await review(other)).state, "missing");
});

test("reject orphaned, crossed, nested, repeated, misspelled or non-isolated markers", async () => {
  const [a, b] = D.initial(rules.id).split("\n");
  const [x, y] = D.initial("other").split("\n");
  for (const lines of [
    [a], [b], [b, a], [a, y], [a, x, b, y], [a, x, y, b],
    [a, b, "", a, b], [a, b, "prose"], ["prose", a, b],
    [" " + a, b], [a.replace("start", "start sha256=broken"), b], [a, " " + b]
  ]) await assert.rejects(review(lines.join("\n")), is("markers"));
  await assert.rejects(review("a\rb"), is("document"));
});

test("a row or column shape change is not reported as a small cell edit", async () => {
  const fewer = T.publish(source.replace("Extra headsets,Public", "Extra headsets,Hold"), rules);
  assert.equal((await review(old, fewer)).counts.comparison, null);
  const off = T.publish(source, {...rules, columns: ["Seats", "Time"]});
  assert.equal((await review(old, off)).counts.comparison, null);
  const aligned = T.publish(source, {...rules, align: "center"});
  assert.equal((await review(now, aligned)).counts.comparison.alignmentChanged, true);
});

test("CLI check has distinct exits, leaks no cell or file values and never writes", t => {
  const cwd = temporary(t);
  const name = "PRIVATE_活动.md";
  const target = path.join(cwd, name);
  const data = path.join(cwd, "PRIVATE_data.csv");
  fs.writeFileSync(data, source.replace("Ari,18", "PRIVATE_STAFF,18"));
  fs.writeFileSync(path.join(cwd, "rules.json"), JSON.stringify(rules));
  for (const [raw, state, status] of [[old, "stale", 1], [now, "current", 0],
    [read("manual.md"), "conflict", 1], ["just prose\n", "missing", 1], [D.initial(rules.id), "empty", 1]]) {
    fs.writeFileSync(target, raw);
    const response = run([data, "--rules", "rules.json", "--document", name, "--check"], cwd);
    assert.equal(response.status, status, response.stderr);
    assert.equal(response.stderr, "");
    assert.doesNotMatch(response.stdout, /PRIVATE|Workshop|Comets|Time|Seats|Staff note|Sky maps|10:15|workshops|\.csv|\.md/);
    const record = JSON.parse(response.stdout);
    assert.equal(record.state, state);
    assert.equal(record.written, false);
    assert.equal(fs.readFileSync(target, "utf8"), raw);
  }
});

test("CLI normal use, literal delimiters, count files, block output, help and invalid options", async t => {
  const cwd = temporary(t);
  fs.writeFileSync(path.join(cwd, "-names.tsv"), "Name\tSeats\nOne\t4");
  const literal = run(["--delimiter", "tab", "--align", "center", "--", "-names.tsv"], cwd);
  assert.equal(literal.status, 0);
  assert.equal(literal.stdout, "| Name | Seats |\n| :---: | :---: |\n| One | 4 |\n");
  const opts = ["examples/after.csv", "--rules", "examples/public.json"];
  assert.equal(run(opts).stdout, output.md);
  assert.equal(run([...opts, "--format", "block"]).stdout, await D.block(rules.id, output.md) + "\n");
  assert.deepEqual(JSON.parse(run([...opts, "--format", "counts"]).stdout), output.counts);
  assert.equal(run(["--help"]).status, 0);
  for (const args of [
    [], ["--"], ["a", "b"], ["a", "--rules"], ["a", "--what"], ["a", "--update"], ["a", "--check"],
    ["a", "--document", "b", "--check"], ["a", "--delimiter", "__proto__"], ["a", "--format", "block"],
    [...opts, "--align", "left"], [...opts, "--document", "b"], [...opts, "--document", "b", "--check", "--update"],
    [...opts, "--document", "b", "--check", "--output", "x"], [...opts, "--rules", "b"],
    [...opts, "--document", "b", "--format", "counts", "--update"]
  ]) assert.throws(() => cli.options(args));
});

test("CLI --update preserves prose, CRLF, permissions and file identity on a no-op", t => {
  const cwd = temporary(t);
  const doc = path.join(cwd, "README.md");
  const args = ["examples/after.csv", "--rules", "examples/public.json", "--document", doc, "--update"];
  const format = raw => "\uFEFF# PRIVATE_TITLE\r\n\r\n" + raw.replaceAll("\n", "\r\n").trimEnd();
  for (const [before, after] of [[old, now], [D.initial(rules.id), expectedBlock()]]) {
    fs.writeFileSync(doc, format(before), {mode: 0o640});
    const mode = fs.statSync(doc).mode;
    const first = run(args);
    assert.equal(first.status, 0, first.stderr);
    assert.doesNotMatch(first.stdout, /PRIVATE/);
    assert.equal(JSON.parse(first.stdout).written, true);
    assert.equal(fs.readFileSync(doc, "utf8"), format(after));
    assert.equal(fs.statSync(doc).mode, mode);
    const beforeSecond = fs.statSync(doc, {bigint: true});
    const second = run(args);
    assert.equal(second.status, 0);
    assert.equal(JSON.parse(second.stdout).written, false);
    const afterSecond = fs.statSync(doc, {bigint: true});
    assert.equal(beforeSecond.ino, afterSecond.ino);
    assert.equal(beforeSecond.mtimeNs, afterSecond.mtimeNs);
    assert.deepEqual(fs.readdirSync(cwd), ["README.md"]);
  }
  function expectedBlock() {
    const loc = D.locate(now, rules.id);
    return now.slice(loc.start, loc.end);
  }
});

test("a manual edit, missing marker or invalid document blocks both write paths", t => {
  const cwd = temporary(t);
  const file = path.join(cwd, "PRIVATE_doc.md");
  const to = path.join(cwd, "other.md");
  const base = ["examples/after.csv", "--rules", "examples/public.json", "--document", file];
  for (const [data, code] of [
    [read("manual.md"), 1], ["No markers", 1], [old + "\n" + old, 2],
    [old.replace(" end -->", " broken -->"), 2], [Buffer.from([0xff]), 2]
  ]) {
    fs.writeFileSync(file, data);
    for (const flags of [["--update"], ["--output", to]]) {
      const result = run([...base, ...flags]);
      assert.equal(result.status, code);
      assert.doesNotMatch(result.stdout + result.stderr, /PRIVATE_doc|Workshop|Seats|Comets|headsets/);
      assert.deepEqual(fs.readFileSync(file), Buffer.from(data));
      assert.equal(fs.existsSync(to), false);
    }
  }
});

test("a named output must be new and is the full reviewed document", t => {
  const cwd = temporary(t);
  const to = path.join(cwd, "copy.md");
  const opts = ["examples/after.csv", "--rules", "examples/public.json", "--document", "examples/schedule.md", "--output", to];
  const first = run(opts);
  assert.equal(first.status, 0, first.stderr);
  assert.equal(JSON.parse(first.stdout).written, true);
  assert.equal(fs.readFileSync(to, "utf8"), now);
  fs.writeFileSync(to, "personal edit");
  assert.equal(run(opts).status, 2);
  assert.equal(fs.readFileSync(to, "utf8"), "personal edit");
  assert.equal(read("schedule.md"), old);
});

test("refuse stale content between reading the input and performing the update", t => {
  const cwd = temporary(t);
  const file = path.join(cwd, "file.md");
  fs.writeFileSync(file, old);
  const stale = cli.read(file, "document");
  fs.writeFileSync(file, old.replace("Bring", "Leave"));
  assert.throws(() => cli.replace(file, stale, now), /Refused/);
  assert.equal(fs.readFileSync(file, "utf8"), old.replace("Bring", "Leave"));
  assert.deepEqual(fs.readdirSync(cwd), ["file.md"]);
});

test("update rejects read-only files and hard or symbolic links", {skip: process.platform === "win32"}, t => {
  const cwd = temporary(t);
  const file = path.join(cwd, "keep.md");
  const twin = path.join(cwd, "twin.md");
  function attempt(name) {
    const response = run(["examples/after.csv", "--rules", "examples/public.json", "--document", name, "--update"]);
    assert.equal(response.status, 2, response.stderr);
    assert.equal(response.stdout, "");
    assert.equal(fs.readFileSync(file, "utf8"), old);
  }
  fs.writeFileSync(file, old);
  fs.chmodSync(file, 0o444);
  attempt(file);
  fs.chmodSync(file, 0o600);
  fs.linkSync(file, twin);
  attempt(file);
  fs.unlinkSync(twin);
  fs.symlinkSync(file, twin);
  attempt(twin);
  assert.equal(fs.lstatSync(twin).isSymbolicLink(), true);
  assert.deepEqual(fs.readdirSync(cwd).sort(), ["keep.md", "twin.md"]);
});

test("invalid or missing rule fields and data errors fail privately and do not overwrite", t => {
  const cwd = temporary(t);
  const target = path.join(cwd, "PRIVATE_DOC.md");
  const data = path.join(cwd, "PRIVATE_DATA.csv");
  const policy = path.join(cwd, "PRIVATE_RULES.json");
  fs.writeFileSync(target, old);
  fs.writeFileSync(policy, JSON.stringify(rules));
  const args = [data, "--rules", policy, "--document", target, "--update"];
  function attempt() {
    const response = run(args);
    assert.equal(response.status, 2);
    assert.equal(response.stdout, "");
    assert.doesNotMatch(response.stderr, /PRIVATE|Workshop|Comets|Time|Seats|Staff note|headsets/);
    assert.equal(fs.readFileSync(target, "utf8"), old);
  }
  attempt();
  for (const value of [source.replace("Seats", "New_PRIVATE"), Buffer.from([0xff]), '"PRIVATE_VALUE', ""]) {
    fs.writeFileSync(data, value);
    attempt();
  }
  fs.writeFileSync(data, source);
  fs.writeFileSync(policy, '{"format":"PRIVATE"}');
  attempt();
  fs.truncateSync(policy, T.limits.rules + 1);
  attempt();
});
