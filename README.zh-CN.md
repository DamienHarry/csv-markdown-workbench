# CSV Markdown Workbench

[打开四组交互示例](https://damienharry.github.io/csv-markdown-workbench/) · [English](README.md) · [命令行](#cli-and-ci) · [MIT](LICENSE)

**内部表格里，哪些内容可以放进 README？** 选定公开列和筛选条件，保存规则。下次拿到新导出，即使表格增加了内部列、打乱了行列顺序，也能复用规则，在本机或 CI 中核对差异。

网页版是一个[独立 HTML 文件](index.html)，下载原始文件或在网页里点「离线版」即可。命令行只需 Node.js 22+，与网页共用[表格解析](src/table.cjs)和[文档核对](src/document.cjs)逻辑。

## 这份说明也在用它

工作坊原表有五条记录、六列数据。[发布规则](examples/public.json)只保留三场公开活动，按时间排序，排除负责人、内部备注和状态列。10:15 场次的名额从 12 改成了 5。CI 每次会把下表和 [after.csv](examples/after.csv) 对照。

<!-- csv-table:workshops start sha256=a6148edd3ade55a45a65455b793c334d78dbeb16aa66e96719fae7f236673026 -->

| Time | Workshop | Seats |
| :--- | :--- | ---: |
| 09:30 | Sky maps | 8 |
| 10:15 | A &#124; B lab | 5 |
| 11:00 | Light trails | 6 |

<!-- csv-table:workshops end -->

| 切换示例 | 核对结果 |
| --- | --- |
| [名额变了](examples/after.csv) | 只有一格变化。公开表格第 2 行对应原表第 6 条记录，原表记录号包含表头。 |
| [只改备注](examples/private-change.csv) | 相比[原始版本](examples/before.csv)，行列顺序、备注和人员信息都变了。公开表格保持原样。 |
| [手动改表](examples/manual.md) | 有人直接改了 README 里的名额。停止更新，留给维护者核对。 |
| 少了一列 | 把 `Seats` 改名为 `Capacity`，工具会停止导出，避免错选相邻的列。 |

![表格中只有一格名额发生变化，核对区给出对应的原始记录号](docs/review-zh.png)

## 从内部表格到公开页面

1. 打开 CSV、TSV，或直接粘贴电子表格区域后点「转换」。自动识别逗号、制表符和分号，遇到歧义请手动选择。
2. 首次转换默认**选中全部行和列**。取消勾选内部列。字段旁的数字代表公开表格中的位置，可用 ↑ 和 ↓ 调整。
3. 按需筛选，例如只保留 `Status` 精确等于 `Public` 的行，筛选列可以不公开。需要稳定排序时，选一个值唯一的公开列作为排序键。
4. 核对预览。「复制 Markdown」和「保存 table.md」都包含所有入选记录。点「保存规则」留给下一次导出。
5. 如需维护 README，设置表格标识，点「保存表格区块」，把包含首尾注释的完整区块放到文档顶层，前后留空行。也可以先用下面两行建立空区块。

```md
<!-- csv-table:workshops start -->
<!-- csv-table:workshops end -->
```

下次导入规则、新数据和 Markdown 文档，核对高亮的位置，再另存副本。同一次使用中，有效的选择会按列名自动保留。处理无关的表格时，点「重新开始」清空原表、文档和规则。

## <a name="cli-and-ci"></a>命令行和持续集成

在仓库根目录运行。第一条只读检查这份中文说明。第二条根据旧日程**新建副本**，结果应与 [published.md](examples/published.md) 一致。

```sh
node table.cjs examples/after.csv --rules examples/public.json --document README.zh-CN.md --check
node table.cjs examples/after.csv --rules examples/public.json --document examples/schedule.md --output schedule.updated.md
```

| 退出码 | 含义 |
| --- | --- |
| `0` | 内容已同步、转换成功或写入成功。 |
| `1` | 只读检查发现待更新或空区块，或发现手工改动、缺少匹配的区块，无法写入。 |
| `2` | 数据、规则或标记格式有误，或文件读写失败。 |

使用 `--document` 时，标准输出只包含统计和状态 JSON。表头和行列数相同时，`comparison` 会统计值发生变化的位置。行移动可能造成多个位置变化，遇到增删行请核对整张表。

```sh
# 分别输出公开表格、可直接粘贴的区块、统计
node table.cjs examples/after.csv --rules examples/public.json
node table.cjs examples/after.csv --rules examples/public.json --format block
node table.cjs examples/after.csv --rules examples/public.json --format counts

# 普通转换会保留全部行和列
node table.cjs examples/before.csv --delimiter comma --align left
```

建议用 `--output 新路径` 另存副本。把 `--check` 明确改为 `--update` 才会直接更新原文档，仅限需要填入的空区块或校验通过的已生成区块。工具会重新检查原文件，用同目录的临时文件替换它，拒绝修改链接、只读文件或带特殊权限位的文件。检查过程不加文件锁，请在可信目录下操作、避免并发编辑并保留备份。系统支持时会保留普通权限位，所有者、ACL、扩展属性等元数据可能变化。

## 规则与边界

- [public.json](examples/public.json) 是完整的 `csv-table/1` 示例。`columns` 按公开顺序排列。`filter` 和 `key` 可为 `null`。筛选区分大小写，保留空格。没有匹配行就停止。排序键必须非空且唯一，按 UTF-16 码元顺序比较。时间请补齐前导零，日期推荐 ISO 格式。
- 精确匹配列名。表头需非空、唯一，不含首尾空格、制表符和换行。经 NFKC 规范化并转小写后重名也会停止。表头缺失或重复时可按位置做一次性转换，修正后才能复用规则。
- 文件使用 UTF-8，可带 BOM。原表最多 2 MB，粘贴上限为 200 万个 UTF-16 码元。最多 200 列、5 万条数据、含表头共 25 万个单元格。规则最多 128 KiB，生成表格和文档各限 8 MiB，文档最多 12 万行。预览会限制行数、单元格和长文本的显示长度，导出保留所有入选数据。
- 支持引号包裹的分隔符、双写引号和多行内容。转义竖线和行内标记，多行内容用 `<br>` 分隔。固定的 span 标签可减少常见网址和邮箱被自动转换为链接的情况。不同平台仍可能自动生成链接、合并空格或加入特定格式，请检查实际渲染结果。
- 同一文档内表格标识须唯一，以英文字母开头，最多 48 位，可包含英文字母、数字、下划线和单个连字符。标记识别面向普通顶层 Markdown，会跳过常见围栏代码块。请避开列表、嵌套 HTML 和模板。公开的 SHA-256 校验值用于发现手工改动，任何人都能重新计算，不能证明文件来源。
- 指定区块以外的内容保持原样，包括 BOM 和换行。支持 LF、CRLF。遇到冲突先核对手改内容，将必要修改合并回原表，再手动粘贴新的区块或恢复可信版本。

## 分享前检查

网页在本机处理数据，处理过程不发起网络请求，也不会把会话数据写入浏览器存储。「离线版」只包含程序和示例。公开表格中仍可能有敏感文字，规则文件包含列名和筛选值，文档副本保留表格外的全部内容。「仅导出统计」省略列名、原值和路径，仍包含数据规模和变化数量。打开源码链接或发布到 GitHub 是单独的操作，请勿把敏感的原表和规则放进公开仓库或公共 CI 日志。

## 开发与验证

```sh
node build.cjs
node build.cjs --check
node --test build.test.cjs publish.test.cjs test.cjs
```

修改 [src](src) 后重新生成页面。构建会嵌入示例、样式和脚本，并按内容哈希设置安全策略。[只读工作流](.github/workflows/verify.yml)同时核对两份说明中的表格。可选[浏览器测试](browser_test.py)使用 Python 3.10+、Playwright 及其浏览器。将 `TEST_ENGINE` 设为 `chromium`、`firefox` 或 `webkit` 后运行 `python browser_test.py`。测试使用内存样例，覆盖中英文、下载、错误恢复和快速换文件。

欢迎提交最小化、虚构的复现样例与预期 Markdown。请勿上传私人表格或文档。
