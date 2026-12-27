import { examples } from './examples.mjs'
import { prepare } from './engine.mjs'

const $ = (id) => document.getElementById(id)
const txt = (id, text) => ($(id).textContent = text)
const element = (tag, value) => {
  const node = document.createElement(tag)
  node.textContent = value
  return node
}
let zh = false,
  caseIndex = 0,
  spanIndex = 0,
  book,
  table,
  report,
  current
const tr = (en, cn) => (zh ? cn : en)
const range = (a, b) => '[' + a + ', ' + b + ')'
const shorten = (str) => [...str].slice(0, 30).join('') + ([...str].length > 30 ? '…' : '')
const custom = () => tr('My comparison', '我的对照')
function labels() {
  document.documentElement.lang = zh ? 'zh-CN' : 'en'
  document.title = 'QuoteTrail · ' + tr('Highlight migration', '批注迁移')
  document
    .querySelectorAll('[data-label]')
    .forEach((e) => (e.textContent = tr(...e.dataset.label.split('|'))))
  txt('lang', tr('简中', 'English'))
  $('case').replaceChildren(...examples.map((ex, i) => new Option(tr(ex.title, ex.zh), i)))
  if (caseIndex < 0) $('case').add(new Option(custom(), -1))
  $('case').value = caseIndex
  $('span').setAttribute('aria-label', tr('Original highlight', '原文高亮'))
  $('span').replaceChildren(
    ...book.spans.map((s, i) => new Option(i + 1 + ' · ' + shorten(s.exact), i)),
  )
  $('span').value = spanIndex
  txt(
    'credit',
    caseIndex < 0
      ? custom()
      : caseIndex === 1
        ? tr(
            'Public domain · Library of Congress · Sample highlights',
            '公有领域 · 美国国会图书馆 · 示例选区',
          )
        : tr('Fictional example', '虚构示例'),
  )
  $('help').replaceChildren(
    ...[
      tr(
        'Select a highlight in Reading room or edit the texts to choose your own. We compare the complete documents in order. An insertion, deletion or substitution costs one edit. Equal characters cost nothing.',
        '在文本对照中选择高亮，或编辑文本自行选择。按顺序比对完整文档，每次插入、删除或替换计一次，相同字符不计。',
      ),
      tr(
        'For each exact copy we find the cheapest path that keeps every highlighted character together there. A break means at least one changed or deleted character, or an insertion inside the selection. Insertions at either boundary are allowed.',
        '对每处完全相同的副本，求出保持高亮连续对应到此处所需的最小代价。中断指选区内发生替换、删除或插入。边界插入不算中断。',
      ),
      tr(
        'The budget starts at the fewest possible edits. Raise the allowance to admit less efficient paths. Only a single location with no possible break is forced. This tests the edit model and cannot determine intent. Each highlight is tested separately.',
        '预算从最少编辑次数开始，调高后允许更多路径。只有一种落点且无法中断时，才判定唯一。结果取决于编辑模型，无法推断原意。每个选区单独检验。',
      ),
      tr(
        'Offsets count Unicode code points from zero, up to but excluding the end. No case folding or Unicode normalization. Use plain text with LF line breaks. Reports include up to two cheapest intact paths and one broken path. Import recomputes the full report.',
        '位置从零开始按 Unicode 码点计数，含起点不含终点。区分大小写，不做规范化。请用 LF 换行。报告包含最多两条代价最低的完整路径及一条中断路径。导入会重新计算并核对报告。',
      ),
    ].map((t) => element('p', t)),
  )
}
function showText(id, chars, begin, end, broken = false) {
  const mark = element('mark', chars.slice(begin, end).join(''))
  if (broken) mark.className = 'cut'
  const box = $(id)
  box.replaceChildren(chars.slice(0, begin).join(''), mark, chars.slice(end).join(''))
  box.scrollTop +=
    mark.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 3
}
const visible = (c) => (c === ' ' ? '·' : c === '\n' ? '↵' : c === '\t' ? '⇥' : c)
function center() {
  const box = $('replay'),
    anchor = box.querySelector('.active')
  box.querySelector('.cursor')?.classList.remove('cursor')
  if (anchor) $('position').value = [...box.children].indexOf(anchor)
  if (anchor)
    box.scrollLeft +=
      anchor.getBoundingClientRect().left - box.getBoundingClientRect().left - box.clientWidth / 3
}
// Each column occupies a share of the common path axis. Gaps leave
// blank space on one bank. The slider visits any operation in the proof.
function drawTrack(ops, start, end) {
  const canvas = $('track'),
    ctx = canvas.getContext('2d')
  const dx = canvas.width / ops.length
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  let i = 0
  for (let k = 0; k < ops.length; k++) {
    const op = ops[k],
      active = i >= start && i < end && (op !== 'I' || i > start)
    ctx.fillStyle = active ? '#e79f42' : op === '=' ? '#37776a' : '#bd5338'
    if (op !== 'I') {
      ctx.fillRect(k * dx, 6, dx + 0.4, 38)
      i++
    }
    if (op !== 'D') ctx.fillRect(k * dx, 62, dx + 0.4, 38)
    if (active) ctx.fillRect(k * dx, 44, dx + 0.4, 18)
  }
  txt(
    'mapname',
    tr(
      'Full path · A above B · gold selection, red edits. Slide to inspect.',
      '完整路径 · 上方 A，下方 B · 金色为选区，红色为改动。拖动查看。',
    ),
  )
  $('position').max = ops.length - 1
  $('position').value = [...$('replay').children].findIndex((e) => e.classList.contains('active'))
}
$('position').oninput = () => {
  const box = $('replay'),
    cell = box.children[Number($('position').value)]
  box.querySelector('.cursor')?.classList.remove('cursor')
  cell.classList.add('cursor')
  box.scrollLeft +=
    cell.getBoundingClientRect().left - box.getBoundingClientRect().left - box.clientWidth / 2
}
function selectPath(at) {
  current = at
  const {
    input: { source, target, start, end, slack },
    distance,
    witnesses,
  } = report
  const { cost, ops } = witnesses.find((w) => w.at === at) ?? table.intact(report.input, at)
  const a = [...source],
    b = [...target]
  let i = 0,
    j = 0,
    left = null,
    right
  const columns = document.createDocumentFragment()
  for (const op of ops) {
    const active = i >= start && i < end && (op !== 'I' || i > start)
    if (active && left === null) left = j
    const top = op === 'I' ? '–' : visible(a[i++])
    const bottom = op === 'D' ? '–' : visible(b[j++])
    if (active) right = j
    const cell = element('span', top + '\n' + op + '\n' + bottom)
    cell.className = active ? 'active' : op === '=' ? 'match' : 'change'
    columns.append(cell)
  }
  txt('from', range(start, end))
  txt('to', (at === null ? tr('Disrupted · ', '中断 · ') : '') + range(left, right))
  showText('source', a, start, end)
  showText('target', b, left, right, at === null)
  txt(
    'witness',
    tr('Cost ', '代价 ') +
      cost +
      (cost > distance + slack
        ? tr(' · Outside budget', ' · 超出预算')
        : tr(' · Within budget', ' · 预算内')),
  )
  txt(
    'legend',
    tr(
      'A above, B below. Orange marks the selection. = match · X replace · I insert · D delete · ↵ line break · ⇥ tab · – gap · dots show spaces.',
      '上为 A，下为 B。橙色标记选区。= 相同 · X 替换 · I 插入 · D 删除 · ↵ 换行 · ⇥ 制表 · – 空缺 · 点代表空格。',
    ),
  )
  $('replay').replaceChildren(columns)
  drawTrack(ops, start, end)
  center()
  for (const row of $('rows').children)
    row.setAttribute('aria-pressed', String(row.value === String(at)))
}
function render(at) {
  const { source, target } = book
  const slack = Number($('slack').value)
  report = table.auditSpan({ ...book.spans[spanIndex], slack })
  const { status, distance, placements, breakCost, input } = report
  const limit = distance + slack
  const count = placements.filter((p) => p.cost <= limit).length
  txt('amount', '+' + slack)
  txt(
    'equation',
    tr('Minimum ', '最少 ') + distance + ' + ' + slack + tr(' = budget ', ' = 预算 ') + limit,
  )
  txt(
    'verdict',
    {
      forced: tr('One stable match.', '落点唯一。'),
      broken: tr('The highlight breaks.', '高亮中断。'),
      ambiguous: tr('Review this highlight.', '请复核高亮。'),
    }[status],
  )
  txt(
    'summary',
    tr(
      count +
        ' within budget out of ' +
        placements.length +
        (placements.length === 1 ? ' exact location. ' : ' exact locations. ') +
        (breakCost <= limit
          ? 'A break is possible.'
          : 'Every allowed path keeps the quote intact.'),
      '预算内落点 ' +
        count +
        ' 处，共有 ' +
        placements.length +
        ' 处完全匹配。' +
        (breakCost <= limit ? '选区可能中断。' : '所有允许的路径均完整保留选区。'),
    ),
  )
  txt(
    'limit',
    slack >= 2
      ? tr(
          'Two extra edits can delete and reinsert even an unchanged letter. No highlight can be guaranteed at this allowance.',
          '多两次编辑就可以先删除再插回同一字符。因此在此预算下，任何高亮都可能中断。',
        )
      : '',
  )
  txt(
    'note',
    tr(
      'Choose a row to inspect its cheapest alignment. Offsets start at zero.',
      '选择一行查看代价最低的对齐方式。位置从零开始。',
    ),
  )
  const list = [...placements, { at: null, cost: breakCost }].sort((x, y) => x.cost - y.cost)
  const fragment = document.createDocumentFragment()
  for (const { at, cost } of list) {
    const btn = document.createElement('button')
    btn.value = String(at)
    const label = element(
      'div',
      at === null
        ? tr('Break the highlight', '中断高亮')
        : tr('Keep at ', '保留于 ') + range(at, at + input.end - input.start),
    )
    const state = element(
      'span',
      cost > limit ? tr('Outside budget', '超出预算') : tr('Within budget', '预算内'),
    )
    if (cost > limit) state.className = 'outside'
    label.append(state)
    btn.append(label, element('b', cost))
    btn.onclick = () => selectPath(at)
    fragment.append(btn)
  }
  $('rows').replaceChildren(fragment)
  $('rows').scrollTop = 0
  selectPath(at === undefined ? list[0].at : at)
  const chosen = $('rows').querySelector('[aria-pressed=true]')
  if (chosen.getBoundingClientRect().bottom > $('rows').getBoundingClientRect().bottom)
    $('rows').scrollTop = chosen.getBoundingClientRect().top - $('rows').getBoundingClientRect().top
}
function load(index, item = examples[index], prepared) {
  table = prepared ?? prepare(item.source, item.target)
  book = item
  caseIndex = index
  spanIndex = 0
  $('slack').value = item.slack
  txt('error', '')
  labels()
  render()
}
$('lang').onclick = () => {
  zh = !zh
  txt('error', '')
  labels()
  render(current)
}
$('case').onchange = (e) => load(Number(e.target.value))
$('span').onchange = (e) => {
  spanIndex = Number(e.target.value)
  render()
}
$('slack').oninput = () => render(current)
$('guide').onclick = () => $('method').showModal()
document
  .querySelectorAll('.close')
  .forEach((button) => (button.onclick = () => button.closest('dialog').close()))
$('jump').onclick = () => {
  center()
  $('replay').focus()
}
function selection() {
  const { value, selectionStart: s, selectionEnd: t } = $('a')
  const exact = value.slice(s, t)
  const start = [...value.slice(0, s)].length,
    end = start + [...exact].length
  txt(
    'preview',
    exact
      ? range(start, end) + ' · ' + shorten(exact)
      : tr('Select text in A to continue.', '请在 A 中选择文本。'),
  )
  return { start, end, exact }
}
$('edit').onclick = () => {
  const { source, target, start, end } = report.input
  $('a').value = source
  $('b').value = target
  txt('invalid', '')
  $('editor').showModal()
  $('a').focus()
  const offset = (i) => [...source].slice(0, i).join('').length
  $('a').setSelectionRange(offset(start), offset(end))
  selection()
}
for (const e of ['selectionchange', 'input', 'select', 'keyup', 'pointerup'])
  $('a').addEventListener(e, selection)
$('apply').onclick = () => {
  const source = $('a').value,
    target = $('b').value
  const span = selection()
  try {
    const prepared = prepare(source, target)
    prepared.auditSpan(span)
    load(-1, { source, target, spans: [span], slack: Number($('slack').value) }, prepared)
    $('editor').close()
  } catch {
    txt(
      'invalid',
      tr(
        'Select a nonempty passage in A. Both texts must contain at most 4,096 valid code points each.',
        '请选择非空原文，每份文本最多 4,096 个有效码点。',
      ),
    )
  }
}
$('download').onclick = () => {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(report, null, 2) + '\n'], { type: 'application/json' }),
  )
  link.download = 'quotetrail.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
$('open').onclick = () => $('file').click()
const ordered = (_, value) =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(
        Object.keys(value)
          .sort()
          .map((key) => [key, value[key]]),
      )
    : value
$('file').onchange = async (e) => {
  const file = e.target.files[0]
  if (!file) return
  e.target.value = ''
  try {
    if (file.size > 1000000) throw Error()
    const saved = JSON.parse(
      new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()),
    )
    const { source, target, start, end, slack, exact } = saved.input
    if (source.includes('\r') || target.includes('\r')) throw Error()
    const prepared = prepare(source, target)
    const computed = prepared.auditSpan({ start, end, slack, exact })
    if (JSON.stringify(saved, ordered) !== JSON.stringify(computed, ordered)) throw Error()
    load(-1, { source, target, slack, spans: [{ start, end, exact }] }, prepared)
  } catch {
    txt(
      'error',
      tr(
        'Import failed. Choose an unchanged QuoteTrail JSON report with LF line breaks under 1 MB.',
        '导入失败。请选择未修改的 QuoteTrail JSON 报告，使用 LF 换行并小于 1 MB。',
      ),
    )
  }
}
load(0)
