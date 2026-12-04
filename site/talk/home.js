/* 국문 홈 전용 — 오른쪽 아래 「질문으로 둘러보기」 버튼과 작은 창.
   문답은 이 폴더의 world.json, talk.js, log.js를 그대로 쓴다(복사본 없음). 버튼을 누르기 전에는
   world.json, talk.js, log.js, talk-ui.css를 불러오지 않는다.
   - 창의 X와 Esc: 창만 접고 버튼으로 돌아간다(문답은 그대로 남는다)
   - 버튼 옆 X: 이 탭에서는 버튼을 다시 띄우지 않는다(sessionStorage)
   - 기록: 창을 열 때 open, 접거나 숨길 때 close(answer=panel, jump, hide). 기록 칸 15개는 log.js 그대로
   site/index.html에서 <!-- talk-home --> 구간으로 불러오고, build-en.mjs가 그 구간을 EN 사본에서 뺀다. */
(() => {
  const BASE = new URL('.', document.currentScript.src).href;
  const KEY = 'talk_home_hidden';
  const LABEL = '질문으로 둘러보기';
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = (() => { try { return sessionStorage; } catch { return null; } })();
  if (store?.getItem(KEY) === '1') return;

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

  css('home.css');
  const box = document.createElement('div');
  box.className = 'tkh';
  box.innerHTML =
    `<button class="tkh-pill" type="button" aria-expanded="false" aria-controls="tkhPanel"><svg class="ic" aria-hidden="true"><use href="#i-mark"/></svg>${LABEL}</button>` +
    `<button class="tkh-hide" type="button" aria-label="${LABEL} 버튼 숨기기">${x}</button>` +
    `<section class="tkh-panel" id="tkhPanel" role="dialog" aria-label="${LABEL}" tabindex="-1" hidden>` +
      `<div class="tkh-head"><p class="tkh-title">${LABEL}</p>` +
        `<div class="tk-ctl"><button class="tk-btn" type="button" id="tkBack" disabled></button><button class="tk-btn" type="button" id="tkRestart"></button></div>` +
        `<button class="tkh-x" type="button" aria-label="닫기">${x}</button></div>` +
      `<div class="tkh-body" data-lenis-prevent><ol class="tk-log" id="tkLog" aria-label="문답"></ol><p class="sr-only" id="tkLive" aria-live="polite"></p></div>` +
      `<div class="tkh-foot"><p class="tk-notice" id="tkNotice"></p></div>` +
    `</section>`;
  document.body.append(box);
  const pill = box.querySelector('.tkh-pill'), panel = box.querySelector('.tkh-panel'), body = box.querySelector('.tkh-body');

  let ready = null, mounted = false;
  const send = (type, answer) => { if (mounted) window.TalkLog.send(type, 'launcher', answer); };
  function boot() {
    return ready ||= Promise.all([css('talk-ui.css'), js('log.js').then(() => js('talk.js', true))])
      .then(() => window.TalkUI.mount(panel, { base: BASE, jump, top: () => body.scrollTo({ top: 0 }) }))
      .then(() => { mounted = true; });
  }
  async function open() {
    box.classList.add('is-open');
    pill.setAttribute('aria-expanded', 'true');
    panel.hidden = false;
    if (!RM) panel.classList.add('tk-in');
    panel.focus({ preventScroll: true });
    await boot();
    send('open', '');   // 처음 열 때는 talk.js가 첫 칩에 포커스를 준다
  }
  function close(why) {
    if (panel.hidden) return;
    panel.hidden = true;
    panel.classList.remove('tk-in');
    box.classList.remove('is-open');
    pill.setAttribute('aria-expanded', 'false');
    send('close', why);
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
    store?.setItem(KEY, '1');
    send('close', 'hide');
    box.remove();
  });
})();
