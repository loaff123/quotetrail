const [nicolay, hay] = [
  'Four score and seven years ago our fathers brought forth, upon this continent, a new nation, conceived in liberty, and dedicated to the proposition that "all men are created equal."\n\nNow we are engaged in a great civil war, testing whether that nation, or any nation so conceived, and so dedicated, can long endure. We are met on a great battle field of that war. We have come to dedicate a portion of it, as a final resting place for those who died here, that the nation might live. This we may, in all propriety do. But, in a larger sense, we can not dedicate—we can not consecrate—we can not hallow, this ground—The brave men, living and dead, who struggled here, have hallowed it, far above our poor power to add or detract. The world will little note, nor long remember what we say here; while it can never forget what they did here.\n\nIt is rather for us, the living, we here be dedicated to the great task remaining before us —that, from these honored dead we take increased devotion to that cause for which they here, gave the last full measure of devotion—that we here highly resolve these dead shall not have died in vain; that the nation, shall have a new birth of freedom, and that government of the people by the people for the people, shall not perish from the earth.',
  'Four score and seven years ago our fathers brought forth, upon this continent, a new nation, conceived in Liberty, and dedicated to the proposition that all men are created equal.\n\nNow we are engaged in a great civil war, testing whether that nation, or any nation, so conceived, and so dedicated, can long endure. We are met here on a great battlefield of that war. We have come to dedicate a portion of it as a final resting place for those who here gave their lives that that nation might live. It is altogether fitting and proper that we should do this.\n\nBut in a larger sense we can not dedicate—we can not consecrate—we can not hallow this ground. The brave men, living and dead, who struggled, here, have consecrated it far above our poor power to add or detract. The world will little note, nor long remember, what we say here, but can never forget what they did here. It is for us, the living, rather to be dedicated here to the unfinished work which they have, thus far, so nobly carried on. It is rather for us to be here dedicated to the great task remaining before us—that from these honored dead we take increased devotion to that cause for which they here gave the last full measure of devotion—that we here highly resolve that these dead shall not have died in vain; that this nation shall have a new birth of freedom; and that this government of the people, by the people, for the people, shall not perish from the earth.',
]

function example(title, zh, source, target, quotes) {
  const spans = quotes.map((exact) => {
    const i = source.indexOf(exact)
    if (i < 0) throw Error('Unknown example quote')
    const start = Array.from(source.slice(0, i)).length
    return { start, end: start + Array.from(exact).length, exact }
  })
  return { title, zh, source, target, spans, slack: 0 }
}

export const examples = [
  example(
    'The second bell',
    '第二次钟声',
    'At dawn the bell rang. The harbour fell quiet. A single boat came home.',
    'At dawn the bell rang. The bell rang. The harbour fell quiet. A single boat came home.',
    ['bell rang', 'At dawn', 'rang. The harbour', 'A single boat'],
  ),
  example('Nicolay → Hay · 1863', '尼科莱稿 → 海稿 · 1863', nicolay, hay, [
    'the living',
    'battle field',
    'our fathers',
    'nation',
    'here',
    'died here',
    'the people',
    'in liberty',
    'hallowed',
    'we here',
    'great task',
    'all men are created equal',
    'the last full measure of devotion',
    'shall not perish',
  ]),
  example(
    'Lanterns on the river',
    '河上灯火',
    '夜幕降临，河面上亮起一盏灯。🛶 靠岸了。',
    '夜幕降临，河面上亮起一盏灯，又一盏灯。🛶 已经靠岸了。',
    ['一盏灯', '🛶', '靠岸了', '灯。🛶'],
  ),
]
