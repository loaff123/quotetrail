// Independent single traceback, preferring deletes on ties.
export function single(a, b) {
  const rows = [Uint16Array.from({ length: b.length + 1 }, (_, j) => j)]
  for (const [i, c] of a.entries()) {
    const row = new Uint16Array(b.length + 1)
    row[0] = i + 1
    for (let j = 1; j <= b.length; j++)
      row[j] = Math.min(rows[i][j] + 1, row[j - 1] + 1, rows[i][j - 1] + Number(c !== b[j - 1]))
    rows.push(row)
  }
  let i = a.length,
    j = b.length
  const copies = Array(i).fill(-1)
  while (i && j) {
    if (rows[i][j] === rows[i - 1][j] + 1) i--
    else if (rows[i][j] === rows[i][j - 1] + 1) j--
    else {
      i--
      j--
      if (a[i] === b[j]) copies[i] = j
    }
  }
  return {
    distance: rows.at(-1).at(-1),
    pick: ({ start, end }) => {
      const at = copies[start]
      if (at < 0) return null
      for (let k = start + 1; k < end; k++) if (copies[k] !== at + k - start) return null
      return at
    },
  }
}
export function baseline(name, a, b) {
  if (name === 'single') return single(a, b).pick
  if (name === 'fixed') return ({ start, end }) => (end > b.length ? null : start)
  const text = b.join(''),
    offset = new Uint16Array(text.length + 1)
  let k = 0
  for (const [i, c] of b.entries()) {
    offset[k] = i
    k += c.length
  }
  return ({ exact, start }) => {
    let best = null
    for (let i = text.indexOf(exact); i >= 0; i = text.indexOf(exact, i + 1)) {
      const at = offset[i]
      if (name === 'first') return at
      if (best === null || Math.abs(at - start) < Math.abs(best - start)) best = at
    }
    return best
  }
}
export const names = ['fixed', 'first', 'nearest', 'single']
