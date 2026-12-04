/* 대화형 둘러보기 — world.json의 분기 그래프만 따라 움직인다(AI 호출 없음).
   ask    : 사이트가 묻고 방문자가 칩으로 답한다
   show   : 고른 답에 맞는 내용 카드를 꺼내고, 이어서 world.more(「더 궁금한 게」)로 돌아온다.
            단, 직군(world.job)을 아직 안 물었으면 그 질문을 한 번 먼저 끼운다(세션 동안 기억)
   topics : 아직 안 본 주제만 칩으로 다시 묻는다
   기록은 log.js(TalkLog)가 맡는다. Clarity 이벤트는 따로 그대로 부른다.
   그리는 자리: /talk/ 페이지는 불러오자마자 document.body에 그린다. 다른 페이지(국문 홈의 talk/home.js)는
   script에 data-mount="manual"을 붙여 불러온 뒤 TalkUI.mount(상자, { base, jump, top, world })로 그 상자 안에 그린다.
     world: 이미 불러온 world.json 내용(없으면 base에서 불러온다)
     base: talk/ 폴더 주소(world.json과 카드 상대 경로의 기준), jump(id): 카드가 온 사이트 구역으로 이동,
     top(): 「처음부터」 때 문답 맨 위로
   언어: html lang이 en이면(영문 홈, /en/talk/) world.json en 사전(국문 → 영문)으로 문장과 링크 주소를 바꿔 그린다.
     그래프와 답 id는 언어와 무관하게 하나다. en 사전은 scripts/talk-en.mjs가 en.json과 맞춘다. */
(() => {
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const auto = document.currentScript?.dataset.mount !== 'manual';
  const HERE = document.currentScript ? new URL('.', document.currentScript.src).href : '';
  const EN = document.documentElement.lang === 'en';   // 영문 홈과 /en/talk/은 html lang="en"
  function mount(root, opts = {}) {
  const $ = id => root.querySelector('#' + id);
  const log = $('tkLog'), live = $('tkLive'), backBtn = $('tkBack'), restartBtn = $('tkRestart');
  const L = window.TalkLog;
  const url = u => opts.base ? new URL(u, opts.base).href : u;
  const tr = s => (EN && W.en && W.en[s]) || s;   // 화면 문장과 링크 주소: 영문 화면이면 world.json en 사전 값
  let W = null;
  let seen = new Set();     // 이미 꺼낸 카드 id
  let hist = [];            // 답할 때마다 { turn, seen, nodeId } — 직전 질문으로 되돌리는 스택
  let path = [];            // 지금까지 고른 답 id (되돌리면 함께 뺀다)
  let ended = false;

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const track = (node, ans) => { window.clarity && clarity('event', `talk_${node}_${ans}`); };
  const wait = ms => new Promise(r => setTimeout(r, RM ? 0 : ms));
  const reveal = n => { if (!RM) n.classList.add('tk-in'); return n; };
  const scrollTo = n => n.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' });

  /* 링크 종류 — 로그의 answer 값 */
  const linkKind = href =>
    href.startsWith('mailto:') || href.includes('mail.google.com') ? 'contact'
    : href.includes('/deck') ? 'deck'
    : href.includes('0e48e826c73f4a7ab9c3522d7fb16ce5') ? 'resume'
    : href.includes('notion.site') ? 'notion'
    : href.includes('/demo/') ? 'demo'
    : href.includes('family-budget-lite') ? 'trial'
    : href === '../' ? 'full' : 'other';
  const logLinks = (box, node) => box && box.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (a) L.send('link', typeof node === 'function' ? node(a) : node, a.dataset.kind || linkKind(a.getAttribute('href')));
  });

  function link({ label, href }) {
    const a = el('a', null, tr(label));
    a.href = url(tr(href));
    a.dataset.kind = linkKind(href);   // 영문 주소로 바뀌어도 기록 값은 국문 주소 기준 그대로
    if (/^https?:/.test(href) || href.startsWith('../deck') || href.startsWith('../demo')) {
      a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.insertAdjacentHTML('beforeend', '<svg class="ic" aria-hidden="true"><use href="#i-arrup"/></svg>');
      a.append(el('span', 'sr-only', tr(' (새 창에서 열림)')));
    }
    return a;
  }
  function rows(list) {
    const dl = el('dl', 'tk-rows');
    list.forEach(([k, v]) => {
      const d = el('div');
      d.append(el('dt', null, tr(k)), el('dd', null, tr(v)));
      dl.append(d);
    });
    return dl;
  }
  /* 카드 본문 조각 — 핵심과 부연이 같은 필드 이름을 쓴다(text, rows, links) */
  function body(c, host) {
    (c.text || []).forEach(t => host.append(el('p', 'tk-text', tr(t))));
    if (c.rows) host.append(rows(c.rows));
    if (c.media) {
      const f = el('figure', 'tk-fig');
      const img = el('img');
      img.src = url(RM ? c.media.still : c.media.src);
      img.alt = tr(c.media.alt); img.loading = 'lazy'; img.decoding = 'async';
      f.append(img, el('figcaption', null, tr(c.media.cap)));
      host.append(f);
    }
    if (c.tags) { const t = el('p', 'tk-tags'); c.tags.forEach(s => t.append(el('span', null, tr(s)))); host.append(t); }
    if (c.links) { const l = el('p', 'tk-links'); c.links.forEach(x => l.append(link(x))); host.append(l); }
  }
  function card(id, nodeId) {
    const c = W.cards[id];
    const a = el('article', 'tk-card');
    a.dataset.card = id;
    a.append(el('p', 'tk-meta', tr(c.meta)), el('h3', 'tk-title', tr(c.title)));
    body(c, a);
    if (c.more) {
      const more = el('div', 'tk-more');
      more.hidden = true; more.tabIndex = -1; more.style.scrollMarginTop = '5rem';
      if (c.more.title) more.append(el('p', 'tk-more-t', tr(c.more.title)));
      body(c.more, more);
      const go = el('button', 'tk-chip tk-chip--soft tk-more-go', tr(W.ui.expand.text));
      go.type = 'button';
      go.addEventListener('click', () => {
        track(nodeId, `more_${id}`);
        L.send('expand', nodeId, id);
        more.hidden = false;
        if (!RM) more.classList.add('tk-in');
        go.remove();
        more.focus({ preventScroll: true });
        scrollTo(more);
      });
      a.append(go, more);
    }
    /* 사이트 안에서 열렸을 때만: 카드 src의 첫 #구역이 이 페이지에 있으면 그리로 가는 버튼 */
    const sec = opts.jump && (/#([\w-]+)/.exec(c.src || '') || [])[1];
    if (sec && document.getElementById(sec)) {
      const j = el('button', 'tk-jump', tr(W.ui.jump.text));
      j.type = 'button';
      j.addEventListener('click', () => { track(nodeId, `jump_${id}`); L.send('link', nodeId, 'section_' + sec); opts.jump(sec); });
      a.append(j);
    }
    logLinks(a, nodeId);
    return a;
  }
  /* 사이트의 말. 마지막 줄이 질문이면 크게(is-q). kind: lead=히어로 문장, meta=작은 줄 */
  function turn(node, asks) {
    const li = reveal(el('li', 'tk-turn'));
    node.say.forEach((s, i) => {
      const q = asks && i === node.say.length - 1;
      li.append(el('p', 'tk-say' + (q ? ' is-q' : '') + (s.kind ? ' is-' + s.kind : ''), tr(s.text)));
    });
    live.textContent = node.say.map(s => tr(s.text)).join(' ');
    return li;
  }

  /* 칩 목록 — topics는 아직 안 본 주제만, hideSeen이면 카드를 다 본 갈래를 뺀다 */
  const allSeen = ids => ids.every(c => seen.has(c));
  function chipsOf(node) {
    if (node.type === 'topics') return W.topics.filter(t => !allSeen(t.cards)).map(t => ({ id: t.id, label: t.label, to: t.to }));
    if (node.hideSeen) return node.chips.filter(c => !allSeen(W.nodes[c.to].cards || []));
    return node.chips;
  }

  function ask(nodeId) {
    const node = W.nodes[nodeId];
    const chips = chipsOf(node);
    const done = !chips.length && node.type === 'topics';
    const li = turn(done ? { ...node, say: node.done } : node, !done);
    li.dataset.node = nodeId;
    if (chips.length) {
      const box = el('div', 'tk-chips');
      box.setAttribute('role', 'group');
      box.setAttribute('aria-label', tr(node.say[node.say.length - 1].text));
      chips.forEach(c => {
        const b = el('button', 'tk-chip', tr(c.label.text));
        b.type = 'button';
        b.addEventListener('click', () => answer(nodeId, c, li));
        box.append(b);
      });
      li.append(box);
    }
    log.append(li);
    if (done && !ended) { ended = true; L.send('end', nodeId, ''); }
    return li;
  }

  async function answer(nodeId, chip, li) {
    if (li.querySelector('.tk-ans')) return;           // 같은 질문에 두 번 답하지 않게
    path.push(chip.id);
    if (W.nodes[nodeId].once === 'role') L.setRole(chip.id);
    track(nodeId, chip.id);
    L.send('choice', nodeId, chip.id);
    hist.push({ turn: li, seen: new Set(seen), nodeId, ended });
    backBtn.disabled = false;
    li.querySelector('.tk-chips').hidden = true;
    const ans = el('p', 'tk-ans');
    ans.append(el('b', null, tr(W.ui.you.text)), el('span', null, tr(chip.label.text)));
    li.append(ans);
    await wait(260);
    go(chip.to);
  }

  /* 노드 하나를 그린다. show 뒤에는 직군 질문(한 번) 또는 more로 돌아온다.
     새로 생긴 첫 칸으로 스크롤하고 첫 칩에 포커스 */
  function go(nodeId) {
    const node = W.nodes[nodeId];
    let first, last;
    if (node.type === 'show') {
      first = turn(node, false);
      const box = el('div', 'tk-cards');
      node.cards.forEach(id => { box.append(card(id, nodeId)); seen.add(id); });
      first.append(box);
      log.append(first);
      last = ask(W.job && !L.role() ? W.job : W.more);
    } else {
      first = last = ask(nodeId);
    }
    const chip = last.querySelector('.tk-chips:not([hidden]) .tk-chip');
    if (chip) chip.focus({ preventScroll: true });
    if (log.children.length > 1) scrollTo(first);
  }

  function back() {
    const h = hist.pop();
    if (!h) return;
    while (h.turn.nextSibling) h.turn.nextSibling.remove();
    h.turn.querySelector('.tk-ans').remove();
    const box = h.turn.querySelector('.tk-chips');
    box.hidden = false;
    seen = h.seen; ended = h.ended;
    const undone = path.pop();
    if (W.nodes[h.nodeId].once === 'role') L.setRole('');   // 직군 질문으로 되돌아오면 다시 고르게
    L.send('back', h.nodeId, undone);
    backBtn.disabled = !hist.length;
    box.querySelector('.tk-chip').focus({ preventScroll: true });
    scrollTo(h.turn);
  }
  function restart() {
    L.send('restart', '', '');
    log.replaceChildren();
    seen = new Set(); hist = []; path = []; ended = false;
    backBtn.disabled = true;
    go(W.start);
    if (opts.top) opts.top(); else scrollTo(document.body);
  }

  return (opts.world ? Promise.resolve(opts.world) : fetch(url('world.json')).then(r => r.json())).then(w => {
    W = w;
    L.init(W.log_endpoint, () => ({ path: path.join('>'), entry: path[0] || '', role: L.role() }));
    backBtn.textContent = tr(W.ui.back.text);
    restartBtn.textContent = tr(W.ui.restart.text);
    if ($('tkContact')) $('tkContact').textContent = tr(W.ui.contact.text);
    if ($('tkFull')) $('tkFull').textContent = tr(W.ui.full.text);
    $('tkNotice').textContent = tr(W.ui.notice.text);
    backBtn.addEventListener('click', () => { track('bar', 'back'); back(); });
    restartBtn.addEventListener('click', () => { track('bar', 'restart'); restart(); });
    logLinks(root.querySelector('.tk-bar'), 'bar');
    logLinks(root.querySelector('.tk-end'), 'footer');
    go(W.start);
  });
  }
  window.TalkUI = { mount };
  if (auto) mount(document.body, { base: HERE });
})();
