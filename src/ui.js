import { ROSTER, CATEGORIES, byId } from './roster.js';
import { S as SAVE, save, reset as resetSave, DAILY, dailyState, claimDaily, rollMissions } from './save.js';
import { sfxPlay, setVolumes, initAudio } from './audio.js';
import { GUNS } from './fighter.js';

const $ = id => document.getElementById(id);
const money = n => '$' + Math.round(n).toLocaleString('en-US');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export class UI {
  constructor() {
    this.screen = 'loading'; this.portraits = {}; this.cat = 'ALL'; this.selId = null; this.back = 'menu';
    this.centerT = 0; this.popT = 0;
  }
  attach(game) { this.game = game; this.bind(); }

  show(name, blur = false) {
    for (const el of document.querySelectorAll('.screen')) el.classList.remove('show');
    if (name) $(name).classList.add('show');
    document.body.classList.toggle('blur', blur);
    this.screen = name;
  }
  loading(p, txt) { $('loadFill').style.width = (p * 100).toFixed(0) + '%'; if (txt) $('loadTxt').textContent = txt; }

  // ------------------------------------------------------------ menus
  bind() {
    const listNav = (listId, onAct) => {
      const list = $(listId);
      list.addEventListener('click', e => { const li = e.target.closest('li'); if (!li) return; initAudio(); this.setSel(list, li); onAct(li.dataset.act); });
      list.addEventListener('mousemove', e => { const li = e.target.closest('li'); if (li && !li.classList.contains('sel')) { this.setSel(list, li); sfxPlay.ui(); } });
    };
    listNav('mainList', a => this.mainAct(a));
    listNav('pauseList', a => this.pauseAct(a));
    listNav('resList', a => this.resAct(a));
    document.querySelector('.news').addEventListener('click', () => this.openShop());
    for (const b of document.querySelectorAll('[data-back]')) b.addEventListener('click', () => { sfxPlay.ui(); this.goBack(); });
    $('btnLock').addEventListener('click', () => this.lockIn());
    $('btnRandom').addEventListener('click', () => { const own = ROSTER.filter(r => SAVE.owned.includes(r.id)); this.pick(own[Math.floor(Math.random() * own.length)].id); });
    $('btnSolo').addEventListener('click', () => this.lockIn());
    $('btnClaim').addEventListener('click', () => { const a = claimDaily(); if (a) { sfxPlay.money(); this.renderShop(); } });
    addEventListener('keydown', e => this.key(e));
    // settings
    const st = SAVE.settings;
    const bindSet = (id, key, num = true) => { const el = $(id); el.addEventListener('input', () => { st[key] = el.type === 'checkbox' ? el.checked : num ? Number(el.value) : el.value; setVolumes(st.vol, st.mus); save(); }); };
    bindSet('setSens', 'sens'); bindSet('setVol', 'vol'); bindSet('setMus', 'mus'); bindSet('setDiff', 'diff'); bindSet('setGfx', 'gfx'); bindSet('setInv', 'inv');
    $('setGfx').addEventListener('change', () => { this.toast = 'Graphics change applies after reload'; $('setGfx').title = this.toast; });
    $('btnReset').addEventListener('click', () => { if ($('btnReset').dataset.armed) { resetSave(); location.reload(); } else { $('btnReset').dataset.armed = 1; $('btnReset').textContent = 'CLICK AGAIN TO CONFIRM'; } });
  }
  setSel(list, li) { for (const x of list.children) x.classList.toggle('sel', x === li); }
  moveSel(listId, d) {
    const list = $(listId), items = [...list.children], i = items.findIndex(x => x.classList.contains('sel'));
    this.setSel(list, items[(i + d + items.length) % items.length]); sfxPlay.ui();
  }
  key(e) {
    const s = this.screen, k = e.code;
    const up = k === 'ArrowUp' || k === 'KeyW', down = k === 'ArrowDown' || k === 'KeyS', ok = k === 'Enter' || k === 'Space';
    const listFor = { menu: 'mainList', pause: 'pauseList', results: 'resList' }[s];
    if (listFor) {
      if (s === 'pause' && !(e.target === document.body || e.target.tagName === 'CANVAS')) return;
      if (up) { e.preventDefault(); this.moveSel(listFor, -1); }
      if (down) { e.preventDefault(); this.moveSel(listFor, 1); }
      if (ok) { e.preventDefault(); initAudio(); const li = $(listFor).querySelector('.sel'); ({ menu: a => this.mainAct(a), pause: a => this.pauseAct(a), results: a => this.resAct(a) })[s](li.dataset.act); }
      if (k === 'Escape' && s === 'pause') this.pauseAct('resume');
    }
    if (s === 'select') {
      const vis = this.visibleRoster(), i = vis.findIndex(r => r.id === this.selId);
      if (k === 'ArrowRight' || k === 'KeyD') this.pick(vis[(i + 1) % vis.length].id);
      if (k === 'ArrowLeft' || k === 'KeyA') this.pick(vis[(i - 1 + vis.length) % vis.length].id);
      if (k === 'ArrowDown' || k === 'KeyS') this.pick(vis[Math.min(vis.length - 1, i + 5)].id);
      if (k === 'ArrowUp' || k === 'KeyW') this.pick(vis[Math.max(0, i - 5)].id);
      if (k === 'Enter') this.lockIn();
      if (k === 'Escape') this.goBack();
    } else if (['shop', 'stats', 'settings'].includes(s) && k === 'Escape') this.goBack();
  }
  goBack() {
    if (this.screen === 'settings' && this.back === 'pause') { this.show('hud'); this.showPause(true); return; }
    this.openMenu();
  }

  openMenu() {
    this.show('menu', true);
    $('menuMoney').textContent = money(SAVE.money);
    this.game.showMenuScene(byId(SAVE.sel));
    this.game.camPreset = 'menu';
  }
  mainAct(a) {
    sfxPlay.uiOk();
    if (a === 'fight') this.openSelect('fight');
    if (a === 'range') this.openSelect('range');
    if (a === 'stats') this.openStats();
    if (a === 'shop') this.openShop();
    if (a === 'settings') this.openSettings('menu');
  }

  // ------------------------------------------------------------ character select
  openSelect(next) {
    this.next = next;
    this.show('select', false);
    this.game.mode = 'select'; this.game.camPreset = 'select';
    $('soloLabel').textContent = next === 'range' ? 'GUN RANGE' : 'VS CPU';
    const cats = $('selCats');
    cats.innerHTML = CATEGORIES.map(c => `<span data-c="${c}" class="${c === this.cat ? 'on' : ''}">${c}</span>`).join('');
    cats.onclick = e => { const c = e.target.dataset.c; if (!c) return; this.cat = c; sfxPlay.ui(); this.openSelect(next); };
    this.renderGrid();
    this.pick(SAVE.owned.includes(SAVE.sel) ? SAVE.sel : 'nocturne', true);
  }
  visibleRoster() {
    const c = this.cat;
    return ROSTER.filter(r => c === 'ALL' || (c === 'STARTERS' && r.price === 0) || (c === 'LOCKED' && r.price > 0) || r.cat.includes(c));
  }
  renderGrid() {
    const vis = this.visibleRoster();
    $('catName').textContent = this.cat === 'ALL' ? 'ALL CHARACTERS' : this.cat;
    $('catCount').textContent = vis.length + ' FIGHTERS';
    $('grid').innerHTML = vis.map(r => {
      const owned = SAVE.owned.includes(r.id);
      return `<div class="cell ${owned ? '' : 'locked'}" data-id="${r.id}"><img src="${this.portraits[r.id] || ''}" alt="">${owned ? (r.price ? '<span class="tag">OWNED</span>' : '') : `<span class="price">🔒 ${money(r.price)}</span>`}<span class="nm">${esc(r.name)}</span></div>`;
    }).join('');
    $('grid').onclick = e => { const c = e.target.closest('.cell'); if (c) this.pick(c.dataset.id); };
  }
  pick(id, silent) {
    this.selId = id;
    const r = byId(id), owned = SAVE.owned.includes(id);
    for (const c of document.querySelectorAll('.cell')) {
      c.classList.toggle('on', c.dataset.id === id);
      const old = c.querySelector('.p1'); if (old) old.remove();
      if (c.dataset.id === id) c.insertAdjacentHTML('beforeend', '<span class="p1">P1</span>');
    }
    const on = document.querySelector('.cell.on'); if (on) on.scrollIntoView({ block: 'nearest' });
    $('selName').textContent = r.name;
    $('selAka').textContent = `AKA ${r.aka} · FINISHER · ${r.sig.name}`;
    $('selStats').innerHTML = `<span>HP <b>${r.stats.hp}</b></span><span>SPEED <b>${Math.round(r.stats.speed * 100)}</b></span><span>HANDS <b>${Math.round(r.stats.punch * 100)}</b></span>`;
    $('btnLock').innerHTML = owned ? 'LOCK IN ▸' : `BUY ${money(r.price)}`;
    this.game.showMenuScene(r);
    this.game.mode = 'select'; this.game.camPreset = 'select';
    if (this.game.menuFighter) this.game.menuFighter.giveWeapon(['gen5', 'switch', 'draco', 'arp'][ROSTER.findIndex(x => x.id === id) % 4]);
    if (!silent) sfxPlay.ui();
  }
  lockIn() {
    const r = byId(this.selId);
    if (!SAVE.owned.includes(r.id)) {
      if (SAVE.money >= r.price) { SAVE.money -= r.price; SAVE.owned.push(r.id); save(); sfxPlay.money(); this.renderGrid(); this.pick(r.id, true); }
      else { $('btnLock').innerHTML = `NEED ${money(r.price - SAVE.money)} MORE`; sfxPlay.hurt(); }
      return;
    }
    SAVE.sel = r.id; save(); sfxPlay.uiOk();
    if (this.next === 'range') { this.show('hud'); this.game.startRange(r); return; }
    this.openVS(r);
  }
  openVS(r) {
    const pool = ROSTER.filter(x => x.id !== r.id);
    const bot = pool[Math.floor(Math.random() * pool.length)];
    this.show('vs', true);
    this.game.camPreset = 'menu';
    $('vsBigImg').src = this.portraits[r.id]; $('vsYou').textContent = r.name;
    $('vsP1').textContent = 'YOU'; $('vsP1as').textContent = 'PLAYING AS ' + r.name + ' · READY';
    $('vsP2as').textContent = 'PLAYING AS ' + bot.name + ' · READY';
    $('vsImg1').src = this.portraits[r.id]; $('vsImg2').src = this.portraits[bot.id];
    $('vsKills').textContent = SAVE.stats.kills;
    let n = 3; $('vsCount').textContent = '0' + n;
    clearInterval(this.vsTimer);
    this.vsTimer = setInterval(() => {
      n--; sfxPlay.beep(n === 0);
      $('vsCount').textContent = '0' + Math.max(0, n);
      if (n <= 0) { clearInterval(this.vsTimer); this.show('hud'); this.game.startMatch(r, bot, SAVE.settings.diff); }
    }, 900);
  }

  // ------------------------------------------------------------ in-game
  showHud(on, range) {
    this.show(on ? 'hud' : null);
    $('rangeHud').classList.toggle('show', !!range);
    $('timer').parentElement.style.display = range ? 'none' : '';
    document.querySelector('.hp-box').style.display = range ? 'none' : '';
    $('ctrlHints').innerHTML = '<b>CLICK</b> SHOOT · <b>F</b> PUNCH ×3<br><b>R</b> RELOAD · <b>RIGHT CLICK</b> AIM<br><b>SHIFT</b> SPRINT · <b>V</b> FIRST PERSON';
  }
  lockHint(on) { $('clickLock').style.display = on ? 'block' : 'none'; }
  showPause(on) {
    $('pause').classList.toggle('show', on);
    if (on) this.screen = 'pause'; else if (this.screen === 'pause') this.screen = 'hud';
  }
  pauseAct(a) {
    sfxPlay.uiOk();
    if (a === 'resume') this.game.togglePause(false);
    if (a === 'settings') { this.showPause(false); this.openSettings('pause'); }
    if (a === 'quit') { this.game.paused = false; this.showPause(false); if (document.pointerLockElement) document.exitPointerLock(); this.game.clearMatch(); this.openMenu(); }
  }
  hitmark(head) { const h = $('hitmark'); h.classList.remove('on', 'head'); void h.offsetWidth; h.classList.add('on'); if (head) h.classList.add('head'); }
  damageFlash() { const d = $('dmgFlash'); d.style.transition = 'none'; d.style.opacity = 1; requestAnimationFrame(() => { d.style.transition = 'opacity .5s'; d.style.opacity = 0; }); }
  feed(html) { const d = document.createElement('div'); d.innerHTML = html; $('feed').prepend(d); setTimeout(() => d.remove(), 5000); }
  center(html, dur) { $('cmsg').innerHTML = html; this.centerT = dur; }
  moneyPop(t) { const m = $('mpop'); m.textContent = t; m.classList.add('on'); clearTimeout(this.popTO); this.popTO = setTimeout(() => m.classList.remove('on'), 1800); }
  finisher(name, on) { const f = $('finName'); if (name) f.textContent = name; f.classList.toggle('on', on); }
  cine(on) { if (on !== this._cine) { this._cine = on; document.getElementById('hud').classList.toggle('cine', on); } }
  cssFx(name, ms) { const c = document.getElementById('gl'); c.classList.add('fx-' + name); setTimeout(() => c.classList.remove('fx-' + name), ms); }
  crosshair(gun, aimK, spread, speed) {
    const c = $('cross');
    c.classList.toggle('dot', !gun);
    const gap = 4 + spread * 260 * (1 - aimK * 0.6) + Math.min(10, speed * 1.5);
    c.style.setProperty('--g', gap.toFixed(1) + 'px');
  }
  rangeScore(R) { $('rangeScore').innerHTML = `SCORE <b>${R.score}</b><br>HITS ${R.hits}/${R.shots} · ${R.shots ? Math.round(R.hits / R.shots * 100) : 0}%<br>HEADSHOTS ${R.heads}`; }

  hud(g) {
    const p = g.player; if (!p) return;
    if (this.centerT > 0) { this.centerT -= 1 / 60; if (this.centerT <= 0) $('cmsg').innerHTML = ''; }
    if (g.mode === 'match') {
      const b = g.botF;
      $('hpN1').textContent = 'YOU · ' + p.def.name; $('hpN2').innerHTML = b.def.name + ' <small>CPU</small>';
      $('hp1').style.width = (p.hp / p.maxHp * 100) + '%'; $('hpc1').style.width = (p.hp / p.maxHp * 100) + '%';
      $('hp2').style.width = (b.hp / b.maxHp * 100) + '%'; $('hpc2').style.width = (b.hp / b.maxHp * 100) + '%';
      const dia = n => '◆'.repeat(n) + '◇'.repeat(Math.max(0, 3 - n));
      $('w1').textContent = dia(g.wins[0]); $('w2').textContent = dia(g.wins[1]);
      $('ko2').style.display = b.alive ? 'none' : 'inline';
      $('timer').textContent = Math.ceil(g.timer);
      $('roundLbl').textContent = g.roundState === 'countdown' ? `ROUND ${g.round} STARTS IN` : `ROUND ${g.round} · FIRST TO 3`;
      $('streak').textContent = g.M.streak > 1 ? 'STREAK ' + g.M.streak : 'THIS MATCH';
      $('matchMoney').textContent = '+' + money(g.M.money);
    } else { $('streak').textContent = 'GUN RANGE'; $('matchMoney').textContent = money(SAVE.money); }
    $('sigName').textContent = p.def.sig.name;
    $('sigFill').style.width = p.sig + '%';
    $('sigFill').parentElement.classList.toggle('full', p.sig >= 100);
    const w = p.weapon;
    $('weapName').textContent = w ? w.g.name : 'BARE HANDS';
    $('ammo').innerHTML = w ? `${w.mag}<small>/${w.reserve > 999 ? '∞' : w.reserve}</small>` : '';
    const near = g.nearestPickup(p.pos, 1.4);
    $('weapSub').textContent = w ? 'R RELOAD · B DROP' : 'E PICK UP WEAPONS';
    $('prompt').innerHTML = near && p.alive && g.canAct ? `<kbd>E</kbd>${w ? 'SWAP FOR THE' : 'PICK UP THE'} ${GUN_LABEL(near.kind)}` : (w && w.mag === 0 && w.reserve === 0 ? 'OUT OF AMMO · <kbd>B</kbd>DROP IT' : '');
    const o = g.opponentOf(p);
    let sr = '';
    if (g.mode === 'match' && p.sig >= 100 && o && o.alive && g.roundState === 'live') sr = p.pos.distanceTo(o.pos) < 3 ? '<kbd>Q</kbd>SIGNATURE MOVE READY · IN RANGE' : '<kbd>Q</kbd>SIGNATURE MOVE READY · GET CLOSE';
    $('sigReady').innerHTML = sr;
  }

  results(won, wins, M) {
    this.show('results', true);
    $('resTop').textContent = won ? 'W' : 'L';
    $('resSub').textContent = `${won ? 'YOU TOOK IT' : 'THEY TOOK IT'} ${Math.max(...wins)}-${Math.min(...wins)} · ${M.kills} OPPS DOWN · ${M.heads} HEADSHOTS · ${M.sigs} SIGNATURES`;
    $('resMoney').textContent = '+' + money(M.money);
    $('resLines').innerHTML = M.lines.map(esc).join('<br>') + `<br>BANK ${money(SAVE.money)}`;
    this.setSel($('resList'), $('resList').children[0]);
  }
  resAct(a) {
    sfxPlay.uiOk();
    if (a === 'rematch') { const r = byId(SAVE.sel); this.openVS(r); }
    if (a === 'select') this.openSelect('fight');
    if (a === 'menu') this.openMenu();
  }

  // ------------------------------------------------------------ shop / stats / settings
  openShop() { rollMissions(); this.show('shop', true); this.renderShop(); sfxPlay.uiOk(); }
  renderShop() {
    $('shopMoney').textContent = money(SAVE.money);
    const st = dailyState();
    $('days').innerHTML = DAILY.map((v, i) => `<div class="${i < st.streak ? 'done' : ''} ${i === st.streak && st.canClaim ? 'today' : ''}">DAY ${i + 1}<b>${money(v)}</b></div>`).join('');
    $('btnClaim').disabled = !st.canClaim;
    $('btnClaim').textContent = st.canClaim ? `CLAIM ${money(DAILY[st.streak % 7])}` : 'CLAIMED';
    $('claimTxt').textContent = st.canClaim ? 'Come back every day to grow your streak.' : 'Come back tomorrow for the next reward.';
    $('missions').innerHTML = SAVE.missions.list.map((m, i) => `<div class="mission ${m.claimed ? 'claimed' : ''}"><div class="mt">${esc(m.text)}<small>${m.prog}/${m.goal} · REWARD ${money(m.reward)}</small><div class="pb"><i style="width:${m.prog / m.goal * 100}%"></i></div></div>${m.claimed ? '<span class="muted">DONE</span>' : `<button class="btn" data-m="${i}" ${m.prog >= m.goal ? '' : 'disabled'}>CLAIM</button>`}</div>`).join('');
    $('missions').onclick = e => { const i = e.target.dataset.m; if (i == null) return; const m = SAVE.missions.list[i]; if (m.prog >= m.goal && !m.claimed) { m.claimed = true; SAVE.money += m.reward; SAVE.stats.earned += m.reward; save(); sfxPlay.money(); this.renderShop(); } };
    $('storeGrid').innerHTML = ROSTER.filter(r => r.price > 0).map(r => {
      const owned = SAVE.owned.includes(r.id);
      return `<div class="store-item ${owned ? 'owned' : ''}"><img src="${this.portraits[r.id] || ''}" alt=""><div class="si"><b>${esc(r.name)}</b><small>FINISHER · ${esc(r.sig.name)}</small><button class="btn ${owned ? '' : 'primary'}" data-buy="${r.id}">${owned ? 'OWNED' : money(r.price)}</button></div></div>`;
    }).join('');
    $('storeGrid').onclick = e => {
      const id = e.target.dataset.buy; if (!id) return;
      const r = byId(id); if (SAVE.owned.includes(id)) return;
      if (SAVE.money >= r.price) { SAVE.money -= r.price; SAVE.owned.push(id); save(); sfxPlay.money(); this.renderShop(); }
      else { e.target.textContent = `NEED ${money(r.price - SAVE.money)}`; sfxPlay.hurt(); }
    };
  }
  openStats() {
    this.show('stats', true);
    const s = SAVE.stats;
    $('statsMoney').textContent = money(SAVE.money);
    const acc = s.shots ? Math.round(s.hits / s.shots * 100) + '%' : '—';
    const kd = s.deaths ? (s.kills / s.deaths).toFixed(2) : s.kills;
    const big = [['OPPS DOWN', s.kills], ['TIMES SMOKED', s.deaths], ['K/D', kd], ['WINS', s.wins], ['LOSSES', s.losses], ['MATCHES', s.matches], ['HEADSHOTS', s.heads], ['SIGNATURES', s.sigs], ['ACCURACY', acc], ['HANDS DIFF', s.punchko], ['DAMAGE', s.dmg], ['EARNED', money(s.earned)]];
    const rows = ROSTER.map(r => ({ r, p: s.per[r.id] || { kills: 0, wins: 0, matches: 0 } })).sort((a, b) => b.p.kills - a.p.kills);
    const max = Math.max(1, ...rows.map(x => x.p.kills));
    $('statsWrap').innerHTML = `<div class="stat-big">${big.map(([k, v]) => `<div><b>${v}</b><small>${k}</small></div>`).join('')}</div>
      <table class="stat-table"><thead><tr><th>FIGHTER</th><th>MATCHES</th><th>WINS</th><th>KILLS</th><th style="width:30%"></th></tr></thead><tbody>
      ${rows.map(({ r, p }) => `<tr><td>${esc(r.name)}</td><td>${p.matches}</td><td>${p.wins}</td><td>${p.kills}</td><td><div class="bar" style="width:${p.kills / max * 100}%"></div></td></tr>`).join('')}</tbody></table>`;
    sfxPlay.uiOk();
  }
  openSettings(from) {
    this.back = from;
    this.show('settings', from === 'menu');
    const st = SAVE.settings;
    $('setSens').value = st.sens; $('setVol').value = st.vol; $('setMus').value = st.mus; $('setDiff').value = st.diff; $('setGfx').value = st.gfx; $('setInv').checked = st.inv;
  }
}

const GUN_LABEL = k => GUNS[k].name;
