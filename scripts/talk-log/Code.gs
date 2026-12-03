/** @OnlyCurrentDoc */
/* 대화형 페이지 선택 로그 수신 — Google Apps Script 웹앱(스프레드시트에 연결된 스크립트).
   페이지(site/talk/log.js)가 text/plain JSON 한 줄을 POST 하면 'log' 시트에 한 줄 추가한다.
   - 본문이 4000자를 넘으면 해석하지 않고 버린다
   - site가 허용 목록에 있고, session과 type이 비어 있지 않은 문자열이며 type이 허용 목록에 있을 때만 기록한다
   - 시트가 50000행에 이르면 더 쓰지 않고 'full'을 돌려준다
   - 칸 순서는 FIELDS 그대로, 모르는 칸은 버린다
   - 값은 전부 문자열 + 일반 텍스트 서식(@)으로 넣어 날짜, 숫자 자동 변환을 막는다
   - 칸마다 500자 상한, 수식으로 읽힐 첫 글자(= + - @)는 앞에 ' 를 붙인다 */
var FIELDS = ['ts', 'site', 'session', 'seq', 'type', 'node', 'answer', 'path', 'entry', 'role', 'ref', 'lang', 'vw', 'mobile', 'page'];
var SITES = ['portfolio', 'nomadloglab'];
/* 발신 코드가 실제로 보내는 type. portfolio: site/talk/talk.js의 L.send(...), nomadloglab: talkbot tb.js의 log(...) */
var TYPES = ['choice', 'expand', 'link', 'back', 'restart', 'end', 'open', 'close'];
var SHEET = 'log';
var MAX = 500;
var MAX_BODY = 4000;
var MAX_ROWS = 50000;

function doPost(e) {
  try {
    var body = e && e.postData && e.postData.contents || '';
    if (body.length > MAX_BODY) return reply_('skip');
    var d = JSON.parse(body || '{}');
    if (!d || SITES.indexOf(String(d.site)) < 0) return reply_('skip');
    if (!str_(d.session) || !str_(d.type) || TYPES.indexOf(d.type) < 0) return reply_('skip');
    var row = FIELDS.map(function (k) { return cell_(d[k]); });
    var lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      var ss = SpreadsheetApp.getActiveSpreadsheet();
      var sh = ss.getSheetByName(SHEET) || ss.insertSheet(SHEET);
      if (sh.getLastRow() >= MAX_ROWS) return reply_('full');
      if (sh.getLastRow() === 0) {
        sh.getRange(1, 1, 1, FIELDS.length).setNumberFormat('@').setValues([FIELDS]);
        sh.setFrozenRows(1);
      }
      sh.getRange(sh.getLastRow() + 1, 1, 1, FIELDS.length).setNumberFormat('@').setValues([row]);
      SpreadsheetApp.flush();
    } finally {
      lock.releaseLock();
    }
    return reply_('ok');
  } catch (err) {
    return reply_('error');
  }
}

function str_(v) {
  return typeof v === 'string' && v.length > 0;
}

function cell_(v) {
  if (v === null || v === undefined) return '';
  var s = String(v).slice(0, MAX);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function reply_(status) {
  return ContentService.createTextOutput(status).setMimeType(ContentService.MimeType.TEXT);
}
