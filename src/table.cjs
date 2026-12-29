/* CSV Markdown Workbench. Source and outputs stay in the current process. MIT. */
"use strict";
const Table = (() => {
  const limits = Object.freeze({
    bytes: 2_000_000, chars: 2_000_000, columns: 200, rows: 50_000, cells: 250_000,
    rules: 128 * 1024, document: 8 * 1024 * 1024, lines: 120_000, output: 8 * 1024 * 1024
  });
  const separators = Object.freeze({comma: ",", tab: "\t", semicolon: ";"});
  const messages = {
    empty: ["Enter a table with a header row.", "请输入带表头的数据。"],
    data: ["Use UTF-8 text without embedded controls or broken characters.", "请使用有效 UTF-8 文本，并移除控制字符和残缺字符。"],
    limits: ["Use at most 2 MB, 200 columns, 50,000 data rows and 250,000 cells.", "文件最多 2 MB、200 列、50,000 行数据，含表头最多 250,000 个单元格。"],
    output: ["The rendered result exceeds 8 MiB. Include fewer cells.", "渲染结果超过 8 MiB，请减少输出内容。"],
    quote: ["Unexpected character near a quote.", "引号附近有意外字符。"],
    unclosed: ["A quoted field is missing its closing quote.", "字段缺少结束引号。"],
    width: ["Rows have different column counts.", "各行列数不一致。"],
    delimiter: ["Select comma, tab or semicolon.", "请选择逗号、制表符或分号。"],
    ambiguous: ["Several delimiters fit. Select one explicitly.", "多种分隔符均可，请手动选择。"],
    infer: ["Could not infer a consistent delimiter. Choose one and check row lengths.", "无法确定分隔符，请手动选择后检查行宽。"],
    select: ["Select at least one column.", "请至少保留一列。"],
    headers: ["Rules need distinct, nonblank headers without surrounding spaces or line breaks.", "规则要求表头非空且唯一，不能有首尾空格或换行。"],
    missing: ["A required column is missing. Check the headers or release the rules.", "缺少规则要求的列。请核对表头，或解除规则后重新选择。"],
    id: ["Use a letter followed by up to 47 letters, digits, underscores or single hyphens.", "标识须以英文字母开头，最多 48 位，可含字母、数字、下划线和单个连字符。"],
    rule: ["Check the csv-table/1 rules, including column order, filter and sort key.", "请检查 csv-table/1 的列顺序、筛选条件和排序键。"],
    ruleSize: ["The rules file exceeds 128 KiB.", "规则文件超过 128 KiB。"],
    filter: ["Enter the exact value to include, or choose All rows.", "请输入完整筛选值，或改选「全部行」。"],
    noRows: ["No rows match. Check the exact filter value before replacing a table.", "没有符合条件的行。请核对筛选值，避免用空表替换原表。"],
    keys: ["The sort column needs a distinct nonblank value on each included row.", "用于排序的公开列必须在每个入选行都有值且不重复。"],
    document: ["Use a UTF-8 Markdown file up to 8 MiB and 120,000 lines, with LF or CRLF endings.", "文档须为 UTF-8 Markdown，最多 8 MiB、120,000 行，换行使用 LF 或 CRLF。"],
    markers: ["Use one balanced pair of top-level markers per table, with blank lines around the block.", "每张表须使用独立成行、成对且唯一的顶层标记，区块前后留空行。"],
    digest: ["A local SHA-256 implementation is required for document checks.", "核对文档需要本地 SHA-256 支持。"]
  };
  class TableError extends Error {
    constructor(code, record = 0) {
      super(messages[code][0] + (record ? " Record " + record + "." : ""));
      this.code = code;
      this.record = record;
    }
    format(zh = false) {
      return messages[this.code][+zh] + (this.record ? (zh ? " 第 " + this.record + " 条记录。" : " Record " + this.record + ".") : "");
    }
  }
  function check(value, code, record) {
    if (!value) throw new TableError(code, record);
  }
  const encoder = new TextEncoder();
  const byteLength = text => encoder.encode(text).length;
  const valid = s => typeof s === "string" && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\ud800-\udfff]/u.test(s);
  const own = (obj, k) => Object.prototype.hasOwnProperty.call(obj, k);
  const plain = obj => obj !== null && typeof obj === "object" && !Array.isArray(obj);
  const cleanHead = name => valid(name) && name.length && name === name.trim() && !/[\r\n\t]/.test(name);
  const namePattern = /^(?!.*--)[A-Za-z][A-Za-z0-9_-]{0,47}$/;

  function decode(bytes, type = "table") {
    const [max, code] = type === "rules" ? [limits.rules, "ruleSize"] :
      type === "document" ? [limits.document, "document"] : [limits.bytes, "limits"];
    check(bytes.byteLength <= max, code);
    try {
      return new TextDecoder("utf-8", {fatal: true, ignoreBOM: true}).decode(bytes);
    } catch {
      throw new TableError("data");
    }
  }

  // Unlike a split on newline, this keeps commas, quotes and physical newlines
  // inside a quoted field. Error locations use 1-based logical records.
  function readTable(source, delimiter = ",") {
    check(typeof source === "string" && source.length <= limits.chars, "limits");
    check(valid(source), "data");
    check(Object.values(separators).includes(delimiter), "delimiter");
    const text = source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
    check(text.trim(), "empty");
    const rows = [];
    let row = [], i = 0, count = 0;
    // Slice runs of text once. Avoid building a rope with one allocation per
    // character on long pasted fields, including fields of several megabytes.
    while (true) {
      check(row.length < limits.columns && rows.length <= limits.rows && ++count <= limits.cells, "limits");
      let cell;
      if (text[i] === '"') {
        const start = ++i;
        let doubled = false;
        while (true) {
          const end = text.indexOf('"', i);
          check(end !== -1, "unclosed", rows.length + 1);
          i = end + 1;
          if (text[i] === '"') {doubled = true; i++; continue;}
          cell = text.slice(start, end);
          if (doubled) cell = cell.replaceAll('""', '"');
          break;
        }
        check(i === text.length || text[i] === delimiter || text[i] === "\n", "quote", rows.length + 1);
      } else {
        const start = i;
        while (i < text.length && text[i] !== delimiter && text[i] !== "\n") {
          check(text[i] !== '"', "quote", rows.length + 1);
          i++;
        }
        cell = text.slice(start, i);
      }
      row.push(cell);
      if (text[i] === delimiter) {i++; continue;}
      check(!rows.length || row.length === rows[0].length, "width", rows.length + 1);
      rows.push(row);
      if (++i >= text.length) break;
      row = [];
    }
    return rows;
  }

  function parseInput(source, delimiter = "auto") {
    if (delimiter !== "auto") return {rows: readTable(source, delimiter), delimiter};
    const matches = [];
    let fallback, exceeded = false;
    for (const sep of Object.values(separators)) {
      try {
        const rows = readTable(source, sep);
        if (rows[0].length > 1) matches.push({rows, delimiter: sep});
        else if (sep === ",") fallback = {rows, delimiter: sep};
      } catch (error) {
        if (!(error instanceof TableError)) throw error;
        if (error.code === "empty" || error.code === "data") throw error;
        if (error.code === "limits") exceeded = true;
      }
    }
    check(matches.length <= 1, "ambiguous");
    if (matches.length) return matches[0];
    if (fallback && !/[,;\t]/.test(source)) return fallback;
    throw new TableError(exceeded ? "limits" : "infer");
  }

  function project(rows, columns) {
    check(columns.length && columns.every(j => Number.isInteger(j) && j >= 0 && j < rows[0].length), "select");
    return rows.map(row => columns.map(j => row[j]));
  }

  // Data is never treated as inline Markdown. The fixed span keeps cmark-gfm
  // and remark from autolinking decoded email or URL tokens. Literal angle
  // brackets supplied by the user are always escaped. No input creates tags.
  function escapeCell(value) {
    let left = 0, right = value.length;
    while (value[left] === " ") left++;
    while (right > left && value[right - 1] === " ") right--;
    const token = /[\n\t&<>@\\|\x60*_[\]~!$]|:(?=\/\/)|www\./gi;
    const replace = s => {
      if (s === "\n") return "<br>";
      if (s === "&") return "&amp;";
      if (s === "<") return "&lt;";
      if (s === ">") return "&gt;";
      if (s === "@") return "<span>@</span>";
      if (s === ":") return "<span>:</span>";
      if (s.length > 1) return s.slice(0, 3) + "<span>.</span>";
      return "&#" + s.codePointAt(0) + ";";
    };
    if (value.length <= 16384)
      return "&#32;".repeat(left) + value.slice(left, right).replace(token, replace) + "&#32;".repeat(value.length - right);
    // Bound transient allocations for a large cell with many escaped tokens.
    let size = byteLength(value) + (left + value.length - right) * 4;
    check(size <= limits.output, "output");
    const parts = ["&#32;".repeat(left)];
    let previous = left;
    const chunk = [];
    token.lastIndex = left;
    for (const match of value.matchAll(token)) {
      const replacement = replace(match[0]);
      size += replacement.length - match[0].length;
      check(size <= limits.output, "output");
      if (match.index !== previous) chunk.push(value.slice(previous, match.index));
      chunk.push(replacement);
      previous = match.index + match[0].length;
      if (chunk.length >= 2048) {parts.push(chunk.join("")); chunk.length = 0;}
    }
    parts.push(chunk.join(""), value.slice(previous, right), "&#32;".repeat(value.length - right));
    return parts.join("");
  }

  function makeTable(rows, align = "auto") {
    check(["left", "auto", "center"].includes(align), "rule");
    const [head, ...body] = rows;
    const number = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)%?$/;
    const markers = head.map((_, i) => {
      if (align === "center") return ":---:";
      let seen = false;
      if (align === "auto") {
        for (const row of body) {
          const cell = row[i].trim();
          if (!cell) continue;
          if (!number.test(cell)) return ":---";
          seen = true;
        }
      }
      return seen ? "---:" : ":---";
    });
    let total = 0;
    const line = items => {
      const value = "| " + items.join(" | ") + " |\n";
      total += byteLength(value);
      check(total <= limits.output, "output");
      return value;
    };
    const lines = [line(head.map(escapeCell)), line(markers)];
    for (const row of body) lines.push(line(row.map(escapeCell)));
    return {markers, md: lines.join(""), bytes: total};
  }

  const exactly = (value, names) => plain(value) &&
    Object.keys(value).length === names.length && names.every(key => own(value, key));
  function checkRules(rule) {
    check(exactly(rule, ["format", "id", "delimiter", "align", "columns", "filter", "key"]) &&
      rule.format === "csv-table/1", "rule");
    const {id, delimiter, align, columns, filter, key} = rule;
    check(typeof id === "string" && namePattern.test(id), "id");
    check(typeof delimiter === "string" && own(separators, delimiter) && ["left", "auto", "center"].includes(align), "rule");
    check(Array.isArray(columns) && columns.length > 0 && columns.length <= limits.columns &&
      columns.every(cleanHead) && columns.length === new Set(columns).size, "rule");
    check(filter === null || (exactly(filter, ["column", "equals"]) && cleanHead(filter.column) &&
      valid(filter.equals) && filter.equals.length <= 1024 && filter.equals.trim().length &&
      !/[\r\n]/.test(filter.equals)), "rule");
    check(key === null || columns.includes(key), "rule");
    check(byteLength(JSON.stringify(rule, null, 2) + "\n") <= limits.rules, "ruleSize");
    return rule;
  }

  // Parse syntax with JSON.parse, but never let two spellings of a key
  // silently change a public allowlist. Valid rules have only two objects.
  function readRules(raw) {
    check(typeof raw === "string" && raw.length <= limits.rules && byteLength(raw) <= limits.rules, "ruleSize");
    const text = raw.replace(/^\uFEFF/, "");
    let obj;
    try { obj = JSON.parse(text); }
    catch { throw new TableError("rule"); }
    checkRules(obj);
    let count = 0;
    for (let i = 0; i < text.length; i++) {
      if (text[i] === '"') {
        while (++i < text.length && text[i] !== '"') {
          if (text[i] === "\\") i++;
        }
      } else if (text[i] === ":") count++;
    }
    check(count === (obj.filter ? 9 : 7), "rule");
    return obj;
  }

  function indexes(header, rule) {
    checkRules(rule);
    check(header.every(cleanHead), "headers");
    // Reject visually similar labels. Actual matching remains exact, so a
    // casing change or renamed header never redirects an old selection.
    const normalized = header.map(v => v.normalize("NFKC").toLowerCase());
    check(new Set(normalized).size === header.length, "headers");
    const map = new Map(header.map((field, i) => [field, i]));
    const index = field => {
      check(map.has(field), "missing");
      return map.get(field);
    };
    const columns = rule.columns.map(index);
    const filter = rule.filter ? index(rule.filter.column) : null;
    const key = rule.key ? index(rule.key) : null;
    return {columns, filter, key};
  }

  function bind(rows, rule) {
    const {columns, filter, key} = indexes(rows[0], rule);
    const included = [];
    for (let i = 1; i < rows.length; i++) {
      if (filter === null || rows[i][filter] === rule.filter.equals) included.push(i);
    }
    check(included.length > 0, "noRows");
    if (key !== null) {
      const keys = new Set();
      for (const index of included) {
        const value = rows[index][key];
        check(value.trim() && !keys.has(value), "keys", index + 1);
        keys.add(value);
      }
      // Binary string order, without locale or numeric conversions.
      included.sort((a, b) => rows[a][key] < rows[b][key] ? -1 : rows[a][key] > rows[b][key] ? 1 : 0);
    }
    return {columns, records: [0, ...included]};
  }

  function render(rows, columns, records, align) {
    const selected = project(records.map(i => rows[i]), columns);
    const {md, markers, bytes} = makeTable(selected, align);
    return {
      md, markers, records, columns, rows: selected,
      counts: {
        format: "csv-table-check/1", inputRows: rows.length - 1, publishedRows: selected.length - 1,
        inputColumns: rows[0].length, publishedColumns: columns.length, tableBytes: bytes
      }
    };
  }
  function publish(source, rules) {
    const rule = typeof rules === "string" ? readRules(rules) : checkRules(rules);
    const rows = readTable(source, separators[rule.delimiter]);
    const {columns, records} = bind(rows, rule);
    return render(rows, columns, records, rule.align);
  }
  return Object.freeze({
    limits, separators, TableError, check, byteLength, valid, namePattern,
    decode, readTable, parseInput, project, makeTable, escapeCell,
    checkRules, readRules, indexes, bind, render, publish
  });
})();
if (typeof module !== "undefined" && module.exports) module.exports = Table;
