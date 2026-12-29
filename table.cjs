#!/usr/bin/env node
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const {randomUUID} = require("node:crypto");
const T = require("./src/table.cjs");
const D = require("./src/document.cjs");
const usage = [
  "Usage: node table.cjs DATA [--rules RULES | --delimiter NAME --align MODE]",
  "                     [--format table|block|counts] [--output NEW_FILE]",
  "       node table.cjs DATA --rules RULES --document README.md",
  "                     (--check | --output NEW.md | --update)",
  "",
  "Convert all data by default. Use a named csv-table/1 rule for a public subset.",
  "Delimiters: auto, comma, tab or semicolon. Alignment: auto, left or center.",
  "Block export requires rules. Put -- before a data path starting with '-'.",
  "With --document, stdout is counts only. --check never writes. --update",
  "replaces a verified block in a single local file. Do not edit it concurrently.",
  "Exit 0: success or already current. 1: stale check or blocked change.",
  "Exit 2: invalid settings, files or write failure."
].join("\n");
class UsageError extends Error {}
class IOError extends Error {}
function requireOption(condition) {
  if (!condition) throw new UsageError();
}

function options(argv) {
  const out = Object.create(null), files = [];
  let positional = false;
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (!positional && flag === "--") {positional = true; continue;}
    if (positional || !flag.startsWith("-")) {files.push(flag); continue;}
    const key = flag.slice(2);
    requireOption(flag.startsWith("--") && !Object.hasOwn(out, key));
    if (["check", "update"].includes(key)) out[key] = true;
    else {
      requireOption(["rules", "document", "delimiter", "align", "output", "format"].includes(key));
      const arg = argv[++i];
      requireOption(arg && !arg.startsWith("-"));
      out[key] = arg;
    }
  }
  requireOption(files.length === 1 && files[0]);
  requireOption(!out.rules || (!out.align && !out.delimiter));
  requireOption(!out.delimiter || out.delimiter === "auto" || Object.hasOwn(T.separators, out.delimiter));
  requireOption(!out.align || ["left", "center", "auto"].includes(out.align));
  requireOption(!out.format || ["table", "block", "counts"].includes(out.format));
  requireOption(out.format !== "block" || out.rules);
  if (out.document) {
    requireOption(out.rules && !out.format && [out.check, out.update, out.output].filter(Boolean).length === 1);
  } else requireOption(!out.check && !out.update);
  return {...out, file: files[0]};
}

const maxSize = {table: T.limits.bytes, rules: T.limits.rules, document: T.limits.document};
const sizeCode = {table: "limits", rules: "ruleSize", document: "document"};

// Bound reads even if the file grows. No shell, drivers, notebook execution,
// remote input, or input names in errors.
function read(file, kind) {
  let fd;
  try {
    fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NONBLOCK || 0));
    const stat = fs.fstatSync(fd, {bigint: true});
    if (!stat.isFile()) throw new IOError();
    T.check(stat.size <= BigInt(maxSize[kind]), sizeCode[kind]);
    const data = Buffer.alloc(Number(stat.size));
    let offset = 0;
    while (offset < data.length) {
      const got = fs.readSync(fd, data, offset, data.length - offset, null);
      if (!got) throw new IOError();
      offset += got;
    }
    if (fs.readSync(fd, Buffer.alloc(1), 0, 1, null)) throw new IOError();
    return {raw: T.decode(data, kind), stat};
  } catch (error) {
    if (error instanceof T.TableError) throw error;
    throw new IOError("Cannot read " + kind + " input. Use a regular, accessible file.");
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}

function create(file, text) {
  try { fs.writeFileSync(file, text, {flag: "wx", mode: 0o600}); }
  catch { throw new IOError("Cannot write output. Choose a new file in a writable directory."); }
}

function replace(file, original, text) {
  // The caller explicitly requested --update. Preserve mode bits, check both
  // identity and content, and use one same-directory rename. This is an
  // optimistic check, not a file lock. Use --output to review a copy.
  const target = path.resolve(file);
  const name = path.join(path.dirname(target), ".csv-table-" + randomUUID() + ".tmp");
  let owned = false;
  const verify = () => {
    const stat = fs.lstatSync(target, {bigint: true});
    if (!stat.isFile() || stat.nlink !== 1n || (stat.mode & 0o222n) === 0n ||
        (stat.mode & 0o7000n) !== 0n ||
        ["dev", "ino", "mode", "size", "ctimeNs", "mtimeNs"].some(k => stat[k] !== original.stat[k]))
      throw new IOError();
  };
  try {
    verify();
    const fd = fs.openSync(name, "wx", 0o600);
    owned = true;
    try {
      fs.writeFileSync(fd, text);
      fs.fchmodSync(fd, Number(original.stat.mode & 0o777n));
      fs.fsyncSync(fd);
    } finally { fs.closeSync(fd); }
    if (read(target, "document").raw !== original.raw) throw new IOError();
    verify();
    fs.renameSync(name, target);
    owned = false;
  } catch {
    throw new IOError("Refused update. Check for local edits, links, a read-only document or insufficient permissions.");
  } finally {
    if (owned) {
      try { fs.unlinkSync(name); } catch { /* only our newly created temporary path */ }
    }
  }
}

const json = obj => JSON.stringify(obj, null, 2) + "\n";
async function main(argv) {
  if (argv.length === 1 && ["--help", "-h"].includes(argv[0])) {
    console.log(usage);
    return 0;
  }
  const opts = options(argv);
  const source = read(opts.file, "table").raw;
  const rules = opts.rules ? T.readRules(read(opts.rules, "rules").raw) : null;
  let result;
  if (rules) result = T.publish(source, rules);
  else {
    const separator = T.separators[opts.delimiter] || "auto";
    const {rows} = T.parseInput(source, separator);
    result = T.render(rows, rows[0].map((_, j) => j), rows.map((_, i) => i), opts.align || "auto");
  }
  if (!opts.document) {
    const body = opts.format === "block" ? await D.block(rules.id, result.md) + "\n" :
      opts.format === "counts" ? json(result.counts) : result.md;
    if (opts.output) create(opts.output, body);
    else process.stdout.write(body);
    return 0;
  }
  const original = read(opts.document, "document");
  const review = await D.review(original.raw, rules.id, result);
  let written = false;
  if (review.text !== null) {
    if (opts.output) {create(opts.output, review.text); written = true;}
    if (opts.update && review.state !== "current") {
      replace(opts.document, original, review.text);
      written = true;
    }
  }
  process.stdout.write(json({...review.counts, written}));
  return review.text === null || (opts.check && review.state !== "current") ? 1 : 0;
}

if (require.main === module) {
  main(process.argv.slice(2)).then(code => {process.exitCode = code;}).catch(error => {
    if (error instanceof UsageError) console.error(usage);
    else if (error instanceof T.TableError || error instanceof IOError) console.error(error.message);
    else console.error("Cannot complete the request. Check inputs and local file access.");
    process.exitCode = 2;
  });
}
module.exports = {read, replace, options};
