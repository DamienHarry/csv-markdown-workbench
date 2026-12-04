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
