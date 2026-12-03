/* 선택 로그 — 누른 선택과 방문 환경(언어, 화면 너비, 들어온 사이트)을 이름 없이 한 건씩 보낸다. 이름, 메일, IP, 자유 입력은 받지 않는다.
   보내는 곳: world.json의 log_endpoint. 주소가 비었거나 라이브 호스트가 아니면 console.debug만.
   ?debug=1 이면 보낼 줄을 화면 아래 칸에 차례로 보여 준다. 어떤 실패도 화면 동작을 막지 않는다. */
(() => {
  const LIVE_HOST = 'bluedaylol80.github.io';
  const FIELDS = ['ts', 'site', 'session', 'seq', 'type', 'node', 'answer', 'path', 'entry', 'role', 'ref', 'lang', 'vw', 'mobile', 'page'];
  const store = (() => { try { return sessionStorage; } catch { return null; } })();
  const get = k => store?.getItem(k) ?? null;
  const put = (k, v) => { try { store?.setItem(k, v); } catch {} };

  const rid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
  let session = get('talk_session');
  if (!session) { session = rid(); put('talk_session', session); }
  const ref = (() => { try { return document.referrer ? new URL(document.referrer).host : ''; } catch { return ''; } })();
  const mobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || matchMedia('(pointer: coarse)').matches;

  let endpoint = '', ctx = () => ({ path: '', entry: '', role: '' }), panel = null;
  if (new URLSearchParams(location.search).get('debug') === '1') {
    panel = document.createElement('ol');
    panel.className = 'tk-debug';
    panel.setAttribute('aria-label', 'debug log');
    if (document.body) document.body.append(panel);
    else document.addEventListener('DOMContentLoaded', () => document.body.append(panel));
  }

  function send(type, node = '', answer = '') {
    try {
      const seq = Number(get('talk_seq') || 0) + 1;
      put('talk_seq', String(seq));
      const c = ctx();
      const rec = { ts: new Date().toISOString(), site: 'portfolio', session, seq, type, node, answer,
        path: c.path, entry: c.entry, role: c.role, ref, lang: navigator.language || '', vw: innerWidth, mobile, page: location.pathname };
      const line = JSON.stringify(rec, FIELDS);
      if (panel) { const li = document.createElement('li'); li.textContent = line; panel.append(li); li.scrollIntoView?.({ block: 'nearest' }); }
      if (!endpoint || location.hostname !== LIVE_HOST) { console.debug('[talk-log]', line); return; }
      let sent = false;
      try { sent = navigator.sendBeacon?.(endpoint, new Blob([line], { type: 'text/plain' })) || false; } catch {}
      if (!sent) fetch(endpoint, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body: line }).catch(() => {});
    } catch (e) { console.debug('[talk-log] skip', e); }
  }

  window.TalkLog = {
    init(url, getCtx) { endpoint = url || ''; if (getCtx) ctx = getCtx; },
    send,
    role: () => get('talk_role') || '',
    setRole: v => put('talk_role', v),
  };
})();
