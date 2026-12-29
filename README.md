# CSV Markdown Workbench

Convert CSV or TSV into a GitHub Markdown table with a rendered preview and configurable column alignment. 把 CSV 或制表符分隔的数据转换成 GitHub Markdown 表格，预览并导出。

[Open the live app](https://damienharry.github.io/csv-markdown-workbench/)

## Try it

Download [index.html](./index.html) and open it in a modern browser. The application runs entirely on your device, with no install, account, API key, or build step.

## Example

Paste the included sample and choose **Convert**. The “Minutes” column aligns right. A comma inside a quoted field stays in that cell. Multiline fields use a line break in the Markdown output. Pipes, HTML brackets and common inline Markdown characters are escaped to keep cell contents literal.

Supports comma, tab and semicolon delimiters, double-quoted fields, doubled double quotes, CRLF and UTF-8 byte-order marks. The first row becomes the header. Uneven row widths and unclosed quotes produce errors. Export includes every row, even when the preview is shortened.

## Contributing

If you find an edge case, open an issue with a small, non-sensitive input, the expected output, and the browser you used. Fixes and accessibility improvements are welcome.

## License

[MIT](./LICENSE).

## Publish only the columns you need

Open a UTF-8 file or paste tabular text. **Detect** tries comma, tab and semicolon. If multiple delimiters fit, select one explicitly. Uncheck a column such as a private note. The preview, Markdown, clipboard and download are built from the remaining columns. Changing alignment preserves your selection. Replacing input or changing delimiter resets it. Always review the output for sensitive content in the remaining cells.

Files are limited to 2 MB, pasted input to two million UTF-16 code units. A table fits up to 200 columns, 50,000 data rows and 250,000 cells including headers. Clipboard access depends on browser permissions. The Markdown download works offline.

**按列导出**　可直接打开 UTF-8 文件或粘贴 Excel 区域。自动识别有歧义时请手动选择分隔符。取消勾选的列会从预览、复制和下载中一并去除。更换数据或分隔符后，请重新选择列。

Use Node 18+ and `node --test test.cjs` to run the parser and export tests.
