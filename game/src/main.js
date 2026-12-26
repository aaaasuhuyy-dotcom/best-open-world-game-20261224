// Turtleback Market — main loop, input and harbour HUD.
//
// You are a trader living on a city built on a giant swimming turtle.
// Walk her shell, trade at twelve stalls, and ring the Harbor Bell to
// steer her: the heading moves prices, brings island docks alongside,
// and decides which delivery quests are still worth running. Reach the
// gold goal before the days run out. Buy cheap, steer, sell high.

import {
  DISTRICTS, MERCHANTS, GOODS, ISLAND_DOCKS, PIERS, QUEST_TEMPLATES,
  HEADING_NAMES, HEADING_WORDS, SHELL, HARBOR_BELL,
  goodById, merchantById, districtById,
} from './turtleback-world-data.js';
import {
  createMarket, steer, tickMarket, trade, merchantShelf, boardGoods,
  dockForHeading, questStatus, completeQuest, scoreOf, GOLD_GOAL,
} from './market-economy-steering.js';
import {
  drawWorld, drawGoodIcon, drawCharacter, roundedRect, plaque, VIEW_W, VIEW_H,
} from './turtle-city-render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const shotName = new URLSearchParams(location.search).get('shot');
const shotMode = ['cover', 'steer', 'trade', 'map'].includes(shotName);

const state = {
  market: createMarket(),
  gold: 420,
  earned: 0,
  questsDone: 0,
  inventory: { chili: 2, mango: 2, lantern: 1 },
  player: { x: 560, y: 408, dir: 1, walking: false, walkPhase: 0 },
  mode: 'foot',               // 'foot' on the shell, 'boat' in the sea ring
  tradeMerchant: null,
  mapOpen: false,
  overview: false,          // V: zoomed-out turtle chart view
  toast: '',
  toastSeconds: 0,
  elapsed: 0,
  visitedIslets: {},
  clickZones: [],
  counts: {
    districts: DISTRICTS.length,
    merchants: MERCHANTS.length,
    goods: GOODS.length,
    docks: ISLAND_DOCKS.length,
  },
};
window.__turtleback = state;

const keys = new Set();
let audio = null;
function blip(freq, dur = 0.09, type = 'sine', gain = 0.05) {
  if (shotMode) return;
  try {
    audio = audio ?? new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type; osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, audio.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    osc.connect(amp).connect(audio.destination);
    osc.start(); osc.stop(audio.currentTime + dur);
  } catch { /* sound is a garnish, never a blocker */ }
}
const chime = () => { blip(880); setTimeout(() => blip(1320), 70); };
const bellSound = () => { blip(196, 0.7, 'triangle', 0.09); blip(294, 0.55, 'sine', 0.05); };

function toast(text, seconds = 3.2) {
  state.toast = text;
  state.toastSeconds = seconds;
}

// ---- deterministic screenshot scenes ---------------------------------------
function stageShot(name) {
  const m = state.market;
  m.quests = QUEST_TEMPLATES.slice(0, 3).map((q, i) => ({ ...q, id: `quest-${i}`, done: false }));
  state.inventory = { chili: 3, saffron: 2, pearl: 1, mango: 4, silk: 2, lantern: 3, tea: 2, tuna: 1 };
  state.gold = 1284;
  state.questsDone = 2;
  if (name === 'cover') {
    m.heading = 1; m.dockSecondsLeft = 42;
    state.overview = true;
    state.player = { x: 560, y: 408, dir: 1, walking: true, walkPhase: 1.1 };
  } else if (name === 'steer') {
    m.heading = 2; m.dockSecondsLeft = 71;
    m.banner = 'STEERING EAST \u2014 spice prices rising!';
    m.bannerSeconds = 99;
    state.player = { x: HARBOR_BELL.x - 6, y: HARBOR_BELL.y + 74, dir: 1, walking: false, walkPhase: 0.4 };
  } else if (name === 'trade') {
    m.heading = 1; m.dockSecondsLeft = 58;
    state.gold = 964;
    state.player = { x: 392, y: 340, dir: -1, walking: false, walkPhase: 0.2 };
    state.tradeMerchant = merchantById('saffron-oma');
  } else if (name === 'map') {
    m.heading = 1; m.dockSecondsLeft = 42;
    state.mapOpen = true;
  }
}
if (shotMode) stageShot(shotName);

// ---- helpers -----------------------------------------------------------------
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const minute = () => (shotMode ? 0 : Math.floor(state.elapsed / 60));

function nearestMerchant() {
  let best = null, bestD = 72;
  for (const m of MERCHANTS) {
    const d = dist(state.player.x, state.player.y, m.x, m.y + 18);
    if (d < bestD) { best = m; bestD = d; }
  }
  return best;
}
const nearBell = () => dist(state.player.x, state.player.y, HARBOR_BELL.x, HARBOR_BELL.y + 40) < 92;
const nearPier = () => PIERS.find((p) => dist(state.player.x, state.player.y, p.x, p.y) < 66) ?? null;
const questTargetMerchant = () => {
  const open = state.market.quests.find((q) => !q.done);
  return open ? merchantById(open.to) : null;
};

// Keep the player on the shell (foot) or out of it (boat).
function clampToShell(p, maxR) {
  const dx = p.x - SHELL.cx, dy = p.y - SHELL.cy;
  const cos = Math.cos(-SHELL.tilt), sin = Math.sin(-SHELL.tilt);
  let lx = (dx * cos - dy * sin) / (SHELL.rx - 34);
  let ly = (dx * sin + dy * cos) / (SHELL.ry - 34);
  const r = Math.hypot(lx, ly);
  if (r > maxR) { lx *= maxR / r; ly *= maxR / r; }
  const c2 = Math.cos(SHELL.tilt), s2 = Math.sin(SHELL.tilt);
  p.x = SHELL.cx + (lx * (SHELL.rx - 34)) * c2 - (ly * (SHELL.ry - 34)) * s2;
  p.y = SHELL.cy + (lx * (SHELL.rx - 34)) * s2 + (ly * (SHELL.ry - 34)) * c2;
}
function shellRadius(p) {
  const dx = p.x - SHELL.cx, dy = p.y - SHELL.cy;
  const cos = Math.cos(-SHELL.tilt), sin = Math.sin(-SHELL.tilt);
  const lx = (dx * cos - dy * sin) / (SHELL.rx + 6);
  const ly = (dx * sin + dy * cos) / (SHELL.ry + 6);
  return Math.hypot(lx, ly);
}

function doSteer(newHeading) {
  const banner = steer(state.market, newHeading, minute());
  bellSound();
  toast(banner, 4.5);
}

function interact() {
  if (state.tradeMerchant || state.mapOpen) return;
  if (state.mode === 'boat') {
    const pier = PIERS.find((p) => dist(state.player.x, state.player.y, p.boatX, p.boatY) < 96);
    if (pier) {
      state.mode = 'foot';
      state.player.x = pier.x; state.player.y = pier.y;
      toast(`Tied up at ${pier.name}. The city sways under your boots.`);
      blip(520);
      return;
    }
    for (const islet of [ISLAND_DOCKS[0], ISLAND_DOCKS[1]]) {
      if (dist(state.player.x, state.player.y, islet.seaX, islet.seaY) < 110) {
        if (!state.visitedIslets[islet.id]) {
          state.visitedIslets[islet.id] = true;
          state.gold += 80;
          toast(`${islet.name}: islanders trade you a welcome basket (+80g). E to sail on.`, 4.5);
          chime();
        } else toast(`${islet.name} again \u2014 gulls, crates, and the smell of chili.`);
        return;
      }
    }
    toast('Open water. Sail to a pier or an islet, then press E.');
    return;
  }
  const merchant = nearestMerchant();
  if (merchant) {
    // Hand in any ready quest for this merchant before opening the stall.
    for (const q of state.market.quests) {
      if (q.to === merchant.id && questStatus(q, state.market, state.inventory) === 'ready') {
        const reward = completeQuest(state.market, q, state.inventory);
        if (reward > 0) {
          state.gold += reward;
          state.questsDone += 1;
          toast(`Quest done! ${merchant.name} pays ${reward}g. New errand pinned to the board.`, 4.5);
          chime();
        }
      }
    }
    state.tradeMerchant = merchant;
    blip(660);
    return;
  }
  if (nearBell()) { doSteer(state.market.heading + 1); return; }
  const pier = nearPier();
  if (pier) {
    state.mode = 'boat';
    state.player.x = pier.boatX; state.player.y = pier.boatY;
    toast('You cast off. WASD sails the ring around the turtle \u2014 visit Gull Islet or Ember Dock!');
    blip(440);
    return;
  }
  toast('Nothing here. Trade at a stall (E), ring the Harbor Bell to steer, or take a boat at a pier.');
}

// ---- input ---------------------------------------------------------------------
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  keys.add(k);
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (shotMode) return;
  if (k === 'e') {
    if (state.tradeMerchant) state.tradeMerchant = null;
    else interact();
  }
  if (k === 'q' && state.mode === 'foot' && nearBell() && !state.tradeMerchant) {
    doSteer(state.market.heading - 1);
  }
  if (k === 'm') { state.mapOpen = !state.mapOpen; state.tradeMerchant = null; blip(560); }
  if (k === 'v' && !state.tradeMerchant) { state.overview = !state.overview; blip(620); }
  if (k === 'escape') { state.mapOpen = false; state.tradeMerchant = null; }
  const digit = e.code && e.code.startsWith('Digit') ? e.code.slice(5) : k;
  if (state.tradeMerchant && ['1', '2', '3'].includes(digit)) {
    const shelf = merchantShelf(state.tradeMerchant, state.market.heading, minute(), state.market.dockSecondsLeft);
    const row = shelf[Number(digit) - 1];
    if (row) {
      const receipt = trade(state, state.tradeMerchant, row.good.id, e.shiftKey ? 'sell' : 'buy', minute());
      if (receipt) { toast(receipt); chime(); }
      else { toast(e.shiftKey ? 'None in your cargo to sell.' : 'Not enough gold for that.'); blip(220); }
    }
  }
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

canvas.addEventListener('click', (e) => {
  if (shotMode) return;
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * VIEW_W;
  const y = ((e.clientY - rect.top) / rect.height) * VIEW_H;
  for (const zone of state.clickZones) {
    if (x >= zone.x && x <= zone.x + zone.w && y >= zone.y && y <= zone.y + zone.h) {
      zone.action();
      return;
    }
  }
});

function update(dt) {
  if (shotMode) return;
  state.elapsed += dt;
  tickMarket(state.market, dt);
  if (state.toastSeconds > 0) state.toastSeconds -= dt;

  const p = state.player;
  p.walking = false;
  if (!state.tradeMerchant && !state.mapOpen) {
    let mx = 0, my = 0;
    if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
    if (keys.has('d') || keys.has('arrowright')) mx += 1;
    if (keys.has('w') || keys.has('arrowup')) my -= 1;
    if (keys.has('s') || keys.has('arrowdown')) my += 1;
    if (mx || my) {
      const len = Math.hypot(mx, my);
      const speed = state.mode === 'boat' ? 235 : 198;
      p.x += (mx / len) * speed * dt;
      p.y += (my / len) * speed * dt;
      if (mx) p.dir = mx > 0 ? 1 : -1;
      p.walking = true;
      p.walkPhase += dt * 11;
      if (state.mode === 'foot') clampToShell(p, 0.99);
      else {
        p.x = Math.max(56, Math.min(VIEW_W - 56, p.x));
        p.y = Math.max(60, Math.min(VIEW_H - 48, p.y));
        if (shellRadius(p) < 1.04) clampToShell(p, 1.13); // hull bumps the shell rim
      }
    }
  }
  if (state.gold >= GOLD_GOAL && !state.goalToasted) {
    state.goalToasted = true;
    toast(`\u2605 GOLD GOAL REACHED \u2014 ${state.gold}g! The shell-city names you Harbor Master. Keep trading!`, 7);
    chime();
  }
}

// ---- HUD panels ------------------------------------------------------------------
function panel(x, y, w, h, title, titleColor = '#7a4a21') {
  ctx.save();
  ctx.shadowColor = 'rgba(30,18,4,0.4)'; ctx.shadowOffsetY = 4;
  roundedRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = 'rgba(255,246,224,0.95)'; ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 3;
  roundedRect(ctx, x, y, w, h, 12); ctx.stroke();
  if (title) {
    ctx.beginPath();
    ctx.moveTo(x, y + 30); ctx.lineTo(x, y + 12);
    ctx.quadraticCurveTo(x, y, x + 12, y);
    ctx.lineTo(x + w - 12, y); ctx.quadraticCurveTo(x + w, y, x + w, y + 12);
    ctx.lineTo(x + w, y + 30); ctx.closePath();
    ctx.fillStyle = titleColor; ctx.fill();
    ctx.fillStyle = '#fff6e0';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(title, x + w / 2, y + 16);
  }
  ctx.restore();
}

function wrapText(text, x, y, maxWidth, lineHeight, maxLines = 2) {
  const words = text.split(' ');
  let line = '', lines = 0;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines += 1; line = word;
      if (lines >= maxLines) return lines;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line && lines < maxLines) { ctx.fillText(line, x, y + lines * lineHeight); lines += 1; }
  return lines;
}

function drawTitlePlaque() {
  // Wider plaque + auto-fit font so the title never clips the frame edge.
  plaque(ctx, 12, 10, 360, 68, '#5c3a16');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd93b';
  let size = 27;
  ctx.font = `bold ${size}px Georgia, serif`;
  while (ctx.measureText('TURTLEBACK MARKET').width > 328 && size > 20) {
    size -= 1;
    ctx.font = `bold ${size}px Georgia, serif`;
  }
  ctx.fillText('TURTLEBACK MARKET', 192, 34);
  ctx.fillStyle = '#fff6e0';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText('5 Districts \u00B7 12 Merchants \u00B7 18 Goods', 192, 60);
}

function drawQuestPanel() {
  panel(12, 88, 238, 196, '\u2693 HARBOR QUESTS', '#14486e');
  let y = 132;
  for (const q of state.market.quests) {
    const good = goodById(q.want);
    const status = questStatus(q, state.market, state.inventory);
    drawGoodIcon(ctx, good, 36, y + 8, 12);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#2c2118';
    ctx.font = 'bold 13.5px Georgia, serif';
    wrapText(q.text, 56, y, 184, 16, 2);
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillStyle = status === 'ready' ? '#2f8a44' : status === 'scarce' ? '#d8432b' : '#8a5a10';
    const have = state.inventory[q.want] ?? 0;
    const note = status === 'ready' ? '\u2713 deliver now!'
      : status === 'scarce' ? `\u26A0 scarce here (${have}/${q.qty})`
        : `cargo ${have}/${q.qty}`;
    ctx.fillText(`${note}   \u00B7   +${q.reward}g`, 56, y + 34);
    y += 52;
  }
}

function drawCompass() {
  const x = 398, y = 10, w = 484, h = 48;
  panel(x, y, w, h, null);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const slotW = w / 8;
  HEADING_NAMES.forEach((name, i) => {
    const cx = x + slotW * i + slotW / 2;
    const active = i === state.market.heading;
    if (active) {
      roundedRect(ctx, cx - slotW / 2 + 4, y + 5, slotW - 8, h - 10, 9);
      ctx.fillStyle = '#d8432b'; ctx.fill();
    }
    ctx.fillStyle = active ? '#fff6e0' : '#7a6a4c';
    ctx.font = `bold ${name.length > 1 ? 16 : 19}px Georgia, serif`;
    ctx.fillText(name, cx, y + 19);
    ctx.font = '13px Georgia, serif';
    ctx.fillText(active ? '\u25B2 swim' : '\u00B7', cx, y + 37);
    state.clickZones.push({
      x: cx - slotW / 2, y, w: slotW, h,
      action: () => { if (!state.tradeMerchant) doSteer(i); },
    });
  });
}

function drawPriceBoard() {
  const x = 1034, y = 10, w = 234, h = 292;
  panel(x, y, w, h, `PRICE BOARD \u00B7 ${HEADING_NAMES[state.market.heading]} WATERS`, '#7a2d16');
  let ry = y + 52;
  for (const { good, price, trend } of boardGoods(state.market.heading, minute())) {
    drawGoodIcon(ctx, good, x + 21, ry, 11);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#2c2118';
    // Name column truncates with an ellipsis so it can never run into the
    // right-aligned price column (long names like "Harbor Tea Brick").
    ctx.font = 'bold 15px Georgia, serif';
    const priceText = `${price}g`;
    const priceRight = x + w - 58;
    const nameMax = priceRight - ctx.measureText(priceText).width - 12 - (x + 38);
    ctx.font = 'bold 13.5px Georgia, serif';
    let name = good.name;
    while (name.length > 4 && ctx.measureText(`${name}\u2026`).width > nameMax) {
      name = name.slice(0, -1);
    }
    if (name !== good.name) name = `${name.trimEnd()}\u2026`;
    ctx.fillText(name, x + 38, ry);
    ctx.textAlign = 'right';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText(priceText, priceRight, ry);
    ctx.fillStyle = trend.direction === 'up' ? '#2f8a44' : trend.direction === 'down' ? '#d8432b' : '#8a7a5c';
    ctx.font = 'bold 13.5px Georgia, serif';
    const arrow = trend.direction === 'up' ? '\u25B2' : trend.direction === 'down' ? '\u25BC' : '\u25CF';
    ctx.fillText(`${arrow}${Math.abs(trend.pct)}%`, x + w - 10, ry);
    ry += 29;
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7a6a4c';
  ctx.font = 'italic 12.5px Georgia, serif';
  ctx.fillText('turn the turtle, move the market', x + w / 2, y + h - 14);
}

function drawMinimap() {
  const x = 1034, y = 312, w = 234, h = 172;
  panel(x, y, w, h, 'ARCHIPELAGO', '#14486e');
  ctx.save();
  roundedRect(ctx, x + 6, y + 36, w - 12, h - 44, 8);
  ctx.clip();
  const sea = ctx.createLinearGradient(x, y, x + w, y + h);
  sea.addColorStop(0, '#2ec4c6'); sea.addColorStop(1, '#0d84a6');
  ctx.fillStyle = sea;
  ctx.fillRect(x + 6, y + 36, w - 12, h - 44);
  const mx = (wx) => x + 14 + (wx / VIEW_W) * (w - 28);
  const my = (wy) => y + 42 + (wy / VIEW_H) * (h - 56);
  // Dashed route: turtle -> alongside dock -> next island.
  const dock = dockForHeading(state.market.heading);
  ctx.strokeStyle = 'rgba(255,246,200,0.95)'; ctx.lineWidth = 2.6;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(mx(SHELL.cx), my(SHELL.cy));
  if (dock) ctx.quadraticCurveTo(mx(760), my(560), mx(dock.seaX), my(dock.seaY));
  ctx.stroke(); ctx.setLineDash([]);
  for (const d of ISLAND_DOCKS) {
    ctx.beginPath();
    ctx.ellipse(mx(d.seaX), my(d.seaY), 13, 8, 0, 0, Math.PI * 2);
    ctx.fillStyle = dock && d.id === dock.id ? '#ffd93b' : '#eed9a0';
    ctx.fill();
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  // The turtle herself, heading wedge first.
  const ang = (state.market.heading * Math.PI) / 4 - Math.PI / 2;
  ctx.save();
  ctx.translate(mx(SHELL.cx), my(SHELL.cy)); ctx.rotate(ang);
  ctx.beginPath(); ctx.moveTo(34, 0); ctx.lineTo(8, -11); ctx.lineTo(8, 11); ctx.closePath();
  ctx.fillStyle = 'rgba(255,217,59,0.75)'; ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.ellipse(mx(SHELL.cx), my(SHELL.cy), 30, 19, SHELL.tilt, 0, Math.PI * 2);
  ctx.fillStyle = '#45a873'; ctx.fill();
  ctx.strokeStyle = '#2e7d54'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.beginPath(); ctx.arc(mx(SHELL.cx) + 30, my(SHELL.cy) - 16, 8, 0, Math.PI * 2);
  ctx.fillStyle = '#7cc79a'; ctx.fill();
  for (const d of DISTRICTS) {
    ctx.beginPath(); ctx.arc(mx(d.x), my(d.y), 4.4, 0, Math.PI * 2);
    ctx.fillStyle = d.roof; ctx.fill();
    ctx.strokeStyle = '#fff6e0'; ctx.lineWidth = 1.4; ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(mx(state.player.x), my(state.player.y), 5, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.strokeStyle = '#d8432b'; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#14486e';
  ctx.font = 'bold 14px Georgia, serif';
  ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  ctx.fillText('N \u25B2', x + w - 14, y + 48);
}

function drawGoldPanel() {
  const x = 12, y = 634, w = 300, h = 74;
  panel(x, y, w, h, null);
  // Gold coin.
  ctx.beginPath(); ctx.arc(x + 32, y + 30, 17, 0, Math.PI * 2);
  ctx.fillStyle = '#f4c542'; ctx.fill();
  ctx.strokeStyle = '#b07a10'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#8a5a10';
  ctx.font = 'bold 19px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('g', x + 32, y + 31);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#2c2118';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText(`${state.gold.toLocaleString('en-US')}g`, x + 58, y + 22);
  // Goal/score gets its own line; the day counter sits top-right (below),
  // so the two can never overlap however large the score grows.
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillStyle = '#7a6a4c';
  ctx.fillText(`goal ${GOLD_GOAL.toLocaleString('en-US')}g \u00B7 score ${scoreOf(state).toLocaleString('en-US')}`, x + 58, y + 45);
  // Day clock bar.
  const frac = state.market.daySecondsLeft / 240;
  roundedRect(ctx, x + 14, y + 58, w - 28, 9, 4);
  ctx.fillStyle = '#e8dcc0'; ctx.fill();
  roundedRect(ctx, x + 14, y + 58, (w - 28) * Math.max(0, Math.min(1, frac)), 9, 4);
  ctx.fillStyle = '#37a6d9'; ctx.fill();
  ctx.fillStyle = '#14486e';
  ctx.font = 'bold 12.5px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(`DAY ${state.market.day} \u00B7 ${state.questsDone} quests`, x + w - 14, y + 22);
}

function drawCargoBar() {
  const owned = GOODS.filter((g) => (state.inventory[g.id] ?? 0) > 0).slice(0, 8);
  const slots = Math.max(owned.length, 1);
  const w = slots * 62 + 96;
  const x = (VIEW_W - w) / 2, y = 644, h = 64;
  panel(x, y, w, h, null);
  ctx.fillStyle = '#7a4a21';
  ctx.font = 'bold 14px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('CARGO', x + 42, y + h / 2);
  owned.forEach((good, i) => {
    const sx = x + 84 + i * 62;
    roundedRect(ctx, sx, y + 8, 54, 48, 9);
    ctx.fillStyle = '#f7ead0'; ctx.fill();
    ctx.strokeStyle = '#c9a55e'; ctx.lineWidth = 2; ctx.stroke();
    drawGoodIcon(ctx, good, sx + 27, y + 27, 13);
    ctx.fillStyle = '#2c2118';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText(`x${state.inventory[good.id]}`, sx + 27, y + 48);
  });
  if (!owned.length) {
    ctx.fillStyle = '#7a6a4c';
    ctx.font = 'italic 14px Georgia, serif';
    ctx.fillText('empty satchel \u2014 buy at a stall (E)', x + w / 2 + 30, y + h / 2);
  }
}

function drawBannerAndToast(phase, top = 66) {
  const m = state.market;
  if (m.bannerSeconds > 0 && m.banner) {
    ctx.font = 'bold 20px Georgia, serif';
    const w = ctx.measureText(m.banner).width + 56;
    plaque(ctx, (VIEW_W - w) / 2, top, w, 42, '#a82e1c');
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(m.banner, VIEW_W / 2, top + 22);
  } else if (state.toastSeconds > 0 && state.toast) {
    ctx.font = 'bold 16.5px Georgia, serif';
    const w = Math.min(880, ctx.measureText(state.toast).width + 48);
    plaque(ctx, (VIEW_W - w) / 2, top, w, 38, '#14486e');
    ctx.fillStyle = '#fff6e0';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(state.toast, VIEW_W / 2, top + 20);
  }
  if (!shotMode && !state.tradeMerchant && !state.mapOpen) {
    ctx.fillStyle = 'rgba(20,50,60,0.72)';
    roundedRect(ctx, 352, 612, 576, 26, 13); ctx.fill();
    ctx.fillStyle = '#fff6e0';
    ctx.font = 'bold 13.5px Georgia, serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('WASD walk \u00B7 E trade / boat / bell \u00B7 Q+E at bell steers \u00B7 click compass \u00B7 M map \u00B7 V overview', 640, 626);
  }
  // Interaction prompt floating over the player.
  if (!shotMode && !state.tradeMerchant && !state.mapOpen) {
    let prompt = null;
    if (state.mode === 'boat') prompt = 'E \u2014 dock';
    else if (nearestMerchant()) prompt = `E \u2014 trade with ${nearestMerchant().name}`;
    else if (nearBell()) prompt = 'Q / E \u2014 ring the bell, steer the turtle';
    else if (nearPier()) prompt = 'E \u2014 take the boat';
    if (prompt) {
      ctx.font = 'bold 15px Georgia, serif';
      const w = ctx.measureText(prompt).width + 30;
      const px = state.player.x - w / 2;
      const py = state.player.y - 92 + Math.sin(phase * 4) * 3;
      roundedRect(ctx, px, py, w, 30, 9);
      ctx.fillStyle = 'rgba(255,246,224,0.96)'; ctx.fill();
      ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.fillStyle = '#2c2118';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(prompt, state.player.x, py + 16);
    }
  }
}

// ---- trade panel -------------------------------------------------------------------
function drawTradePanel() {
  const m = state.tradeMerchant;
  if (!m) return;
  const district = districtById(m.district);
  ctx.fillStyle = 'rgba(24,36,44,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const x = 290, y = 92, w = 700, h = 536;
  panel(x, y, w, h, null);
  // Header band in the district colour.
  ctx.save();
  roundedRect(ctx, x, y, w, 104, 12); ctx.clip();
  ctx.fillStyle = district.roof; ctx.fillRect(x, y, w, 104);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  for (let i = 0; i < 10; i++) ctx.fillRect(x + i * 76, y, 34, 104);
  ctx.restore();
  drawCharacter(ctx, x + 66, y + 58, { coat: m.coat, hat: m.hat, scale: 1.5, walkPhase: 0.6 });
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 32px Georgia, serif';
  ctx.fillText(m.name, x + 118, y + 36);
  ctx.font = 'bold 16.5px Georgia, serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(`${district.name} \u00B7 \u201C${m.cry}\u201D`, x + 118, y + 68);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 21px Georgia, serif';
  ctx.fillText(`${state.gold}g`, x + w - 28, y + 36);
  ctx.font = 'bold 14px Georgia, serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(`swimming ${HEADING_WORDS[state.market.heading]}`, x + w - 28, y + 66);

  const shelf = merchantShelf(m, state.market.heading, minute(), state.market.dockSecondsLeft);
  shelf.forEach((row, i) => {
    const ry = y + 128 + i * 104;
    roundedRect(ctx, x + 24, ry, w - 48, 92, 12);
    ctx.fillStyle = i % 2 ? '#fdf3da' : '#f7ead0'; ctx.fill();
    ctx.strokeStyle = '#c9a55e'; ctx.lineWidth = 2; ctx.stroke();
    drawGoodIcon(ctx, row.good, x + 74, ry + 42, 24);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#2c2118';
    ctx.font = 'bold 23px Georgia, serif';
    ctx.fillText(row.good.name, x + 118, ry + 32);
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillStyle = row.trend.direction === 'up' ? '#2f8a44' : row.trend.direction === 'down' ? '#d8432b' : '#7a6a4c';
    const trendText = row.trend.direction === 'up' ? `\u25B2 rising ${row.trend.pct}% if she turns east`
      : row.trend.direction === 'down' ? `\u25BC falling ${Math.abs(row.trend.pct)}% if she turns east`
        : '\u25CF steady in these waters';
    ctx.fillText(trendText, x + 118, ry + 60);
    ctx.fillStyle = '#7a6a4c';
    ctx.fillText(`in cargo: ${state.inventory[row.good.id] ?? 0}`, x + 118, ry + 80);
    // Buy / sell buttons.
    const buyX = x + w - 300, sellX = x + w - 158, by = ry + 18, bw = 132, bh = 56;
    roundedRect(ctx, buyX, by, bw, bh, 11);
    ctx.fillStyle = state.gold >= row.buy ? '#2f8a44' : '#9aa78f'; ctx.fill();
    roundedRect(ctx, sellX, by, bw, bh, 11);
    ctx.fillStyle = (state.inventory[row.good.id] ?? 0) > 0 ? '#d8432b' : '#b09a8a'; ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px Georgia, serif';
    ctx.fillText(`BUY ${row.buy}g`, buyX + bw / 2, by + 21);
    ctx.fillText(`SELL ${row.sell}g`, sellX + bw / 2, by + 21);
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(`key ${i + 1}`, buyX + bw / 2, by + 42);
    ctx.fillText(`shift+${i + 1}`, sellX + bw / 2, by + 42);
    state.clickZones.push({
      x: buyX, y: by, w: bw, h: bh,
      action: () => {
        const r = trade(state, m, row.good.id, 'buy', minute());
        if (r) { toast(r); chime(); } else { toast('Not enough gold for that.'); blip(220); }
      },
    });
    state.clickZones.push({
      x: sellX, y: by, w: bw, h: bh,
      action: () => {
        const r = trade(state, m, row.good.id, 'sell', minute());
        if (r) { toast(r); chime(); } else { toast('None in your cargo to sell.'); blip(220); }
      },
    });
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#7a4a21';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText('Steer the turtle to move these prices \u00B7 E or Esc to leave the stall', x + w / 2, y + h - 26);
  state.clickZones.push({ x: x + w - 54, y: y + 8, w: 44, h: 44, action: () => { state.tradeMerchant = null; } });
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText('\u2715', x + w - 32, y + 88);
}

// ---- archipelago map overlay ---------------------------------------------------------
function drawMapOverlay(phase) {
  if (!state.mapOpen) return;
  ctx.fillStyle = 'rgba(24,36,44,0.5)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const x = 84, y = 42, w = 1112, h = 636;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowOffsetY = 8;
  roundedRect(ctx, x, y, w, h, 18);
  ctx.fillStyle = '#f3e3ba'; ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 5;
  roundedRect(ctx, x, y, w, h, 18); ctx.stroke();
  roundedRect(ctx, x + 14, y + 14, w - 28, h - 28, 12);
  ctx.strokeStyle = 'rgba(138,90,51,0.55)'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.restore();

  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#5c3a16';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText('THE SWIMMING ARCHIPELAGO', x + w / 2, y + 48);
  ctx.font = 'bold 16.5px Georgia, serif';
  ctx.fillStyle = '#7a5a30';
  ctx.fillText('Steer the turtle toward a dock and it draws alongside \u2014 its islanders pay double for their specialty', x + w / 2, y + 80);

  // Chart sea.
  const chart = { x: x + 36, y: y + 104, w: w - 72, h: h - 196 };
  const sea = ctx.createLinearGradient(chart.x, chart.y, chart.x, chart.y + chart.h);
  sea.addColorStop(0, '#8fd8d2'); sea.addColorStop(1, '#4fb3c4');
  roundedRect(ctx, chart.x, chart.y, chart.w, chart.h, 12);
  ctx.fillStyle = sea; ctx.fill();
  ctx.strokeStyle = 'rgba(90,58,30,0.5)'; ctx.lineWidth = 2.4; ctx.stroke();
  const px = (mx) => chart.x + (mx / 1120) * chart.w;
  const py = (my) => chart.y + (my / 640) * chart.h;

  // Dashed route looping the docks in compass order.
  const ordered = [...ISLAND_DOCKS].sort((a, b) => a.heading - b.heading);
  ctx.strokeStyle = '#a82e1c'; ctx.lineWidth = 4;
  ctx.setLineDash([14, 11]); ctx.lineDashOffset = -phase * 34;
  ctx.beginPath();
  ordered.forEach((d, i) => {
    if (i === 0) ctx.moveTo(px(d.mapX), py(d.mapY));
    else ctx.quadraticCurveTo(px(560), py(330), px(d.mapX), py(d.mapY));
  });
  ctx.quadraticCurveTo(px(560), py(330), px(ordered[0].mapX), py(ordered[0].mapY));
  ctx.stroke(); ctx.setLineDash([]);

  // Islands with name + price hint plaques.
  for (const d of ISLAND_DOCKS) {
    const ix = px(d.mapX), iy = py(d.mapY);
    const active = d.heading === state.market.heading;
    if (active) {
      ctx.beginPath(); ctx.ellipse(ix, iy, 66, 40, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,217,59,0.55)'; ctx.fill();
      ctx.strokeStyle = '#d8432b'; ctx.lineWidth = 3.4; ctx.stroke();
    }
    ctx.beginPath(); ctx.ellipse(ix, iy + 6, 52, 24, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#eed9a0'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(ix, iy, 40, 19, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#57b96a'; ctx.fill();
    ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(ix - 8, iy - 4);
    ctx.quadraticCurveTo(ix - 2, iy - 22, ix + 8, iy - 30); ctx.stroke();
    ctx.strokeStyle = '#2f9e57'; ctx.lineWidth = 4.4;
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI * 0.95 + i * 0.48;
      ctx.beginPath(); ctx.moveTo(ix + 8, iy - 30);
      ctx.quadraticCurveTo(ix + 8 + Math.cos(a) * 20, iy - 30 + Math.sin(a) * 14 - 6,
        ix + 8 + Math.cos(a) * 30, iy - 30 + Math.sin(a) * 18 + 8);
      ctx.stroke();
    }
    drawGoodIcon(ctx, goodById(d.specialty), ix + 26, iy - 8, 13);
    plaque(ctx, ix - 78, iy + 28, 156, 30, active ? '#a82e1c' : '#5c3a16');
    ctx.fillStyle = '#fff6e0';
    ctx.font = 'bold 14.5px Georgia, serif';
    ctx.fillText(`${d.name} \u00B7 ${HEADING_NAMES[d.heading]}`, ix, iy + 40);
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(d.hint, ix, iy + 53);
  }

  // The turtle at the chart's heart, heading wedge showing her swim.
  const tx = px(560), ty = py(330);
  const ang = (state.market.heading * Math.PI) / 4 - Math.PI / 2;
  ctx.save();
  ctx.translate(tx, ty); ctx.rotate(ang);
  ctx.beginPath(); ctx.moveTo(118, 0); ctx.lineTo(30, -34); ctx.lineTo(30, 34); ctx.closePath();
  ctx.fillStyle = 'rgba(216,67,43,0.4)'; ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.ellipse(tx, ty, 86, 54, SHELL.tilt, 0, Math.PI * 2);
  ctx.fillStyle = '#45a873'; ctx.fill();
  ctx.strokeStyle = '#2e7d54'; ctx.lineWidth = 5; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(tx, ty, 70, 42, SHELL.tilt, 0, Math.PI * 2);
  ctx.fillStyle = '#f4e2b0'; ctx.fill();
  for (const d of DISTRICTS) {
    ctx.beginPath();
    ctx.arc(tx + (d.x - SHELL.cx) * 0.16, ty + (d.y - SHELL.cy) * 0.16, 9, 0, Math.PI * 2);
    ctx.fillStyle = d.roof; ctx.fill();
    ctx.strokeStyle = '#fff6e0'; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(tx + 82, ty - 44, 22, 0, Math.PI * 2);
  ctx.fillStyle = '#7cc79a'; ctx.fill();
  ctx.beginPath(); ctx.arc(tx + 88, ty - 50, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#20301f'; ctx.fill();
  // Plaque sized from the measured text so "NORTH-EAST" never overflows it.
  ctx.font = 'bold 16px Georgia, serif';
  const youText = `YOU \u00B7 swimming ${HEADING_WORDS[state.market.heading]}`;
  const youW = Math.max(240, ctx.measureText(youText).width + 40);
  plaque(ctx, tx - youW / 2, ty + 64, youW, 32, '#14486e');
  ctx.fillStyle = '#fff6e0';
  ctx.fillText(youText, tx, ty + 81);

  // Compass rose + legend.
  const rx = chart.x + chart.w - 64, ry = chart.y + 64;
  ctx.save(); ctx.translate(rx, ry);
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(7, -10); ctx.lineTo(0, i % 2 ? -30 : -44); ctx.lineTo(-7, -10);
    ctx.closePath(); ctx.fillStyle = i === 0 ? '#d8432b' : '#8a5a33'; ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#5c3a16';
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText('N', rx, ry - 58);
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillStyle = '#5c3a16';
  ctx.fillText('Dashed red: trade route \u00B7 Gold ring: dock alongside now \u00B7 Dots: the 5 districts \u00B7 M / Esc closes', x + w / 2, y + h - 34);
}

// ---- overview HUD: slim strips so the turtle owns the frame ----------------------
function drawOverviewPriceBoard() {
  const x = 1048, y = 86, w = 222, h = 254;
  panel(x, y, w, h, `PRICE BOARD \u00B7 ${HEADING_NAMES[state.market.heading]} WATERS`, '#7a2d16');
  let ry = y + 52;
  for (const { good, price, trend } of boardGoods(state.market.heading, minute()).slice(0, 6)) {
    drawGoodIcon(ctx, good, x + 20, ry, 11);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#2c2118';
    ctx.font = 'bold 13px Georgia, serif';
    const priceText = `${price}g`;
    const priceRight = x + w - 52;
    const nameMax = priceRight - ctx.measureText(priceText).width - 10 - (x + 36);
    let name = good.name;
    while (name.length > 4 && ctx.measureText(`${name}\u2026`).width > nameMax) name = name.slice(0, -1);
    if (name !== good.name) name = `${name.trimEnd()}\u2026`;
    ctx.fillText(name, x + 36, ry);
    ctx.textAlign = 'right';
    ctx.font = 'bold 14.5px Georgia, serif';
    ctx.fillText(priceText, priceRight, ry);
    ctx.fillStyle = trend.direction === 'up' ? '#2f8a44' : trend.direction === 'down' ? '#d8432b' : '#8a7a5c';
    ctx.font = 'bold 13px Georgia, serif';
    const arrow = trend.direction === 'up' ? '\u25B2' : trend.direction === 'down' ? '\u25BC' : '\u25CF';
    ctx.fillText(`${arrow}${Math.abs(trend.pct)}%`, x + w - 8, ry);
    ry += 31;
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7a6a4c';
  ctx.font = 'italic 12.5px Georgia, serif';
  ctx.fillText('turn her, move the market', x + w / 2, y + h - 15);
}

function drawOverviewHud() {
  drawTitlePlaque();
  drawCompass();
  // Dock countdown plaque, top-right in open sea.
  const m = state.market;
  const dock = m.dockSecondsLeft > 0 ? dockForHeading(m.heading) : null;
  plaque(ctx, 898, 10, 370, 64, '#a82e1c');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 21px Georgia, serif';
  if (dock) {
    const mins = Math.floor(m.dockSecondsLeft / 60);
    const secs = String(Math.floor(m.dockSecondsLeft % 60)).padStart(2, '0');
    ctx.fillText(`${dock.name} drifts in ${mins}:${secs}`, 1083, 32);
  } else {
    ctx.fillText('OPEN SEA \u2014 NO DOCK ALONGSIDE', 1083, 32);
  }
  ctx.fillStyle = '#fff6e0';
  ctx.font = 'bold 13.5px Georgia, serif';
  ctx.fillText('ring the Harbor Bell \u00B7 steer her \u00B7 prices move', 1083, 58);
  drawOverviewPriceBoard();

  // Bottom strip, leaving the bottom-left sea open for the wake.
  const x = 322, y = 634, w = 946, h = 74;
  panel(x, y, w, h, null);
  ctx.beginPath(); ctx.arc(x + 34, y + 32, 17, 0, Math.PI * 2);
  ctx.fillStyle = '#f4c542'; ctx.fill();
  ctx.strokeStyle = '#b07a10'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#8a5a10';
  ctx.font = 'bold 19px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('g', x + 34, y + 33);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#2c2118';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText(`${state.gold.toLocaleString('en-US')}g`, x + 60, y + 24);
  ctx.font = 'bold 12.5px Georgia, serif';
  ctx.fillStyle = '#7a6a4c';
  ctx.fillText(`goal ${GOLD_GOAL.toLocaleString('en-US')}g \u00B7 DAY ${m.day} \u00B7 ${state.questsDone} quests`, x + 60, y + 50);
  // Cargo icons.
  const owned = GOODS.filter((g) => (state.inventory[g.id] ?? 0) > 0).slice(0, 7);
  ctx.fillStyle = '#7a4a21';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('CARGO', x + 268, y + h / 2);
  owned.forEach((good, i) => {
    const sx = x + 298 + i * 46;
    roundedRect(ctx, sx, y + 10, 42, 54, 8);
    ctx.fillStyle = '#f7ead0'; ctx.fill();
    ctx.strokeStyle = '#c9a55e'; ctx.lineWidth = 2; ctx.stroke();
    drawGoodIcon(ctx, good, sx + 21, y + 29, 12);
    ctx.fillStyle = '#2c2118';
    ctx.font = 'bold 13.5px Georgia, serif';
    ctx.fillText(`x${state.inventory[good.id]}`, sx + 21, y + 52);
  });
  // First harbor quest, summarised.
  const qx = x + 636;
  ctx.strokeStyle = 'rgba(138,90,51,0.4)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(qx - 14, y + 10); ctx.lineTo(qx - 14, y + h - 10); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#14486e';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText(`\u2693 QUESTS \u00B7 ${m.quests.filter((q) => !q.done).length} open`, qx, y + 16);
  const open = m.quests.find((q) => !q.done);
  if (open) {
    const status = questStatus(open, m, state.inventory);
    ctx.fillStyle = '#2c2118';
    ctx.font = 'bold 13px Georgia, serif';
    wrapText(open.text, qx, y + 36, 292, 15, 2);
    ctx.fillStyle = status === 'ready' ? '#2f8a44' : status === 'scarce' ? '#d8432b' : '#8a5a10';
    ctx.textAlign = 'right';
    ctx.fillText(`${status === 'ready' ? '\u2713 deliver now!' : `cargo ${state.inventory[open.want] ?? 0}/${open.qty}`} \u00B7 +${open.reward}g`, x + w - 14, y + 16);
    ctx.textAlign = 'left';
  }
  if (!shotMode) {
    ctx.fillStyle = 'rgba(20,50,60,0.72)';
    roundedRect(ctx, 12, 676, 296, 30, 15); ctx.fill();
    ctx.fillStyle = '#fff6e0';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('V close view \u00B7 click compass to steer \u00B7 M map', 160, 692);
  }
}

// ---- frame ----------------------------------------------------------------------------
function draw(phase) {
  state.clickZones = [];
  const m = state.market;
  if (state.overview) {
    drawWorld(ctx, {
      overview: true,
      phase,
      heading: m.heading,
      minute: minute(),
      player: state.player,
      dock: m.dockSecondsLeft > 0 ? dockForHeading(m.heading) : null,
      dockSecondsLeft: m.dockSecondsLeft,
    });
    drawOverviewHud();
    drawBannerAndToast(phase, 88);
    drawTradePanel();
    drawMapOverlay(phase);
    return;
  }
  const dock = m.dockSecondsLeft > 0 ? dockForHeading(m.heading) : null;
  const target = questTargetMerchant();
  drawWorld(ctx, {
    phase,
    heading: m.heading,
    minute: minute(),
    player: state.player,
    boatMode: state.mode === 'boat',
    bellGlow: shotName === 'steer' || (!shotMode && nearBell()),
    bigArrows: shotName === 'steer',
    dock: shotName === 'map' || shotName === 'trade' ? null : dock,
    dockSecondsLeft: m.dockSecondsLeft,
    bubbleMerchantIds: shotName === 'trade' ? []
      : ['saffron-oma', 'tuna-tomas', 'silk-sari', 'lantern-lin'],
    questTarget: shotName === 'cover' || !shotMode ? target : null,
    nearMerchantId: !shotMode && state.mode === 'foot' ? nearestMerchant()?.id ?? null : null,
  });
  drawTitlePlaque();
  drawQuestPanel();
  drawCompass();
  drawPriceBoard();
  drawMinimap();
  drawGoldPanel();
  drawCargoBar();
  drawBannerAndToast(phase);
  drawTradePanel();
  drawMapOverlay(phase);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw(shotMode ? 1.2 : state.elapsed);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
