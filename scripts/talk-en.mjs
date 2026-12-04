/**
 * 대화형 봇 영문 값 맞추기 — site/talk/world.json의 "en"(국문 → 영문) 사전을 채우고 검사한다.
 *
 *  - 사이트에서 옮겨 온 문장(draft 아님): site/i18n/en.json의 번역을 그대로 가져온다(국문이 키). 손으로 고치지 않는다.
 *  - 봇이 새로 쓴 문장(draft): world.json "en"에 사람이 쓴 값을 그대로 둔다. 없으면 실패.
 *  - 한글이 없는 문장(NHN Service, 403/403 등)은 넣지 않는다(그대로 보인다).
 *  - 링크: Notion 허브 주소는 EN에서 영문 이력서 주소로(EN 홈과 같은 규칙, en.json page).
 *
 * Usage: node scripts/talk-en.mjs          → world.json "en"을 다시 쓴다
 *        node scripts/talk-en.mjs --check  → 쓰지 않고 어긋남만 검사(verify-talk.mjs가 부른다)
 */
import { readFileSync, writeFileSync } from 'node:fs'

const WORLD = 'site/talk/world.json'
const D = JSON.parse(readFileSync('site/i18n/en.json', 'utf8'))
const raw = readFileSync(WORLD, 'utf8')
const W = JSON.parse(raw)
const check = process.argv.includes('--check')
const errs = []
const HANGUL = /[가-힣]/

const norm = s => s.replace(/<br[^>]*>/g, ' ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&#8288;/g, '')
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/⁠/g, '').replace(/ /g, ' ').replace(/\s+/g, ' ').trim()
const plain = s => s.replace(/<br[^>]*>/g, ' ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&#8288;/g, '⁠')
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/[ \t\r\n]+/g, ' ').trim()

/* 사전: 국문(정규화) → 영문(평문) */
const dict = new Map()
for (const k of Object.keys(D.ko)) dict.set(norm(D.ko[k]), plain(D.strings[k]))
for (const k of Object.keys(D.script)) dict.set(norm(k), plain(D.script[k]))
for (const k of Object.keys(D.attrs)) dict.set(norm(k), plain(D.attrs[k]))
/* 사이트에서 한 문장이 여러 조각(줄)으로 나뉜 경우: 같은 요소의 조각 번역을 순서대로 잇는다(EN 홈이 보여 주는 그대로) */
for (const keys of [['사용자-요구로', '제품-방향을-정하고', '마일스톤으로-출시와-라이브까지'], ['이력서-경력기술서는', 'Notion에서-바로-볼-수']]) {
  dict.set(norm(keys.map(k => D.ko[k]).join(' ')), keys.map(k => plain(D.strings[k])).join(' '))
}
/* 칩 「케이스: 조직 재편」은 사이트 문장 「케이스: 조직 재편(달콤 상세창 …)」의 괄호 앞부분이다 → 영문도 괄호 앞부분 */
{
  const k = '케이스-조직-재편-함께-보기', ko = norm(D.ko[k]), en = plain(D.strings[k])
  dict.set(ko.slice(0, ko.indexOf('(')).trim(), en.slice(0, en.indexOf(' (')).trim())
}

/* world.json에서 화면에 나오는 문장 모으기 */
const drafts = new Set(), quoted = new Set()
const walk = o => (o.draft ? drafts : quoted).add(o.text)
Object.values(W.ui).forEach(walk)
W.topics.forEach(t => walk(t.label))
Object.values(W.nodes).forEach(n => { (n.say || []).forEach(walk); (n.done || []).forEach(walk); (n.chips || []).forEach(c => walk(c.label)) })
const hrefs = new Set()
for (const c of Object.values(W.cards)) {
  for (const s of [c.meta, c.title, c.more?.title, ...(c.text || []), ...(c.more?.text || []), ...(c.tags || []),
    ...(c.rows || []).flat(), ...(c.more?.rows || []).flat(), c.media?.alt, c.media?.cap].filter(Boolean)) quoted.add(s)
  for (const l of [...(c.links || []), ...(c.more?.links || [])]) { quoted.add(l.label); hrefs.add(l.href) }
}
quoted.add(' (새 창에서 열림)')   // talk.js가 새 창 링크에 붙이는 낭독 문구(사이트 스크립트와 같은 문장)

const old = W.en || {}
const en = {}
for (const s of drafts) {
  if (!HANGUL.test(s)) continue
  if (typeof old[s] !== 'string' || !old[s]) errs.push('draft 영문 없음: ' + s)
  else if (HANGUL.test(old[s])) errs.push('draft 영문에 한글: ' + s)
  else if (/[·—]/.test(old[s])) errs.push('draft 영문에 · 또는 —: ' + s)
  else en[s] = old[s]
}
const missing = []
for (const s of quoted) {
  if (drafts.has(s) || !HANGUL.test(s)) continue
  const v = dict.get(norm(s))
  if (v === undefined) { missing.push(s); continue }
  en[s] = (s.startsWith(' ') ? ' ' : '') + v   // 앞 공백은 이어 붙이는 문구(「 (새 창에서 열림)」)라 살린다
}
for (const h of hrefs) if (h.includes(D.page.notionHubId)) en[h] = h.split(D.page.notionHubId).join(D.page.notionResumeId)

if (missing.length) errs.push('사전에 없는 사이트 문장 ' + missing.length + '개: ' + missing.join(' | '))
if (check) {
  const a = JSON.stringify(old), b = JSON.stringify(en)
  if (a !== b) {
    const diff = [...new Set([...Object.keys(old), ...Object.keys(en)])].filter(k => old[k] !== en[k])
    errs.push('world.json "en"이 사전과 어긋남 ' + diff.length + '건: ' + diff.slice(0, 5).join(' | '))
  }
} else if (!errs.length) {
  W.en = en
  const eol = raw.includes('\r\n') ? '\r\n' : '\n'
  writeFileSync(WORLD, JSON.stringify(W, null, 2).split('\n').join(eol) + eol, 'utf8')
}
if (errs.length) { console.error(errs.join('\n')); process.exit(1) }
console.log(`talk-en: 사이트 문장 ${[...quoted].filter(s => !drafts.has(s) && HANGUL.test(s)).length}개 사전 대조, draft ${Object.keys(en).filter(k => drafts.has(k)).length}개, 링크 ${Object.keys(en).filter(k => hrefs.has(k)).length}개${check ? ' (검사만)' : ' → ' + WORLD}`)
