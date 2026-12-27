// Vertices (i,j) represent consumed source and target prefixes.
const INF = 65535
function scalars(text) {
  if (typeof text !== 'string' || text.length > 8192 || !text.isWellFormed())
    throw RangeError('Expected well-formed text up to 4096 Unicode scalars')
  const chars = Array.from(text)
  if (chars.length > 4096) throw RangeError('Limit is 4096 Unicode scalars')
  return chars
}
function span(a, { start, end, exact }) {
  if (
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    start < 0 ||
    end <= start ||
    end > a.length
  )
    throw RangeError('Expected a nonempty source span [start,end)')
  const quote = a.slice(start, end)
  if (exact !== undefined && exact !== quote.join(''))
    throw Error('Quote does not match source span')
  return quote
}

// KMP with fallback after a match, including overlapping occurrences.
function occurrences(pattern, b) {
  const fail = new Uint16Array(pattern.length),
    hits = []
  for (let i = 1, k = 0; i < pattern.length; i++) {
    while (k && pattern[k] !== pattern[i]) k = fail[k - 1]
    if (pattern[k] === pattern[i]) k++
    fail[i] = k
  }
  for (let i = 0, k = 0; i < b.length; i++) {
    while (k && pattern[k] !== b[i]) k = fail[k - 1]
    if (pattern[k] === b[i]) k++
    if (k === pattern.length) {
      hits.push(i + 1 - k)
      k = fail[k - 1]
    }
  }
  return hits
}

function prefixTable(a, b) {
  const w = b.length + 1,
    d = new Uint16Array(w * (a.length + 1))
  for (let j = 0; j < w; j++) d[j] = j
  for (let i = 1; i <= a.length; i++) {
    d[i * w] = i
    for (let j = 1; j < w; j++) {
      const k = i * w + j
      d[k] = Math.min(d[k - w] + 1, d[k - 1] + 1, d[k - w - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
  }
  return d
}
function prefixPath(a, b, d, i, j) {
  const w = b.length + 1,
    ops = []
  while (i || j) {
    const k = i * w + j
    const same = a[i - 1] === b[j - 1]
    if (i && j && d[k] === d[k - w - 1] + (same ? 0 : 1)) {
      ops.push(same ? '=' : 'X')
      i--
      j--
    } else if (i && d[k] === d[k - w] + 1) {
      ops.push('D')
      i--
    } else {
      ops.push('I')
      j--
    }
  }
  return ops.reverse().join('')
}

// Optional constraints on each source row and each gap between rows.
function suffixTable(a, b, required, closed) {
  const w = b.length + 1,
    d = new Uint16Array(w * (a.length + 1))
  for (let j = 0; j < w; j++) d[a.length * w + j] = b.length - j
  for (let i = a.length - 1; i >= 0; i--) {
    const lock = required?.[i] ?? -1
    for (let j = w - 1; j >= 0; j--) {
      const k = i * w + j
      let best = lock === -1 ? d[k + w] + 1 : INF
      if (j < b.length) {
        if (!closed?.[i]) best = Math.min(best, d[k + 1] + 1)
        if (lock === -1 || (a[i] === b[j] && (lock === -2 || lock === j)))
          best = Math.min(best, d[k + w + 1] + (a[i] === b[j] ? 0 : 1))
      }
      d[k] = Math.min(best, INF)
    }
  }
  return d
}
function suffixPath(a, b, d, i, j, required, closed) {
  const w = b.length + 1,
    ops = []
  while (i < a.length || j < b.length) {
    const k = i * w + j,
      lock = required?.[i] ?? -1,
      same = a[i] === b[j]
    if (
      i < a.length &&
      j < b.length &&
      (lock === -1 || (same && (lock === -2 || lock === j))) &&
      d[k] === d[k + w + 1] + (same ? 0 : 1)
    ) {
      ops.push(same ? '=' : 'X')
      i++
      j++
    } else if (i < a.length && lock === -1 && d[k] === d[k + w] + 1) {
      ops.push('D')
      i++
    } else if (j < b.length && !closed?.[i] && d[k] === d[k + 1] + 1) {
      ops.push('I')
      j++
    } else throw Error('Inconsistent suffix trace')
  }
  return ops.join('')
}

export function joint({ source, target, locks }) {
  const a = scalars(source),
    b = scalars(target)
  if (!Array.isArray(locks) || locks.length > 4096) throw RangeError('Expected up to 4096 locks')
  const required = new Int32Array(a.length).fill(-1),
    closed = new Uint8Array(a.length)
  let conflict = false
  for (const item of locks) {
    const chars = span(a, item),
      { start, end, at } = item
    if (
      at !== undefined &&
      (!Number.isInteger(at) ||
        at < 0 ||
        at + chars.length > b.length ||
        chars.some((c, i) => b[at + i] !== c))
    )
      throw RangeError('Lock needs an exact target occurrence')
    for (let i = start; i < end; i++) {
      if (i > start) closed[i] = 1
      const j = at === undefined ? -2 : at + i - start
      if (required[i] >= 0 && j >= 0 && required[i] !== j) conflict = true
      if (required[i] < 0) required[i] = j
    }
  }
  if (conflict) return { cost: null, ops: null }
  const d = suffixTable(a, b, required, closed)
  return d[0] === INF
    ? { cost: null, ops: null }
    : { cost: d[0], ops: suffixPath(a, b, d, 0, 0, required, closed) }
}

// Each disruptive edit is a certificate that a particular quote cannot
// survive along this path. Save only the cheapest edge per source row/type.
function disruptions(a, b, f, r) {
  const w = b.length + 1,
    edits = [],
    inserts = []
  for (let i = 0; i < a.length; i++) {
    let edit = { cost: INF },
      insert = { cost: INF }
    for (let j = 0; j < w; j++) {
      const k = i * w + j,
        price = f[k] + 1
      if (price + r[k + w] < edit.cost) edit = { cost: price + r[k + w], i, j, op: 'D' }
      if (j === b.length) continue
      if (a[i] !== b[j] && price + r[k + w + 1] < edit.cost)
        edit = { cost: price + r[k + w + 1], i, j, op: 'X' }
      if (price + r[k + 1] < insert.cost) insert = { cost: price + r[k + 1], i, j, op: 'I' }
    }
    edits.push(edit)
    inserts.push(insert)
  }
  return { edits, inserts }
}
export function prepare(source, target) {
  const a = scalars(source),
    b = scalars(target),
    w = b.length + 1
  const f = prefixTable(a, b),
    r = suffixTable(a, b)
  const { edits, inserts } = disruptions(a, b, f, r)
  const distance = r[0]
  function intact(item, at) {
    const quote = span(a, item),
      { start, end } = item
    if (
      !Number.isInteger(at) ||
      at < 0 ||
      at + quote.length > b.length ||
      quote.some((c, i) => b[at + i] !== c)
    )
      throw RangeError('Expected an exact target occurrence')
    return {
      at,
      cost: f[start * w + at] + r[end * w + at + quote.length],
      ops:
        prefixPath(a, b, f, start, at) +
        '='.repeat(quote.length) +
        suffixPath(a, b, r, end, at + quote.length),
    }
  }
  function auditSpan(item) {
    const quote = span(a, item)
    const { start, end, slack = 0 } = item
    if (!Number.isInteger(slack) || slack < 0 || slack > 10)
      throw RangeError('Slack must be an integer from 0 to 10')
    const input = { source, target, start, end, slack, exact: quote.join('') }
    let edge = edits[start]
    for (let i = start + 1; i < end; i++) {
      if (edits[i].cost < edge.cost) edge = edits[i]
      if (inserts[i].cost < edge.cost) edge = inserts[i]
    }
    const placements = occurrences(quote, b).map((at) => ({
      at,
      cost: f[start * w + at] + r[end * w + at + quote.length],
    }))
    const admissible = placements.filter((p) => p.cost <= distance + slack)
    const status =
      admissible.length === 0
        ? 'broken'
        : admissible.length === 1 && edge.cost > distance + slack
          ? 'forced'
          : 'ambiguous'
    const witnesses = placements
      .slice()
      .sort((x, y) => x.cost - y.cost)
      .slice(0, 2)
      .map(({ at }) => intact(item, at))
    const { i, j, op, cost } = edge
    witnesses.push({
      at: null,
      cost,
      ops:
        prefixPath(a, b, f, i, j) +
        op +
        suffixPath(a, b, r, i + Number(op !== 'I'), j + Number(op !== 'D')),
    })
    return { input, distance, status, placements, breakCost: cost, witnesses }
  }
  return { distance, auditSpan, intact }
}
export function audit(input) {
  const { source, target } = input
  span(scalars(source), input)
  return prepare(source, target).auditSpan(input)
}
