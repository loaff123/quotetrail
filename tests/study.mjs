import { examples } from '../examples.mjs'
import { prepare, joint } from '../engine.mjs'
import { names, baseline, single } from './baselines.mjs'
import assert from 'node:assert/strict'
const { source, target } = examples[1]
const a = [...source],
  b = [...target],
  index = prepare(source, target)
const picks = names.map((n) => baseline(n, a, b))
assert.equal(index.distance, single(a, b).distance)
const rows = []
for (const match of source.matchAll(/[A-Za-z]+/g)) {
  const start = [...source.slice(0, match.index)].length,
    end = start + match[0].length
  const s = { start, end, exact: match[0] },
    r = index.auditSpan(s)
  const opt = r.placements.filter((p) => p.cost === index.distance)
  const forced = r.status === 'forced' ? opt[0].at : null
  const choices = picks.map((p) => p(s))
  if (choices[3] === null) assert.equal(r.breakCost, r.distance)
  else assert(opt.some((p) => p.at === choices[3]))
  assert(r.breakCost <= index.distance + 2)
  rows.push({
    ...s,
    status: r.status,
    breakExtra: r.breakCost - index.distance,
    possible: opt.map((p) => p.at),
    forced,
    choices,
  })
}
const locks = rows.filter((r) => r.forced !== null).map((r) => ({ ...r, at: r.forced }))
assert.equal(joint({ source, target, locks }).cost, index.distance)
const summary = {
  distance: index.distance,
  words: rows.length,
  forced: locks.length,
  ambiguous: rows.filter((r) => r.status === 'ambiguous').length,
  broken: rows.filter((r) => r.status === 'broken').length,
}
for (const [i, name] of names.entries()) {
  const tally = { forcedCorrect: 0, ambiguousPossible: 0, impossible: 0, abstain: 0 }
  for (const r of rows) {
    const at = r.choices[i]
    tally[
      at === null
        ? 'abstain'
        : r.forced === at
          ? 'forcedCorrect'
          : r.possible.includes(at)
            ? 'ambiguousPossible'
            : 'impossible'
    ]++
  }
  summary[name] = tally
}
console.log(JSON.stringify({ summary, names, rows }, null, 2))
