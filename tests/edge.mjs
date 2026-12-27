import { audit, prepare, joint } from '../engine.mjs'
import assert from 'node:assert/strict'
const r = { source: 'a', target: 'a', start: 0, end: 1, exact: 'a' }
for (const bad of [
  { exact: 'b' },
  { end: 0 },
  { end: 2 },
  { end: 0.5 },
  { start: -1 },
  { start: '0' },
  { slack: 11 },
  { slack: -1 },
  { slack: null },
  { slack: 0.4 },
  { source: '\uD800' },
  { target: '\uDC00' },
  { source: 'a'.repeat(4097) },
  { target: '🛶'.repeat(4097) },
  { target: [] },
])
  assert.throws(() => audit({ ...r, ...bad }))
assert.equal(audit({ ...r, slack: 2 }).status, 'ambiguous')
assert.equal(audit({ ...r, target: '' }).status, 'broken')
assert.equal(audit({ ...r, target: 'aaa' }).placements.length, 3)
assert.equal(audit({ ...r, source: 'é', exact: 'é', target: 'e\u0301' }).status, 'broken')
assert.throws(() => joint({ ...r, locks: [{ ...r, at: 1 }] }))
assert.throws(() => joint({ ...r, locks: Array(4097).fill(r) }))
assert.throws(() => prepare('a', 'b').intact(r, 0))
const table = prepare('aa', 'aaaa')
for (let at = 0; at < 3; at++) assert.equal(table.intact({ start: 0, end: 2 }, at).cost, 2)
assert.equal(prepare('🛶'.repeat(4096), '').distance, 4096)
assert.equal(joint({ source: '', target: 'a', locks: [] }).ops, 'I')
console.log('Boundary and malformed controls passed')
