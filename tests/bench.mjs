import { spawnSync } from 'node:child_process'
import { cpus } from 'node:os'
import { prepare } from '../engine.mjs'
import { baseline, names } from './baselines.mjs'
import assert from 'node:assert/strict'
const [mode, kind] = process.argv.slice(2)
if (!mode) {
  console.log(process.version, process.platform, process.arch, cpus()[0].model)
  for (const test of ['repeat', 'edited'])
    for (const name of [...names, 'audit']) {
      const child = spawnSync(process.execPath, [process.argv[1], name, test], {
        encoding: 'utf8',
        timeout: 15000,
      })
      if (child.status !== 0) throw Error(child.stderr || 'timeout')
      console.log(child.stdout.trim())
    }
} else {
  const seed = 48297
  let state = seed
  const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) >>> 24) % 20
  const a = Array.from({ length: 4000 }, () =>
    kind === 'repeat' ? 'a' : String.fromCharCode(97 + random()),
  )
  const b =
    kind === 'repeat'
      ? Array(4000).fill('a')
      : a
          .slice(15)
          .map((c, i) => (i % 27 ? c : 'Z'))
          .concat(a.slice(0, 15))
  const source = a.join(''),
    target = b.join('')
  const queries = Array.from({ length: 100 }, (_, i) => ({
    start: i * 39,
    end: i * 39 + 1 + (i % 80),
    exact: a.slice(i * 39, i * 39 + 1 + (i % 80)).join(''),
  }))
  const time = performance.now()
  const run = mode === 'audit' ? prepare(source, target).auditSpan : baseline(mode, a, b)
  let selected = 0
  for (const q of queries) {
    const v = run(q)
    if (mode === 'audit' ? v.status === 'forced' : v !== null) selected++
  }
  const ms = performance.now() - time,
    peakKiB = process.resourceUsage().maxRSS
  console.log(JSON.stringify({ mode, kind, seed, ms, peakKiB, selected }))
  assert(ms < 5000 && peakKiB < 262144)
  if (kind === 'repeat') assert.equal(selected, 100)
}
