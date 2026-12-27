// Optional, explicit online check. Use the three speech paragraphs only.
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
function drafts() {
  return ['nicolay-copy', 'hay-draft'].map((id) => {
    const url = 'https://www.loc.gov/exhibits/gettysburg-address/ext/trans-' + id + '.html'
    const html = execFileSync('curl', ['-qfsSL', '--max-time', '30', url], { encoding: 'utf8' })
    const start = html.indexOf('<p>Four score')
    assert(start >= 0)
    const paras = Array.from(html.slice(start).matchAll(/<p>(.*?)<\/p>/gs), (m) => m[1]).slice(0, 3)
    const speech = paras
      .join('\n\n')
      .replaceAll(/<\/?strong>/g, '')
      .replaceAll('&mdash;', '—')
    assert(speech.endsWith('from the earth.') && !/[<&]/.test(speech))
    console.error(id, speech.length, createHash('sha256').update(speech).digest('hex'))
    return speech
  })
}
{
  const { examples } = await import('../examples.mjs')
  assert.deepEqual(drafts(), [examples[1].source, examples[1].target])
}
