// Exhaustive oracle. Never prune a path, even if its cost already exceeds the
// global minimum. We need the minimum for each constrained outcome as well.
import assert from 'node:assert/strict'
import { audit, joint } from '../engine.mjs'

const totals = {
  binaryPairs: 0,
  multilingualPairs: 0,
  paths: 0,
  spans: 0,
  audits: 0,
  witnesses: 0,
  jointFeasible: 0,
  jointImpossible: 0,
}

// Record the destination index of each literally copied character.
// Insertions inside a copied phrase leave a gap in this sequence.
function enumerate(a, b) {
  const paths = []
  const copied = []
  function walk(i, j, cost) {
    if (i === a.length && j === b.length) {
      paths.push({ cost, copied: copied.slice() })
      return
    }
    if (j < b.length) walk(i, j + 1, cost + 1)
    if (i < a.length) {
      copied[i] = -1
      walk(i + 1, j, cost + 1)
      if (j < b.length) {
        const equal = a[i] === b[j]
        copied[i] = equal ? j : -1
        walk(i + 1, j + 1, cost + Number(!equal))
      }
    }
  }
  walk(0, 0, 0)
  totals.paths += paths.length
  return paths
}

function placement(copied, start, end) {
  const at = copied[start]
  if (at < 0) return null
  for (let k = start + 1; k < end; k++) {
    if (copied[k] !== at + k - start) return null
  }
  return at
}

// Replay independently of the enumerator. A locked span must appear as a
// literal substring of '=' operations with the right two starting coordinates.
function replay(a, b, { ops, cost }) {
  let i = 0,
    j = 0,
    paid = 0
  const offset = [],
    column = []
  assert.equal(typeof ops, 'string')
  for (let k = 0; k < ops.length; k++) {
    const op = ops[k]
    assert('=XID'.includes(op))
    if (op !== '=') paid++
    if (op !== 'I') {
      assert(i < a.length)
      offset[i] = k
      column[i] = j
    }
    if (op !== 'D') assert(j < b.length)
    if (op === '=' || op === 'X') assert.equal(a[i] === b[j], op === '=')
    if (op !== 'I') i++
    if (op !== 'D') j++
  }
  assert.equal(i, a.length)
  assert.equal(j, b.length)
  assert.equal(paid, cost)
  return ({ start, end }) =>
    ops.startsWith('='.repeat(end - start), offset[start]) ? column[start] : null
}

function checkPair(source, target) {
  const a = [...source],
    b = [...target]
  const paths = enumerate(a, b)
  const distance = paths.reduce((best, p) => Math.min(best, p.cost), Infinity)
  const locks = []
  for (let start = 0; start < a.length; start++) {
    for (let end = start + 1; end <= a.length; end++) {
      totals.spans++
      const costs = new Map()
      for (const { copied, cost } of paths) {
        const at = placement(copied, start, end)
        costs.set(at, Math.min(costs.get(at) ?? Infinity, cost))
      }
      const placements = []
      for (let at = 0; at < b.length; at++) {
        if (!costs.has(at)) continue
        placements.push({ at, cost: costs.get(at) })
        locks.push({ start, end, at })
      }
      const cheapest = placements
        .map((p) => p.cost)
        .sort((x, y) => x - y)
        .slice(0, 2)
      const lastSlack = Math.max(...costs.values()) - distance
      for (let slack = 0; slack <= lastSlack; slack++) {
        const input = { source, target, start, end, slack }
        const report = audit(input)
        const allowed = placements.filter((p) => p.cost <= distance + slack).length
        const disrupted = costs.get(null) <= distance + slack
        const status = !allowed ? 'broken' : allowed === 1 && !disrupted ? 'forced' : 'ambiguous'
        assert.equal(report.distance, distance)
        assert.equal(report.breakCost, costs.get(null))
        assert.deepEqual(report.placements, placements)
        assert.equal(report.status, status, JSON.stringify(input))
        assert.equal(report.input.exact, a.slice(start, end).join(''))
        const seen = new Set()
        const prices = []
        for (const witness of report.witnesses) {
          assert.equal(replay(a, b, witness)(input), witness.at)
          assert.equal(witness.cost, costs.get(witness.at))
          assert(!seen.has(witness.at))
          seen.add(witness.at)
          if (witness.at !== null) prices.push(witness.cost)
          totals.witnesses++
        }
        assert(seen.has(null))
        assert.deepEqual(
          prices.sort((x, y) => x - y),
          cheapest,
        )
        totals.audits++
      }
    }
  }
  // Intersect path sets directly. Include conflicting offsets, nested locks,
  // partial overlap, adjacent phrases and reversed lock input order.
  function checkJoint(group) {
    let best = Infinity
    for (const p of paths) {
      if (
        p.cost < best &&
        group.every((l) => {
          const x = placement(p.copied, l.start, l.end)
          return l.at === undefined ? x !== null : x === l.at
        })
      )
        best = p.cost
    }
    const report = joint({ source, target, locks: group.map((l) => ({ ...l })) })
    if (best === Infinity) {
      assert.equal(report.cost, null)
      assert.equal(report.ops, null)
      totals.jointImpossible++
    } else {
      assert.equal(report.cost, best)
      const where = replay(a, b, report)
      for (const lock of group)
        if (lock.at === undefined) assert.notEqual(where(lock), null)
        else assert.equal(where(lock), lock.at)
      totals.jointFeasible++
    }
  }
  for (let i = 0; i < locks.length; i++) {
    for (let j = 0; j < i; j++) checkJoint([locks[i], locks[j]])
  }
  if (locks.length > 2) {
    checkJoint(locks.slice(0, 5))
    checkJoint(locks.slice(-3).map((l, i) => (i ? { start: l.start, end: l.end } : l)))
  }
}

const binary = ['']
for (let n = 1; n <= 4; n++) {
  for (let i = 0; i < 2 ** n; i++) binary.push(i.toString(2).padStart(n, '0'))
}
for (const source of binary) {
  for (const target of binary) {
    checkPair(source, target)
    totals.binaryPairs++
  }
}

assert.equal(totals.spans, 6882)
// An intact placement for each highlight can be individually optimal yet
// jointly impossible. Even when both fit in order, one edit may not suffice.
for (const [source, target, first, second, combined] of [
  ['aa', 'a', 0, 0, null],
  ['000', '0000', 1, 2, 3],
]) {
  const locks = [
    { start: 0, end: 1, at: first },
    { start: source.length - 1, end: source.length, at: second },
  ]
  for (const { start, end, at } of locks) {
    const r = audit({ source, target, start, end, slack: 0 })
    assert.equal(r.distance, 1)
    assert.equal(r.placements.find((p) => p.at === at).cost, 1)
  }
  assert.equal(joint({ source, target, locks }).cost, combined)
}

// This path has the correct length and cost, but copies an unequal pair.
assert.throws(() => replay(['a', 'b'], ['b'], { ops: '=D', cost: 1 }), assert.AssertionError)
assert.equal(replay(['a', 'b'], ['b'], { ops: 'D=', cost: 1 })({ start: 1, end: 2 }), 0)

const seed = 0x5eedcafe
let state = seed
function pick(n) {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0
  return Math.floor((state * n) / 2 ** 32)
}
const alphabet = [...'史𠮷🙂ée\u0301بआ\u200d\n']
const symbol = () => alphabet[pick(alphabet.length)]
for (let t = 0; t < 160; t++) {
  const a = Array.from({ length: 2 + pick(4) }, symbol)
  const b = a.slice()
  b.splice(pick(b.length + 1), pick(3), symbol())
  if (t % 2) b.reverse()
  checkPair(a.join(''), b.join(''))
  totals.multilingualPairs++
}

assert(totals.multilingualPairs >= 100)
assert(totals.jointFeasible > 500 && totals.jointImpossible > 500)
console.log('Exhaustive paths', JSON.stringify({ seed, ...totals }))
