// Only this original, still-empty page is eligible for the offline download.
const pristine = "<!doctype html>\n" + document.documentElement.outerHTML + "\n";
const $ = id => document.getElementById(id);
const labels = {
  local: ["Local only", "在本机处理"],
  offline: ["↓ Save app", "↓ 离线版"],
  headline: ["Which rows can go public?", "这张表，哪些内容可以公开？"],
  intro: ["Choose what to share, preview a GitHub table and check a README before updating it.",
    "选择公开的行和列，预览 GitHub 表格，更新 README 前先核对差异。"],
  demo: ["Load example", "载入示例"], clear: ["Clear", "清空"], open: ["Open CSV / TSV", "打开 CSV / TSV"],
  example: ["EXAMPLE", "示例"], cases: ["Workshop example", "工作坊示例"],
  sampleChange: ["Seats changed", "名额变了"], samplePrivate: ["Private edits", "只改备注"],
  sampleManual: ["Manual edit", "手动改表"], sampleMissing: ["Missing column", "少了一列"],
  storyChange: ["Columns moved. One public seat count changed.", "列顺序打乱，公开名额有一处变化。"],
  storyPrivate: ["Staff notes and column order changed. The public table should stay put.", "内部备注和列顺序变了，公开表格应保持不变。"],
  storyManual: ["Someone edited a seat count in the README.", "有人直接修改了 README 里的名额。"],
  storyMissing: ["The export renamed Seats to Capacity.", "导出时，Seats 改名为 Capacity。"],
  jumpInputs: ["Edit the source and rules ↓", "编辑原表和发布规则 ↓"],
  jumpPreview: ["Back to the public preview ↑", "返回公开预览 ↑"],
  source: ["Source & rules", "原表和规则"], loadRules: ["Load rules", "导入规则"],
  edit: ["Paste or inspect the source", "粘贴或查看表格原文"],
  raw: ["Original data · may include private fields", "原始数据可能包含内部信息"],
  limit: ["UTF-8 files up to 2 MB. Paste up to 2 million characters.", "UTF-8 文件最多 2 MB，粘贴最多 200 万字符。"],
  separator: ["Delimiter", "分隔符"], auto: ["Detect", "自动识别"],
  comma: ["Comma", "逗号"], tab: ["Tab", "制表符"], semicolon: ["Semicolon", "分号"],
  convert: ["Convert", "转换"], fields: ["Public columns", "公开列"],
  filter: ["Rows and order", "筛选和排序"], field: ["Include rows where", "筛选条件列"],
  all: ["All rows", "全部行"], equals: ["Exactly equals", "精确等于"],
  sort: ["Sort by unique key", "按唯一键排序"], unsorted: ["Source order", "保留原顺序"],
  align: ["Alignment", "对齐"], alignAuto: ["Numbers right", "数字靠右"],
  alignLeft: ["All left", "全部靠左"], alignCenter: ["All centered", "全部居中"],
  release: ["Start over", "重新开始"], saveRules: ["Save rules", "保存规则"],
  held: ["Rules follow column names. New columns stay out. Rules include selected names and the filter value.", "按列名保留选择，新列不会自动加入。规则文件含列名和筛选值。"],
  free: ["All columns selected. Check the public values before sharing. New columns stay out on reload.", "已选择全部列。分享前请核对公开内容。下次载入时，新列不会自动加入。"],
  fix: ["Fix the settings or start over before switching files.", "请先修改设置或重新开始，再切换文件。"],
  oneTime: ["Unnamed or repeated headers allow a one-time conversion only. Rename them to reuse rules.", "无名或重复表头仅支持单次转换。请重命名后再保存规则。"],
  rulesWaiting: ["Rules loaded. Open or paste the source table to apply them.", "已载入规则。打开或粘贴表格即可应用。"],
  heldWaiting: ["Saved selection held. Convert to recheck the column names.", "保留了此前的选择。转换时会重新检查列名。"],
  invalidHold: ["The previous selection cannot be reused safely. Start over before importing another file.", "上一份表格的选择无法安全复用。请先点「重新开始」，再导入新文件。"],
  emptyHint: ["Open a file or paste text to begin.", "打开文件或粘贴数据即可开始。"],
  reparse: ["The source changed. Select Convert to refresh the table.", "原表有变化，请点「转换」刷新。"],
  load: ["Reading locally…", "正在本机读取…"],
  orderEarlier: ["Move earlier", "向前移"], orderLater: ["Move later", "向后移"], blank: ["Untitled", "无标题"],
  published: ["Public table", "公开表格"], view: ["View public table", "查看公开表格"], preview: ["Preview", "预览"],
  empty: ["Choose your data and check the columns to preview the published table.", "选择数据和要公开的列后，这里会显示预览。"],
  emptyError: ["Check the source and rules. The previous result has been cleared.", "请核对原表和规则。已清空此前的结果。"],
  paste: ["Paste data", "粘贴原表"], save: ["Save table.md", "保存 table.md"],
  copy: ["Copy Markdown", "复制 Markdown"], copied: ["Markdown copied.", "Markdown 已复制。"],
  blocked: ["Clipboard unavailable. Use Save table.md or select the Markdown.", "无法访问剪贴板。请下载文件或选中 Markdown 原文复制。"],
  sync: ["README check", "核对 README"], openDoc: ["Open Markdown", "打开 Markdown"],
  id: ["Table ID", "表格标识"], loaded: ["Document loaded", "文档已载入"], noDoc: ["Optional · no document", "可选，尚未打开文档"],
  demoDoc: ["Sample README", "示例 README"], dropDoc: ["Detach", "移除"],
  saveDoc: ["Save updated README", "另存 README 副本"],
  saveBlock: ["Save table block", "保存表格区块"], counts: ["Counts only", "仅导出统计"],
  none: ["Optional", "可选"], hold: ["Check input", "请核对"], pass: ["Current", "已同步"],
  update: ["Update ready", "可更新"], halt: ["Stopped", "已停止"],
  help: ["Set up a README and run the check in CI", "如何设置 README 和自动检查"],
  guide: ["Save the table block. Paste it on its own, with blank lines before and after it. Keep the two marker lines. Later, load your saved rules, the new data and the document.",
    "保存表格区块，粘贴到文档中，前后留空行，保留首尾两行标记。下次导入规则、新数据和文档即可。"],
  guard: ["The marker checks for edits to the generated text. It cannot authenticate a file. Use trusted files and ordinary top-level Markdown. To begin with an empty block use these two lines.",
    "标记用于发现生成区的手工改动，不能验证文件来源。请只使用可信文件，在 Markdown 顶层放置区块。也可用下面两行建立空区块。"],
  command: ["From a checkout with Node.js 22+, check for changes without writing.", "在源码目录用 Node.js 22+ 做只读检查。"],
  exit: ["Exit 0 means current. Exit 1 means changes or a conflict. Exit 2 means invalid input. The browser always saves a separate copy.", "退出 0 表示已同步，1 表示待更新或存在冲突，2 表示输入错误。网页始终另存副本。"],
  review: ["Check public values before sharing. A document download keeps all surrounding text. Counts omit names and cell values.", "分享前请核对公开值。文档副本保留表格外的全部内容。统计省略列名和单元格值。"],
  sourceLink: ["Source & CLI on GitHub ↗", "GitHub 源码和命令行 ↗"],
  pendingTitle: ["Checking the local document…", "正在核对本地文档…"],
  noTable: ["Choose a table first", "请先准备表格"],
  noTableBody: ["Convert the source and select the public columns.", "转换原表并选择要公开的列。"],
  noDocTitle: ["Add a table to your README", "把表格加入 README"],
  noDocBody: ["Save a table block to paste into a document, or open a Markdown file with a matching block.", "保存表格区块并粘贴到文档中，或选择一份已含对应区块的 Markdown 文件。"],
  noId: ["Use a valid table ID", "请使用有效标识"],
  fresh: ["Ready to fill the empty block", "可以填入空区块"],
  freshBody: ["The surrounding text will stay byte-for-byte the same.", "表格外的文字逐字节保留。"],
  current: ["The public table is up to date", "公开表格无需更新"],
  currentBody: ["The selected columns, rows, ordering and alignment match the document. No rewrite needed.", "入选的列、行、顺序和对齐方式都与文档一致，无需改写。"],
  onlyFormat: ["Table formatting changed", "表格格式有变化"],
  structure: ["Table layout or row count changed", "表格结构或行数有变化"],
  structureBody: ["Review the complete public table before saving a copy. Individual positions may no longer match.", "位置可能已经变化，请核对整张公开表格后另存。"],
  staleBody: ["Highlighted positions differ from the last generated table. Text outside the block is preserved.", "高亮位置与上次生成的表格不同。区块外的文字保持原样。"],
  changedBody: ["The generated table differs. Save a copy after reviewing the new values.", "当前结果和上次生成的表格不同。请核对新值后另存副本。"],
  conflict: ["Manual edit detected", "检测到手工改动"],
  conflictBody: ["The saved block no longer matches its marker. Review the document before replacing anything. The original stays untouched.", "原表格与标记记录不符。请先核对手工改动，本次不会生成文档副本。"],
  missing: ["No matching table block", "没有匹配的表格区块"],
  missingBody: ["Check the ID or paste a new block into the document. No text was replaced.", "请核对标识，或先把新区块粘贴到文档中。未替换文字。"],
  invalid: ["Check the table settings", "请检查表格设置"],
  readFailed: ["That file could not be read. Try a local UTF-8 file.", "读取失败，请选择本地 UTF-8 文件。"],
  oneFile: ["Drop one CSV, TSV, Markdown or rules file at a time.", "每次拖入一份 CSV、TSV、Markdown 或规则文件。"],
  privateBody: ["Only the generated table can be replaced. Review all other text in your document separately.", "仅允许替换生成的表格，请另行核对文档中的其他内容。"]
};

let zh = navigator.language.toLowerCase().startsWith("zh");
const L = key => labels[key][+zh];
const text = (id, value) => { $(id).textContent = value; };
const count = n => n.toLocaleString(zh ? "zh-CN" : "en-US");
const quantity = (n, en, cn) => count(n) + (zh ? " " + cn : " " + en + (n === 1 ? "" : "s"));
const json = value => JSON.stringify(value, null, 2) + "\n";
const label = (v, width = 100) => v.length <= width ? v : v.slice(0, width) + "…";
const message = error => error instanceof Table.TableError ? error.format(zh) : L(error);
const prefix = (en, cn) => zh ? cn : en;
const sepName = sep => Object.keys(Table.separators).find(k => Table.separators[k] === sep);
const chosenSep = () => $("delimiter").value === "tab" ? "\t" : $("delimiter").value;
const setSep = value => { $("delimiter").value = value === "\t" ? "tab" : value; };
const LIMIT_PREVIEW = 100;
const LIMIT_CODE = 20000;
const mk = (tag, content = "", cl = "") => {
  const el = document.createElement(tag);
  if (cl) el.className = cl;
  el.textContent = content;
  return el;
};
const fileName = "csv-markdown-workbench.html";
function save(name, raw, type = "text/markdown") {
  const url = URL.createObjectURL(new Blob([raw], {type: type + ";charset=utf-8"}));
  const link = mk("a");
  link.download = name;
  link.href = url;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

let table = null, include = [], filter = null, sort = null;
let held = null, mustClear = false, scenario = "";
let result = null, doc = null, review = null, rule = null;
let failure = null, docFailure = null, checking = false, loading = false;
let sampleData = false, sampleDoc = false;
let access = 0, generation = 0, codeMode = false;

const newRule = () => {
  const headers = table.rows[0];
  return {
    format: "csv-table/1", id: $("tableId").value, delimiter: sepName(table.delimiter),
    align: $("align").value, columns: include.map(i => headers[i]),
    filter: filter === null ? null : {column: headers[filter], equals: $("equals").value},
    key: sort === null ? null : headers[sort]
  };
};
function invalidate() {
  generation++;
  result = rule = review = failure = docFailure = null;
  checking = false;
  $("output").textContent = $("copied").textContent = "";
  $("preview").replaceChildren();
}
function clearSource() {
  invalidate();
  table = null;
  include = [];
  filter = sort = null;
  $("fields").replaceChildren();
  $("where").replaceChildren();
  $("sort").replaceChildren();
  $("equals").value = "";
}
function start() {
  access++;
  loading = false;
  clearSource();
  doc = held = null;
  sampleData = sampleDoc = mustClear = codeMode = false;
  scenario = "";
  $("tableId").value = "public";
  $("source").value = "";
  $("delimiter").value = $("align").value = "auto";
  $("guide").open = false;
}
function reset() {
  start();
  $("raw").open = true;
  paint();
  $("source").focus();
}
function choose(i) {
  if (include.includes(i)) {
    include = include.filter(k => k !== i);
    if (sort === i) sort = null;
  } else include.push(i);
  edit();
  const input = $("fields").querySelector('input[value="' + i + '"]');
  if (input) input.focus({preventScroll: true});
}
function reorder(index, offset) {
  const target = index + offset;
  const id = include[index];
  if (target < 0 || target >= include.length) return;
  [include[index], include[target]] = [include[target], include[index]];
  edit();
  const row = $("fields").querySelector('input[value="' + id + '"]').closest(".fieldRow");
  (row.querySelector('[data-step="' + offset + '"]:enabled') || row.querySelector("input")).focus();
}
function options(node, ids, empty, active) {
  node.replaceChildren(new Option(empty, ""));
  for (const i of ids) {
    const name = label(table.rows[0][i] || L("blank"));
    node.append(new Option(name, String(i)));
  }
  node.value = active === null ? "" : String(active);
}
function controls() {
  $("columns").hidden = !table;
  if (!table) return;
  const headers = table.rows[0];
  const fragment = document.createDocumentFragment();
  for (const [i, header] of headers.entries()) {
    const position = include.indexOf(i);
    const name = label(header || L("blank"));
    const row = mk("div", "", "fieldRow" + (position >= 0 ? " isOn" : ""));
    const item = mk("label");
    const box = mk("input");
    box.type = "checkbox";
    box.checked = position >= 0;
    box.value = String(i);
    box.onchange = () => choose(i);
    box.setAttribute("aria-label", (i + 1) + ". " + name);
    const caption = mk("span", name);
    if (name !== header) caption.title = label(header, 1024);
    item.append(box, caption);
    row.append(item);
    if (position >= 0) {
      row.append(mk("span", String(position + 1), "order"));
      for (const step of [-1, 1]) {
        const button = mk("button", step < 0 ? "↑" : "↓");
        button.title = L(step < 0 ? "orderEarlier" : "orderLater") + " · " + name;
        button.setAttribute("aria-label", button.title);
        button.dataset.step = String(step);
        button.disabled = position + step < 0 || position + step >= include.length;
        button.onclick = () => reorder(position, step);
        row.append(button);
      }
    }
    fragment.append(row);
  }
  const scroll = $("fields").scrollTop;
  $("fields").replaceChildren(fragment);
  $("fields").scrollTop = scroll;
  text("fieldCount", include.length + " / " + headers.length);
  text("rowCount", (result ? count(result.rows.length - 1) : "—") + " / " + count(table.rows.length - 1));
  options($("where"), headers.map((_, i) => i), L("all"), filter);
  options($("sort"), include, L("unsorted"), sort);
  $("equals").disabled = filter === null;
}
function parse() {
  clearSource();
  try {
    if (mustClear) throw "invalidHold";
    const parsed = Table.parseInput($("source").value, chosenSep());
    if (held) {
      const settings = {...held, delimiter: sepName(parsed.delimiter)};
      const spec = Table.indexes(parsed.rows[0], settings);
      include = spec.columns;
      filter = spec.filter;
      sort = spec.key;
      $("tableId").value = settings.id;
      $("equals").value = settings.filter?.equals || "";
      $("align").value = settings.align;
      held = settings;
    } else {
      include = parsed.rows[0].map((_, i) => i);
    }
    table = parsed;
    if (!scenario) $("raw").open = false;
    refresh(!!held);
  } catch (error) {
    failure = error instanceof Table.TableError ? error : error === "invalidHold" ? error : "readFailed";
    paint();
  }
}

function edit() {
  access++;
  loading = false;
  scenario = "";
  refresh(true);
}
function refresh(lock) {
  invalidate();
  const version = generation;
  try {
    Table.check(include.length, "select");
    const candidate = newRule();
    if (filter !== null) Table.check(candidate.filter.equals.trim(), "filter");
    try {
      Table.indexes(table.rows[0], candidate);
      rule = candidate;
      if (lock || table.rows.length > 1) {held = rule; mustClear = false;}
    } catch (error) {
      // One-time exports can address anonymous columns by position. They
      // must never be rebound to a different file without an explicit reset.
      if (lock || table.rows.length > 1) {held = null; mustClear = true;}
      if (filter !== null || sort !== null || !["headers", "ruleSize", "rule", "id"].includes(error.code)) throw error;
      docFailure = error;
    }
    if (rule && table.rows.length > 1) {
      const {columns, records} = Table.bind(table.rows, rule);
      result = Table.render(table.rows, columns, records, rule.align);
    } else if (rule && (lock || doc !== null)) {
      throw new Table.TableError("noRows");
    } else {
      result = Table.render(table.rows, include, table.rows.map((_, i) => i), $("align").value);
    }
  } catch (error) {
    if (lock && !rule) {mustClear = true; held = null;}
    failure = error instanceof Table.TableError ? error : "readFailed";
  }
  if (result && rule && doc !== null && !failure) {
    checking = true;
    ManagedTable.review(doc, rule.id, result).then(value => {
      if (generation !== version) return;
      review = value;
      checking = false;
      renderReview();
      showResults();
    }).catch(error => {
      if (generation !== version) return;
      docFailure = error instanceof Table.TableError ? error : "readFailed";
      checking = false;
      renderReview();
    });
  }
  paint();
}

function shape(rows, columns) {
  return quantity(rows, "row", "行") + (zh ? "、" : " · ") + quantity(columns, "column", "列");
}

function showResults() {
  $("empty").hidden = !!result;
  $("empty").querySelector("span").textContent = L(failure ? "emptyError" : "empty");
  $("results").hidden = !result;
  $("showPreview").disabled = $("showCode").disabled = $("copy").disabled = $("save").disabled = !result;
  $("rendered").hidden = codeMode;
  $("output").hidden = !codeMode;
  $("showPreview").setAttribute("aria-pressed", String(!codeMode));
  $("showCode").setAttribute("aria-pressed", String(codeMode));
  text("bytes", "");
  text("scope", "");
  text("excluded", "");
  if (!result) return;
  const {md, rows, markers, counts} = result;
  const {inputRows, inputColumns, publishedRows, publishedColumns, tableBytes} = counts;
  text("bytes", quantity(tableBytes, "byte", "字节"));
  text("scope", shape(publishedRows, publishedColumns));
  const left = shape(inputRows - publishedRows, inputColumns - publishedColumns);
  text("excluded", prefix("Excluded " + left, "排除 " + left));
  text("output", label(md, LIMIT_CODE));

  const header = mk("thead"), body = mk("tbody");
  const changed = new Set((review?.positions || []).map(p => p.join(",")));
  let length = 0, cropped = false;
  // Limit DOM work without truncating the underlying Markdown or counts.
  for (let i = 0; i < rows.length; i++) {
    if (i > LIMIT_PREVIEW || i * markers.length >= 4000 || length >= 100000) {
      cropped = true;
      break;
    }
    const tr = mk("tr");
    for (const [j, value] of rows[i].entries()) {
      const aligned = markers[j] === "---:" ? "rightAlign" : markers[j] === ":---:" ? "centerAlign" : "";
      const visible = label(value, Math.max(0, Math.min(3000, 100000 - length)));
      length += visible.length;
      if (visible !== value) cropped = true;
      const cell = mk(i ? "td" : "th", visible, aligned);
      if (!i) cell.scope = "col";
      if (changed.has(i + "," + j)) {
        cell.classList.add("hot");
        cell.title = prefix("Changed position", "此处有变化");
        cell.setAttribute("aria-label", cell.title + " · " + visible);
      }
      tr.append(cell);
    }
    (i ? body : header).append(tr);
  }
  $("preview").replaceChildren(header, body);
  $("trim").hidden = !(codeMode ? md.length > LIMIT_CODE : cropped);
  text("trim", prefix("Shortened preview. Copy and Save include the full public table.",
    "这里显示部分内容。复制和保存均包含完整公开表格。"));
}

function changeNote() {
  const [row, column] = review.positions[0];
  const name = label(result.rows[0][column], 60);
  const record = result.records[row] + 1;
  $("which").hidden = false;
  $("which").append(mk("span", prefix("Table row " + row + " · " + name + " · CSV record " + record,
    "表格第 " + row + " 行 · " + name + " · 原表第 " + record + " 条记录")));
  // A real README can contain sensitive old values. Show the old value only
  // for the built-in, fully synthetic example.
  if (scenario === "change" && sampleDoc) {
    const old = ManagedTable.locate(doc, rule.id).body.split("\n").filter(Boolean)[row + 1];
    const previous = old.slice(2, -2).split(" | ")[column];
    $("which").append(mk("code", previous + " → " + result.rows[row][column]));
  }
}

function renderReview() {
  const id = $("tableId").value;
  const valid = Table.namePattern.test(id);
  const blocked = !!(failure || docFailure || !valid);
  const hasDoc = doc !== null;
  text("docStatus", L(hasDoc ? sampleDoc ? "demoDoc" : "loaded" : "noDoc"));
  $("dropDoc").hidden = !hasDoc;
  $("which").replaceChildren();
  $("which").hidden = true;
  text("markers", valid ? ManagedTable.initial(id) : L("noId"));
  const state = blocked ? "invalid" : review?.state || "none";
  $("saveDoc").disabled = !(review?.text && (state === "stale" || state === "empty"));
  $("saveBlock").disabled = !result || !rule || blocked || checking || state === "conflict";
  $("saveCounts").disabled = !result || checking;
  $("verdict").dataset.state = state;
  const show = (tag, title, detail) => {
    text("statusTag", L(tag));
    text("decision", title);
    text("detail", detail);
  };
  if (blocked) return show("hold", L("invalid"), failure || docFailure ? message(failure || docFailure) : L("noId"));
  if (!result) return show("none", L("noTable"), L("noTableBody"));
  if (checking) return show("none", L("pendingTitle"), "");
  if (!review) return show("none", L("noDocTitle"), L("noDocBody"));
  if (state === "current") return show("pass", L("current"), L("currentBody"));
  if (state === "conflict" || state === "missing") return show("halt", L(state), L(state + "Body"));
  if (state === "empty") return show("update", L("fresh"), L("freshBody"));
  const delta = review.counts.comparison;
  if (!delta) return show("update", L("structure"), L("structureBody"));
  if (!delta.changedCells) return show("update", L("onlyFormat"), L("changedBody"));
  const n = quantity(delta.changedCells, "cell", "个单元格");
  const title = prefix(n + " changed", n + "有变化");
  if (review.positions.length) changeNote();
  show("update", title, L(review.positions.length && !codeMode ? "staleBody" : "changedBody"));
}

function paint() {
  document.documentElement.lang = zh ? "zh-CN" : "en";
  for (const el of document.querySelectorAll("[data-l]")) el.textContent = L(el.dataset.l);
  for (const el of document.querySelectorAll("[data-aria]")) el.setAttribute("aria-label", L(el.dataset.aria));
  text("lang", zh ? "English" : "中文");
  $("lang").lang = zh ? "en" : "zh-CN";
  $("cases").hidden = !scenario;
  text("story", scenario ? L("story" + scenario[0].toUpperCase() + scenario.slice(1)) : "");
  for (const item of document.querySelectorAll("[data-scenario]")) {
    item.setAttribute("aria-pressed", String(scenario === item.dataset.scenario));
  }
  $("notice").hidden = !failure;
  text("notice", failure ? message(failure) : "");
  $("release").hidden = !held && !mustClear;
  $("saveRules").disabled = !rule || !result;
  $("hold").classList.toggle("active", !!held || mustClear);
  const all = table && filter === null && include.length === table.rows[0].length;
  const active = failure ? "fix" : !rule ? "oneTime" : all ? "free" : "held";
  const waiting = mustClear ? "invalidHold" : held ? $("source").value ? "heldWaiting" : "rulesWaiting" : "emptyHint";
  text("hold", L(table ? active : waiting));
  let status = L(loading ? "load" : $("source").value ? failure ? "hold" : "reparse" : "emptyHint");
  if (table) status = L(sepName(table.delimiter)) + " · " + shape(table.rows.length - 1, table.rows[0].length);
  text("status", status);
  $("convert").disabled = loading;
  $("tableId").disabled = loading || (!table && !!held);
  controls();
  showResults();
  renderReview();
}

function demo(key = "change") {
  start();
  scenario = key;
  sampleData = sampleDoc = true;
  held = Table.readRules(examples["public.json"]);
  $("tableId").value = held.id;
  setSep(Table.separators[held.delimiter]);
  doc = examples[key === "manual" ? "manual.md" : "schedule.md"];
  const original = examples[key === "private" ? "private-change.csv" : "after.csv"];
  $("source").value = key === "missing" ? original.replace(",Seats,", ",Capacity,") : original;
  $("raw").open = false;
  parse();
}

function applyRules(raw) {
  const next = Table.readRules(raw);
  held = next;
  mustClear = false;
  $("tableId").value = held.id;
  setSep(Table.separators[held.delimiter]);
  $("align").value = held.align;
  if ($("source").value) parse();
  else paint();
}

function readAgain() {
  access++;
  loading = false;
  if (table) refresh(!!held || mustClear);
  else {
    invalidate();
    paint();
  }
}

async function loadFile(file, type) {
  if (!file) return;
  // Never combine sample content with a user's file. A failed replacement
  // cannot expose old downloads or silently fall back to all columns.
  if (sampleData) start();
  const token = ++access;
  loading = true;
  scenario = "";
  if (type === "table") {
    clearSource();
    $("source").value = "";
  } else if (type === "rules") {
    clearSource();
    held = null;
    mustClear = true;
  } else {
    doc = null;
    sampleDoc = false;
    invalidate();
  }
  paint();
  try {
    if (type === "table") Table.check(file.size <= Table.limits.bytes, "limits");
    if (type === "rules") Table.check(file.size <= Table.limits.rules, "ruleSize");
    if (type === "document") Table.check(file.size <= Table.limits.document, "document");
    const raw = Table.decode(await file.arrayBuffer(), type);
    if (token !== access) return;
    loading = false;
    if (type === "table") {
      $("source").value = raw;
      parse();
    } else if (type === "rules") {
      applyRules(raw);
    } else {
      Table.check(Table.valid(raw), "document");
      doc = raw;
      readAgain();
    }
  } catch (error) {
    if (token !== access) return;
    loading = false;
    failure = error instanceof Table.TableError ? error : "readFailed";
    paint();
  }
}

function selectFile(button, input, type) {
  $(button).onclick = () => $(input).click();
  $(input).onchange = () => {
    const file = $(input).files[0];
    $(input).value = "";
    if (file) loadFile(file, type);
  };
}
selectFile("open", "file", "table");
selectFile("loadRules", "ruleFile", "rules");
selectFile("openDoc", "docFile", "document");

$("clear").onclick = $("release").onclick = reset;
$("demo").onclick = () => demo();
for (const item of document.querySelectorAll("[data-scenario]")) {
  item.onclick = () => demo(item.dataset.scenario);
}
$("lang").onclick = () => {
  zh = !zh;
  text("copied", "");
  paint();
};
$("paste").onclick = () => {
  $("raw").open = true;
  $("source").focus();
};
$("source").oninput = () => {
  const value = $("source").value;
  if (sampleData) {
    start();
    $("source").value = value;
  }
  loading = false;
  access++;
  clearSource();
  paint();
};
$("delimiter").onchange = () => {
  scenario = "";
  access++;
  loading = false;
  clearSource();
  paint();
};
$("convert").onclick = () => {
  if (!loading) parse();
};
$("align").onchange = edit;
$("where").onchange = () => {
  const value = $("where").value;
  filter = value === "" ? null : Number(value);
  $("equals").value = "";
  edit();
  if (filter !== null) $("equals").focus();
};
$("equals").oninput = edit;
$("sort").onchange = () => {
  const value = $("sort").value;
  sort = value === "" ? null : Number(value);
  edit();
};
$("tableId").oninput = () => {
  if (table) edit();
  else renderReview();
};
$("dropDoc").onclick = () => {
  doc = null;
  sampleDoc = false;
  scenario = "";
  readAgain();
};
function setMode(code) {
  codeMode = code;
  showResults();
  renderReview();
}
$("showCode").onclick = () => setMode(true);
$("showPreview").onclick = () => setMode(false);
$("save").onclick = () => {
  if (result) save("table.md", result.md);
};
$("saveRules").onclick = () => {
  if (rule && result) save("rules.json", json(rule), "application/json");
};
$("saveCounts").onclick = () => {
  if (result && !checking) save("counts.json", json(review?.counts || result.counts), "application/json");
};
$("saveBlock").onclick = async () => {
  if (!rule || !result || $("saveBlock").disabled) return;
  const version = generation;
  try {
    const raw = await ManagedTable.block(rule.id, result.md);
    if (version === generation) save("table-block.md", raw + "\n");
  } catch (error) {
    if (version !== generation) return;
    docFailure = error instanceof Table.TableError ? error : "readFailed";
    renderReview();
  }
};
$("saveDoc").onclick = () => {
  if (!$("saveDoc").disabled && review?.text) save("README.updated.md", review.text);
};
$("copy").onclick = async () => {
  if (!result) return;
  const version = generation;
  try {
    await navigator.clipboard.writeText(result.md);
    if (version === generation) text("copied", L("copied"));
  } catch {
    if (version === generation) {
      setMode(true);
      text("copied", L("blocked"));
    }
  }
};
$("offline").onclick = () => save(fileName, pristine, "text/html");
document.addEventListener("dragover", event => {
  if (!event.dataTransfer.types.includes("Files")) return;
  event.preventDefault();
  document.body.classList.add("drag");
});
document.addEventListener("dragleave", event => {
  if (!event.relatedTarget) document.body.classList.remove("drag");
});
document.addEventListener("drop", event => {
  if (!event.dataTransfer.types.includes("Files")) return;
  event.preventDefault();
  document.body.classList.remove("drag");
  const files = event.dataTransfer.files;
  if (files.length === 1) {
    const file = files[0];
    if (/\.(csv|tsv|txt)$/i.test(file.name)) return loadFile(file, "table");
    if (/\.json$/i.test(file.name)) return loadFile(file, "rules");
    if (/\.(md|markdown)$/i.test(file.name)) return loadFile(file, "document");
  }
  access++;
  loading = false;
  invalidate();
  failure = "oneFile";
  paint();
});

// Put the preview first on a phone, including in the keyboard reading order.
const compact = matchMedia("(max-width:850px)");
const right = document.querySelector(".right");
function arrange() {
  const pane = compact.matches ? right : $("inputs");
  if ($("work").firstElementChild !== pane) $("work").prepend(pane);
}
function jump(id) {
  $(id).focus({preventScroll: true});
  $(id).scrollIntoView({block: "start"});
}
$("jumpInputs").onclick = () => jump("inputs");
$("jumpPreview").onclick = () => jump("previewPane");
compact.addEventListener("change", arrange);
arrange();
demo();
