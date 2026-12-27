import { readFileSync, statSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { audit, joint, prepare } from './engine.mjs'
import { examples } from './examples.mjs'

function read(path) {
  if (!path || !statSync(path).isFile() || statSync(path).size > 2 ** 20)
    throw Error('Expected a JSON file up to 1 MiB')
  return JSON.parse(new TextDecoder('utf8', { fatal: true }).decode(readFileSync(path)))
}
function print(data) {
  console.log(JSON.stringify(data, null, 2))
}
function validate(obj, keys) {
  if (
    !obj ||
    typeof obj !== 'object' ||
    Array.isArray(obj) ||
    Object.keys(obj).some((k) => !keys.includes(k))
  )
    throw Error('Allowed fields: ' + keys.join(', '))
}
const spanKeys = ['start', 'end', 'exact']
const docs = ['source', 'target']
function inputAudit(o) {
  validate(o, [...docs, ...spanKeys, 'slack'])
  return audit(o)
}
function compare({ source, target, spans, slack = 0 }) {
  if (!Array.isArray(spans) || spans.length < 1 || spans.length > 4096)
    throw Error('Expected 1 to 4096 spans')
  const index = prepare(source, target)
  const rows = spans.map((s) => {
    validate(s, spanKeys)
    const r = index.auditSpan({ ...s, slack })
    const possible = r.placements.filter((p) => p.cost <= index.distance + slack)
    const row = {
      start: s.start,
      end: s.end,
      exact: r.input.exact,
      status: r.status,
      count: possible.length,
      breakExtra: r.breakCost - index.distance,
      keepExtra: r.placements.length
        ? Math.min(...r.placements.map((p) => p.cost)) - index.distance
        : null,
    }
    if (r.status === 'forced') {
      const start = possible[0].at,
        end = start + s.end - s.start,
        b = Array.from(target)
      row.selectors = [
        { type: 'TextPositionSelector', start, end },
        {
          type: 'TextQuoteSelector',
          exact: r.input.exact,
          prefix: b.slice(Math.max(0, start - 32), start).join(''),
          suffix: b.slice(end, end + 32).join(''),
        },
      ]
    }
    return row
  })
  return { distance: index.distance, slack, rows }
}

function main([mode, path, ...rest]) {
  if (rest.length) throw Error('Unexpected arguments')
  if (!mode) {
    const result = compare(examples[1])
    console.log('Nicolay → Hay | distance ' + result.distance + ' | slack 0')
    console.log('start  outcome     keep+  break+  original')
    for (const row of result.rows)
      console.log(
        String(row.start).padEnd(7) +
          row.status.padEnd(12) +
          String(row.keepExtra ?? '—').padEnd(7) +
          String(row.breakExtra).padEnd(8) +
          row.exact,
      )
    return
  }
  if (mode === '--example' && !path) {
    const { source, target, spans } = examples[1]
    return print({ source, target, spans, slack: 0 })
  }
  if (mode === '--verify') {
    const report = read(path)
    if (!isDeepStrictEqual(inputAudit(report.input), report))
      throw Error('Report differs from replay')
    console.log('Verified all placements, costs and paths')
    return
  }
  if (mode === '--audit') return print(inputAudit(read(path)))
  if (mode === '--batch') {
    const item = read(path)
    validate(item, [...docs, 'spans', 'slack'])
    return print(compare(item))
  }
  if (mode === '--joint') {
    const item = read(path)
    validate(item, [...docs, 'locks'])
    if (!Array.isArray(item.locks)) throw Error('Expected locks')
    for (const l of item.locks) validate(l, [...spanKeys, 'at'])
    return print(joint(item))
  }
  throw Error('Usage: node cli.mjs [--example | (--audit|--batch|--joint|--verify) FILE.json]')
}
try {
  main(process.argv.slice(2))
} catch (e) {
  console.error(e instanceof SyntaxError ? 'Invalid JSON' : e.message)
  process.exitCode = 1
}
