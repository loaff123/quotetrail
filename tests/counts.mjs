// Independent check on long inputs. Sum path multiplicities through literal
// runs, retaining BigInts only at query endpoints and along the frontier.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { examples } from '../examples.mjs'
const { source: a, target: b } = examples[1]
const { rows, summary } = JSON.parse(readFileSync('results/study.json', 'utf8'))
assert.equal([...a].length, a.length)
assert.equal([...b].length, b.length)
const hits = rows.map(({ start, end, exact }) => {
  const list = []
  for (let j = b.indexOf(exact); j >= 0; j = b.indexOf(exact, j + 1))
    list.push({ i: start, j, u: a.length - end, v: b.length - j - exact.length })
  return list
})
function sweep(x, y, row, col, key) {
  const taps = Array.from({ length: x.length + 1 }, () => [])
  for (const h of hits.flat()) taps[h[row]].push(h)
  let prev = Array.from({ length: y.length + 1 }, (_, n) => [n, 1n])
  for (let i = 0; i <= x.length; i++) {
    if (i) {
      const cur = [[i, 1n]]
      for (let j = 1; j <= y.length; j++) {
        const [del, dn] = prev[j],
          [ins, inCount] = cur[j - 1],
          [diag, cn] = prev[j - 1]
        const align = diag + Number(x[i - 1] !== y[j - 1])
        const d = Math.min(del + 1, ins + 1, align)
        cur.push([
          d,
          (d === align ? cn : 0n) + (d === del + 1 ? dn : 0n) + (d === ins + 1 ? inCount : 0n),
        ])
      }
      prev = cur
    }
    for (const h of taps[i]) h[key] = prev[h[col]]
  }
  return prev.at(-1)
}
const [dist, total] = sweep(a, b, 'i', 'j', 'left')
const reverse = (s) => [...s].reverse().join('')
assert.deepEqual(sweep(reverse(a), reverse(b), 'u', 'v', 'right'), [dist, total])
assert.equal(dist, summary.distance)
for (const [k, list] of hits.entries()) {
  let count = 0n
  const possible = []
  for (const h of list) {
    if (h.left[0] + h.right[0] === dist) {
      count += h.left[1] * h.right[1]
      possible.push(h.j)
    }
  }
  assert(count <= total)
  assert.deepEqual(possible, rows[k].possible)
  assert.equal(
    rows[k].status,
    !count ? 'broken' : count === total && possible.length === 1 ? 'forced' : 'ambiguous',
  )
}
console.log('Verified', rows.length, 'words across', total.toString(), 'minimum paths')
