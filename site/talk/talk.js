/* 대화형 둘러보기 — world.json의 분기 그래프만 따라 움직인다(AI 호출 없음).
   ask    : 사이트가 묻고 방문자가 칩으로 답한다
   show   : 고른 답에 맞는 내용 카드를 꺼내고, 바로 이어서 world.more(「더 궁금한 게」)로 돌아온다
   topics : 아직 안 본 주제만 칩으로 다시 묻는다 */
(() => {
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = id => document.getElementById(id);
  const log = $('tkLog'), live = $('tkLive'), backBtn = $('tkBack'), restartBtn = $('tkRestart');
  let W = null;
  let seen = new Set();     // 이미 꺼낸 카드 id
  let hist = [];            // 답할 때마다 { turn, seen } — 직전 질문으로 되돌리는 스택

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

  function link({ label, href }) {
    const a = el('a', null, label);
    a.href = href;
    if (/^https?:/.test(href) || href.startsWith('../deck') || href.startsWith('../demo')) {
      a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.insertAdjacentHTML('beforeend', '<svg class="ic" aria-hidden="true"><use href="#i-arrup"/></svg>');
      a.append(el('span', 'sr-only', ' (새 창에서 열림)'));
    }
    return a;
  }
  function rows(list) {
    const dl = el('dl', 'tk-rows');
    list.forEach(([k, v]) => {
      const d = el('div');
      d.append(el('dt', null, k), el('dd', null, v));
      dl.append(d);
    });
    return dl;
  }
  /* 카드 본문 조각 — 핵심과 부연이 같은 필드 이름을 쓴다(text, rows, links) */
  function body(c, host) {
    (c.text || []).forEach(t => host.append(el('p', 'tk-text', t)));
    if (c.rows) host.append(rows(c.rows));
    if (c.media) {
      const f = el('figure', 'tk-fig');
      const img = el('img');
      img.src = RM ? c.media.still : c.media.src;
      img.alt = c.media.alt; img.loading = 'lazy'; img.decoding = 'async';
      f.append(img, el('figcaption', null, c.media.cap));
      host.append(f);
    }
    if (c.tags) { const t = el('p', 'tk-tags'); c.tags.forEach(s => t.append(el('span', null, s))); host.append(t); }
    if (c.links) { const l = el('p', 'tk-links'); c.links.forEach(x => l.append(link(x))); host.append(l); }
  }
  function card(id, nodeId) {
    const c = W.cards[id];
    const a = el('article', 'tk-card');
    a.dataset.card = id;
    a.append(el('p', 'tk-meta', c.meta), el('h3', 'tk-title', c.title));
    body(c, a);
    if (c.more) {
      const more = el('div', 'tk-more');
      more.hidden = true; more.tabIndex = -1; more.style.scrollMarginTop = '5rem';
      if (c.more.title) more.append(el('p', 'tk-more-t', c.more.title));
      body(c.more, more);
      const go = el('button', 'tk-chip tk-chip--soft tk-more-go', W.ui.expand.text);
      go.type = 'button';
      go.setAttribute('aria-expanded', 'false');
      go.addEventListener('click', () => {
        track(nodeId, `more_${id}`);
        more.hidden = false;
        if (!RM) more.classList.add('tk-in');
        go.remove();
        more.focus({ preventScroll: true });
        scrollTo(more);
      });
      a.append(go, more);
    }
    return a;
  }
  function turn(node) {
    const li = reveal(el('li', 'tk-turn'));
    node.say.forEach((s, i) => li.append(el('p', 'tk-say' + (i === node.say.length - 1 && node.type !== 'show' ? ' is-q' : ''), s.text)));
    live.textContent = node.say.map(s => s.text).join(' ');
    return li;
  }

  /* 칩 목록 — topics는 아직 안 본 주제만, hideSeen이면 카드를 다 본 갈래를 뺀다 */
  const allSeen = ids => ids.every(c => seen.has(c));
  function chipsOf(nodeId, node) {
    if (node.type === 'topics') return W.topics.filter(t => !allSeen(t.cards)).map(t => ({ id: t.id, label: t.label, to: t.to }));
    if (node.hideSeen) return node.chips.filter(c => !allSeen(W.nodes[c.to].cards || []));
    return node.chips;
  }

  function ask(nodeId) {
    const node = W.nodes[nodeId];
    const chips = chipsOf(nodeId, node);
    const li = turn(chips.length || node.type !== 'topics' ? node : { ...node, say: node.done });
    if (!chips.length && node.type === 'topics') li.querySelector('.tk-say').classList.remove('is-q');
    const box = el('div', 'tk-chips');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', li.querySelector('.tk-say:last-of-type').textContent);
    chips.forEach(c => {
      const b = el('button', 'tk-chip', c.label.text);
      b.type = 'button';
      b.addEventListener('click', () => answer(nodeId, c, li));
      box.append(b);
    });
    if (chips.length) li.append(box);
    log.append(li);
    return li;
  }

  async function answer(nodeId, chip, li) {
    track(nodeId, chip.id);
    hist.push({ turn: li, seen: new Set(seen) });
    backBtn.disabled = false;
    li.querySelector('.tk-chips').hidden = true;
    const ans = el('p', 'tk-ans');
    ans.append(el('b', null, W.ui.you.text), el('span', null, chip.label.text));
    li.append(ans);
    await wait(260);
    go(chip.to);
  }

  /* 노드 하나를 그린다. show 뒤에는 늘 more로 돌아온다. 새로 생긴 첫 칸으로 스크롤하고 첫 칩에 포커스 */
  function go(nodeId) {
    const node = W.nodes[nodeId];
    let first, last;
    if (node.type === 'show') {
      first = turn(node);
      const box = el('div', 'tk-cards');
      node.cards.forEach(id => { box.append(card(id, nodeId)); seen.add(id); });
      first.append(box);
      log.append(first);
      last = ask(W.more);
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
    seen = h.seen;
    backBtn.disabled = !hist.length;
    box.querySelector('.tk-chip').focus({ preventScroll: true });
    scrollTo(h.turn);
  }
  function restart() {
    log.replaceChildren();
    seen = new Set(); hist = [];
    backBtn.disabled = true;
    go(W.start);
    scrollTo(document.body);
  }

  fetch('world.json').then(r => r.json()).then(w => {
    W = w;
    backBtn.textContent = W.ui.back.text;
    restartBtn.textContent = W.ui.restart.text;
    $('tkContact').textContent = W.ui.contact.text;
    $('tkFull').textContent = W.ui.full.text;
    backBtn.addEventListener('click', () => { track('bar', 'back'); back(); });
    restartBtn.addEventListener('click', () => { track('bar', 'restart'); restart(); });
    go(W.start);
  });
})();
