(() => {
  const D = window.QUEST_DATA;
  const KEY = 'ovo-tft-quest-v1';
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const COST_NAME = { 1: '1 費', 2: '2 費', 3: '3 費', 4: '4 費', 5: '5 費', 7: '7 費' };
  const heroById = Object.fromEntries(D.heroes.map(h => [h.id, h]));

  // ── state: {h: {id: {m, s, e (count)}}, t: {name: {m, s, e}}} ──
  // data.js initial/init = the owner's progress when the page was built. Only applied on the owner's own copy
  // (localhost / opened as a file); the published site (GitHub Pages) starts every new visitor blank.
  const OWNER = location.protocol === 'file:' || ['localhost', '127.0.0.1', ''].includes(location.hostname);
  function initialState() {
    const h = {};
    for (const x of D.heroes) h[x.id] = { m: 0, s: 0, e: 0 };
    if (OWNER) {
      D.initial.m.forEach(id => h[id].m = 1);
      D.initial.s.forEach(id => h[id].s = 1);
      D.initial.e.forEach(id => h[id].e = D.encore[heroById[id].cost]);
    }
    return { h, t: {} };
  }
  let S;
  try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) { S = null; }
  if (!S || !S.h) S = initialState();
  for (const x of D.heroes) if (!S.h[x.id]) S.h[x.id] = { m: 0, s: 0, e: 0 };
  if (!S.t) S.t = {};
  for (const t of D.traits) if (!S.t[t.name]) S.t[t.name] = OWNER ? { m: t.init.m, s: t.init.s, e: t.init.e } : { m: 0, s: 0, e: 0 };
  const save = () => localStorage.setItem(KEY, JSON.stringify(S));

  const need = h => D.encore[h.cost];
  const eDone = h => S.h[h.id].e >= need(h);
  // 安可 can be done again and again, so it is no longer ticked per hero / trait: each tab has one count the user
  // edits (S.he heroes, S.te traits). First load after the change starts them from the old ticks.
  if (S.he == null) S.he = D.heroes.filter(eDone).length;
  if (S.te == null) S.te = D.traits.filter(t => S.t[t.name].e).length;
  // 隱藏已完成: one switch per tab, remembered per browser. "完成" = ♪ and ★ both ticked (the rainbow cards).
  const HIDE = 'ovo-tft-quest-hide';
  let hide = { h: false, t: false };
  try { hide = { ...hide, ...JSON.parse(localStorage.getItem(HIDE)) }; } catch (e) {}
  const heroDone = h => S.h[h.id].m && S.h[h.id].s;
  const traitDone = t => S.t[t.name].m && S.t[t.name].s;
  function setHide(k, on) {
    hide[k] = on;
    localStorage.setItem(HIDE, JSON.stringify(hide));
    const sw = $(k === 'h' ? '#hideH' : '#hideT');
    sw.classList.toggle('on', on); sw.setAttribute('aria-checked', on);
  }

  // ── heroes ──
  const qBtn = (h, k) => {
    const st = S.h[h.id];
    return `<button class="q ${k}${st[k] ? ' on' : ''}" data-q="${k}"><i class="qi ${k}"></i></button>`;
  };

  function cardHTML(h) {
    const st = S.h[h.id];
    const full = st.m && st.s, none = !st.m && !st.s;
    const lk = h.unlock ? '<span class="lk"></span>' : '';
    const lv = h.unlock && h.unlock.level ? `<span class="lv">Lv${h.unlock.level}</span>` : '';
    const trs = h.traits.map(t => `<span class="tr"><i style="--m:url('${D.traitIcons[t] || ''}')"></i><span>${esc(t)}</span></span>`).join('');  // plain labels (the click-to-filter was dropped)
    return `<div class="card c${h.cost}${full ? ' full' : ''}${none ? ' none' : ''}" data-id="${h.id}">
      <div class="pf" data-tipable>${lk}<img src="${h.icon}" alt="" loading="lazy"></div>
      <div class="info"><div class="nm" data-tipable>${esc(h.name)}${lv}</div><div class="trs">${trs}</div></div>
      <div class="qs">${qBtn(h, 'm')}${qBtn(h, 's')}</div>
    </div>`;
  }

  function counts(list) {
    let m = 0, s = 0, e = 0;
    for (const h of list) { const st = S.h[h.id]; m += st.m ? 1 : 0; s += st.s ? 1 : 0; }
    return { m, s, e: S.he, n: list.length };
  }
  // number slots are built once; later changes roll in (up when it grows, down when it shrinks)
  const statHTML = p => ['m', 's', 'e'].map(k => `<span${k === 'e' ? ` class="enc-edit" data-k="${p === 'hs' ? 'he' : 'te'}"` : ''}><i class="qi ${k}"></i><em><b class="num" id="${p}-${k}"></b><small class="dn">/<i class="den ${p}-n"></i></small></em></span>`).join('');
  // a freshly rendered number rolls in from the value it had before the re-render
  function rollFrom(el, old) {
    if (!el) return;
    const v = el.textContent;
    el.dataset.v = old;
    setNum(el, v);
  }
  function setNum(el, v) {
    if (!el) return;
    v = String(v);
    const old = el.dataset.v;
    if (old === v) return;
    el.dataset.v = v;
    if (old === undefined) { el.textContent = v; return; }
    const up = Number(v) > Number(old);
    el.innerHTML = `<span class="roll ${up ? 'up' : 'down'}"><span class="rs"><span>${up ? old : v}</span><span>${up ? v : old}</span></span></span>`;
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.textContent = el.dataset.v; }, 420);
  }
  const rulesHTML = c => `<div class="rules">
      <div class="rule"><i class="qi m"></i><div><b>開場</b><p>在4場戰鬥中或最終盤面上使用此英雄。</p></div></div>
      <div class="rule"><i class="qi s"></i><div><b>主要演出</b><p>此英雄部署於最終盤面或上場參與4場戰鬥，且取得前4名。</p></div></div>
      <div class="rule"><i class="qi e"></i><div><b>安可 <em>${D.encore[c]} 次</em></b><p>此英雄升至2星以上，部署於最終盤面或上場參與4場戰鬥，且取得前4名，共完成${D.encore[c]}次。3星計為完成3次。</p></div></div>
    </div>`;

  function render() {
    const tiers = [...new Set(D.heroes.map(h => h.cost))];
    let html = '';
    for (const c of tiers) {
      const vis = D.heroes.filter(h => h.cost === c).filter(h => !hide.h || !heroDone(h));
      if (!vis.length) continue;
      html += `<section class="tier c${c}"><div class="tier-h"><div class="tl"><span class="dot"></span><h2>${COST_NAME[c]}</h2></div>${rulesHTML(c)}</div>
        <div class="grid">${vis.map(cardHTML).join('')}</div></section>`;
    }
    $('#tiers').innerHTML = html || '<div class="nomatch">全部都完成了！</div>';
    renderSum();
  }

  function renderSum() {
    const c = counts(D.heroes), tc = traitCounts();
    if (!$('#hs-m')) {
      $('#heroSum').innerHTML = statHTML('hs');
      $('#traitSum').innerHTML = statHTML('ts');
      $('#totalSum').innerHTML = ['m', 's', 'e'].map(k => `<span><i class="qi ${k}"></i><b class="num" id="all-${k}"></b></span>`).join('');
    }
    for (const k of ['m', 's', 'e']) {
      setNum($('#hs-' + k), c[k]); setNum($('#ts-' + k), tc[k]); setNum($('#all-' + k), c[k] + tc[k]);
    }
    document.querySelectorAll('.hs-n').forEach(el => el.textContent = c.n);
    document.querySelectorAll('.ts-n').forEach(el => el.textContent = tc.n);
    const n = c.m + c.s + c.e + tc.m + tc.s + tc.e;
    setNum($('#totalN'), n);
    $('#totalD').textContent = D.total;
    navArrows();
  }

  // only the touched card + counters re-render, so the page does not jump while ticking
  function refreshCard(id) {
    if (hide.h) return render();   // a card that just got finished has to leave the list
    const h = heroById[id];
    const el = document.querySelector(`.card[data-id="${id}"]`);
    if (!el) return renderSum();
    el.outerHTML = cardHTML(h);
    renderSum();
  }

  // ── traits ──
  function traitCounts() {
    let m = 0, s = 0, e = 0;
    for (const t of D.traits) { const st = S.t[t.name]; m += st.m; s += st.s; }
    e = S.te;
    return { m, s, e, n: D.traits.length + D.traitsPending };
  }
  // bp counts only make sense when the gold tier is reachable with the trait's own heroes (K/DA counts stars)
  const bpOK = t => t.bp.gold && t.bp.gold <= t.heroes.length;
  function lvText(t, text) {
    return esc(text).replace(/(金|銀)級/g, (w, c) => {
      const n = bpOK(t) ? t.bp[c === '金' ? 'gold' : 'silver'] : null;
      return `<b class="lvl ${c === '金' ? 'g' : 's'}">${w}${n ? ` ${n} 隻` : ''}</b>`;
    });
  }
  const T_LABEL = { m: '開場', s: '主要演出', e: '要不要來首安可曲' };
  function tRow(t, k) {
    const on = k !== 'e' && S.t[t.name][k];   // 安可 row: requirement text only, no button (counted at the top)
    return `<div class="trow${on ? ' on' : ''}">
      ${k === 'e' ? '<span class="qstatic"><i class="qi e"></i></span>' : `<button class="q ${k}${on ? ' on' : ''}" data-q="${k}"><i class="qi ${k}"></i></button>`}
      <div class="rt"><div class="rl">${T_LABEL[k]}</div><div class="rx">${lvText(t, t[k])}</div></div></div>`;
  }
  const traitHeroes = t => t.heroes.map(id => { const h = heroById[id]; return `<img class="c${h.cost}" src="${h.icon}" alt="" title="${esc(h.name)}" loading="lazy">`; }).join('');
  function traitHTML(t) {
    const st = S.t[t.name];
    const full = st.m && st.s, lit = st.m || st.s;
    const hs = traitHeroes(t);
    return `<div class="tcard${full ? ' full' : ''}" data-t="${esc(t.name)}">
      <div class="th"><div class="ticon${lit ? ' lit' : ''}"><i style="--m:url('${t.icon}')"></i></div>
        <div class="tinfo"><div class="tname">${esc(t.name)}</div><div class="ths">${hs}</div></div>
        <div class="tq">${['m', 's'].map(k => `<button class="q ${k}${st[k] ? ' on' : ''}" data-q="${k}"><i class="qi ${k}"></i></button>`).join('')}</div></div>
      ${tRow(t, 'm')}${tRow(t, 's')}${tRow(t, 'e')}</div>`;
  }
  // 收合記憶類型: hide the three quest rows, keep just ♪ ★ 🔄 next to each trait name (remembered per browser)
  const FOLD = 'ovo-tft-quest-fold';
  function setFold(on) {
    $('#traits').classList.toggle('folded', on);
    $('#foldBtn span').textContent = on ? '展開記憶類型' : '收合記憶類型';
    localStorage.setItem(FOLD, on ? '1' : '0');
  }
  setFold(localStorage.getItem(FOLD) === '1');
  // folded cards: clicking the trait icon or name pops up the details the fold hid (heroes + the three requirements)
  let popFor = null;
  function showPop(anchor, t) {
    const st = S.t[t.name], pop = $('#tpop');
    popFor = t.name;
    // the same card the expanded view shows (header + hero icons, rows, colours); read-only
    pop.innerHTML = `<div class="tcard${st.m && st.s ? ' full' : ''}">
      <div class="th"><div class="ticon${st.m || st.s ? ' lit' : ''}"><i style="--m:url('${t.icon}')"></i></div><div class="tinfo"><div class="tname">${esc(t.name)}</div><div class="ths">${traitHeroes(t)}</div></div></div>
      ${tRow(t, 'm')}${tRow(t, 's')}${tRow(t, 'e')}</div>`;
    pop.classList.remove('hidden');
    const r = anchor.getBoundingClientRect(), b = pop.getBoundingClientRect();
    let x = r.left, y = r.bottom + 8;
    if (y + b.height > innerHeight - 8) y = r.top - b.height - 8;
    x = Math.max(8, Math.min(x, innerWidth - b.width - 8));
    pop.style.left = x + 'px'; pop.style.top = Math.max(8, y) + 'px';
  }
  function hidePop() { popFor = null; $('#tpop').classList.add('hidden'); }
  addEventListener('keydown', ev => { if (ev.key === 'Escape') hidePop(); });
  // logo = back to the top of the page (stays on the current tab)
  $('header .logo').addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' }));
  addEventListener('scroll', () => popFor && hidePop(), { passive: true });

  // ☰ season menu (copied from the 1v1eow tool): one line per season's page; a new season = one more line here
  // (href relative to this page). The current page is lit and does nothing.
  const SEASONS = [{ name: 'S19 巡演收藏', href: null }];
  const swBtn = $('#swBtn'), swMenu = $('#swMenu');
  swMenu.innerHTML = SEASONS.map((x, i) => `<button type="button" data-i="${i}"${x.href ? '' : ' class="cur"'}>${esc(x.name)}</button>`).join('')
    + '<div class="sw-by">Threads @1v1eow</div>';
  const swClose = () => { swMenu.classList.add('hidden'); swBtn.classList.remove('open'); };
  swBtn.addEventListener('click', ev => {
    ev.stopPropagation();
    if (!swMenu.classList.contains('hidden')) return swClose();
    const r = swBtn.getBoundingClientRect();
    swMenu.style.left = r.left + 'px'; swMenu.style.top = (r.bottom + 6) + 'px';
    swMenu.classList.remove('hidden'); swBtn.classList.add('open');
  });
  document.addEventListener('click', ev => { if (!swMenu.contains(ev.target)) swClose(); });
  addEventListener('keydown', ev => { if (ev.key === 'Escape') swClose(); });
  addEventListener('resize', swClose);
  swMenu.querySelectorAll('button').forEach(b => b.onclick = () => {
    swClose();
    const x = SEASONS[b.dataset.i]; if (x.href) location.href = x.href;
  });
  addEventListener('resize', () => popFor && hidePop());
  function renderTraits() {
    const vis = D.traits.filter(t => !hide.t || !traitDone(t));
    $('#traitList').innerHTML = vis.length ? vis.map(traitHTML).join('') : '<div class="nomatch">全部都完成了！</div>';
    renderSum();
  }
  function refreshTrait(name) {
    if (hide.t) return renderTraits();
    const el = [...document.querySelectorAll('.tcard[data-t]')].find(x => x.dataset.t === name);
    if (el) el.outerHTML = traitHTML(D.traits.find(x => x.name === name));
    renderSum();
  }

  // ── save confirmation: every change waits for 存檔 ──
  const modal = $('#confirm');
  let pending = null;
  function ask(anchor, title, detail, apply) {
    pending = apply;
    if (!detail.includes('cf-enc')) enc = null;
    hideTip();
    $('#cfTitle').innerHTML = title;
    $('#cfDetail').innerHTML = detail;
    modal.classList.remove('hidden');
    // sit right under the clicked button (above it when there is no room), centred on it
    const box = modal.querySelector('.box'), r = anchor.getBoundingClientRect(), b = box.getBoundingClientRect();
    let x = r.left + r.width / 2 - b.width / 2, y = r.bottom + 8;
    if (y + b.height > innerHeight - 8) y = r.top - b.height - 8;
    x = Math.max(8, Math.min(x, innerWidth - b.width - 8));
    box.style.left = x + 'px'; box.style.top = Math.max(8, y) + 'px';
  }
  function closeAsk(ok) {
    if (ok && pending) pending();
    pending = null; enc = null;
    modal.classList.add('hidden');
  }
  $('#cfYes').addEventListener('click', () => closeAsk(true));
  $('#cfNo').addEventListener('click', () => closeAsk(false));
  modal.addEventListener('click', ev => { if (ev.target === modal) closeAsk(false); });

  const H_LABEL = { m: '開場', s: '主要演出', e: '安可' };
  const mark = on => on ? '<span class="cf-on">完成</span>' : '<span class="cf-off">取消完成</span>';

  // hero: next state after clicking quest k (delta for 安可)
  function heroNext(h, k, delta) {
    const st = { ...S.h[h.id] };
    st[k] = st[k] ? 0 : 1;
    if (st[k]) { if (k === 's') st.m = 1; }        // 主要演出 also needs the 4 fights of 開場
    else if (k === 'm') st.s = 0;                  // un-tick 開場 → 主要演出 can't stand alone
    return st;
  }
  // 安可 count editor: opened from the 🔄 number at the top; type a number, or − / ＋, or the mouse wheel
  let enc = null;   // { key: 'he' | 'te', v }
  const ENC_TITLE = { he: '英雄', te: '特性' };
  function encHTML() {
    return `<div class="cf-enc"><i class="qi e"></i>安可：<span class="cf-num"><button class="cf-step" data-step="-1">−</button><input class="cf-in${enc.v !== S[enc.key] ? ' chg' : ''}" type="number" min="0" inputmode="numeric" value="${enc.v}"><button class="cf-step" data-step="1">＋</button></span><span class="cf-unit">次</span></div>`;
  }
  function setEnc(v) {
    enc.v = v;
    const inp = $('#cfDetail .cf-in');
    if (+inp.value !== v) inp.value = v;
    inp.classList.toggle('chg', v !== S[enc.key]);
  }
  function stepEnc(d) {
    if (!enc) return;
    const v = Math.max(0, enc.v + d);
    if (v === enc.v) return;
    setEnc(v); sfx.tick();
  }
  function askCount(anchor, key) {
    enc = { key, v: S[key] };
    ask(anchor, ENC_TITLE[key], encHTML(), () => { S[key] = enc.v; save(); renderSum(); });
    const inp = $('#cfDetail .cf-in');
    inp.addEventListener('input', () => { const v = parseInt(inp.value, 10); setEnc(Number.isFinite(v) && v > 0 ? v : 0); });
    inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') closeAsk(true); });
    inp.focus(); inp.select();
  }
  modal.addEventListener('wheel', ev => {
    if (!enc) return;
    ev.preventDefault();
    stepEnc(ev.deltaY < 0 ? 1 : -1);
  }, { passive: false });
  modal.addEventListener('click', ev => { const b = ev.target.closest('.cf-step'); if (b) stepEnc(+b.dataset.step); });

  function askHero(anchor, h, k, delta) {
    const cur = S.h[h.id], nx = heroNext(h, k, delta);
    if (JSON.stringify(cur) === JSON.stringify(nx)) return;
    const lines = [];
    for (const q of ['m', 's']) if (cur[q] !== nx[q]) lines.push(`<i class="qi ${q}"></i>${H_LABEL[q]}：${mark(nx[q])}`);
    ask(anchor, `<span class="c${h.cost}">${esc(h.name)}</span>`, lines.map(x => `<div>${x}</div>`).join(''),
      () => { S.h[h.id] = nx; save(); refreshCard(h.id); });
  }

  // ── interactions ──
  document.addEventListener('click', ev => {
    const t = ev.target;
    if (t.closest('#confirm')) return;
    const pt = t.closest('#traits.folded .ticon, #traits.folded .tinfo');
    if (pt) {
      const card = pt.closest('.tcard'), name = card.dataset.t;
      if (popFor === name) hidePop(); else showPop(card.querySelector('.ticon'), D.traits.find(x => x.name === name));
      return;
    }
    if (!t.closest('#tpop')) hidePop();
    const ed = t.closest('.enc-edit');
    if (ed) { askCount(ed, ed.dataset.k); return; }
    const tab = t.closest('nav button');
    if (tab) {
      document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b === tab));
      $('#heroes').classList.toggle('hidden', tab.dataset.tab !== 'heroes');
      $('#traits').classList.toggle('hidden', tab.dataset.tab !== 'traits');
      return;
    }
    const tq = t.closest('.tcard .q');
    if (tq) {
      const name = tq.closest('.tcard').dataset.t, k = tq.dataset.q, nx = S.t[name][k] ? 0 : 1;
      ask(tq, esc(name), `<div><i class="qi ${k}"></i>${T_LABEL[k]}：${mark(nx)}</div>`,
        () => { S.t[name][k] = nx; save(); refreshTrait(name); });
      return;
    }
    const sw = t.closest('.sw');
    if (sw) { const k = sw.id === 'hideH' ? 'h' : 't'; setHide(k, !hide[k]); k === 'h' ? render() : renderTraits(); return; }
    if (t.closest('#foldBtn')) { setFold(!$('#traits').classList.contains('folded')); return; }

    const q = t.closest('.card .q');
    if (!q) return;
    const h = heroById[q.closest('.card').dataset.id];
    askHero(q, h, q.dataset.q, 1);
  });


  // ── nav bar: never wraps; when it's too narrow it scrolls sideways with ‹ › arrows (same as 1v1eow.lol / .tft) ──
  function navArrows() {
    const nv = $('#navScroll'), over = nv.scrollWidth > nv.clientWidth + 1;
    $('#navL').classList.toggle('visible', over && nv.scrollLeft > 2);
    $('#navR').classList.toggle('visible', over && nv.scrollLeft + nv.clientWidth < nv.scrollWidth - 2);
  }
  $('#navL').addEventListener('click', () => $('#navScroll').scrollBy({ left: -120, behavior: 'smooth' }));
  $('#navR').addEventListener('click', () => $('#navScroll').scrollBy({ left: 120, behavior: 'smooth' }));
  $('#navScroll').addEventListener('scroll', navArrows, { passive: true });
  // a normal mouse wheel over the bar scrolls it sideways
  $('#navScroll').addEventListener('wheel', ev => {
    const nv = ev.currentTarget;
    if (nv.scrollWidth <= nv.clientWidth + 1 || Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) return;
    ev.preventDefault(); nv.scrollLeft += ev.deltaY;
  }, { passive: false });
  addEventListener('resize', navArrows);
  if (document.fonts) document.fonts.ready.then(navArrows);

  // ── tooltip: unlock conditions ──
  var tip = $('#tip');
  const condHTML = s => esc(s).replace(/\[\[([^\]]+)\]\]/g, (_, u) => `<i class="ti" style="--m:url('${u}')"></i>`);
  function showTip(el, h) {
    let html = `<h4 class="c${h.cost}">${esc(h.name)}</h4><div class="lab">Unlock</div>`
      + h.unlock.text.map(x => `<div class="cond">${condHTML(x)}</div>`).join('');
    if (h.unlock.level) html += `<div class="lv">需要等級 ${h.unlock.level} 以上</div>`;
    tip.innerHTML = html;
    tip.classList.remove('hidden');
    const r = el.getBoundingClientRect(), tr = tip.getBoundingClientRect();
    let x = r.right + 10, y = r.top;
    if (x + tr.width > innerWidth - 8) x = r.left - tr.width - 10;
    if (y + tr.height > innerHeight - 8) y = innerHeight - tr.height - 8;
    tip.style.left = Math.max(8, x) + 'px'; tip.style.top = Math.max(8, y) + 'px';
  }
  function hideTip() { tip.classList.add('hidden'); }
  document.addEventListener('mouseover', ev => {
    const el = ev.target.closest('[data-tipable]');
    if (!el) return;
    const card = el.closest('.card'), h = heroById[card.dataset.id];
    if (h.unlock) showTip(card.querySelector('.pf'), h);
  });
  document.addEventListener('mouseout', ev => {
    const el = ev.target.closest('[data-tipable]');
    if (el && !el.contains(ev.relatedTarget)) hideTip();
  });
  addEventListener('scroll', hideTip, { passive: true });

  // ── key sound: a soft linear-switch (red switch) press + release, synthesised with Web Audio ──
  let ac = null, noiseBuf = null;
  function audio() {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.1, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  function burst(t, type, freq, q, gain, decay) {
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    src.connect(f).connect(g).connect(ac.destination); src.start(t); src.stop(t + decay + 0.02);
  }
  function thump(t, f0, f1, gain, decay) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + decay);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + decay + 0.02);
  }
  const sfx = {
    down() { const t = audio().currentTime;
      burst(t, 'bandpass', 380, 1.2, 0.55, 0.05);   // bottom-out "thock"
      thump(t, 170, 95, 0.22, 0.045);
      burst(t, 'highpass', 3200, 0.7, 0.10, 0.012); // keycap tick
    },
    up() { const t = audio().currentTime;
      burst(t, 'bandpass', 1300, 1.5, 0.16, 0.03);  // lighter upstroke
    },
    tick() { const t = audio().currentTime;
      burst(t, 'bandpass', 2200, 2, 0.12, 0.018);
    },
  };
  let pressed = null;
  document.addEventListener('pointerdown', ev => {
    if (ev.button !== 0 && ev.button !== 2) return;
    pressed = ev.target.closest('button'); if (pressed) sfx.down();
  });
  document.addEventListener('pointerup', () => { if (pressed) { sfx.up(); pressed = null; } });

  setHide('h', hide.h); setHide('t', hide.t);
  render();
  renderTraits();
})();
