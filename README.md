# QuoteTrail

[Try QuoteTrail · 在线体验](https://loaff123.github.io/quotetrail/)

"The living" occurs in both drafts of the Gettysburg Address. Keeping the Nicolay highlight on those words in the Hay draft costs at least 242 edits. The documents can be aligned in 237. An exact search alone misses that difference.

QuoteTrail helps editors check which plain-text annotations can move automatically under a stated edit model. Try the second bell example. Choose each of the two locations, then break the highlight. All three explanations cost 15 edits. The strip shows where the paths differ. Use **Edit texts** and select a passage in A with the pointer or Shift and arrow keys. Switch to **Nicolay → Hay** and allow five extra edits to see the historical example change.

## Run offline

Node.js 22.12 or later. No installation for the core.

```sh
node cli.mjs
node cli.mjs --audit results/input.json
node cli.mjs --joint results/conflict.json
node cli.mjs --example > drafts.json
node cli.mjs --batch drafts.json
node cli.mjs --verify results/report.json
sh tests/run.sh
```

For a local browser, run `sh build.sh` once and serve the new directory with `python3 -m http.server 8000 --bind 127.0.0.1 --directory dist`. Visit <http://127.0.0.1:8000/quotetrail/>. The build requires an unused output directory.

## Reading a report

```json
{"source":"aa","target":"a","start":0,"end":1,"exact":"a","slack":0}
```

The result is **ambiguous**. Keeping the first letter gives `=D`, deleting it gives `D=`. Both cost one. A **forced** quote survives at one fixed position on every path within budget. A **broken** quote has no intact location within budget. One insertion, deletion or unequal substitution costs one. A copy costs zero. An insertion strictly inside the quote breaks it. The budget is the minimum edit distance plus integer slack from 0 to 10. At +2 a delete and reinsert can disrupt even identical text.

- Use UTF-8 JSON files up to 1 MiB. Each text allows 4,096 Unicode scalars. Offsets start at zero, end excluded. Include `exact` to detect stale offsets. Reports list all literal placements, even outside budget, plus up to two cheapest intact paths and a cheapest disruption. Browser import checks a complete saved report with LF line breaks, up to 1,000,000 bytes. It restores the comparison with the cheapest path selected. Reports include both full texts. Keep sensitive documents offline.
- Batch accepts `source`, `target`, optional `slack` and 1–4,096 `spans` with start, end and optional exact. Only forced rows emit candidate position and quote selectors with up to 32 context scalars on either side. Check text extraction and grapheme boundaries before adapting them to Web Annotation. There is no HTML or PDF coordinate conversion.
- Joint accepts the two texts and up to 4,096 `locks` in the same span format. Add `at` to pin an exact target offset or omit it to allow any copy. Compare the returned cost with your budget. A null cost means no ordered path can satisfy all locks. For the example above each letter can survive alone but they cannot both use the same target.
- Whitespace, punctuation and combining marks count. There is no normalization, transposition, semantic model or evidence of author intent. Use short comparable passages. The browser computes synchronously and can pause on long documents. The path overview compresses long runs to pixels. Use the individual columns and JSON for exact inspection.

See [the study and algorithm](REPORT.md), [release gates](ACCEPTANCE.md) and [license](LICENSE). Code and original examples are MIT. The 1863 texts are public domain.

## 简体中文

两份葛底斯堡演说手稿都有 “the living”。但从尼科莱稿迁到海稿，保留这处连续高亮至少要编辑 242 次，两份全文的最小编辑距离只有 237。这个差值能提醒编辑复核仅凭原句搜索得到的结果。

打开第二次钟声案例，依次选择两个落点和中断路径，三者都只需 15 次编辑。点击“编辑文本”，用鼠标或 Shift 加方向键在原文 A 中选择片段。切到尼科莱稿与海稿，把额外编辑次数调到 5，可看到原本断开的高亮出现可行落点。

Node.js 22.12 以上，运行 `node cli.mjs` 查看真实稿件，`sh tests/run.sh` 离线复测。完整命令见上文。网页在浏览器内计算，保存的 JSON 会包含两份全文。导入仅接受换行为 LF 的完整报告，恢复后默认选择代价最低的路径。

每篇最多 4,096 个 Unicode 标量，位置从零开始，含起点不含终点。一次增删或替换计 1，复制计 0。预算等于最少次数加 0 到 10 次余量。所有允许路径都指向同一位置才判定唯一。没有完整落点时判定中断，其余情况需复核。多给两步就能删除再插入相同字符，因此即使文本完全一致也可能中断。

批量模式仅为唯一落点给出位置与原文选择器。联合模式可检验多个选区能否同时保留，可选用 at 固定目标位置，代价为 null 表示不可能。标点、空格和组合附标均参与比较，码点边界可能切开可见字符。工具不转换网页或 PDF 坐标，不能推断作者意图。长文宜先截取上下文一致的片段。详见[技术报告](REPORT.md)。
