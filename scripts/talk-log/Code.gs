/* 대화형 페이지 선택 로그 수신 — Google Apps Script 웹앱(스프레드시트에 연결된 스크립트).
   페이지(site/talk/log.js)가 text/plain JSON 한 줄을 POST 하면 'log' 시트에 한 줄 추가한다.
   - 칸 순서는 FIELDS 그대로, 모르는 칸은 버린다
   - 값은 전부 문자열 + 일반 텍스트 서식(@)으로 넣어 날짜, 숫자 자동 변환을 막는다
   - 칸마다 500자 상한, 수식으로 읽힐 첫 글자(= + - @)는 앞에 ' 를 붙인다
   - site 값이 허용 목록에 있을 때만 기록한다 */
var FIELDS = ['ts', 'site', 'session', 'seq', 'type', 'node', 'answer', 'path', 'entry', 'role', 'ref', 'lang', 'vw', 'mobile', 'page'];
var SITES = ['portfolio', 'nomadloglab'];
var SHEET = 'log';
var MAX = 500;

function doPost(e) {
  try {
    var d = JSON.parse(e && e.postData && e.postData.contents || '{}');
    if (!d || SITES.indexOf(String(d.site)) < 0) return reply_('skip');
    var row = FIELDS.map(function (k) { return cell_(d[k]); });
    var lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      var ss = SpreadsheetApp.getActiveSpreadsheet();
      var sh = ss.getSheetByName(SHEET) || ss.insertSheet(SHEET);
      if (sh.getLastRow() === 0) {
        sh.getRange(1, 1, 1, FIELDS.length).setNumberFormat('@').setValues([FIELDS]);
        sh.setFrozenRows(1);
      }
      sh.getRange(sh.getLastRow() + 1, 1, 1, FIELDS.length).setNumberFormat('@').setValues([row]);
    } finally {
      lock.releaseLock();
    }
    return reply_('ok');
  } catch (err) {
    return reply_('error');
  }
}

function cell_(v) {
  if (v === null || v === undefined) return '';
  var s = String(v).slice(0, MAX);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function reply_(status) {
  return ContentService.createTextOutput(status).setMimeType(ContentService.MimeType.TEXT);
}
