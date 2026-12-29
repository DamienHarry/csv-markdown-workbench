# CSV Markdown Workbench

[Try the four cases](https://damienharry.github.io/csv-markdown-workbench/) · [简体中文](README.zh-CN.md) · [CLI](#check-in-ci) · [MIT](LICENSE)

**Which part of an internal spreadsheet belongs in the README?** Pick the columns and rows once. Reuse the same rules on the next export, even if somebody adds a column or rearranges the sheet. Check the result locally or in CI.

The browser version is a [single HTML file](index.html). Download its raw contents, or use **Save app**. The CLI uses only Node.js 22+ built-ins. Both run the [same parser](src/table.cjs) and [document checks](src/document.cjs).

## A real check on this page

The workshop export has five records and six columns. The [rules](examples/public.json) take three public sessions, sort by `Time` and leave out the owner, notes and status. The seat count at 10:15 went from 12 to 5. CI checks this table against [after.csv](examples/after.csv).

<!-- csv-table:workshops start sha256=a6148edd3ade55a45a65455b793c334d78dbeb16aa66e96719fae7f236673026 -->

| Time | Workshop | Seats |
| :--- | :--- | ---: |
| 09:30 | Sky maps | 8 |
| 10:15 | A &#124; B lab | 5 |
| 11:00 | Light trails | 6 |

<!-- csv-table:workshops end -->

| Switch the example | What the check finds |
| --- | --- |
| [Seats changed](examples/after.csv) | One changed cell. Public row 2 maps to source record 6, counting the header. |
| [Private edits](examples/private-change.csv) | No public change, even though the columns and records moved since [before.csv](examples/before.csv). |
| [Manual edit](examples/manual.md) | The generated block was edited in the README. The update stops. |
| Missing column | Rename `Seats` to `Capacity`. The check stops instead of picking a neighboring column. |

![A table with one changed seat count and the corresponding CSV record](docs/review-en.png)

## Publish a table

1. Open CSV or TSV, or paste spreadsheet cells and select **Convert**. Detection tries comma, tab and semicolon. Pick a delimiter if multiple interpretations fit.
2. Uncheck internal columns. Use ↑ and ↓ to change publication order. The small numbers give the output positions. A fresh table starts with **all rows and columns selected**.
3. Optionally filter on one exact value, such as `Status` equal to `Public`. The filter column can remain private. For stable ordering, choose a unique visible key.
4. Review the public preview. **Copy Markdown** and **Save table.md** include every selected row, even when the preview is shortened. Use **Save rules** for the next export.
5. For an existing document, choose a table ID, then **Save table block**. Paste the entire block, including both comments, at the top level with a blank line on either side. You can also begin with an empty pair.

```md
<!-- csv-table:workshops start -->
<!-- csv-table:workshops end -->
```

Next time, load the saved rules, open the new data and open your Markdown file. Review the highlighted positions and save a separate copy. In the same browser session, a valid selection follows column names automatically. **Start over** clears the document, data and rules for an unrelated sheet.

## Check in CI

Run these commands at the repository root. The first checks this README without writing. The second writes a **new** file from an older schedule. Compare the result with [published.md](examples/published.md).

```sh
node table.cjs examples/after.csv --rules examples/public.json --document README.md --check
node table.cjs examples/after.csv --rules examples/public.json --document examples/schedule.md --output schedule.updated.md
```

| Exit | Meaning |
| --- | --- |
| `0` | Current, converted or successfully written. |
| `1` | A read-only check found a stale or empty block, or an edit or missing block prevented a write. |
| `2` | Invalid input or rules, ambiguous markers, read failure or write failure. |

With `--document`, stdout is counts and status JSON. `comparison` counts changed positions only when headers and dimensions match. A row move can change several positions. Inspect the full table for insertions or removals.

```sh
# Print only the selected Markdown, an insertable block, or just the counts
node table.cjs examples/after.csv --rules examples/public.json
node table.cjs examples/after.csv --rules examples/public.json --format block
node table.cjs examples/after.csv --rules examples/public.json --format counts

# Plain conversion includes every column and row
node table.cjs examples/before.csv --delimiter comma --align left
```

Use `--output PATH` for a new file. Explicit `--update` in place of `--check` replaces the original file **only** when a blank or intact generated block needs updating. It rechecks the file and uses a same-directory rename. It refuses linked, read-only and special-mode targets on change. This is an optimistic check without locking. Avoid concurrent editors, use a trusted local directory and keep a backup. Basic permission bits are retained where supported. Ownership, ACLs, extended attributes and other metadata may change.

## Rules and limits

- [public.json](examples/public.json) is a complete `csv-table/1` rule. `columns` is ordered. `filter` and `key` may be `null`. Filters preserve case and spaces. No matches stop publication. Keys are nonblank, distinct and sorted by UTF-16 code unit order. Use padded times or ISO dates for chronological sorting.
- Matching uses exact names. Rules require unique nonblank headers without surrounding spaces, tabs or line breaks. Headers colliding after NFKC and lowercase are rejected. An anonymous or repeated header permits one-time positional conversion. Fix the header before you reuse a selection.
- Files use UTF-8 with optional BOM. Up to 2 MB of CSV, 2 million pasted UTF-16 code units, 200 columns, 50,000 data rows and 250,000 cells including the header. Rules fit 128 KiB. Tables and documents each fit 8 MiB. Documents allow 120,000 lines. The preview caps rows, cells and long text. Exports use all selected data.
- Fields support quoted delimiters, doubled quotes and line breaks. Pipes and inline markup are escaped. Multiline fields use `<br>`. Fixed spans discourage common URL and email autolinks. Markdown renderers can still turn text into links, collapse whitespace or apply site-specific extensions. Always review the rendered output.
- Use unique IDs starting with an ASCII letter and containing up to 48 letters, digits, underscores or single hyphens. The marker reader handles ordinary top-level Markdown and skips common fenced examples. Keep markers outside lists, nested HTML and templates. The public SHA-256 checksum detects accidental edits to generated text. Anyone can recompute it. It does not authenticate the file.
- The document keeps the original text outside the selected block, including BOM and line endings. LF and CRLF are supported. For a conflict, inspect the manual changes first. Reconcile them with the source, then deliberately paste a fresh block or restore a trusted copy.

## What leaves your computer

The app makes no network calls for processing and stores no session data in browser storage. **Save app** downloads the example app without your input. Public table exports can still disclose sensitive values. Rules include field names and filter values. Updated documents contain all surrounding text. **Counts only** omits names, values and paths, but reveals sizes and change counts. Opening a source link or publishing to GitHub is a separate action. Keep private data and rules out of public repositories and public CI logs.

## Develop

```sh
node build.cjs
node build.cjs --check
node --test build.test.cjs publish.test.cjs test.cjs
```

Edit [src](src), then regenerate the checked-in page. The build embeds the examples, CSS and JavaScript with a hash-based content security policy. The [read-only workflow](.github/workflows/verify.yml) also checks both README tables. Optional [browser tests](browser_test.py) use Python 3.10+, Playwright and a Playwright browser. Run `python browser_test.py` with `TEST_ENGINE` set to `chromium`, `firefox` or `webkit`. The fixtures are served from memory and exercise both languages, downloads, error recovery and rapid replacements.

Issues with small synthetic inputs and expected Markdown are welcome. Please omit private spreadsheets and documents.
