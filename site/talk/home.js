/* 국문 홈 전용 — 첫 화면 선택 상자, 오른쪽 아래 「채팅으로 묻기」 버튼과 작은 창, 버튼 옆 말풍선 안내.
   문답은 이 폴더의 world.json, talk.js, log.js를 그대로 쓴다(복사본 없음).
   - 선택 상자: 로더가 끝난 뒤 탭마다 한 번(sessionStorage talk_gate). 주소에 #구역이 있거나 이미 고른 탭이면 띄우지 않는다.
       「전체 페이지 보기」, Esc, 바깥 누르기 → 말풍선 안내 / 「채팅을 통해 가이드 받기」 → 창을 바로 연다
   - 창의 X와 Esc: 창만 접고 버튼으로 돌아간다(문답은 그대로 남는다)
   - 버튼 옆 X: 이 탭에서는 버튼을 다시 띄우지 않는다(sessionStorage talk_home_hidden)
   - 요청: 고르거나 버튼을 누르기 전에는 world.json, log.js, talk.js, talk-ui.css를 불러오지 않는다
   - 기록(칸 15개는 log.js 그대로): 선택 상자 choice/gate/full|guide|dismiss, 창 open/launcher, close/launcher/panel|jump|hide
   site/index.html에서 <!-- talk-home --> 구간으로 불러오고, build-en.mjs가 그 구간을 EN 사본에서 뺀다. */
(() => {
  const BASE = new URL('.', document.currentScript.src).href;
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = (() => { try { return sessionStorage; } catch { return null; } })();
  const get = k => store?.getItem(k) ?? null;
  const put = (k, v) => { try { store?.setItem(k, v); } catch {} };
  if (get('talk_home_hidden') === '1') return;

  /* 화면 문구 — 새로 쓴 문장(draft). 정본은 world.json ui.home_*(draft)이고, 선택 전 요청 0건을 지키려고
     같은 글자를 여기에도 둔다(verify-home.mjs가 두 곳이 같은지 본다) */
  const T = {
    label: '채팅으로 묻기',                                                         // draft
    hide: '채팅으로 묻기 버튼 숨기기',                                              // draft
    close: '닫기',
    gate: '안녕하세요. 어떻게 보시겠어요?',                                         // draft
    full: '전체 페이지 보기',                                                       // draft
    guide: '채팅을 통해 가이드 받기',                                               // draft
    tip: '보시다가 필요한 부분은 채팅으로 물어보세요. 해당 내용으로 안내해 드려요.', // draft
  };

  const css = href => new Promise(ok => {
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = BASE + href; l.onload = l.onerror = ok;
    document.head.append(l);
  });
  const js = (src, manual) => new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = BASE + src; if (manual) s.dataset.mount = 'manual';
    s.onload = ok; s.onerror = no;
    document.head.append(s);
  });
  const x = '<svg class="ic" aria-hidden="true" width="14" height="14"><use href="#i-x"/></svg>';
  const bot = '<svg class="tkh-bot" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M12 2.5v3"/><rect x="4" y="5.5" width="16" height="13" rx="4"/><path d="M9 11v1.5M15 11v1.5M9.5 15.5h5M2 11v3M22 11v3"/></svg>';

  css('home.css');
  const box = document.createElement('div');
  box.className = 'tkh';
  box.innerHTML =
    `<p class="tkh-tip" role="status" aria-live="polite" hidden></p>` +
    `<button class="tkh-pill" type="button" aria-expanded="false" aria-controls="tkhPanel">${bot}${T.label}</button>` +
    `<button class="tkh-hide" type="button" aria-label="${T.hide}">${x}</button>` +
    `<section class="tkh-panel" id="tkhPanel" role="dialog" aria-label="${T.label}" tabindex="-1" hidden>` +
      `<div class="tkh-head"><p class="tkh-title">${T.label}</p>` +
        `<div class="tk-ctl"><button class="tk-btn" type="button" id="tkBack" disabled></button><button class="tk-btn" type="button" id="tkRestart"></button></div>` +
        `<button class="tkh-x" type="button" aria-label="${T.close}">${x}</button></div>` +
      `<div class="tkh-body" data-lenis-prevent><ol class="tk-log" id="tkLog" aria-label="문답"></ol><p class="sr-only" id="tkLive" aria-live="polite"></p></div>` +
      `<div class="tkh-foot"><p class="tk-notice" id="tkNotice"></p></div>` +
    `</section>`;
  document.body.append(box);
  const pill = box.querySelector('.tkh-pill'), panel = box.querySelector('.tkh-panel'), body = box.querySelector('.tkh-body'), tip = box.querySelector('.tkh-tip');

  /* 기록 준비: log.js와 world.json(받을 주소). 고르거나 누른 순간에 처음 부른다 */
  let logReady = null, logOn = false, ready = null;
  function ensureLog() {
    return logReady ||= Promise.all([js('log.js'), fetch(BASE + 'world.json').then(r => r.json())]).then(([, w]) => {
      window.TalkLog.init(w.log_endpoint, () => ({ path: '', entry: '', role: window.TalkLog.role() }));
      logOn = true;
      return w;
    });
  }
  const send = (type, node, answer) => { if (logOn) window.TalkLog.send(type, node, answer); };
  function boot() {
    return ready ||= Promise.all([css('talk-ui.css'), ensureLog(), js('talk.js', true)])
      .then(([, w]) => window.TalkUI.mount(panel, { base: BASE, world: w, jump, top: () => body.scrollTo({ top: 0 }) }));
  }

  let tipTimer = 0;
  function hideTip() { clearTimeout(tipTimer); tip.hidden = true; tip.textContent = ''; }
  function showTip() {
    tip.hidden = false;
    requestAnimationFrame(() => { tip.textContent = T.tip; });   // 보인 뒤 글자를 넣어 낭독기가 한 번 읽게
    tipTimer = setTimeout(hideTip, 8000);
  }
  tip.addEventListener('click', hideTip);

  async function open() {
    hideTip();
    box.classList.add('is-open');
    pill.setAttribute('aria-expanded', 'true');
    panel.hidden = false;
    if (!RM) panel.classList.add('tk-in');
    panel.focus({ preventScroll: true });
    await boot();
    send('open', 'launcher', '');   // 처음 열 때는 talk.js가 첫 칩에 포커스를 준다
  }
  function close(why) {
    if (panel.hidden) return;
    panel.hidden = true;
    panel.classList.remove('tk-in');
    box.classList.remove('is-open');
    pill.setAttribute('aria-expanded', 'false');
    send('close', 'launcher', why);
    if (why !== 'jump') pill.focus({ preventScroll: true });
  }
  function jump(id) {
    close('jump');
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' });
  }

  pill.addEventListener('click', open);
  box.querySelector('.tkh-x').addEventListener('click', () => close('panel'));
  panel.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close('panel'); } });
  box.querySelector('.tkh-hide').addEventListener('click', () => {
    put('talk_home_hidden', '1');
    send('close', 'launcher', 'hide');
    box.remove();
  });

  /* ---------- 첫 화면 선택 상자 ---------- */
  if (get('talk_gate') || location.hash.length > 1) return;
  box.classList.add('is-gated');
  const afterLoader = () => new Promise(ok => {
    if (!document.getElementById('loader')) return ok();
    const mo = new MutationObserver(() => { if (!document.getElementById('loader')) { mo.disconnect(); ok(); } });
    mo.observe(document.body, { childList: true, subtree: true });
  });
  afterLoader().then(() => {
    if (location.hash.length > 1) { box.classList.remove('is-gated'); return; }   // 로더 도중 구역으로 이동한 경우
    const dlg = document.createElement('dialog');
    dlg.className = 'tkh-gate';
    dlg.setAttribute('aria-labelledby', 'tkhGateT');
    dlg.setAttribute('data-lenis-prevent', '');
    dlg.innerHTML =
      `<div class="tkh-gate-in"><p class="tkh-gate-t" id="tkhGateT">${T.gate}</p>` +
      `<div class="tkh-gate-btns">` +
        `<button class="pill pill--outline pill--plain" type="button" data-gate="full"><span class="pill-in">${T.full}</span></button>` +
        `<button class="pill pill--dark pill--plain" type="button" data-gate="guide"><span class="pill-in">${bot}${T.guide}</span></button>` +
      `</div></div>`;
    document.body.append(dlg);
    const html = document.documentElement, prevOverflow = html.style.overflow;
    html.style.overflow = 'hidden';
    let done = false;
    function choose(answer, key) {
      if (done) return;
      done = true;
      put('talk_gate', answer);
      dlg.close(); dlg.remove();
      html.style.overflow = prevOverflow;
      box.classList.remove('is-gated');
      ensureLog().then(() => send('choice', 'gate', answer));
      if (answer === 'guide') open();
      else { showTip(); pill.focus({ preventScroll: true, focusVisible: key }); }   // 마우스로 골랐으면 초점 테두리는 숨긴다
    }
    dlg.addEventListener('click', e => {
      const b = e.target.closest('[data-gate]');
      if (b) choose(b.dataset.gate, e.detail === 0);   // detail 0 = Enter, Space
      else if (e.target === dlg) choose('dismiss', false);   // 상자 바깥(배경) 누르기
    });
    dlg.addEventListener('cancel', e => { e.preventDefault(); choose('dismiss', true); });   // Esc
    dlg.showModal();
    dlg.querySelector('[data-gate="full"]').focus();
  });
})();
