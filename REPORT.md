# When does a highlight survive?

The [Web Annotation data model](https://www.w3.org/TR/annotation-model/#text-quote-selector) describes positions and quotations with context. [Hypothesis](https://web.hypothes.is/blog/fuzzy-anchoring/) describes reattaching annotations after edits. Here the editorial question is narrower. Given two exact strings and one edit budget, which placements of a quotation can be ruled out? A fuzzy relocation can still be useful after a rewrite or a paragraph move. QuoteTrail requires a verbatim contiguous copy in an order-preserving alignment.

## Two drafts, four comparisons

The Library of Congress [Nicolay copy](https://www.loc.gov/exhibits/gettysburg-address/ext/trans-nicolay-copy.html) and [Hay draft](https://www.loc.gov/exhibits/gettysburg-address/ext/trans-hay-draft.html) supply 1,280 and 1,438 characters. The extraction omits emphasis, decodes the long dash and separates paragraphs with two line feeds. The optional source check compares every character. These are historical transcriptions. The highlighted spans are test selections. No historical edit sequence or human labels are assumed.

Select every maximal run of ASCII letters in the source, retaining repeated words as separate queries. Candidate targets can start inside a word. Score all 239 at minimum cost 237. Counts below describe placements under the model. The third column counts admissible choices for which other explanations also exist. An abstention includes any case sent to review.

| Policy | Forced position chosen | Possible but ambiguous | Impossible at 237 | Abstain |
|---|---:|---:|---:|---:|
| Same offsets without checking text |24|0|215|0|
| First literal copy |107|2|124|6|
| Nearest literal start, earlier on ties |164|4|65|6|
| One minimum path, delete first on backtracking ties |213|4|0|22|
| Emit only forced locations |213|0|0|26|

The single-path comparison found all forced positions just as well. Its four additional guesses might match what an editor wants. The audit identifies which guesses need review. Eight words are ambiguous and 18 have no surviving path at 237. All 213 forced locks also fit one path at 237. [Per-word results](results/study.json) retain baseline choices, alternatives and disruption margins. [A separate BigInt frontier calculation](tests/counts.mjs) counted 29,576,864,112,620,293,324,800 optimal paths. For each possible run it multiplies counts of optimal prefixes and suffixes. Disjoint placement counts sum to the intact count. This check reproduced all 239 classifications. Counts do not imply probabilities.

## Why the algorithm works

Let F(i,j) be the minimum cost to consume i source and j target scalars. Let R(i,j) be the remaining cost. Both use a directed grid with insertion I, deletion D and mismatch X of cost one and equal diagonal = of cost zero.

1. For source [s,e) and each literal start t found by KMP, the minimum intact cost is F(s,t) + R(e,t+e−s). Between these vertices the required diagonal run is free. Concatenating the minimum paths achieves the bound.
2. Every break uses a deletion or mismatch in rows s through e−1, or an insertion after i consumed characters with s < i < e. Conversely any such edge breaks the run. Minimize F(tail) + 1 + R(head) over that union. Keeping just the cheapest edge of each type per row suffices. A cheapest witness may contain several breaks.
3. Each outcome is possible exactly when its minimum fits the budget. A forced location requires a single possible placement and no possible break. If an optimal path keeps a quotation, any one equal diagonal in it can become a deletion plus insertion. Thus **slack of two or more can never certify a forced quote**. Higher slack is useful for investigating alternative locations.
4. For joint checks, prohibit all deletions and substitutions on locked source rows, disallow insertions in locked gaps, and optionally require a specific target index per matched row. The remaining graph represents exactly the common paths. In 000 → 0000 the first and last source letters can separately map to target indices 1 and 2 at cost one. Together they cost three. In aa → a both cannot survive at any cost.

For lengths m and n, preprocessing uses O((m+1)(n+1)) time and memory. Two 16-bit tables occupy about 64 MiB at the limit. Costs are bounded by 8,192 so 65,535 safely marks unreachable vertices. Each audit takes O(m+n+k log k) for k literal copies including ranking and witness construction. A joint solve uses one fresh suffix table plus work linear in total lock lengths. No worker or server processes the text. Keep one prepared index per pair to amortize the grid.

## Reproduction and review

```sh
sh tests/run.sh
BENCH=1 sh tests/run.sh
node tests/transcripts.mjs
npm ci --ignore-scripts --no-audit --no-fund
BROWSER=1 CAPTURE="$(mktemp -d)" sh tests/run.sh
```

The first two commands run offline. Transcript refresh requires curl and network. The last two need a populated npm cache or registry access and Chromium (set CHROMIUM to its executable). Use a short system temporary path for the Chromium socket. Tests use Playwright 1.62.1 (Apache-2.0) and axe-core 4.11.0 (MPL-2.0). Neither ships in the static application. Browser checks at 1280, 390 and 320 CSS pixels include reload, keyboard, touch emulation, two languages, axe, path navigation, text selection, failed import, blank revision, literal markup, 12 downloaded reports and offline verification. These are Chromium viewport checks. Physical phones, screen readers and other engines remain untested.

[Enumeration](results/oracle.txt) covers all 961 binary pairs through length four plus 160 seeded multilingual pairs, 268,665 paths, 15,634 audits, 33,800 witness replays and 32,686 joint cases. A deliberately wrong equal diagonal fails independent replay even at the correct total cost. A [changed verdict](results/corrupt.json) must fail CLI and browser checks. Verification checks internal consistency only. Someone can substitute an entirely different valid input and report.

[Linux measurements](results/bench.txt) use separate Node 24.22.3 processes for each policy and input, including preparation and 100 queries on the same 4,000 by 4,000 strings. Startup, fixture generation and disk output are excluded. Each has a 5 s and 256 MiB gate. The repeated-letter run took 524 ms and 116,500 KiB for full audits, versus 142 ms and 68,144 KiB for one traceback. The edited synthetic run took 399 ms and 104,164 KiB versus 90 ms and 68,460 KiB. Literal searches were faster still. Each number is a single measurement, not a throughput estimate. Real text results should not be generalized to other languages or edit histories.
