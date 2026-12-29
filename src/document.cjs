/* Replace one generated table only after checking its last published text. MIT. */
"use strict";
const ManagedTable = ((table) => {
  const {check, namePattern, limits, valid, byteLength} = table;
  const marker = /^<!-- csv-table:([A-Za-z][A-Za-z0-9_-]{0,47}) (start(?: sha256=([a-f0-9]{64}))?|end) -->$/;
  const gap = s => s === undefined || /^[ \t]*$/.test(s);

  function linesOf(raw) {
    check(valid(raw) && raw.length <= limits.document && byteLength(raw) <= limits.document &&
      !/\r(?!\n)/.test(raw), "document");
    // Keep original offsets. Convert only the inserted block to the local EOL.
    const lines = [];
    let start = raw.startsWith("\uFEFF") ? 1 : 0;
    while (start < raw.length) {
      const lf = raw.indexOf("\n", start);
      const next = lf < 0 ? raw.length : lf + 1;
      const end = lf < 0 ? next : raw[lf - 1] === "\r" ? lf - 1 : lf;
      lines.push({start, end, next, text: raw.slice(start, end)});
      check(lines.length <= limits.lines, "document");
      start = next;
    }
    return lines;
  }

  function locate(raw, id) {
    check(typeof id === "string" && namePattern.test(id), "id");
    const lines = linesOf(raw);
    let fence = null, until = "", front = "", open = null, pair = null;
    const ids = new Set();
    for (let n = 0; n < lines.length; n++) {
      const line = lines[n], text = line.text;
      if (n === 0 && (text === "---" || text === "+++")) {front = text; continue;}
      if (front) {
        if (text === front || (front === "---" && text === "...")) front = "";
        continue;
      }
      if (until) {
        if (text.toLowerCase().includes(until)) until = "";
        continue;
      }
      if (fence) {
        const close = /^ {0,3}(\x60+|~+)[ \t]*$/.exec(text);
        if (close && close[1].length >= fence.length && close[1][0] === fence[0]) fence = null;
        continue;
      }
      const start = /^ {0,3}(\x60{3,}|~{3,})/.exec(text);
      if (start && (start[1][0] !== "\x60" || !text.slice(start[0].length).includes("\x60"))) {
        fence = start[1];
        continue;
      }
      const tag = /^ {0,3}<(pre|script|style|textarea|code)(?:[ \t>]|$)/i.exec(text);
      if (tag) {
        const end = "</" + tag[1].toLowerCase() + ">";
        if (!text.toLowerCase().includes(end)) until = end;
        continue;
      }
      const match = marker.exec(text);
      if (!match) {
        // Reserved at the start of a line. Refuse common typos instead of
        // searching for a second pair elsewhere in the document.
        check(!/^[ \t]*<!--[ \t]*csv-table:/i.test(text), "markers");
        if (/^ {0,3}<!--/.test(text) && !text.includes("-->")) until = "-->";
        continue;
      }
      const [, name, kind, digest] = match;
      check(namePattern.test(name), "markers");
      if (kind !== "end") {
        check(!open && !ids.has(name) && gap(lines[n - 1]?.text), "markers");
        ids.add(name);
        open = {name, digest, line};
      } else {
        check(open && open.name === name && gap(lines[n + 1]?.text), "markers");
        if (name === id) {
          pair = {start: open.line.start, end: line.end, digest: open.digest,
            eol: raw.slice(open.line.end, open.line.next),
            body: raw.slice(open.line.next, line.start).replaceAll("\r\n", "\n")};
        }
        open = null;
      }
    }
    check(!open, "markers");
    return pair;
  }

  // A checksum detects accidental edits to a generated block. It is public,
  // covers only published Markdown, and does not authenticate the document.
  async function checksum(id, body) {
    const subtle = globalThis.crypto?.subtle ??
      (typeof require === "function" ? require("node:crypto").webcrypto.subtle : null);
    check(subtle, "digest");
    const input = new TextEncoder().encode("csv-table/1\n" + id + "\n" + body);
    let hash;
    try { hash = await subtle.digest("SHA-256", input); }
    catch { throw new table.TableError("digest"); }
    return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
  }

  function initial(id) {
    check(typeof id === "string" && namePattern.test(id), "id");
    return "<!-- csv-table:" + id + " start -->\n<!-- csv-table:" + id + " end -->";
  }

  async function block(id, md) {
    check(typeof id === "string" && namePattern.test(id), "id");
    check(valid(md) && md.endsWith("\n") && !md.includes("\r"), "document");
    const body = "\n" + md + "\n";
    const sum = await checksum(id, body);
    const text = "<!-- csv-table:" + id + " start sha256=" + sum + " -->\n" + body +
      "<!-- csv-table:" + id + " end -->";
    check(byteLength(text) <= limits.document, "document");
    return text;
  }

  function compareRows(before, after) {
    // Count changed cell positions only if the headers, order and dimensions
    // match. This is a positional check, never an inferred join on row identity.
    const parse = body => body.split("\n").filter(Boolean);
    const old = parse(before), next = parse(after);
    if (old.length !== next.length || old.length < 2 || old[0] !== next[0]) return null;
    const cells = row => row.slice(2, -2).split(" | ");
    const width = cells(next[0]).length;
    const positions = [];
    let changedCells = 0, changedRows = 0;
    for (let i = 2; i < next.length; i++) {
      if (old[i] === next[i]) continue;
      const a = cells(old[i]), b = cells(next[i]);
      if (a.length !== width || b.length !== width) return null;
      changedRows++;
      for (let j = 0; j < width; j++) {
        if (a[j] !== b[j]) {
          changedCells++;
          if (i <= 101) positions.push([i - 1, j]);
        }
      }
    }
    return {changedCells, changedRows, alignmentChanged: old[1] !== next[1], positions};
  }

  async function review(raw, id, output) {
    const location = locate(raw, id);
    const result = (state, text = null, delta = null) => {
      const {positions = [], ...fields} = delta || {};
      return {
        state, text, positions,
        counts: {...output.counts, state, comparison: delta ? fields : null}
      };
    };
    if (!location) return result("missing");
    const {start, end, digest, eol, body} = location;
    check(eol === "\n" || eol === "\r\n", "markers");
    if (digest) {
      if (await checksum(id, body) !== digest) return result("conflict");
      if (body === "\n" + output.md + "\n") return result("current", raw, compareRows(body, output.md));
    } else if (!/^[ \t\n]*$/.test(body)) return result("conflict");
    const generated = (await block(id, output.md)).replaceAll("\n", eol);
    const text = raw.slice(0, start) + generated + raw.slice(end);
    // Refuse an output that cannot be reopened or found with the same rules.
    const saved = locate(text, id);
    check(saved && saved.body === "\n" + output.md + "\n" && saved.digest, "markers");
    return result(digest ? "stale" : "empty", text, digest ? compareRows(body, output.md) : null);
  }
  return Object.freeze({initial, locate, block, review});
})(typeof module !== "undefined" && module.exports ? require("./table.cjs") : Table);
if (typeof module !== "undefined" && module.exports) module.exports = ManagedTable;
