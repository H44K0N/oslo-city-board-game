// ============================================================================
// STAGE — ugly cutscenes + hard minigames.
// Art: drop PNGs into assets/backgrounds/<street-slug>.png and
// assets/characters/<character>.png (names in data.js SCENES). Missing files
// fall back to a gradient + emoji "paper cutout" placeholder automatically.
// ============================================================================
'use strict';

const W = 960, H = 540;

function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const spriteCache = new Map();
function emojiSprite(ch, size) {
  const key = ch + size;
  if (spriteCache.has(key)) return spriteCache.get(key);
  const c = document.createElement('canvas'); c.width = c.height = Math.ceil(size * 1.3);
  const g = c.getContext('2d'); g.font = size + 'px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(ch, c.width / 2, c.height / 2 + size * 0.06);
  spriteCache.set(key, c); return c;
}

// Probe an image once; resolve to the URL if it loads, else null.
const imgProbe = new Map();
function probeImage(url) {
  if (!imgProbe.has(url)) imgProbe.set(url, new Promise((res) => { const i = new Image(); i.onload = () => res(url); i.onerror = () => res(null); i.src = url; setTimeout(() => res(null), 3500); }));
  return imgProbe.get(url);
}

// Spectators paint small, self-contained numeric snapshots. No remote markup,
// image URLs, arbitrary drawing commands, input events or screen recordings.
function validChallengeFrame(game, data) {
  if (!Array.isArray(data) || data.length > 196) return false;
  for (let i = 0; i < data.length; i++) {
    if (!Number.isFinite(data[i]) || Math.abs(data[i]) > 10000) return false;
  }
  if (data.length === 1) return [1, 2, 3].includes(data[0]); // countdown
  switch (game) {
    case 'timing': return data.length === 5;
    case 'dodge': return data.length >= 4 && (data.length - 4) % 3 === 0;
    case 'mash': return data.length === 4;
    case 'reaction': return data.length === 2 && Number.isInteger(data[0]) && data[0] >= 0 && data[0] <= 6;
    default: return false;
  }
}

const Stage = {
  el: null, active: null, watchPane: null, folded: false,

  init() {
    this.el = document.getElementById('stage');
    // Only the person who owes rent uses the blocking stage. The other clients
    // can watch the same attempt without taking focus away from the board.
    const pane = this.watchPane = document.createElement('aside');
    pane.id = 'rentWatch'; pane.hidden = true;
    pane.setAttribute('aria-label', 'Rent challenge');
    document.body.append(pane);
    pane.addEventListener('keydown', e => {
      if (e.code === 'Space' || e.key === 'Enter') e.stopPropagation();
    });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || pane.dataset.view !== 'large' || !pane.getClientRects().length) return;
      e.stopPropagation();
      this.watchSize('preview');
    });
    document.addEventListener('pointerdown', e => {
      if (!pane.hidden && pane.dataset.view === 'large' && !pane.contains(e.target)) this.watchSize('preview');
    });
  },

  close() {
    if (this.active && this.active.stop) this.active.stop();
    this.active = null; this.el.className = 'hidden'; this.el.innerHTML = '';
    this.watchPane.hidden = true; this.watchPane.replaceChildren();
  },

  watchSize(view) {
    const pane = this.watchPane;
    const shrink = pane.querySelector('.watchSize'), fold = pane.querySelector('.watchFold');
    const large = view === 'large', folded = view === 'folded';
    pane.dataset.view = view;
    this.folded = folded;
    shrink.hidden = folded;
    shrink.textContent = large ? 'Shrink' : 'Expand';
    shrink.title = large ? 'Return to the small preview (Esc)' : 'Watch a larger preview';
    shrink.setAttribute('aria-pressed', String(large));
    fold.textContent = folded ? 'Watch' : '−';
    fold.title = folded ? 'Show rent preview' : 'Hide rent preview';
    fold.setAttribute('aria-label', fold.title);
    fold.setAttribute('aria-expanded', String(!folded));
  },

  // Expanding or folding this window is entirely local. Keep the same canvas
  // and receiver mounted, so reopening shows the latest frame immediately.
  openWatch(sq, sc, ch, ctx, token, bot) {
    const pane = this.watchPane;
    const payee = ch.owner === App.myId ? 'you' : ctx.ownerName;
    pane.style.setProperty('--challenger', ctx.color);
    pane.innerHTML = `<header><b class="watchState"></b><strong class="watchName"></strong>
      <button type="button" class="watchSize" aria-controls="watchFrame"></button>
      <button type="button" class="watchFold" aria-controls="watchFrame"></button></header>
      <div id="watchFrame" class="stage-frame"><div class="mg-intro"><div class="big">${esc(sc.title)}</div></div></div>
      <footer><strong>${esc(sq.name)}</strong><span class="watchStake"></span></footer>`;
    pane.querySelector('.watchSize').onclick = () => this.watchSize(pane.dataset.view === 'large' ? 'preview' : 'large');
    pane.querySelector('.watchFold').onclick = () => this.watchSize(this.folded ? 'preview' : 'folded');
    const name = pane.querySelector('.watchName');
    name.textContent = ctx.victimName;
    const label = pane.querySelector('.watchState'), stake = pane.querySelector('.watchStake');
    token.status = (state, amount = kr(ch.rent) + ' to ' + payee) => {
      if (label.textContent === state && stake.textContent === amount) return;
      label.textContent = state; stake.textContent = amount;
      pane.dataset.state = state;
      pane.title = ctx.victimName + ' · ' + sq.name + ' · ' + amount;
    };
    token.status(bot ? 'Bot' : 'Rent');
    this.watchSize(this.folded ? 'folded' : 'preview');
    pane.hidden = false;
    return pane.querySelector('#watchFrame');
  },

  // Plays cutscene, then (if this client is the victim) the minigame. onResult(success, report) is called once.
  async runChallenge(ch, ctx) {
    this.close();
    const sq = SQUARES[ch.idx]; const sc = SCENES[sq.slug];
    const token = { id: ch.id }; this.active = token;
    const bot = App.S.players.find(p => p.id === ch.victim)?.bot;
    let frame;
    if (ctx.isVictim) {
      this.el.className = '';
      this.el.innerHTML = `<div class="stage-inner"><div class="stage-frame" id="frame"></div></div>`;
      frame = this.el.querySelector('#frame');
    } else {
      frame = this.openWatch(sq, sc, ch, ctx, token, bot);
      if (!bot) this.spectate(frame, sq, sc, ch, ctx, token);
    }
    token.frame = frame;
    await this.cutscene(frame, sq, sc, ctx, token);
    if (this.active !== token || token.watching) return;
    if (ctx.isVictim) {
      const { ok, report } = await this.minigame(frame, sc, ch, ctx, token);
      if (this.active !== token) return;
      ctx.onResult(ok, report);
    } else {
      frame.innerHTML = `<div class="spectate"><div class="big">${esc(ctx.victimName)} · ${esc(sq.name)}</div>
        <div class="mid">${esc(sc.title)}</div><div class="small">${kr(ch.rent)} rent to ${esc(ctx.ownerName)}</div>
        <img class="spec-char" src="assets/characters/${sc.character}_normal.png" alt="" onerror="this.remove()">
        <div class="mid">${bot ? 'Bot resolving rent…' : 'Waiting for the live attempt…'}</div></div>`;
    }
  },

  watchFrame(id, data) {
    if (this.active?.id === id) this.active.watch?.(data);
  },

  spectate(frame, sq, sc, ch, ctx, token) {
    // Attach the receiver before loading cutscene assets. On rejoin the next
    // snapshot can immediately catch up, even if the local intro is unfinished.
    let draw, g, timer;
    const paused = document.createElement('div');
    paused.className = 'mg-intro';
    paused.textContent = 'Waiting for ' + ctx.victimName + ' to resume…';
    token.stop = () => clearTimeout(timer);
    token.watch = data => {
      token.watching = true;
      if (paused.isConnected) paused.remove();
      clearTimeout(timer);
      token.status('Live');
      timer = setTimeout(() => {
        if (this.active === token) { token.status('Paused'); frame.appendChild(paused); }
      }, 2300);
      if (data.length === 1) {
        // A disconnected player may rejoin and restart the countdown.
        draw = null;
        frame.innerHTML = `<div class="mg-intro">
          <div class="mid">Watching ${esc(ctx.victimName)} at ${esc(sq.name)}</div>
          <div class="big">${esc(sc.title)}</div><div class="mid">${kr(ch.rent)} rent to ${esc(ctx.ownerName)}</div>
          <div class="cd">${data[0]}</div></div>`;
        return;
      }
      if (!draw) {
        frame.innerHTML = `<div class="mg"><canvas data-live width="${W}" height="${H}" style="cursor:default"></canvas></div>`;
        const cv = frame.querySelector('canvas');
        cv.setAttribute('aria-label', 'Watching ' + ctx.victimName + ' at ' + sq.name);
        g = cv.getContext('2d');
        draw = MINIGAMES[ch.game](cv, { watch: true, d: ch.difficulty, rand: mulberry32(ch.seed), sprite: sc.sprite, bg: sc.bg });
      }
      draw(g, data);
    };
  },

  showResult(ch, ctx) {
    const attempt = this.active;
    if (!attempt?.frame || attempt.id !== ch.id) return;
    const frame = attempt.frame;
    attempt.stop?.();
    const token = {}; this.active = token;
    const win = ch.result === 'win';
    if (attempt.status) {
      const due = ch.due && !ch.paid;
      const payee = ch.owner === App.myId ? 'you' : ctx.ownerName;
      attempt.status(win ? 'Saved' : due ? 'Owes' : 'Paid',
        win ? kr(ch.rent) + ' dodged' : kr(due ? ch.due : ch.paid ?? ch.rent) + ' to ' + payee);
    }
    const sc = SCENES[SQUARES[ch.idx].slug];
    const face = 'assets/characters/' + sc.character + (win ? '_angry' : '_normal') + '.png';
    frame.innerHTML = `<div class="result ${win ? 'win' : 'fail'}"><img class="res-char" src="${face}" alt="" onerror="this.remove()"><div class="big">${win ? 'ESCAPED!' : 'FAILED!'}</div>
      <div class="mid">${esc(ctx.victimName)} ${win ? 'pays nothing. ' + esc(ctx.ownerName) + ' is furious.' : (ch.due && !ch.paid ? 'owes ' + kr(ch.due) : 'pays ' + kr(ch.paid ?? ch.rent)) + ' to ' + esc(ctx.ownerName) + '.'}</div></div>`;
    // Keep the two players visible through settlement. The board behind this
    // sheet is already updating cash and would otherwise hide the payoff.
    const people = [ch.victim, ch.owner].map(pid => App.S.players.find(p => p.id === pid));
    if (people.every(Boolean)) {
      const due = !!ch.due && !ch.paid && !win;
      const result = frame.querySelector('.result');
      const square = SQUARES[ch.idx];
      const street = document.createElement('b');
      street.className = 'rentStreet';
      street.style.setProperty('--band', GROUPS[square.group-1].color);
      street.textContent = square.name;
      result.style.setProperty('--backdrop', 'url("assets/backgrounds/' + square.slug + '.png")');
      const arena = document.createElement('div');
      arena.className = 'rentReveal';
      const amount = kr(win ? ch.rent : ch.paid || ch.due || ch.rent);
      const cast = people.map((p, index) => {
        const happy = index === 0 ? win : !win && !due;
        const caption = win ? (index ? 'Missed ' : 'Saved ') : due ?
          (index ? 'Pending ' : 'Owes ') : (index ? '+' : '−');
        const tag = document.createElement('div');
        tag.className = 'rentCast' + (happy ? ' rentCheer' : '');
        tag.style.setProperty('--seat', p.color);
        tag.innerHTML = '<canvas width="212" height="336"></canvas><strong>' + esc(p.name) +
          '</strong><b>' + caption + amount + '</b>';
        arena.append(tag);
        return {p, happy, g: tag.firstChild.getContext('2d')};
      });
      const portrait = result.querySelector('img');
      if (portrait) arena.insertBefore(portrait, arena.lastChild);
      result.prepend(street, arena);
      result.querySelector('.big').textContent = win ? 'RENT DODGED!' : due ? 'SHORT ON CASH!' : 'RENT PAID!';
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const start = performance.now();
      const animate = now => {
        if (!arena.isConnected || this.active !== token) return;
        const t = (now - start) / 1000;
        cast.forEach(({p, happy, g},i) => {
          g.setTransform(1,0,0,1,0,0);
          g.clearRect(0,0,212,336);
          g.translate(106, 316 - (!still && happy ? Math.abs(Math.sin(9*t))*22 : 0));
          g.scale(1.31,1.31);
          drawActor(g, seat(p), {view:i?'left3':'right3', time:t, color:p.color,
            player:p, cashResult:!!ch.paid, still,
            look:p.look, mood:happy?'happy':'sad', gesture:happy?'victory':'cry', beat:t});
        });
        if (!still && t < 2.3) requestAnimationFrame(animate)
      };
      animate(start);
    }
    setTimeout(() => { if (this.active === token) this.close(); }, ch.due && !ch.paid ? 1500 : 2200);
  },

  // ---------- cutscene: deliberately cheap paper cutouts ----------
  async cutscene(frame, sq, sc, ctx, token) {
    const [bgUrl, chUrl, angryUrl] = await Promise.all([
      probeImage('assets/backgrounds/' + sq.slug + '.png'),
      probeImage('assets/characters/' + sc.character + '_normal.png'),
      probeImage('assets/characters/' + sc.character + '_angry.png'),
    ]);
    if (this.active !== token || token.watching) return;
    const bg = bgUrl ? `background-image:url('${bgUrl}')` : `background:linear-gradient(180deg, ${sc.bg[0]}, ${sc.bg[1]})`;
    const ch = chUrl ? `<img class="cut-char" src="${chUrl}" alt="">` : `<div class="cut-char emoji">${sc.emoji}</div>`;
    frame.innerHTML = `<div class="cutscene" style="${bg}">
        ${bgUrl ? '' : `<div class="cut-street">${esc(sq.name.toUpperCase())}</div><div class="cut-ground"></div>`}
        <div class="cut-victim"><canvas width="320" height="400" aria-hidden="true"></canvas><span>${esc(ctx.victimName)}</span></div>
        ${ch}
        <div class="cut-sub" id="sub"></div>
        <div class="cut-title">${esc(sq.name)}</div>
      </div>`;
    const portrait = frame.querySelector('.cut-victim canvas').getContext('2d');
    portrait.translate(160, 390); portrait.scale(1.85, 1.85);
    drawActor(portrait, ctx.seat, { view: 'right3', mood: 'sad', color: ctx.color, look: ctx.look, time: 1 });
    const sub = frame.querySelector('#sub'); const img = frame.querySelector('img.cut-char');
    for (let k = 0; k < sc.lines.length; k++) {
      const line = sc.lines[k];
      if (this.active !== token || token.watching) return;
      if (k === sc.lines.length - 1 && img && angryUrl) { img.src = angryUrl; img.classList.add('jolt'); }
      sub.textContent = line; sub.classList.remove('pop'); void sub.offsetWidth; sub.classList.add('pop');
      await sleep(Math.min(3600, 1300 + line.length * 32));
    }
  },

  // ---------- minigames ----------
  minigame(frame, sc, ch, ctx, token) {
    return new Promise((resolve) => {
      frame.innerHTML = `<div class="mg"><canvas width="${W}" height="${H}"></canvas>
        <div class="mg-intro"><div class="mid">${esc(SQUARES[ch.idx].name)} · Win to avoid paying ${esc(ctx.ownerName)} ${kr(ch.rent)}</div>
          <div class="big">${esc(sc.title)}</div><div class="mid">${esc(sc.hint)}</div><div class="cd">3</div></div></div>`;
      const cv = frame.querySelector('canvas'); const intro = frame.querySelector('.mg-intro'); const cd = intro.querySelector('.cd');
      let n = 3;
      const emit = data => roomSession.showAttempt(ch.id, data);
      emit([n]);
      const tick = setInterval(() => {
        if (this.active !== token) { clearInterval(tick); return; }
        n--; if (n > 0) { cd.textContent = n; emit([n]); return; }
        clearInterval(tick); intro.remove();
        const game = MINIGAMES[ch.game](cv, { d: ch.difficulty, rand: mulberry32(ch.seed), sprite: sc.sprite, bg: sc.bg, emit }, (ok, report) => {
          game.stop(); resolve({ ok, report });
        });
        token.stop = () => game.stop();
      }, 800);
      token.stop = () => clearInterval(tick);
    });
  },
};

// Shared loop + input helper for canvas minigames.
function mgLoop(cv, update, draw, snapshot, emit) {
  const g = cv.getContext('2d');
  let last = performance.now(), sent = -Infinity, raf = 0, alive = true;
  const frame = t => {
    if (!alive) return;
    const dt = Math.max(0, Math.min(0.05, (t - last) / 1000));
    last = t;
    update(dt);
    if (!alive) return;
    const data = snapshot();
    draw(g, data);
    if (t - sent >= 49) {
      sent = t;
      emit?.(data);
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => { alive = false; cancelAnimationFrame(raf); };
}
function mgInput(cv, onPress) {
  const key = (e) => { if (e.repeat) return; if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); onPress(); } };
  const ptr = (e) => { e.preventDefault(); onPress(); };
  window.addEventListener('keydown', key); cv.addEventListener('pointerdown', ptr);
  return () => { window.removeEventListener('keydown', key); cv.removeEventListener('pointerdown', ptr); };
}
function hud(g, text, sub) {
  g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, 0, W, 54);
  g.fillStyle = '#fff'; g.font = 'bold 26px system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillText(text, 18, 28);
  if (sub) { g.textAlign = 'right'; g.fillText(sub, W - 18, 28); }
}
function bgFill(g, bg) { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, bg[0]); gr.addColorStop(1, bg[1]); return gr; }

const MINIGAMES = {
  // Stop an erratic needle inside a shrinking zone. Twice in a row.
  timing(cv, o, done) {
    const { zoneW, base, need, limit } = MG_RULES.timing(o.d);
    const hitTimes = [];
    let x = 0, dir = 1, t = 0, hits = 0, zone = 0.2 + o.rand() * 0.6, flash = 0, over = false, speedMul = 1;
    const bgg = bgFill(cv.getContext('2d'), o.bg); const spr = emojiSprite(o.sprite, 64);
    if (o.watch) return paint;
    const finish = (ok) => { if (over) return; over = true; setTimeout(() => done(ok, { hits: hitTimes }), 700); };
    const unIn = mgInput(cv, () => {
      if (over) return;
      if (Math.abs(x - zone) <= zoneW / 2) { hits++; hitTimes.push(t); flash = 0.25; speedMul *= 1.18; zone = 0.15 + o.rand() * 0.7; if (hits >= need) finish(true); }
      else { flash = -0.4; finish(false); }
    });
    const stop = mgLoop(cv, (dt) => {
      if (over) { flash *= 0.98; return; }
      t += dt; if (t >= limit) return finish(false);
      // Rent games run at full speed. RESPONSE_SCALE only stretches decision windows.
      const wobble = 1 + 0.55 * Math.sin(t * 3.3) * Math.sin(t * 1.7 + 1);
      x += dir * base * speedMul * wobble * dt;
      if (x > 1) { x = 1; dir = -1; } if (x < 0) { x = 0; dir = 1; }
      if (flash > 0) flash = Math.max(0, flash - dt);
    }, paint, () => [x, zone, t, hits, flash], o.emit);
    function paint(g, [x, zone, t, hits, flash]) {
      g.fillStyle = bgg; g.fillRect(0, 0, W, H);
      const bx = 80, by = 250, bw = W - 160, bh = 60;
      g.fillStyle = '#222'; g.fillRect(bx - 6, by - 6, bw + 12, bh + 12);
      g.fillStyle = '#8a2020'; g.fillRect(bx, by, bw, bh);
      g.fillStyle = '#2fd14a'; g.fillRect(bx + (zone - zoneW / 2) * bw, by, zoneW * bw, bh);
      const nx = bx + x * bw;
      g.fillStyle = '#fff'; g.fillRect(nx - 4, by - 30, 8, bh + 60);
      g.drawImage(spr, nx - spr.width / 2, by - 30 - spr.height);
      if (flash) { g.fillStyle = flash > 0 ? 'rgba(80,255,120,.25)' : 'rgba(255,40,40,.35)'; g.fillRect(0, 0, W, H); }
      hud(g, `Hits ${hits}/${need}`, Math.max(0, limit - t).toFixed(1) + 's');
    }
    return { stop: () => { stop(); unIn(); } };
  },

  // Survive falling junk.
  dodge(cv, o, done) {
    const { dur, spawnEvery, fall, aimed: aimShare, maxV } = MG_RULES.dodge(o.d), R = 20, PR = 20;
    const p = { x: W / 2, y: H - 70 }; let tx = p.x, ty = p.y; const keys = {};
    let t = 0, acc = 0, objs = [], over = false, hit = false;
    const bgg = bgFill(cv.getContext('2d'), o.bg); const spr = emojiSprite(o.sprite, 40); const me = emojiSprite('😬', 50);
    if (o.watch) return paint;
    const rect = () => cv.getBoundingClientRect();
    const mv = (e) => { const r = rect(); tx = (e.clientX - r.left) * W / r.width; ty = (e.clientY - r.top) * H / r.height; };
    const kd = (e) => { keys[e.code] = true; if (e.code.startsWith('Arrow')) e.preventDefault(); };
    const ku = (e) => { keys[e.code] = false; };
    cv.addEventListener('pointermove', mv); window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
    const finish = (ok) => { if (over) return; over = true; setTimeout(() => done(ok, { survived: t }), 800); };
    const stop = mgLoop(cv, (dt) => {
      if (over) return;
      t += dt; if (t >= dur) return finish(true);
      if (keys.ArrowLeft || keys.KeyA) tx = p.x - 100; if (keys.ArrowRight || keys.KeyD) tx = p.x + 100;
      if (keys.ArrowUp || keys.KeyW) ty = p.y - 100; if (keys.ArrowDown || keys.KeyS) ty = p.y + 100;
      const dx = tx - p.x, dy = ty - p.y, dist = Math.hypot(dx, dy), step = Math.min(dist, maxV * dt);
      if (dist > 0.5) { p.x += dx / dist * step; p.y += dy / dist * step; }
      p.x = Math.max(PR, Math.min(W - PR, p.x)); p.y = Math.max(H * 0.45, Math.min(H - PR, p.y));
      const hazardDt = dt; // full speed, see MG_RULES.dodge
      acc += hazardDt;
      const rate = spawnEvery * (1 - t / dur * 0.45);
      while (acc >= rate) {
        acc -= rate;
        const aimed = o.rand() < aimShare;
        const x = aimed ? p.x + (o.rand() - 0.5) * 120 : o.rand() * W;
        objs.push({ x, y: -30, vx: (o.rand() - 0.5) * 140 * (0.5 + o.d), vy: fall * (0.7 + o.rand() * 0.6), r: o.rand() * 6 });
      }
      for (const b of objs) {
        b.x += b.vx * hazardDt; b.y += b.vy * hazardDt; b.r += hazardDt * 4;
        if (Math.hypot(b.x - p.x, b.y - p.y) < R + PR - 6) { hit = true; finish(false); }
      }
      objs = objs.filter(b => b.y < H + 40);
    }, paint, () => {
      const data = [t, p.x, p.y, Number(hit)];
      for (const b of objs) data.push(Math.round(b.x), Math.round(b.y), b.r);
      return data;
    }, o.emit);
    function paint(g, data) {
      const [t, x, y, hit] = data;
      g.fillStyle = bgg; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(0, H * 0.45, W, 2);
      for (let i = 4; i < data.length; i += 3) {
        g.save(); g.translate(data[i], data[i + 1]); g.rotate(data[i + 2]);
        g.drawImage(spr, -spr.width / 2, -spr.height / 2); g.restore();
      }
      g.drawImage(me, x - me.width / 2, y - me.height / 2);
      if (hit) { g.fillStyle = 'rgba(255,40,40,.35)'; g.fillRect(0, 0, W, H); }
      hud(g, 'Survive!', Math.max(0, dur - t).toFixed(1) + 's');
    }
    return { stop: () => { stop(); cv.removeEventListener('pointermove', mv); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); } };
  },

  // Mash. No key-repeat cheating.
  mash(cv, o, done) {
    const { dur, need, minGapMs } = MG_RULES.mash(o.d);
    let t = 0, n = 0, over = false, pulse = 0, startAt = 0;
    const presses = [];
    const bgg = bgFill(cv.getContext('2d'), o.bg); const spr = emojiSprite(o.sprite, 120);
    if (o.watch) return paint;
    const finish = (ok) => { if (over) return; over = true; setTimeout(() => done(ok, { presses }), 700); };
    // One key only: a second key, Enter or the mouse would let two hands drum.
    const press = (e) => {
      if (e.code !== 'Space') return;
      e.preventDefault();
      if (e.repeat || over) return;
      const now = performance.now(); startAt ||= now - t * 1000;
      const ms = Math.round(now - startAt);
      if (presses.length && ms - presses[presses.length - 1] < minGapMs) return;
      presses.push(ms); n++; pulse = 1; if (n >= need) finish(true);
    };
    window.addEventListener('keydown', press);
    const unIn = () => window.removeEventListener('keydown', press);
    const stop = mgLoop(cv, (dt) => {
      if (over) return;
      t += dt; pulse = Math.max(0, pulse - dt * 8);
      if (t >= dur) finish(false);
    }, paint, () => [t, n, pulse, (o.rand() - 0.5) * pulse * 0.4], o.emit);
    function paint(g, [t, n, pulse, angle]) {
      g.fillStyle = bgg; g.fillRect(0, 0, W, H);
      const s = 1 + pulse * 0.25;
      g.save(); g.translate(W / 2, H / 2 - 30); g.scale(s, s); g.rotate(angle); g.drawImage(spr, -spr.width / 2, -spr.height / 2); g.restore();
      const bw = W - 200, f = Math.min(1, n / need);
      g.fillStyle = '#222'; g.fillRect(94, H - 106, bw + 12, 52);
      g.fillStyle = f >= 1 ? '#2fd14a' : '#e8a317'; g.fillRect(100, H - 100, bw * f, 40);
      g.fillStyle = '#fff'; g.font = 'bold 28px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n + ' / ' + need, W / 2, H - 80);
      hud(g, o.watch ? 'Mash' : 'MASH SPACE!', Math.max(0, dur - t).toFixed(1) + 's');
    }
    return { stop: () => { stop(); unIn(); } };
  },

  // React on GO. Fake-outs punish twitchy fingers.
  reaction(cv, o, done) {
    const { limit } = MG_RULES.reaction(o.d); // ms
    const wait = 1.2 + o.rand() * 2.6;
    const fakes = []; const nf = Math.floor(o.rand() * (1 + o.d * 3));
    for (let i = 0; i < nf; i++) fakes.push(0.4 + o.rand() * (wait - 0.7));
    const states = ['wait', 'fake', 'go', 'early', 'won', 'slow', 'timeout'];
    let t = 0, state = 'wait', goAt = 0, over = false, rt = 0;
    const spr = emojiSprite(o.sprite, 140);
    if (o.watch) return paint;
    const finish = (ok) => { if (over) return; over = true; setTimeout(() => done(ok, { rt: Math.round(rt) }), 1100); };
    const unIn = mgInput(cv, () => {
      if (over) return;
      if (state !== 'go') { state = 'early'; return finish(false); }
      rt = performance.now() - goAt;
      state = rt <= limit ? 'won' : 'slow';
      finish(rt <= limit);
    });
    const stop = mgLoop(cv, (dt) => {
      if (over) return;
      t += dt;
      if (state === 'wait' && t >= wait) { state = 'go'; goAt = performance.now(); }
      if (state === 'go' && performance.now() - goAt > limit + 400) { state = 'timeout'; finish(false); }
    }, paint, () => {
      const fake = state === 'wait' && fakes.some(f => t >= f && t < f + 0.22);
      return [states.indexOf(fake ? 'fake' : state), Math.round(rt)];
    }, o.emit);
    function paint(g, [index, ms]) {
      const state = states[index];
      g.fillStyle = ['#30101a', '#d6b500', '#1fbf3a', '#8a1414', '#1f7f2a', '#8a1414', '#8a1414'][index];
      g.fillRect(0, 0, W, H);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const label = ['wait for it...', 'NOT YET', 'NOW!', 'TOO EARLY, DUMBASS', ms + ' ms. Nice.',
        ms + ' ms. Needed ' + Math.round(limit) + '. Slow as fuck.', 'Too slow. Asleep?'][index];
      if (state === 'go') g.drawImage(spr, W / 2 - spr.width / 2, 60);
      g.font = index <= 2 ? 'bold 90px system-ui' : 'bold 46px system-ui';
      g.fillText(label, W / 2, state === 'go' ? 380 : H / 2);
      hud(g, 'Reaction test', 'Limit ' + Math.round(limit) + ' ms');
    }
    return { stop: () => { stop(); unIn(); } };
  },
};

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
