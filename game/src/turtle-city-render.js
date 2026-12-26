// Painting the shell-city: turquoise sea, one enormous cheerful turtle
// swimming diagonally across the frame, and a dense bright market town
// standing on her shell. Everything is drawn with canvas shapes — no
// images — and every scatter (waves, crowd, rooftops) comes from a fixed
// seed so the cover shot is identical on every load.

import {
  SHELL, TURTLE_HEAD, HARBOR_BELL, LIGHTHOUSE, WINDMILL,
  DISTRICTS, MERCHANTS, PIERS, ISLAND_DOCKS, goodById, seededRandom,
} from './turtleback-world-data.js';
import { priceOf, priceTrend } from './market-economy-steering.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

const SKIN = '#45a873';
const SKIN_DARK = '#2e7d54';
const SKIN_LIGHT = '#7cc79a';
const SAND = '#f4e2b0';
const WOOD = '#8a5a33';
const WOOD_DARK = '#68401f';
const CREAM = '#fff6e0';
const INK = '#2c2118';

export function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function plaque(ctx, x, y, w, h, fill = '#7a4a21') {
  ctx.save();
  ctx.shadowColor = 'rgba(40,20,0,0.35)';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 3;
  roundedRect(ctx, x, y, w, h, 8);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(255,240,200,0.55)';
  ctx.lineWidth = 2;
  roundedRect(ctx, x + 3, y + 3, w - 6, h - 6, 6);
  ctx.stroke();
  ctx.fillStyle = '#3d2410';
  for (const [nx, ny] of [[x + 8, y + 8], [x + w - 8, y + 8], [x + 8, y + h - 8], [x + w - 8, y + h - 8]]) {
    ctx.beginPath(); ctx.arc(nx, ny, 2.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function ellipse(ctx, x, y, rx, ry, rot, fill) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function shadow(ctx, x, y, rx, ry = rx * 0.32) {
  ellipse(ctx, x, y, rx, ry, 0, 'rgba(60,40,10,0.22)');
}

// ---- seeded scatter, built once -------------------------------------------
const rng = seededRandom(987654);
const WAVES = Array.from({ length: 130 }, () => ({
  x: rng() * VIEW_W, y: rng() * VIEW_H, r: 8 + rng() * 20, a: rng() * Math.PI,
}));
const SPARKLES = Array.from({ length: 70 }, () => ({ x: rng() * VIEW_W, y: rng() * VIEW_H, s: 2 + rng() * 3 }));
const CROWD = [];
for (const d of DISTRICTS) {
  for (let i = 0; i < 7; i++) {
    CROWD.push({
      x: d.x + (rng() - 0.5) * 190, y: d.y + 26 + (rng() - 0.5) * 110,
      coat: ['#e84a7f', '#37a6d9', '#f4c542', '#7cc24a', '#b06fc9', '#f2762e', '#4ecdc4'][Math.floor(rng() * 7)],
      hat: ['#fff6e0', '#d8432b', '#2b3a8f', '#3d9b4f'][Math.floor(rng() * 4)],
      phase: rng() * Math.PI * 2, scale: 0.8 + rng() * 0.25,
    });
  }
}
const HOUSES = [];
for (const d of DISTRICTS) {
  const spots = [[-88, -52], [-30, -66], [34, -60], [88, -44], [-96, 6], [96, 10], [-58, 58], [62, 62]];
  for (const [dx, dy] of spots) {
    HOUSES.push({ x: d.x + dx, y: d.y + dy, w: 40 + rng() * 16, h: 30 + rng() * 12, district: d, flip: rng() > 0.5 });
  }
}
const TREES = Array.from({ length: 26 }, () => {
  const a = rng() * Math.PI * 2, rr = 0.55 + rng() * 0.4;
  return {
    x: SHELL.cx + Math.cos(a) * SHELL.rx * rr * Math.cos(SHELL.tilt) - Math.sin(a) * SHELL.ry * rr * Math.sin(SHELL.tilt),
    y: SHELL.cy + Math.cos(a) * SHELL.rx * rr * Math.sin(SHELL.tilt) + Math.sin(a) * SHELL.ry * rr * Math.cos(SHELL.tilt),
    s: 0.8 + rng() * 0.5, palm: rng() > 0.55,
  };
});

// ---- sea -------------------------------------------------------------------
function drawSea(ctx, phase, heading, bigArrows) {
  const grad = ctx.createLinearGradient(0, 0, VIEW_W, VIEW_H);
  grad.addColorStop(0, '#2ec4c6');
  grad.addColorStop(0.55, '#17a8b8');
  grad.addColorStop(1, '#0d84a6');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.lineWidth = 2.4;
  for (const w of WAVES) {
    ctx.strokeStyle = 'rgba(255,255,255,0.20)';
    ctx.beginPath();
    ctx.arc(w.x, w.y + Math.sin(phase * 1.4 + w.a) * 2, w.r, w.a, w.a + 1.9);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (const s of SPARKLES) {
    const tw = 0.5 + 0.5 * Math.sin(phase * 2.4 + s.x);
    ctx.globalAlpha = 0.25 + tw * 0.45;
    ctx.fillRect(s.x - s.s, s.y, s.s * 2, 2);
    ctx.fillRect(s.x - 1, s.y - s.s, 2, s.s * 2);
  }
  ctx.globalAlpha = 1;

  // Current chevrons streaming past the shell in the swim direction.
  const ang = (heading * Math.PI) / 4 - Math.PI / 2;
  const dx = Math.cos(ang), dy = Math.sin(ang);
  ctx.strokeStyle = bigArrows ? 'rgba(255,246,200,0.95)' : 'rgba(255,255,255,0.4)';
  ctx.lineCap = 'round';
  const spots = bigArrows
    ? [[180, 150], [330, 96], [700, 84], [1080, 560], [180, 640], [520, 676], [1150, 250], [90, 300]]
    : [[150, 170], [420, 70], [760, 66], [1120, 600], [240, 664], [90, 330]];
  for (const [x, y] of spots) {
    const len = bigArrows ? 54 : 30;
    const drift = ((phase * 46) % 60) - 30;
    const cx = x + dx * drift, cy = y + dy * drift;
    ctx.lineWidth = bigArrows ? 9 : 5;
    ctx.beginPath();
    ctx.moveTo(cx - dx * len * 0.4 - dy * len * 0.42, cy - dy * len * 0.4 + dx * len * 0.42);
    ctx.lineTo(cx + dx * len * 0.6, cy + dy * len * 0.6);
    ctx.lineTo(cx - dx * len * 0.4 + dy * len * 0.42, cy - dy * len * 0.4 - dx * len * 0.42);
    ctx.stroke();
  }
}

// Wake: bold foam ribbons trailing astern (bottom-left) so "swimming"
// reads at thumbnail size, plus a bright foam collar around the shell.
function drawWake(ctx, phase) {
  ctx.lineCap = 'round';
  // V-wake fanning out behind the shell.
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(215, 545);
  ctx.quadraticCurveTo(120, 620, 18, 700);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(330, 625);
  ctx.quadraticCurveTo(300, 685, 215, 718);
  ctx.stroke();
  for (let i = 0; i < 5; i++) {
    ctx.strokeStyle = `rgba(255,255,255,${0.88 - i * 0.14})`;
    ctx.lineWidth = 21 - i * 2.8;
    ctx.beginPath();
    const off = i * 26;
    ctx.moveTo(300 - off * 0.4, 560 + off * 0.55);
    ctx.quadraticCurveTo(180 - off * 0.5, 640 + off * 0.3 + Math.sin(phase * 2 + i) * 5, 24, 708);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(520 + off * 0.5, 640 + off * 0.3);
    ctx.quadraticCurveTo(360, 702, 140 + off, 718);
    ctx.stroke();
  }
  // Foam blobs churned up along the wake trails.
  const foamSpots = [
    [250, 575, 26], [185, 622, 32], [110, 668, 38], [55, 700, 30],
    [430, 660, 28], [330, 692, 34], [245, 710, 30], [150, 560, 22],
  ];
  for (const [x, y, r] of foamSpots) {
    ellipse(ctx, x, y + Math.sin(phase * 2.4 + x) * 2.5, r, r * 0.42, -0.5, 'rgba(255,255,255,0.65)');
    ellipse(ctx, x - r * 0.3, y - 4, r * 0.55, r * 0.26, -0.5, 'rgba(255,255,255,0.8)');
  }
  // Bow foam where the neck pushes through the sea.
  for (const [x, y, r] of [[905, 262, 30], [948, 292, 24], [868, 300, 20]]) {
    ellipse(ctx, x, y + Math.sin(phase * 2.6 + x) * 2, r, r * 0.4, 0.4, 'rgba(255,255,255,0.55)');
  }
  // Foam collar where shell meets sea.
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2;
    const wob = 1.015 + 0.012 * Math.sin(phase * 2.2 + i * 1.7);
    const lx = Math.cos(a) * SHELL.rx * wob, ly = Math.sin(a) * SHELL.ry * wob;
    const x = SHELL.cx + lx * Math.cos(SHELL.tilt) - ly * Math.sin(SHELL.tilt);
    const y = SHELL.cy + lx * Math.sin(SHELL.tilt) + ly * Math.cos(SHELL.tilt);
    ellipse(ctx, x, y, 19 + (i % 3) * 7, 9 + (i % 2) * 3.5, SHELL.tilt + a, 'rgba(255,255,255,0.8)');
  }
}

// ---- the turtle --------------------------------------------------------------
function drawFlipper(ctx, x, y, len, wid, rot, phase) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot + Math.sin(phase * 1.8 + x) * 0.05);
  // Churned foam halo + soft shadow so the flipper pops against the sea.
  ellipse(ctx, len * 0.42, 9, len * 0.6, wid * 1.3, 0, 'rgba(8,80,90,0.28)');
  ellipse(ctx, len * 0.42, 0, len * 0.62, wid * 1.42, 0, 'rgba(255,255,255,0.55)');
  ellipse(ctx, len * 0.42, 0, len * 0.55, wid, 0, SKIN);
  ellipse(ctx, len * 0.42, -wid * 0.25, len * 0.42, wid * 0.62, 0, SKIN_LIGHT);
  ctx.fillStyle = 'rgba(46,125,84,0.55)';
  for (const [sx, sy, sr] of [[0.25, 0.1, 10], [0.5, -0.25, 8], [0.68, 0.22, 7], [0.42, 0.45, 6]]) {
    ctx.beginPath(); ctx.arc(len * sx, wid * sy, sr, 0, Math.PI * 2); ctx.fill();
  }
  // Foam kicked up at the tip and trailing edge.
  for (const [sx, sy, sr] of [[0.92, 0.35, 15], [0.82, -0.55, 12], [0.6, 0.95, 13], [0.35, 1.05, 10]]) {
    ellipse(ctx, len * sx, wid * sy, sr, sr * 0.5, 0.3, 'rgba(255,255,255,0.8)');
  }
  ctx.restore();
}

function drawTurtleBody(ctx, phase) {
  // Flippers first, big and reaching well into open sea (clear of the HUD
  // panels) so the turtle reads as swimming at thumbnail size.
  drawFlipper(ctx, 775, 225, 205, 58, -2.3, phase);   // front, upper-left of neck
  drawFlipper(ctx, 895, 365, 190, 60, 0.92, phase);   // front, right below head
  drawFlipper(ctx, 215, 525, 195, 56, 2.85, phase);   // rear, left side
  drawFlipper(ctx, 455, 630, 155, 48, 1.8, phase);    // rear, bottom
  // Little tail astern.
  ctx.save();
  ctx.translate(150, 540); ctx.rotate(2.5);
  ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(64, 0); ctx.lineTo(0, 16); ctx.closePath();
  ctx.fillStyle = SKIN; ctx.fill();
  ctx.restore();

  // Neck sweeping up to the head.
  ctx.strokeStyle = SKIN;
  ctx.lineCap = 'round';
  ctx.lineWidth = 92;
  ctx.beginPath();
  ctx.moveTo(812, 268);
  ctx.quadraticCurveTo(900, 216, TURTLE_HEAD.x - 34, TURTLE_HEAD.y + 30);
  ctx.stroke();
  ctx.strokeStyle = SKIN_LIGHT;
  ctx.lineWidth = 40;
  ctx.beginPath();
  ctx.moveTo(826, 246);
  ctx.quadraticCurveTo(902, 198, TURTLE_HEAD.x - 36, TURTLE_HEAD.y + 12);
  ctx.stroke();

  // Shell rim: the city boundary, ringed with scute plates.
  ellipse(ctx, SHELL.cx, SHELL.cy + 10, SHELL.rx + 16, SHELL.ry + 16, SHELL.tilt, 'rgba(8,80,90,0.35)');
  ellipse(ctx, SHELL.cx, SHELL.cy, SHELL.rx + 14, SHELL.ry + 14, SHELL.tilt, SKIN_DARK);
  ellipse(ctx, SHELL.cx, SHELL.cy, SHELL.rx + 2, SHELL.ry + 2, SHELL.tilt, '#3c9668');
  ctx.save();
  ctx.translate(SHELL.cx, SHELL.cy);
  ctx.rotate(SHELL.tilt);
  ctx.strokeStyle = 'rgba(24,84,52,0.65)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (SHELL.rx - 16), Math.sin(a) * (SHELL.ry - 16));
    ctx.lineTo(Math.cos(a) * (SHELL.rx + 12), Math.sin(a) * (SHELL.ry + 12));
    ctx.stroke();
  }
  ctx.beginPath(); ctx.ellipse(0, 0, SHELL.rx - 16, SHELL.ry - 16, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  // Sandy city ground inside the rim.
  ellipse(ctx, SHELL.cx, SHELL.cy, SHELL.rx - 18, SHELL.ry - 18, SHELL.tilt, SAND);
}

function drawTurtleHead(ctx, phase) {
  const { x, y, r } = TURTLE_HEAD;
  const bob = Math.sin(phase * 1.6) * 4;
  shadow(ctx, x + 6, y + r + 26, r * 0.95, 16);
  ellipse(ctx, x, y + bob, r, r * 0.92, -0.15, SKIN);
  ellipse(ctx, x - 14, y - 18 + bob, r * 0.66, r * 0.5, -0.2, SKIN_LIGHT);
  // Muzzle + smile + nostrils: she is enjoying this.
  ellipse(ctx, x + 34, y + 26 + bob, 40, 28, 0.1, '#a8dcb8');
  ctx.strokeStyle = '#1e5c3a';
  ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(x + 30, y + 16 + bob, 26, 0.25, 2.2); ctx.stroke();
  ctx.fillStyle = '#1e5c3a';
  ctx.beginPath(); ctx.arc(x + 58, y + 8 + bob, 4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 66, y + 20 + bob, 4, 0, Math.PI * 2); ctx.fill();
  // Big friendly eye with a market-day glint.
  ellipse(ctx, x + 6, y - 22 + bob, 17, 20, 0, '#ffffff');
  ellipse(ctx, x + 10, y - 20 + bob, 9.5, 12, 0, '#20301f');
  ellipse(ctx, x + 13, y - 26 + bob, 3.6, 4.4, 0, '#ffffff');
  ctx.strokeStyle = '#1e5c3a'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(x + 4, y - 34 + bob, 18, Math.PI * 1.08, Math.PI * 1.72); ctx.stroke();
  // Rosy cheek and a festival headband with a tiny bell.
  ellipse(ctx, x - 26, y + 16 + bob, 15, 10, 0, 'rgba(255,130,130,0.65)');
  ctx.save();
  ctx.translate(x, y + bob); ctx.rotate(-0.32);
  ctx.fillStyle = '#d8432b';
  ctx.fillRect(-r * 0.92, -r * 0.62, r * 1.84, 17);
  ctx.fillStyle = '#f4c542';
  for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.arc(i * 19, -r * 0.62 + 8.5, 4, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  ellipse(ctx, x - 62, y - 6 + bob, 9, 11, 0, '#f4c542');
  ctx.fillStyle = '#b07a10';
  ctx.beginPath(); ctx.arc(x - 62, y + 1 + bob, 3, 0, Math.PI * 2); ctx.fill();
}

// ---- city pieces ---------------------------------------------------------------
function drawHouse(ctx, h) {
  const d = h.district;
  shadow(ctx, h.x, h.y + h.h * 0.62, h.w * 0.62);
  ctx.fillStyle = CREAM;
  ctx.fillRect(h.x - h.w / 2, h.y - h.h / 2, h.w, h.h);
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  ctx.fillRect(h.x, h.y - h.h / 2, h.w / 2, h.h);
  // Pitched roof in the district colour.
  ctx.beginPath();
  ctx.moveTo(h.x - h.w / 2 - 6, h.y - h.h / 2);
  ctx.lineTo(h.x, h.y - h.h / 2 - h.h * 0.72);
  ctx.lineTo(h.x + h.w / 2 + 6, h.y - h.h / 2);
  ctx.closePath();
  ctx.fillStyle = d.roof; ctx.fill();
  ctx.beginPath();
  ctx.moveTo(h.x, h.y - h.h / 2 - h.h * 0.72);
  ctx.lineTo(h.x + h.w / 2 + 6, h.y - h.h / 2);
  ctx.lineTo(h.x, h.y - h.h / 2);
  ctx.closePath();
  ctx.fillStyle = d.roofDark; ctx.fill();
  ctx.fillStyle = '#5a3a1e';
  ctx.fillRect(h.x - 6, h.y + h.h / 2 - 17, 12, 17);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(h.x - h.w / 2 + 6, h.y - 4, 9, 9);
  ctx.fillRect(h.x + h.w / 2 - 15, h.y - 4, 9, 9);
  ctx.strokeStyle = 'rgba(90,58,30,0.7)'; ctx.lineWidth = 1.6;
  ctx.strokeRect(h.x - h.w / 2 + 6, h.y - 4, 9, 9);
  ctx.strokeRect(h.x + h.w / 2 - 15, h.y - 4, 9, 9);
}

export function drawGoodIcon(ctx, good, x, y, s = 11) {
  ctx.save();
  ctx.translate(x, y);
  const c = good.color;
  switch (good.shape) {
    case 'pod':
      ctx.rotate(0.7); ellipse(ctx, 0, 0, s * 0.42, s, 0, c);
      ctx.fillStyle = '#3d9b4f'; ctx.fillRect(-3, -s - 4, 6, 6); break;
    case 'thread':
      ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.moveTo(i * 5, -s);
        ctx.quadraticCurveTo(i * 5 + 5, 0, i * 5, s); ctx.stroke();
      } break;
    case 'dots':
      ctx.fillStyle = c;
      for (const [dx, dy] of [[-5, -4], [4, -6], [0, 2], [-6, 5], [6, 5]]) {
        ctx.beginPath(); ctx.arc(dx, dy, 3.6, 0, Math.PI * 2); ctx.fill();
      } break;
    case 'root':
      ellipse(ctx, 0, 2, s * 0.55, s * 0.85, 0.3, c);
      ctx.strokeStyle = '#3d9b4f'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, -s * 0.7); ctx.lineTo(-4, -s - 3);
      ctx.moveTo(0, -s * 0.7); ctx.lineTo(5, -s - 2); ctx.stroke(); break;
    case 'fish':
      ellipse(ctx, -2, 0, s, s * 0.5, 0, c);
      ctx.beginPath(); ctx.moveTo(s * 0.7, 0); ctx.lineTo(s * 1.35, -s * 0.55);
      ctx.lineTo(s * 1.35, s * 0.55); ctx.closePath(); ctx.fillStyle = c; ctx.fill();
      ellipse(ctx, -s * 0.55, -2, 2.2, 2.2, 0, '#fff'); break;
    case 'pearl':
      ellipse(ctx, 0, 1, s * 0.8, s * 0.8, 0, c);
      ellipse(ctx, -3, -3, 3.4, 2.6, -0.5, '#ffffff');
      ctx.strokeStyle = '#d9c9a8'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(0, 1, s * 0.8, 0, Math.PI * 2); ctx.stroke(); break;
    case 'cake':
      ctx.fillStyle = c; ctx.fillRect(-s * 0.8, -s * 0.55, s * 1.6, s * 1.1);
      ctx.strokeStyle = '#c9b896'; ctx.lineWidth = 2;
      ctx.strokeRect(-s * 0.8, -s * 0.55, s * 1.6, s * 1.1);
      ctx.beginPath(); ctx.moveTo(-s * 0.8, 0); ctx.lineTo(s * 0.8, 0); ctx.stroke(); break;
    case 'comb':
      ctx.fillStyle = c; ctx.fillRect(-s, -s * 0.7, s * 2, 6);
      for (let i = 0; i < 5; i++) ctx.fillRect(-s + i * (s * 0.45), -s * 0.7 + 6, 4, s * 0.9);
      break;
    case 'bolt':
      ctx.fillStyle = c; roundedRect(ctx, -s * 0.85, -s * 0.6, s * 1.7, s * 1.2, 4); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-s * 0.85, -2); ctx.lineTo(s * 0.85, -2);
      ctx.moveTo(-s * 0.85, 4); ctx.lineTo(s * 0.85, 4); ctx.stroke(); break;
    case 'pot':
      ctx.beginPath(); ctx.moveTo(-s * 0.75, -s * 0.4); ctx.lineTo(s * 0.75, -s * 0.4);
      ctx.lineTo(s * 0.55, s * 0.8); ctx.lineTo(-s * 0.55, s * 0.8); ctx.closePath();
      ctx.fillStyle = c; ctx.fill();
      ellipse(ctx, 0, -s * 0.4, s * 0.75, 4, 0, '#4a5fc9'); break;
    case 'ribbon':
      ctx.strokeStyle = c; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-s, s * 0.7);
      ctx.bezierCurveTo(-s * 0.3, -s, s * 0.3, s, s, -s * 0.7); ctx.stroke(); break;
    case 'fruit':
      ellipse(ctx, 0, 2, s * 0.78, s * 0.92, 0.25, c);
      ellipse(ctx, -3, -2, 3.4, 5, 0.3, 'rgba(255,255,255,0.5)');
      ctx.fillStyle = '#3d9b4f';
      ctx.beginPath(); ctx.ellipse(4, -s * 0.85, 6, 3, 0.5, 0, Math.PI * 2); ctx.fill(); break;
    case 'spiky':
      ctx.fillStyle = c;
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2, r = i % 2 ? s * 0.72 : s * 1.02;
        ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r + 1);
      }
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5c7a3a'; ctx.fillRect(-2.5, -s - 5, 5, 7); break;
    case 'nut':
      ellipse(ctx, -5, 2, s * 0.62, s * 0.72, 0, c);
      ellipse(ctx, 6, 3, s * 0.58, s * 0.68, 0, '#8a6238');
      ctx.fillStyle = '#3d2410';
      ctx.beginPath(); ctx.arc(-6, -2, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(-2, -3, 1.8, 0, Math.PI * 2); ctx.fill(); break;
    case 'banana':
      ctx.strokeStyle = c; ctx.lineWidth = 6; ctx.lineCap = 'round';
      for (const off of [-5, 1, 7]) {
        ctx.beginPath(); ctx.moveTo(off - 4, -s * 0.8);
        ctx.quadraticCurveTo(off + 6, 0, off - 2, s * 0.85); ctx.stroke();
      } break;
    case 'lantern':
      ellipse(ctx, 0, 1, s * 0.8, s * 0.95, 0, c);
      ctx.strokeStyle = 'rgba(160,90,0,0.55)'; ctx.lineWidth = 1.8;
      for (const fx of [-0.45, 0, 0.45]) {
        ctx.beginPath(); ctx.ellipse(fx * s, 1, s * 0.3, s * 0.95, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = '#d8432b'; ctx.fillRect(-5, -s - 3, 10, 5); ctx.fillRect(-5, s - 1, 10, 5);
      break;
    case 'brick':
      ctx.fillStyle = c; roundedRect(ctx, -s * 0.9, -s * 0.6, s * 1.8, s * 1.2, 3); ctx.fill();
      ctx.strokeStyle = 'rgba(255,246,224,0.8)'; ctx.lineWidth = 2;
      ctx.strokeRect(-s * 0.55, -s * 0.32, s * 1.1, s * 0.64); break;
    default:
      ellipse(ctx, 0, 0, s * 0.8, s * 0.8, 0, c);
  }
  ctx.restore();
}

export function drawCharacter(ctx, x, y, opts = {}) {
  const {
    coat = '#e84a7f', hat = '#fff6e0', scale = 1, walkPhase = 0,
    walking = false, player = false, dir = 1, skin = '#f2b98a',
  } = opts;
  const bob = walking ? Math.abs(Math.sin(walkPhase)) * 3 : Math.sin(walkPhase * 0.6) * 1.2;
  const s = scale;
  shadow(ctx, x, y + 20 * s, 15 * s);
  ctx.save();
  ctx.translate(x, y - bob);
  ctx.scale(dir * s, s);
  // Legs + shoes.
  const swing = walking ? Math.sin(walkPhase) * 8 : 0;
  ctx.strokeStyle = '#4a3a5c'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4, 8); ctx.lineTo(-4 + swing, 20); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(5, 8); ctx.lineTo(5 - swing, 20); ctx.stroke();
  ctx.fillStyle = '#3d2410';
  ellipse(ctx, -4 + swing + 2, 21, 5.5, 3, 0, '#3d2410');
  ellipse(ctx, 5 - swing + 2, 21, 5.5, 3, 0, '#3d2410');
  // Coat body.
  ctx.beginPath();
  ctx.moveTo(-11, 10); ctx.quadraticCurveTo(-13, -12, -6, -16);
  ctx.lineTo(7, -16); ctx.quadraticCurveTo(13, -12, 11, 10);
  ctx.closePath(); ctx.fillStyle = coat; ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-2, -16, 4, 24);
  // Arms.
  ctx.strokeStyle = coat; ctx.lineWidth = 6;
  const armSwing = walking ? Math.sin(walkPhase) * 6 : 2;
  ctx.beginPath(); ctx.moveTo(-9, -11); ctx.lineTo(-14, 2 + armSwing * 0.5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(10, -11); ctx.lineTo(15, 2 - armSwing * 0.5); ctx.stroke();
  ellipse(ctx, -14, 3 + armSwing * 0.5, 3.6, 3.6, 0, skin);
  ellipse(ctx, 15, 3 - armSwing * 0.5, 3.6, 3.6, 0, skin);
  if (player) {
    // Trader's satchel with a gold clasp.
    ctx.fillStyle = '#8a5a33';
    roundedRect(ctx, -17, -2, 13, 12, 3); ctx.fill();
    ctx.fillStyle = '#f4c542'; ctx.fillRect(-12, 2, 4, 4);
    ctx.strokeStyle = '#68401f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-12, -2); ctx.lineTo(6, -15); ctx.stroke();
  }
  // Head, hair, hat.
  ellipse(ctx, 0, -25, 10.5, 11, 0, skin);
  ctx.fillStyle = '#3a2a1c';
  ctx.beginPath(); ctx.arc(0, -28, 10.5, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
  ellipse(ctx, 4, -25, 1.7, 2.2, 0, INK);
  ctx.strokeStyle = '#a85f3a'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(3, -20, 4, 0.3, 1.9); ctx.stroke();
  ellipse(ctx, -4, -20, 3.4, 2.4, 0, 'rgba(255,130,130,0.6)');
  ctx.fillStyle = hat;
  ellipse(ctx, 0, -33, 15, 4.6, 0, hat);
  ctx.beginPath(); ctx.arc(0, -33, 9, Math.PI, 0); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(-9, -36, 18, 3.4);
  ctx.restore();
}

function drawStall(ctx, m, district) {
  const x = m.x, y = m.y;
  shadow(ctx, x, y + 30, 44, 13);
  // Counter with the merchant's goods piled on top.
  ctx.fillStyle = WOOD;
  ctx.fillRect(x - 38, y + 6, 76, 24);
  ctx.fillStyle = WOOD_DARK;
  ctx.fillRect(x - 38, y + 6, 76, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  for (let i = 0; i < 4; i++) ctx.fillRect(x - 30 + i * 19, y + 14, 3, 14);
  m.stock.forEach((id, i) => {
    drawGoodIcon(ctx, goodById(id), x - 24 + i * 24, y - 2, 10);
    drawGoodIcon(ctx, goodById(id), x - 18 + i * 24, y + 4, 8);
  });
  // Striped awning on two poles.
  ctx.strokeStyle = WOOD_DARK; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 40, y + 28); ctx.lineTo(x - 40, y - 34); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 40, y + 28); ctx.lineTo(x + 40, y - 34); ctx.stroke();
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? CREAM : district.awning;
    ctx.beginPath();
    ctx.moveTo(x - 46 + i * 15.4, y - 30);
    ctx.lineTo(x - 30.6 + i * 15.4, y - 30);
    ctx.lineTo(x - 24 + i * 15.4, y - 52);
    ctx.lineTo(x - 39 + i * 15.4, y - 52);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = district.roofDark;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath(); ctx.arc(x - 38 + i * 15.4, y - 29, 7.4, 0, Math.PI); ctx.fillStyle = i % 2 ? CREAM : district.awning; ctx.fill();
  }
  // Crates and a barrel beside the stall.
  ctx.fillStyle = '#a8763f'; ctx.fillRect(x + 42, y + 12, 20, 18);
  ctx.strokeStyle = WOOD_DARK; ctx.lineWidth = 2; ctx.strokeRect(x + 42, y + 12, 20, 18);
  ctx.beginPath(); ctx.moveTo(x + 42, y + 12); ctx.lineTo(x + 62, y + 30);
  ctx.moveTo(x + 62, y + 12); ctx.lineTo(x + 42, y + 30); ctx.stroke();
  ellipse(ctx, x - 50, y + 20, 10, 12, 0, '#96683a');
  ctx.strokeStyle = WOOD_DARK;
  ctx.beginPath(); ctx.ellipse(x - 50, y + 15, 10, 4, 0, 0, Math.PI); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(x - 50, y + 25, 10, 4, 0, 0, Math.PI); ctx.stroke();
}

function drawTree(ctx, t) {
  shadow(ctx, t.x, t.y + 16 * t.s, 20 * t.s);
  ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 6 * t.s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(t.x, t.y + 16 * t.s);
  ctx.quadraticCurveTo(t.x + 4 * t.s, t.y, t.x + (t.palm ? 10 : 0) * t.s, t.y - 16 * t.s); ctx.stroke();
  if (t.palm) {
    ctx.strokeStyle = '#2f9e57'; ctx.lineWidth = 5 * t.s;
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI * 0.95 + i * 0.42;
      ctx.beginPath();
      ctx.moveTo(t.x + 10 * t.s, t.y - 16 * t.s);
      ctx.quadraticCurveTo(
        t.x + 10 * t.s + Math.cos(a) * 22 * t.s, t.y - 16 * t.s + Math.sin(a) * 16 * t.s - 8 * t.s,
        t.x + 10 * t.s + Math.cos(a) * 34 * t.s, t.y - 16 * t.s + Math.sin(a) * 22 * t.s + 8 * t.s);
      ctx.stroke();
    }
    ellipse(ctx, t.x + 6 * t.s, t.y - 12 * t.s, 5 * t.s, 5 * t.s, 0, '#6e4a26');
    ellipse(ctx, t.x + 15 * t.s, t.y - 11 * t.s, 5 * t.s, 5 * t.s, 0, '#8a6238');
  } else {
    ellipse(ctx, t.x, t.y - 26 * t.s, 24 * t.s, 20 * t.s, 0, '#3d9b4f');
    ellipse(ctx, t.x - 14 * t.s, t.y - 16 * t.s, 16 * t.s, 13 * t.s, 0, '#57b96a');
    ellipse(ctx, t.x + 15 * t.s, t.y - 18 * t.s, 15 * t.s, 12 * t.s, 0, '#2f8a44');
    ctx.fillStyle = '#ffb02e';
    for (const [dx, dy] of [[-10, -24], [8, -32], [16, -14], [-18, -12], [0, -16]]) {
      ctx.beginPath(); ctx.arc(t.x + dx * t.s, t.y + dy * t.s, 3.4 * t.s, 0, Math.PI * 2); ctx.fill();
    }
  }
}

// ---- landmarks ---------------------------------------------------------------
function drawLighthouse(ctx, phase) {
  const { x, y } = LIGHTHOUSE;
  shadow(ctx, x, y + 44, 34, 12);
  // Rotating beam, soft over the sea.
  const beam = phase * 0.55;
  ctx.save();
  ctx.translate(x, y - 62); ctx.rotate(beam);
  const g = ctx.createLinearGradient(0, 0, 240, 0);
  g.addColorStop(0, 'rgba(255,240,170,0.4)');
  g.addColorStop(1, 'rgba(255,240,170,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(240, -34); ctx.lineTo(240, 34); ctx.closePath(); ctx.fill();
  ctx.restore();
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? '#d8432b' : CREAM;
    const wTop = 17 - i * 1.6, wBot = 19 - i * 1.6, yy = y + 42 - i * 26;
    ctx.beginPath();
    ctx.moveTo(x - wBot, yy); ctx.lineTo(x + wBot, yy);
    ctx.lineTo(x + wTop, yy - 26); ctx.lineTo(x - wTop, yy - 26);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#2c2118'; ctx.fillRect(x - 13, y - 76, 26, 16);
  ellipse(ctx, x, y - 68, 8, 7, 0, '#ffe9a8');
  ctx.beginPath(); ctx.moveTo(x - 17, y - 76); ctx.lineTo(x, y - 94); ctx.lineTo(x + 17, y - 76);
  ctx.closePath(); ctx.fillStyle = '#d8432b'; ctx.fill();
  ctx.fillStyle = '#5a3a1e'; ctx.fillRect(x - 6, y + 24, 12, 18);
}

function drawWindmill(ctx, phase) {
  const { x, y } = WINDMILL;
  shadow(ctx, x, y + 46, 36, 12);
  ctx.beginPath();
  ctx.moveTo(x - 24, y + 46); ctx.lineTo(x + 24, y + 46);
  ctx.lineTo(x + 13, y - 34); ctx.lineTo(x - 13, y - 34);
  ctx.closePath(); ctx.fillStyle = '#f7ead0'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 18, y - 34); ctx.lineTo(x, y - 56); ctx.lineTo(x + 18, y - 34);
  ctx.closePath(); ctx.fillStyle = '#7b3fa0'; ctx.fill();
  ctx.fillStyle = '#5a3a1e'; ctx.fillRect(x - 7, y + 26, 14, 20);
  ctx.fillStyle = '#ffe9a8'; ctx.fillRect(x - 5, y - 6, 10, 11);
  ctx.save();
  ctx.translate(x, y - 30); ctx.rotate(phase * 0.8);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = CREAM;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(9, -12); ctx.lineTo(9, -52); ctx.lineTo(-3, -52);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = WOOD; ctx.lineWidth = 2.4; ctx.stroke();
  }
  ctx.restore();
  ellipse(ctx, x, y - 30, 7, 7, 0, WOOD_DARK);
}

function drawSpiceDome(ctx) {
  const x = 428, y = 196;
  shadow(ctx, x, y + 34, 62, 16);
  ctx.fillStyle = '#f7ead0'; ctx.fillRect(x - 52, y, 104, 34);
  ctx.fillStyle = '#d8432b';
  ctx.beginPath(); ctx.arc(x, y + 2, 54, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,170,0.75)'; ctx.lineWidth = 3;
  for (const fx of [-0.62, -0.3, 0, 0.3, 0.62]) {
    ctx.beginPath(); ctx.ellipse(x + fx * 54, y + 2, 16, 54, 0, Math.PI, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = '#f4c542';
  ctx.beginPath(); ctx.arc(x, y - 58, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(x - 2, y - 78, 4, 14);
  ctx.beginPath(); ctx.moveTo(x + 2, y - 78); ctx.lineTo(x + 26, y - 71); ctx.lineTo(x + 2, y - 64);
  ctx.closePath(); ctx.fillStyle = '#f2762e'; ctx.fill();
  ctx.fillStyle = '#5a3a1e';
  ctx.beginPath(); ctx.arc(x, y + 34, 13, Math.PI, 0); ctx.fill();
  ctx.fillRect(x - 13, y + 20, 26, 14);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(x - 42, y + 10, 12, 13); ctx.fillRect(x + 30, y + 10, 12, 13);
}

function drawBellTower(ctx, phase, glow) {
  const { x, y } = HARBOR_BELL;
  if (glow) {
    const pulse = 62 + Math.sin(phase * 4) * 8;
    ellipse(ctx, x, y + 34, pulse, pulse * 0.36, 0, 'rgba(244,197,66,0.4)');
    ctx.strokeStyle = '#f4c542'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(x, y + 34, pulse, pulse * 0.36, 0, 0, Math.PI * 2); ctx.stroke();
  }
  shadow(ctx, x, y + 52, 42, 14);
  ctx.fillStyle = '#f7ead0';
  ctx.beginPath();
  ctx.moveTo(x - 26, y + 52); ctx.lineTo(x + 26, y + 52);
  ctx.lineTo(x + 18, y - 44); ctx.lineTo(x - 18, y - 44);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e0a11c';
  ctx.fillRect(x - 26, y + 30, 52, 9);
  ctx.fillRect(x - 21, y - 12, 42, 8);
  // Belfry arch + the great steering bell, swinging with the swell.
  ctx.fillStyle = '#5a3a1e'; ctx.fillRect(x - 20, y - 66, 40, 24);
  const swing = Math.sin(phase * 1.7) * 0.16;
  ctx.save();
  ctx.translate(x, y - 64); ctx.rotate(swing);
  ctx.beginPath();
  ctx.moveTo(-6, 2); ctx.quadraticCurveTo(-15, 16, -16, 26);
  ctx.lineTo(16, 26); ctx.quadraticCurveTo(15, 16, 6, 2);
  ctx.closePath(); ctx.fillStyle = '#f4c542'; ctx.fill();
  ctx.fillStyle = '#b07a10'; ctx.fillRect(-17, 24, 34, 6);
  ellipse(ctx, 0, 34, 5, 5, 0, '#8a5a10');
  ctx.restore();
  ctx.beginPath(); ctx.moveTo(x - 26, y - 66); ctx.lineTo(x, y - 92); ctx.lineTo(x + 26, y - 66);
  ctx.closePath(); ctx.fillStyle = '#d8432b'; ctx.fill();
  ellipse(ctx, x, y - 94, 5, 5, 0, '#f4c542');
  ctx.fillStyle = '#5a3a1e'; ctx.fillRect(x - 8, y + 32, 16, 20);
  ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x + 14, y - 40); ctx.quadraticCurveTo(x + 20, y, x + 16, y + 30); ctx.stroke();
  // The name plaque is drawn in the final label layer (drawBellPlaque)
  // so stalls, crowd and the player can never cover it.
}

function drawBellPlaque(ctx) {
  const { x, y } = HARBOR_BELL;
  ctx.font = 'bold 13px Georgia, serif';
  const w = Math.max(150, ctx.measureText('HARBOR BELL · STEER').width + 36);
  plaque(ctx, x - w / 2, y + 56, w, 24, '#7d5608');
  ctx.fillStyle = CREAM;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('HARBOR BELL · STEER', x, y + 69);
}

function drawFountain(ctx, phase) {
  const x = 628, y = 252;
  shadow(ctx, x, y + 16, 42, 12);
  ellipse(ctx, x, y + 8, 42, 16, 0, '#b8a888');
  ellipse(ctx, x, y + 4, 37, 13, 0, '#37a6d9');
  ellipse(ctx, x, y + 3, 26, 9, 0, '#6fd3e7');
  ctx.fillStyle = '#b8a888'; ctx.fillRect(x - 5, y - 26, 10, 30);
  ellipse(ctx, x, y - 28, 15, 6, 0, '#b8a888');
  ctx.strokeStyle = 'rgba(160,230,250,0.9)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (const dx of [-16, -7, 7, 16]) {
    ctx.beginPath(); ctx.moveTo(x, y - 34);
    ctx.quadraticCurveTo(x + dx, y - 44 - Math.sin(phase * 5 + dx) * 3, x + dx * 1.7, y + 2);
    ctx.stroke();
  }
  // Dyed cloth strung around the fountain.
  const cols = ['#b06fc9', '#e84a7f', '#37a6d9', '#f4c542'];
  cols.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(x - 52 + i * 27, y - 52 + Math.sin(phase * 2 + i) * 2, 20, 26);
  });
  ctx.strokeStyle = 'rgba(90,58,30,0.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x - 56, y - 54); ctx.quadraticCurveTo(x, y - 42, x + 56, y - 54); ctx.stroke();
}

function drawMotherTree(ctx, phase) {
  const x = 508, y = 452;
  shadow(ctx, x, y + 40, 58, 16);
  ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 17; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y + 42); ctx.quadraticCurveTo(x - 6, y + 4, x - 2, y - 26); ctx.stroke();
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(x - 2, y - 18); ctx.lineTo(x - 40, y - 44); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 2, y - 22); ctx.lineTo(x + 38, y - 48); ctx.stroke();
  const sway = Math.sin(phase * 1.3) * 2;
  ellipse(ctx, x + sway, y - 62, 62, 40, 0, '#2f8a44');
  ellipse(ctx, x - 42 + sway, y - 44, 38, 27, 0, '#3d9b4f');
  ellipse(ctx, x + 44 + sway, y - 46, 38, 27, 0, '#57b96a');
  ellipse(ctx, x + sway, y - 80, 40, 26, 0, '#57b96a');
  ctx.fillStyle = '#ffb02e';
  const fruitRng = seededRandom(4242);
  for (let i = 0; i < 22; i++) {
    const fx = x + (fruitRng() - 0.5) * 116 + sway;
    const fy = y - 88 + fruitRng() * 62;
    ctx.beginPath(); ctx.arc(fx, fy, 5, 0, Math.PI * 2); ctx.fill();
    ellipse(ctx, fx - 1.6, fy - 1.6, 1.8, 1.8, 0, 'rgba(255,255,255,0.7)');
  }
  // Swing hanging from a branch.
  ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(x + 38, y - 46); ctx.lineTo(x + 44 + Math.sin(phase * 1.8) * 5, y + 6); ctx.stroke();
  ctx.fillStyle = WOOD;
  ctx.fillRect(x + 32 + Math.sin(phase * 1.8) * 5, y + 6, 24, 5);
}

function drawLanternStrings(ctx, phase) {
  const strings = [
    [688, 396, 838, 392], [700, 520, 852, 512], [664, 452, 806, 448],
  ];
  const cols = ['#ffcf4d', '#ff7d6b', '#e84a7f', '#7cc24a', '#37a6d9'];
  for (const [x1, y1, x2, y2] of strings) {
    ctx.strokeStyle = 'rgba(90,58,30,0.75)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + 26, x2, y2); ctx.stroke();
    for (let i = 0; i < 7; i++) {
      const t = (i + 0.5) / 7;
      const lx = x1 + (x2 - x1) * t;
      const ly = y1 + (y2 - y1) * t + Math.sin(t * Math.PI) * 20 + 8;
      const glow = 0.75 + 0.25 * Math.sin(phase * 3 + i * 1.9);
      ellipse(ctx, lx, ly, 13, 13, 0, `rgba(255,210,90,${0.28 * glow})`);
      ellipse(ctx, lx, ly, 7.5, 9, 0, cols[i % cols.length]);
      ctx.fillStyle = '#7d5608'; ctx.fillRect(lx - 3, ly - 12, 6, 3.4);
    }
  }
}

function drawNetArch(ctx) {
  const x = 308, y = 398;
  ctx.strokeStyle = WOOD_DARK; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 52, y + 34); ctx.lineTo(x - 52, y - 30); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 52, y + 34); ctx.lineTo(x + 52, y - 30); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 58, y - 30); ctx.lineTo(x + 58, y - 30); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,246,224,0.85)'; ctx.lineWidth = 1.6;
  for (let i = 0; i <= 8; i++) {
    ctx.beginPath(); ctx.moveTo(x - 52 + i * 13, y - 28); ctx.lineTo(x - 46 + i * 13, y + 12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 52 + i * 13, y - 28); ctx.lineTo(x - 58 + i * 13, y + 12); ctx.stroke();
  }
  drawGoodIcon(ctx, goodById('tuna'), x, y - 44, 15);
}

// ---- docks, boats, islets ------------------------------------------------------
export function drawBoat(ctx, x, y, phase, withPlayer = false, playerOpts = null) {
  const bob = Math.sin(phase * 2 + x * 0.05) * 3;
  ellipse(ctx, x, y + 16 + bob, 44, 10, 0, 'rgba(255,255,255,0.4)');
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.beginPath();
  ctx.moveTo(-42, -4); ctx.quadraticCurveTo(-30, 16, 0, 17);
  ctx.quadraticCurveTo(32, 16, 44, -6); ctx.lineTo(34, -8);
  ctx.quadraticCurveTo(0, 2, -34, -8); ctx.closePath();
  ctx.fillStyle = '#a85f3a'; ctx.fill();
  ctx.fillStyle = '#7c4526'; ctx.fillRect(-38, -10, 80, 6);
  ctx.strokeStyle = WOOD_DARK; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(2, -6); ctx.lineTo(2, -52); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(5, -50); ctx.lineTo(5, -12); ctx.lineTo(32, -12); ctx.closePath();
  ctx.fillStyle = CREAM; ctx.fill();
  ctx.strokeStyle = 'rgba(138,90,51,0.6)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(2, -52); ctx.lineTo(22, -46); ctx.lineTo(2, -40); ctx.closePath();
  ctx.fillStyle = '#d8432b'; ctx.fill();
  ctx.fillStyle = '#f4c542'; ctx.fillRect(-30, -16, 15, 12);
  ctx.restore();
  if (withPlayer && playerOpts) drawCharacter(ctx, x - 14, y - 16 + bob, playerOpts);
}

function drawPier(ctx, pier, phase, boatHere) {
  const dx = pier.boatX - pier.x, dy = pier.boatY - pier.y;
  const len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
  ctx.save();
  ctx.translate(pier.x, pier.y);
  ctx.rotate(Math.atan2(dy, dx));
  ctx.fillStyle = WOOD;
  ctx.fillRect(0, -13, len, 26);
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  for (let i = 0; i < len; i += 15) ctx.fillRect(i, -13, 3, 26);
  ctx.fillStyle = WOOD_DARK;
  for (let i = 6; i < len; i += 30) { ctx.fillRect(i, -19, 6, 8); ctx.fillRect(i, 11, 6, 8); }
  ctx.restore();
  // Lantern post at the pier head.
  ellipse(ctx, pier.boatX - ux * 6, pier.boatY - uy * 6 - 26, 14, 14, 0, 'rgba(255,210,90,0.35)');
  ellipse(ctx, pier.boatX - ux * 6, pier.boatY - uy * 6 - 26, 7, 9, 0, '#ffcf4d');
  if (boatHere) drawBoat(ctx, pier.boatX + ux * 26, pier.boatY + uy * 26, phase);
  plaque(ctx, pier.x - 59, pier.y - 44, 118, 22, '#14486e');
  ctx.fillStyle = CREAM; ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(pier.name.toUpperCase(), pier.x, pier.y - 32);
}

function drawIslet(ctx, x, y, scale, phase, kind) {
  ellipse(ctx, x, y + 14 * scale, 74 * scale, 20 * scale, 0, 'rgba(255,255,255,0.45)');
  ellipse(ctx, x, y, 68 * scale, 30 * scale, 0, '#eed9a0');
  ellipse(ctx, x, y - 8 * scale, 52 * scale, 24 * scale, 0, '#7cc24a');
  ellipse(ctx, x - 14 * scale, y - 14 * scale, 34 * scale, 17 * scale, 0, '#57b96a');
  drawTree(ctx, { x: x - 22 * scale, y: y - 18 * scale, s: scale * 1.05, palm: true });
  drawTree(ctx, { x: x + 26 * scale, y: y - 12 * scale, s: scale * 0.8, palm: kind !== 'ember' });
  if (kind === 'ember') {
    // Little volcano with a chili-red glow — Ember Dock earns its name.
    ctx.beginPath();
    ctx.moveTo(x + 6 * scale, y - 12 * scale);
    ctx.lineTo(x + 30 * scale, y - 52 * scale);
    ctx.lineTo(x + 54 * scale, y - 12 * scale);
    ctx.closePath(); ctx.fillStyle = '#8a6a52'; ctx.fill();
    ellipse(ctx, x + 30 * scale, y - 50 * scale, 11 * scale, 5 * scale, 0, '#ff5a2e');
    ellipse(ctx, x + 30 * scale, y - 50 * scale, 6 * scale, 3 * scale, 0, '#ffb02e');
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 3; i++) {
      const puff = ((phase * 0.35 + i / 3) % 1);
      ellipse(ctx, x + (30 + puff * 16) * scale, y - (58 + puff * 30) * scale,
        (6 + puff * 9) * scale, (5 + puff * 7) * scale, 0, `rgba(255,255,255,${0.7 - puff * 0.55})`);
    }
  }
  // Dock planks + crates waiting for the turtle.
  ctx.fillStyle = WOOD;
  ctx.fillRect(x - 58 * scale, y + 10 * scale, 52 * scale, 11 * scale);
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  for (let i = 0; i < 4; i++) ctx.fillRect(x - (52 - i * 13) * scale, y + 10 * scale, 3, 11 * scale);
  ctx.fillStyle = '#a8763f';
  ctx.fillRect(x + 30 * scale, y + 4 * scale, 18 * scale, 16 * scale);
  ctx.fillRect(x + 44 * scale, y - 8 * scale, 15 * scale, 14 * scale);
  ctx.strokeStyle = WOOD_DARK; ctx.lineWidth = 2;
  ctx.strokeRect(x + 30 * scale, y + 4 * scale, 18 * scale, 16 * scale);
}

// ---- price bubbles ---------------------------------------------------------------
function drawBubble(ctx, x, y, good, heading, minute) {
  const price = priceOf(good, heading, minute);
  const trend = priceTrend(good, heading, minute);
  const label = `${price}g`;
  ctx.font = 'bold 15px Georgia, serif';
  const w = 46 + ctx.measureText(label).width;
  ctx.save();
  ctx.shadowColor = 'rgba(40,20,0,0.3)'; ctx.shadowOffsetY = 3;
  roundedRect(ctx, x - w / 2, y - 34, w, 32, 10);
  ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.beginPath(); ctx.moveTo(x - 7, y - 3); ctx.lineTo(x + 7, y - 3); ctx.lineTo(x, y + 8);
  ctx.closePath(); ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.restore();
  drawGoodIcon(ctx, good, x - w / 2 + 17, y - 18, 10);
  ctx.fillStyle = INK; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x - w / 2 + 31, y - 17);
  ctx.fillStyle = trend.direction === 'up' ? '#2f8a44' : trend.direction === 'down' ? '#d8432b' : '#8a7a5c';
  ctx.font = 'bold 14px Georgia, serif';
  ctx.fillText(trend.direction === 'up' ? '\u25B2' : trend.direction === 'down' ? '\u25BC' : '\u25CF',
    x + w / 2 - 17, y - 17);
}

// ---- turtle overview (press V) -------------------------------------------------
// A zoomed-out chart view of the whole shell-city, drawn from the same live
// state (heading, prices, dock, cargo) as the close view. The turtle herself
// dominates the frame — thick dark shell rim, big head and flippers clear of
// the HUD, white wake astern — and the market is laid out as twelve market
// rows inside the rim: exactly one striped stall and one merchant per trader,
// no houses or crowd to blur the count, five district signs on the rim.
const OV_SHELL = { cx: 500, cy: 386, rx: 425, ry: 244, tilt: -0.14 };
const OV_COLS = [270, 430, 590, 750];
const OV_ROWS = [252, 377, 502];
// Merchant indices per grid slot, grouped by district: spice x3 + cloth,
// fish x2 + cloth + lantern, fish + fruit x2 + lantern.
const OV_SLOTS = [0, 1, 2, 5, 3, 4, 6, 9, 11, 7, 8, 10];
const OV_AWNINGS = [
  '#e23b2e', '#f2762e', '#f4c542', '#b06fc9',
  '#37a6d9', '#2b6fd9', '#7b3fa0', '#159a8c',
  '#ff7d6b', '#7cc24a', '#2f9e57', '#e84a7f',
];

function drawOverviewFlipper(ctx, x, y, len, wid, rot, phase) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot + Math.sin(phase * 1.8 + x) * 0.04);
  ellipse(ctx, len * 0.48, 6, len * 0.58, wid * 1.35, 0, 'rgba(255,255,255,0.5)');
  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.quadraticCurveTo(len * 0.45, -wid, len, -wid * 0.12);
  ctx.quadraticCurveTo(len * 1.02, wid * 0.3, len * 0.55, wid * 0.78);
  ctx.quadraticCurveTo(len * 0.2, wid * 0.72, -14, 0);
  ctx.closePath();
  ctx.fillStyle = SKIN; ctx.fill();
  ctx.strokeStyle = '#0f4526'; ctx.lineWidth = 9; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = 'rgba(15,69,38,0.45)'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(len * 0.08, wid * 0.34);
  ctx.quadraticCurveTo(len * 0.5, wid * 0.62, len * 0.9, wid * 0.08);
  ctx.stroke();
  ellipse(ctx, len * 0.42, -wid * 0.3, len * 0.26, wid * 0.3, -0.1, 'rgba(124,199,154,0.75)');
  ctx.fillStyle = 'rgba(30,92,58,0.6)';
  for (const [sx, sy, sr] of [[0.3, 0.15, 11], [0.55, -0.2, 9], [0.74, 0.18, 8], [0.45, 0.45, 7]]) {
    ctx.beginPath(); ctx.arc(len * sx, wid * sy, sr, 0, Math.PI * 2); ctx.fill();
  }
  for (const [sx, sy, sr] of [[0.98, 0.3, 17], [0.84, -0.5, 13], [0.62, 0.85, 14]]) {
    ellipse(ctx, len * sx, wid * sy, sr, sr * 0.5, 0.3, 'rgba(255,255,255,0.85)');
  }
  ctx.restore();
}

function drawOverviewStall(ctx, m, x, y, awning, phase, slot = 0) {
  // Coloured rug so each stall sits in its own countable patch.
  ellipse(ctx, x, y + 34, 68, 18, 0, 'rgba(190,140,70,0.4)');
  ellipse(ctx, x, y + 34, 58, 14, 0, `${awning}55`);
  ctx.strokeStyle = 'rgba(122,74,33,0.55)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(x, y + 34, 58, 14, 0, 0, Math.PI * 2); ctx.stroke();
  // Merchant behind the counter, head clear under the awning.
  drawCharacter(ctx, x, y + 4, {
    coat: m.coat, hat: m.hat, scale: 1.22, walkPhase: phase * 2 + m.x,
  });
  // Poles + counter with goods piled on top.
  ctx.strokeStyle = WOOD_DARK; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 54, y + 36); ctx.lineTo(x - 54, y - 44); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 54, y + 36); ctx.lineTo(x + 54, y - 44); ctx.stroke();
  ctx.fillStyle = WOOD;
  ctx.fillRect(x - 52, y + 12, 104, 26);
  ctx.fillStyle = WOOD_DARK;
  ctx.fillRect(x - 52, y + 12, 104, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  for (let i = 0; i < 5; i++) ctx.fillRect(x - 42 + i * 21, y + 22, 3, 14);
  m.stock.forEach((id, i) => {
    drawGoodIcon(ctx, goodById(id), x - 32 + i * 32, y + 2, 12);
    // A second, smaller pile behind each good so the counter feels stocked.
    drawGoodIcon(ctx, goodById(id), x - 22 + i * 32, y - 6, 8);
  });
  // Hanging price tag + dyed cloth strip on the counter front (no extra
  // awning, so the twelve-stall count stays unambiguous).
  ctx.fillStyle = CREAM;
  roundedRect(ctx, x - 13, y + 19, 26, 15, 3); ctx.fill();
  ctx.strokeStyle = 'rgba(90,58,30,0.7)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = awning;
  ctx.beginPath(); ctx.arc(x, y + 26.5, 4.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = awning;
  const stripLen = 13 + (slot % 3) * 5;
  ctx.fillRect(x - 50, y + 19, 9, stripLen);
  ctx.fillRect(x + 41, y + 19, 9, 21 - (slot % 3) * 4);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillRect(x - 50, y + 25, 9, 3); ctx.fillRect(x + 41, y + 25, 9, 3);
  // One big striped awning per merchant, each a different colour, with a
  // dark outline and scalloped edge so the twelve read as twelve.
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? CREAM : awning;
    ctx.beginPath();
    ctx.moveTo(x - 62 + i * 20.7, y - 42);
    ctx.lineTo(x - 41.3 + i * 20.7, y - 42);
    ctx.lineTo(x - 34 + i * 20.7, y - 72);
    ctx.lineTo(x - 54 + i * 20.7, y - 72);
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(60,36,16,0.85)'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 62, y - 42); ctx.lineTo(x - 54, y - 72);
  ctx.lineTo(x + 54, y - 72); ctx.lineTo(x + 62, y - 42);
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    ctx.beginPath(); ctx.arc(x - 52 + i * 20.7, y - 41, 10, 0, Math.PI);
    ctx.fillStyle = i % 2 ? CREAM : awning; ctx.fill();
    ctx.strokeStyle = 'rgba(60,36,16,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  }
  // Crate, barrel, sack and a basket of the stall's first good flanking
  // the counter; the stack height varies so stalls stop looking cloned.
  ctx.fillStyle = '#a8763f'; ctx.fillRect(x + 56, y + 18, 20, 18);
  ctx.strokeStyle = WOOD_DARK; ctx.lineWidth = 2; ctx.strokeRect(x + 56, y + 18, 20, 18);
  ctx.beginPath(); ctx.moveTo(x + 56, y + 18); ctx.lineTo(x + 76, y + 36);
  ctx.moveTo(x + 76, y + 18); ctx.lineTo(x + 56, y + 36); ctx.stroke();
  if (slot % 2 === 0) {
    ctx.fillStyle = '#c08a4a'; ctx.fillRect(x + 59, y + 2, 15, 15);
    ctx.strokeRect(x + 59, y + 2, 15, 15);
    drawGoodIcon(ctx, goodById(m.stock[1]), x + 66, y - 3, 8);
  }
  ellipse(ctx, x - 64, y + 26, 10, 12, 0, '#96683a');
  ctx.strokeStyle = WOOD_DARK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(x - 64, y + 21, 10, 3.6, 0, 0, Math.PI); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(x - 64, y + 30, 10, 3.6, 0, 0, Math.PI); ctx.stroke();
  if (slot % 3 !== 1) {
    // Grain sack with a tied neck, tucked against the barrel.
    ellipse(ctx, x - 66, y + 8, 9, 11, 0.15, '#d9b878');
    ctx.fillStyle = '#b08d4f'; ctx.fillRect(x - 70, y - 6, 8, 5);
  }
  // Basket of produce at the counter's left foot.
  ctx.beginPath();
  ctx.moveTo(x - 48, y + 30); ctx.lineTo(x - 28, y + 30);
  ctx.lineTo(x - 32, y + 42); ctx.lineTo(x - 44, y + 42);
  ctx.closePath(); ctx.fillStyle = '#a8763f'; ctx.fill();
  const basketGood = goodById(m.stock[0]);
  for (const [dx, dy] of [[-43, 27], [-37, 24], [-31, 27]]) {
    ellipse(ctx, x + dx, y + dy, 5, 5, 0, basketGood.color);
    ellipse(ctx, x + dx - 1.6, y + dy - 1.6, 1.7, 1.7, 0, 'rgba(255,255,255,0.65)');
  }
  // One small lantern hanging from the awning's right corner.
  const sway = Math.sin(phase * 2.2 + slot * 1.7) * 2;
  ctx.strokeStyle = 'rgba(90,58,30,0.85)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + 56, y - 40); ctx.lineTo(x + 56 + sway, y - 28); ctx.stroke();
  ellipse(ctx, x + 56 + sway, y - 20, 11, 11, 0, 'rgba(255,210,90,0.35)');
  ellipse(ctx, x + 56 + sway, y - 20, 6.5, 8, 0, slot % 2 ? '#ffcf4d' : '#ff7d6b');
  ctx.fillStyle = '#7d5608'; ctx.fillRect(x + 52 + sway, y - 30, 8, 3.4);
}

function drawRimPlaque(ctx, x, y, text, color, rot = 0) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot);
  ctx.font = 'bold 16px Georgia, serif';
  const w = ctx.measureText(text).width + 30;
  plaque(ctx, -w / 2, -14, w, 28, color);
  ctx.fillStyle = CREAM; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 1);
  ctx.restore();
}

// Festival bunting strung across an aisle: sagging cord, triangle flags.
function drawOverviewBunting(ctx, x1, y1, x2, y2, phase, seed = 0) {
  const cols = ['#e23b2e', '#f4c542', '#37a6d9', '#7cc24a', '#e84a7f', '#b06fc9', '#ff7d6b'];
  ctx.strokeStyle = 'rgba(90,58,30,0.8)'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + 30, x2, y2); ctx.stroke();
  const n = Math.max(6, Math.round(Math.hypot(x2 - x1, y2 - y1) / 34));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const fx = x1 + (x2 - x1) * t;
    const fy = y1 + (y2 - y1) * t + Math.sin(t * Math.PI) * 14
      + Math.sin(phase * 2.6 + i * 1.3 + seed) * 1.6;
    ctx.beginPath();
    ctx.moveTo(fx - 9, fy); ctx.lineTo(fx + 9, fy); ctx.lineTo(fx, fy + 14);
    ctx.closePath(); ctx.fillStyle = cols[(i + seed) % cols.length]; ctx.fill();
    ctx.strokeStyle = 'rgba(90,58,30,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
  }
}

// Lantern string down a vertical alley between stall columns.
function drawOverviewLanterns(ctx, x, y1, y2, phase, seed = 0) {
  const cols = ['#ffcf4d', '#ff7d6b', '#e84a7f', '#7cc24a', '#37a6d9'];
  ctx.strokeStyle = 'rgba(90,58,30,0.75)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, y1);
  ctx.quadraticCurveTo(x + 16, (y1 + y2) / 2, x, y2); ctx.stroke();
  const n = 5;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const lx = x + Math.sin(t * Math.PI) * 12 + Math.sin(phase * 2.4 + i * 1.8 + seed) * 1.6;
    const ly = y1 + (y2 - y1) * t + 8;
    ellipse(ctx, lx, ly, 12, 12, 0, 'rgba(255,210,90,0.32)');
    ellipse(ctx, lx, ly, 6.5, 8.5, 0, cols[(i + seed) % cols.length]);
    ctx.fillStyle = '#7d5608'; ctx.fillRect(lx - 3, ly - 12, 6, 3.4);
  }
}

// Flowering bush / planter used along the rim and in alley gaps.
function drawOverviewBush(ctx, x, y, s = 1, flower = '#e84a7f') {
  shadow(ctx, x, y + 9 * s, 17 * s);
  ellipse(ctx, x, y, 17 * s, 12 * s, 0, '#2f8a44');
  ellipse(ctx, x - 10 * s, y + 3 * s, 11 * s, 8.5 * s, 0, '#3d9b4f');
  ellipse(ctx, x + 11 * s, y + 3 * s, 11 * s, 8.5 * s, 0, '#57b96a');
  ctx.fillStyle = flower;
  for (const [dx, dy] of [[-11, -3], [-3, -8], [6, -6], [13, 0], [0, 2], [-7, 5]]) {
    ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, 3.1 * s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#fff6e0';
  for (const [dx, dy] of [[-3, -8], [6, -6], [0, 2]]) {
    ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, 1.3 * s, 0, Math.PI * 2); ctx.fill();
  }
}

// Mini lighthouse on the west rim inside the shell — a vertical landmark
// with no awning, so it never joins the twelve-stall count.
function drawOverviewLighthouse(ctx, x, y, phase) {
  shadow(ctx, x, y + 52, 26, 9);
  const beam = -0.5 + Math.sin(phase * 0.8) * 0.35;
  ctx.save();
  ctx.translate(x, y - 52); ctx.rotate(beam);
  const g = ctx.createLinearGradient(0, 0, -150, 0);
  g.addColorStop(0, 'rgba(255,240,170,0.38)');
  g.addColorStop(1, 'rgba(255,240,170,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-150, -22); ctx.lineTo(-150, 22);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? '#d8432b' : CREAM;
    const yy = y + 52 - i * 24, wBot = 16 - i * 1.7, wTop = 14.3 - i * 1.7;
    ctx.beginPath();
    ctx.moveTo(x - wBot, yy); ctx.lineTo(x + wBot, yy);
    ctx.lineTo(x + wTop, yy - 24); ctx.lineTo(x - wTop, yy - 24);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(90,58,30,0.45)'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  ctx.fillStyle = '#ffe9a8'; ctx.fillRect(x - 4.5, y + 6, 9, 11);
  ctx.strokeStyle = WOOD_DARK; ctx.lineWidth = 1.8; ctx.strokeRect(x - 4.5, y + 6, 9, 11);
  ctx.fillStyle = '#2c2118'; ctx.fillRect(x - 11, y - 60, 22, 15);
  ellipse(ctx, x, y - 52, 7, 6.4, 0, '#ffe9a8');
  ctx.beginPath(); ctx.moveTo(x - 14, y - 60); ctx.lineTo(x, y - 76); ctx.lineTo(x + 14, y - 60);
  ctx.closePath(); ctx.fillStyle = '#d8432b'; ctx.fill();
  ctx.strokeStyle = 'rgba(90,58,30,0.6)'; ctx.lineWidth = 2; ctx.stroke();
  ellipse(ctx, x, y - 78, 3.6, 3.6, 0, '#f4c542');
  ctx.fillStyle = '#5a3a1e'; ctx.fillRect(x - 5, y + 36, 10, 16);
  // Rocks and crates at its foot.
  ellipse(ctx, x - 20, y + 50, 12, 7, 0, '#9a8a72');
  ellipse(ctx, x + 19, y + 52, 10, 6, 0, '#b8a888');
  ctx.fillStyle = '#a8763f'; ctx.fillRect(x + 14, y + 34, 15, 14);
  ctx.strokeStyle = WOOD_DARK; ctx.strokeRect(x + 14, y + 34, 15, 14);
}

// The Harbor Bell upgraded to a mini bell tower in the central alley:
// stone base, two posts and a flat beam (again, no awning roof).
function drawOverviewBellTower(ctx, x, y, phase) {
  ellipse(ctx, x, y + 40, 44, 14, 0, 'rgba(244,197,66,0.4)');
  ctx.strokeStyle = '#f4c542'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.ellipse(x, y + 40, 44, 14, 0, 0, Math.PI * 2); ctx.stroke();
  shadow(ctx, x, y + 42, 34, 10);
  ctx.fillStyle = '#b8a888';
  ctx.beginPath();
  ctx.moveTo(x - 26, y + 42); ctx.lineTo(x + 26, y + 42);
  ctx.lineTo(x + 20, y + 16); ctx.lineTo(x - 20, y + 16);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,70,40,0.6)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 23, y + 29); ctx.lineTo(x + 23, y + 29); ctx.stroke();
  ctx.fillStyle = '#5a3a1e';
  ctx.beginPath(); ctx.arc(x, y + 42, 9, Math.PI, 0); ctx.fill();
  ctx.fillRect(x - 9, y + 33, 18, 9);
  ctx.strokeStyle = WOOD_DARK; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 20, y + 18); ctx.lineTo(x - 20, y - 34); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 20, y + 18); ctx.lineTo(x + 20, y - 34); ctx.stroke();
  ctx.fillStyle = WOOD;
  ctx.fillRect(x - 30, y - 42, 60, 9);
  ctx.strokeStyle = WOOD_DARK; ctx.lineWidth = 2.2; ctx.strokeRect(x - 30, y - 42, 60, 9);
  // Pennant on top, streaming with the swim.
  ctx.strokeStyle = WOOD_DARK; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x, y - 42); ctx.lineTo(x, y - 62); ctx.stroke();
  const flap = Math.sin(phase * 4) * 3;
  ctx.beginPath();
  ctx.moveTo(x, y - 62); ctx.lineTo(x + 26, y - 56 + flap); ctx.lineTo(x, y - 49);
  ctx.closePath(); ctx.fillStyle = '#d8432b'; ctx.fill();
  // The great bell, swinging with the swell.
  const swing = Math.sin(phase * 1.7) * 0.14;
  ctx.save();
  ctx.translate(x, y - 33); ctx.rotate(swing);
  ctx.beginPath();
  ctx.moveTo(-7, 0); ctx.quadraticCurveTo(-18, 16, -19, 30);
  ctx.lineTo(19, 30); ctx.quadraticCurveTo(18, 16, 7, 0);
  ctx.closePath(); ctx.fillStyle = '#f4c542'; ctx.fill();
  ctx.strokeStyle = '#8a5a10'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#b07a10'; ctx.fillRect(-20, 28, 40, 6);
  ellipse(ctx, -6, 12, 4, 9, 0.2, 'rgba(255,255,255,0.55)');
  ellipse(ctx, 0, 39, 5.5, 5.5, 0, '#8a5a10');
  ctx.restore();
  // Rope down the side post.
  ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(x + 20, y - 30);
  ctx.quadraticCurveTo(x + 27, y, x + 23, y + 24); ctx.stroke();
  ellipse(ctx, x + 23, y + 27, 4, 5, 0, '#a8763f');
}

function drawOverview(ctx, view) {
  const { phase = 0, heading = 1, dock = null, player } = view;
  const S = OV_SHELL;
  drawSea(ctx, phase, heading, false);

  // Bold white wake streaming astern to the bottom-left corner.
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    ctx.strokeStyle = `rgba(255,255,255,${0.95 - i * 0.15})`;
    ctx.lineWidth = 34 - i * 5;
    ctx.beginPath();
    ctx.moveTo(215 - i * 24, 495 + i * 30);
    ctx.quadraticCurveTo(108 - i * 16, 600 + i * 22, 2, 702 - i * 8);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 18;
  ctx.beginPath(); ctx.moveTo(335, 598); ctx.quadraticCurveTo(210, 680, 52, 718); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(420, 632); ctx.quadraticCurveTo(300, 700, 150, 720); ctx.stroke();
  // Foam chevrons marching astern so the swim direction reads instantly.
  ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = 10; ctx.lineJoin = 'round';
  for (const [x, y, s] of [[205, 552, 30], [150, 608, 36], [92, 662, 42], [300, 640, 30], [215, 688, 34]]) {
    const bob = Math.sin(phase * 2.4 + x) * 3;
    ctx.beginPath();
    ctx.moveTo(x + s * 0.55, y - s * 0.62 + bob);
    ctx.lineTo(x - s * 0.45, y + bob);
    ctx.lineTo(x + s * 0.55, y + s * 0.62 + bob);
    ctx.stroke();
  }
  for (const [x, y, r] of [[150, 560, 38], [95, 625, 44], [45, 685, 38], [235, 630, 34], [150, 685, 36], [265, 575, 28]]) {
    ellipse(ctx, x, y + Math.sin(phase * 2.4 + x) * 2.5, r, r * 0.42, -0.55, 'rgba(255,255,255,0.75)');
    ellipse(ctx, x - r * 0.3, y - 5, r * 0.55, r * 0.26, -0.55, 'rgba(255,255,255,0.9)');
  }

  // Tail astern.
  ctx.save();
  ctx.translate(120, 525); ctx.rotate(2.65);
  ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(72, 0); ctx.lineTo(0, 17); ctx.closePath();
  ctx.fillStyle = SKIN; ctx.fill();
  ctx.strokeStyle = '#1e5c3a'; ctx.lineWidth = 5; ctx.stroke();
  ctx.restore();

  // Neck sweeping up to the head, dark-outlined so it reads at thumbnail size.
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#1e5c3a'; ctx.lineWidth = 122;
  ctx.beginPath(); ctx.moveTo(800, 330); ctx.quadraticCurveTo(890, 265, 928, 228); ctx.stroke();
  ctx.strokeStyle = SKIN; ctx.lineWidth = 108;
  ctx.beginPath(); ctx.moveTo(800, 330); ctx.quadraticCurveTo(890, 265, 928, 228); ctx.stroke();
  ctx.strokeStyle = SKIN_LIGHT; ctx.lineWidth = 44;
  ctx.beginPath(); ctx.moveTo(812, 306); ctx.quadraticCurveTo(892, 244, 922, 212); ctx.stroke();
  for (const [x, y, r] of [[868, 322, 30], [922, 288, 24], [1012, 272, 22]]) {
    ellipse(ctx, x, y, r, r * 0.42, 0.4, 'rgba(255,255,255,0.6)');
  }

  // Shell: thick dark-green rim ringed with scute plates, sandy city inside.
  ellipse(ctx, S.cx, S.cy + 14, S.rx + 18, S.ry + 18, S.tilt, 'rgba(8,80,90,0.35)');
  ellipse(ctx, S.cx, S.cy, S.rx + 16, S.ry + 16, S.tilt, '#1e5c3a');
  ellipse(ctx, S.cx, S.cy, S.rx, S.ry, S.tilt, SKIN_DARK);
  ellipse(ctx, S.cx, S.cy, S.rx - 20, S.ry - 20, S.tilt, '#3c9668');
  ctx.save();
  ctx.translate(S.cx, S.cy); ctx.rotate(S.tilt);
  ctx.strokeStyle = 'rgba(18,64,40,0.8)'; ctx.lineWidth = 4;
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (S.rx - 20), Math.sin(a) * (S.ry - 20));
    ctx.lineTo(Math.cos(a) * (S.rx + 14), Math.sin(a) * (S.ry + 14));
    ctx.stroke();
  }
  ctx.beginPath(); ctx.ellipse(0, 0, S.rx - 20, S.ry - 20, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  ellipse(ctx, S.cx, S.cy, S.rx - 34, S.ry - 34, S.tilt, SAND);
  // Foam collar where the rim meets the sea, heaviest astern.
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const lx = Math.cos(a) * (S.rx + 20), ly = Math.sin(a) * (S.ry + 20);
    const x = S.cx + lx * Math.cos(S.tilt) - ly * Math.sin(S.tilt);
    const y = S.cy + lx * Math.sin(S.tilt) + ly * Math.cos(S.tilt);
    ellipse(ctx, x, y, 11 + (i % 3) * 3.5, 5 + (i % 2) * 2, S.tilt + a, 'rgba(255,255,255,0.55)');
  }
  // Four big flippers rooted on the rim, reaching into open sea clear of
  // every HUD panel, so she reads as swimming at thumbnail size.
  drawOverviewFlipper(ctx, 190, 185, 240, 60, -2.85, phase);  // front, top-left
  drawOverviewFlipper(ctx, 860, 455, 250, 64, 0.45, phase);   // front, right
  drawOverviewFlipper(ctx, 120, 480, 230, 58, 3.05, phase);   // rear, left
  drawOverviewFlipper(ctx, 330, 600, 215, 56, 2.55, phase);   // rear, bottom-left

  // District ground tints and stone aisles, clipped inside the rim.
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(S.cx, S.cy, S.rx - 34, S.ry - 34, S.tilt, 0, Math.PI * 2);
  ctx.clip();
  const tints = [
    [430, 252, 285, 108, '#f3cd8d'], [705, 295, 205, 145, '#e2c6ef'],
    [295, 450, 205, 160, '#b7dde8'], [510, 525, 245, 102, '#c8e8a8'],
    [745, 470, 185, 140, '#f7df9e'],
  ];
  for (const [x, y, rx, ry, c] of tints) ellipse(ctx, x, y, rx, ry, S.tilt, c);
  // Stone aisles between the stall rows and down the middle.
  ctx.fillStyle = 'rgba(219,188,128,0.95)';
  ctx.fillRect(140, 300, 740, 34);
  ctx.fillRect(140, 425, 740, 34);
  ctx.fillRect(493, 160, 34, 440);
  ctx.fillRect(333, 175, 34, 410);
  ctx.fillRect(653, 175, 34, 410);
  // Cobble speckle on the aisles (fixed pattern, no randomness per frame).
  ctx.fillStyle = 'rgba(160,125,70,0.5)';
  for (let x = 158; x < 868; x += 26) {
    for (const y of [309, 325, 434, 450]) {
      ctx.beginPath(); ctx.ellipse(x + ((y * 7) % 13), y, 7, 3.6, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  for (let y = 182; y < 588; y += 26) {
    for (const x of [502, 518, 342, 358, 662, 678]) {
      ctx.beginPath(); ctx.ellipse(x, y + ((x * 5) % 11), 3.6, 7, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Dyed festival runners down the two horizontal aisles.
  for (const [y, c] of [[313, '#c93b4e'], [438, '#2b7f8f']]) {
    ctx.fillStyle = c;
    ctx.fillRect(185, y, 660, 9);
    ctx.fillStyle = 'rgba(255,246,224,0.85)';
    for (let x = 198; x < 838; x += 30) {
      ctx.beginPath();
      ctx.moveTo(x, y + 1.5); ctx.lineTo(x + 7, y + 4.5); ctx.lineTo(x, y + 7.5); ctx.lineTo(x - 7, y + 4.5);
      ctx.closePath(); ctx.fill();
    }
  }
  // Scattered petals / confetti on the sandy ground between stalls.
  const petalCols = ['rgba(232,74,127,0.55)', 'rgba(244,197,66,0.6)', 'rgba(55,166,217,0.5)', 'rgba(124,194,74,0.55)'];
  for (let i = 0; i < 90; i++) {
    const px = 170 + ((i * 137) % 680), py = 185 + ((i * 89) % 395);
    ctx.fillStyle = petalCols[i % petalCols.length];
    ctx.beginPath(); ctx.ellipse(px, py, 4.2, 2.4, i * 0.7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // Palms at the rim corners — greenery without extra roofs.
  drawTree(ctx, { x: 195, y: 228, s: 0.95, palm: true });
  drawTree(ctx, { x: 842, y: 278, s: 0.9, palm: true });
  drawTree(ctx, { x: 208, y: 548, s: 0.9, palm: false });
  drawTree(ctx, { x: 812, y: 532, s: 0.9, palm: true });
  // Small trees tucked into the vertical alleys between stall columns,
  // drawn before the stalls so canopies peek out without hiding awnings.
  drawTree(ctx, { x: 350, y: 248, s: 0.58, palm: false });
  drawTree(ctx, { x: 670, y: 248, s: 0.58, palm: true });
  drawTree(ctx, { x: 350, y: 498, s: 0.58, palm: true });
  drawTree(ctx, { x: 670, y: 498, s: 0.58, palm: false });
  drawTree(ctx, { x: 510, y: 198, s: 0.52, palm: false });
  // Flowering bushes along the inner rim and alley mouths.
  drawOverviewBush(ctx, 255, 190, 0.95, '#e84a7f');
  drawOverviewBush(ctx, 770, 205, 0.9, '#f4c542');
  drawOverviewBush(ctx, 845, 365, 0.95, '#e84a7f');
  drawOverviewBush(ctx, 300, 565, 1, '#ff7d6b');
  drawOverviewBush(ctx, 700, 562, 0.95, '#e84a7f');
  drawOverviewBush(ctx, 185, 455, 0.85, '#f4c542');
  drawOverviewBush(ctx, 350, 345, 0.72, '#ff7d6b');
  drawOverviewBush(ctx, 670, 345, 0.72, '#e84a7f');
  drawOverviewBush(ctx, 350, 470, 0.72, '#f4c542');
  drawOverviewBush(ctx, 670, 470, 0.72, '#ff7d6b');

  // The twelve stalls in four columns and three rows.
  OV_SLOTS.forEach((merchantIdx, slot) => {
    const m = MERCHANTS[merchantIdx];
    const x = OV_COLS[slot % 4], y = OV_ROWS[Math.floor(slot / 4)];
    drawOverviewStall(ctx, m, x, y, OV_AWNINGS[slot], phase, slot);
  });

  // Festival dressing over the aisles: bunting across, lanterns down the
  // alleys, and small customers (well under merchant size, no stall of
  // their own) browsing between the rows.
  drawOverviewBunting(ctx, 205, 296, 495, 290, phase, 0);
  drawOverviewBunting(ctx, 525, 290, 820, 296, phase, 3);
  drawOverviewBunting(ctx, 205, 421, 495, 415, phase, 2);
  drawOverviewBunting(ctx, 525, 415, 820, 421, phase, 5);
  drawOverviewLanterns(ctx, 350, 300, 425, phase, 0);
  drawOverviewLanterns(ctx, 670, 300, 425, phase, 2);
  const customers = [
    [318, 316, '#37a6d9', '#fff6e0', 1], [452, 320, '#7cc24a', '#d8432b', -1],
    [612, 314, '#b06fc9', '#fff6e0', 1], [724, 318, '#f2762e', '#2b3a8f', -1],
    [392, 442, '#e84a7f', '#fff6e0', 1], [586, 444, '#4ecdc4', '#d8432b', -1],
    [756, 440, '#f4c542', '#3d9b4f', 1], [250, 442, '#8a6fd9', '#fff6e0', -1],
  ];
  customers.forEach(([x, y, coat, hat, dir], i) => {
    drawCharacter(ctx, x, y, {
      coat, hat, scale: 0.68, dir, walking: true,
      walkPhase: phase * 6 + i * 1.9,
    });
    // Shopping basket in hand marks them as customers, not merchants.
    ctx.fillStyle = '#a8763f';
    ctx.fillRect(x + dir * 11 - 6, y + 8, 12, 9);
    ctx.strokeStyle = WOOD_DARK; ctx.lineWidth = 1.6;
    ctx.strokeRect(x + dir * 11 - 6, y + 8, 12, 9);
    ellipse(ctx, x + dir * 11 - 2, y + 7, 3.4, 3.4, 0, '#ffb02e');
    ellipse(ctx, x + dir * 11 + 3, y + 6, 3.2, 3.2, 0, '#e23b2e');
  });
  // Extra crate / barrel / sack stacks parked in the alleys.
  for (const [x, y, kind] of [[350, 408, 0], [670, 408, 1], [510, 300, 1], [350, 545, 1], [670, 545, 0]]) {
    if (kind === 0) {
      ctx.fillStyle = '#a8763f'; ctx.fillRect(x - 13, y - 6, 24, 20);
      ctx.strokeStyle = WOOD_DARK; ctx.lineWidth = 2; ctx.strokeRect(x - 13, y - 6, 24, 20);
      ctx.beginPath(); ctx.moveTo(x - 13, y - 6); ctx.lineTo(x + 11, y + 14);
      ctx.moveTo(x + 11, y - 6); ctx.lineTo(x - 13, y + 14); ctx.stroke();
      ctx.fillStyle = '#c08a4a'; ctx.fillRect(x - 8, y - 20, 17, 14);
      ctx.strokeRect(x - 8, y - 20, 17, 14);
    } else {
      ellipse(ctx, x - 8, y + 2, 11, 13, 0, '#96683a');
      ctx.strokeStyle = WOOD_DARK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(x - 8, y - 3, 11, 4, 0, 0, Math.PI); ctx.stroke();
      ellipse(ctx, x + 10, y + 5, 10, 12, 0.15, '#d9b878');
      ctx.fillStyle = '#b08d4f'; ctx.fillRect(x + 6, y - 10, 8, 5);
    }
  }
  // Mini lighthouse on the west rim.
  drawOverviewLighthouse(ctx, 182, 338, phase);

  // The Harbor Bell mini tower in the central alley.
  drawOverviewBellTower(ctx, 510, 408, phase);

  // Five district signs on the rim.
  drawRimPlaque(ctx, 400, 162, 'SPICE ROWS', '#7a2d16');
  drawRimPlaque(ctx, 665, 162, 'CLOTH ARCADE', '#4c2566');
  drawRimPlaque(ctx, 138, 386, 'FISH QUAY', '#14486e', -Math.PI / 2);
  drawRimPlaque(ctx, 510, 582, 'FRUIT TERRACES', '#255c31');
  drawRimPlaque(ctx, 868, 440, 'LANTERN PORT', '#7d5608', Math.PI / 2);

  // The approaching dock islet, with a bold dashed trade route from the
  // shell: dark underlay, cream dashes, anchor at the shell end and an
  // arrowhead pointing into the dock.
  if (dock) {
    ctx.lineCap = 'round';
    ctx.setLineDash([16, 12]); ctx.lineDashOffset = -phase * 30;
    ctx.strokeStyle = 'rgba(16,72,94,0.85)'; ctx.lineWidth = 11;
    ctx.beginPath(); ctx.moveTo(898, 512); ctx.quadraticCurveTo(1005, 572, 1082, 576); ctx.stroke();
    ctx.strokeStyle = '#fff3b0'; ctx.lineWidth = 6.5;
    ctx.beginPath(); ctx.moveTo(898, 512); ctx.quadraticCurveTo(1005, 572, 1082, 576); ctx.stroke();
    ctx.setLineDash([]);
    // Arrowhead into the dock.
    ctx.save();
    ctx.translate(1092, 576); ctx.rotate(0.06);
    ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-8, -13); ctx.lineTo(-2, 0); ctx.lineTo(-8, 13);
    ctx.closePath(); ctx.fillStyle = '#fff3b0'; ctx.fill();
    ctx.strokeStyle = 'rgba(16,72,94,0.9)'; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.restore();
    // Anchor marker where the route leaves the shell.
    ctx.save();
    ctx.translate(910, 532);
    ellipse(ctx, 0, 0, 19, 19, 0, 'rgba(16,72,94,0.88)');
    ctx.strokeStyle = '#fff3b0'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff3b0';
    ctx.font = 'bold 21px Georgia, serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('\u2693', 0, 1);
    ctx.restore();
    // Buoys bobbing along the route.
    for (const [bx, by] of [[962, 548], [1028, 572]]) {
      const bob = Math.sin(phase * 2.6 + bx) * 2.5;
      ellipse(ctx, bx, by + bob + 6, 13, 5, 0, 'rgba(255,255,255,0.55)');
      ctx.beginPath();
      ctx.moveTo(bx - 8, by + bob + 6); ctx.lineTo(bx + 8, by + bob + 6); ctx.lineTo(bx, by + bob - 12);
      ctx.closePath(); ctx.fillStyle = '#e23b2e'; ctx.fill();
      ctx.fillStyle = CREAM; ctx.fillRect(bx - 4.5, by + bob - 2, 9, 4);
      ellipse(ctx, bx, by + bob - 14, 3.6, 3.6, 0, '#f4c542');
    }
    drawIslet(ctx, 1152, 578, 0.82, phase, dock.id === 'ember' ? 'ember' : 'gull');
  }

  // Big friendly head, clear of the price board.
  ctx.save();
  ctx.translate(950, 198); ctx.scale(1.22, 1.22); ctx.translate(-TURTLE_HEAD.x, -TURTLE_HEAD.y);
  drawTurtleHead(ctx, phase);
  ctx.restore();

  // Hero trader in the west aisle with her gold ring and marker.
  if (player) {
    const hx = 198, hy = 462;
    ellipse(ctx, hx, hy + 30, 38, 14, 0, 'rgba(244,197,66,0.5)');
    ctx.strokeStyle = '#f4c542'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(hx, hy + 30, 38, 14, 0, 0, Math.PI * 2); ctx.stroke();
    drawCharacter(ctx, hx, hy, {
      coat: '#ff3860', hat: '#ffd93b', scale: 1.4, player: true,
      walkPhase: player.walkPhase, walking: player.walking, dir: player.dir,
    });
    const bounce = Math.sin(phase * 5) * 5;
    ctx.save();
    ctx.translate(hx, hy - 82 + bounce);
    ctx.beginPath();
    ctx.moveTo(0, -13); ctx.lineTo(10, 0); ctx.lineTo(0, 13); ctx.lineTo(-10, 0);
    ctx.closePath();
    ctx.fillStyle = '#ffd93b'; ctx.fill();
    ctx.strokeStyle = '#8a5a10'; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.restore();
  }
}

// ---- the whole world ---------------------------------------------------------------
export function drawWorld(ctx, view) {
  if (view.overview) { drawOverview(ctx, view); return; }
  const {
    phase = 0, heading = 1, minute = 0, player, bubbleMerchantIds = [],
    bellGlow = false, bigArrows = false, dock = null, dockSecondsLeft = 0,
    questTarget = null, boatMode = false, nearMerchantId = null,
  } = view;

  drawSea(ctx, phase, heading, bigArrows);
  drawWake(ctx, phase);

  // Distant islets the boat can reach, plus the approaching dock.
  drawIslet(ctx, 118, 128, 0.85, phase, 'gull');
  plaque(ctx, 58, 168, 120, 24, '#14486e');
  ctx.fillStyle = CREAM; ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('GULL ISLET', 118, 181);
  const ember = ISLAND_DOCKS[0];
  drawIslet(ctx, ember.seaX, ember.seaY, 1.05, phase, 'ember');
  if (dock) {
    const mins = Math.floor(dockSecondsLeft / 60);
    const secs = String(Math.floor(dockSecondsLeft % 60)).padStart(2, '0');
    // Banner sits in open sea under the minimap (which ends at y=484),
    // clear of the eastern pier plaque and the cargo bar, sized to text.
    const bannerText = `${dock.name} drifts in ${mins}:${secs}`;
    ctx.font = 'bold 17px Georgia, serif';
    const bannerW = Math.max(236, ctx.measureText(bannerText).width + 44);
    plaque(ctx, 1120 - bannerW / 2, 500, bannerW, 34, '#a82e1c');
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(bannerText, 1120, 518);
    // Dashed trade route from the shell to the dock.
    ctx.strokeStyle = 'rgba(255,246,200,0.9)'; ctx.lineWidth = 4;
    ctx.setLineDash([12, 10]); ctx.lineDashOffset = -phase * 26;
    ctx.beginPath();
    ctx.moveTo(856, 548);
    ctx.quadraticCurveTo(880, 600, ember.seaX - 66, ember.seaY + 6);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  drawTurtleBody(ctx, phase);

  // District ground tints + connecting stone paths, clipped to the shell.
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(SHELL.cx, SHELL.cy, SHELL.rx - 20, SHELL.ry - 20, SHELL.tilt, 0, Math.PI * 2);
  ctx.clip();
  for (const d of DISTRICTS) ellipse(ctx, d.x, d.y + 8, 148, 104, SHELL.tilt, d.ground);
  ctx.strokeStyle = '#e3c88f'; ctx.lineWidth = 30; ctx.lineCap = 'round';
  const pathPairs = [[0, 2], [2, 4], [0, 1], [1, 3], [3, 4], [2, 3], [0, 3]];
  for (const [a, b] of pathPairs) {
    ctx.beginPath();
    ctx.moveTo(DISTRICTS[a].x, DISTRICTS[a].y + 30);
    ctx.quadraticCurveTo(540, 400, DISTRICTS[b].x, DISTRICTS[b].y + 30);
    ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(762, 452); ctx.quadraticCurveTo(820, 380, HARBOR_BELL.x, HARBOR_BELL.y + 40); ctx.stroke();
  ctx.strokeStyle = 'rgba(160,125,70,0.5)'; ctx.lineWidth = 3; ctx.setLineDash([4, 14]);
  for (const [a, b] of pathPairs) {
    ctx.beginPath();
    ctx.moveTo(DISTRICTS[a].x, DISTRICTS[a].y + 30);
    ctx.quadraticCurveTo(540, 400, DISTRICTS[b].x, DISTRICTS[b].y + 30);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // Market square at the shell's heart.
  ellipse(ctx, 545, 402, 74, 46, 0, '#ecd29a');
  ctx.strokeStyle = '#c9a55e'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(545, 402, 74, 46, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(545, 402, 44, 27, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();

  for (const t of TREES) drawTree(ctx, t);
  const sortedHouses = [...HOUSES].sort((a, b) => a.y - b.y);
  for (const h of sortedHouses) drawHouse(ctx, h);

  drawSpiceDome(ctx);
  drawWindmill(ctx, phase);
  drawLighthouse(ctx, phase);
  drawFountain(ctx, phase);
  drawMotherTree(ctx, phase);
  drawNetArch(ctx);
  drawLanternStrings(ctx, phase);
  drawBellTower(ctx, phase, bellGlow);

  for (const pier of PIERS) drawPier(ctx, pier, phase, !boatMode);

  // Stalls, merchants behind them, crowd milling in front.
  const districtOf = (id) => DISTRICTS.find((d) => d.id === id);
  for (const m of MERCHANTS) {
    drawCharacter(ctx, m.x, m.y - 16, {
      coat: m.coat, hat: m.hat, scale: 1.02, walkPhase: phase * 2 + m.x,
    });
    drawStall(ctx, m, districtOf(m.district));
    if (nearMerchantId === m.id) {
      ctx.strokeStyle = '#f4c542'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(m.x, m.y + 34, 56, 17, 0, 0, Math.PI * 2); ctx.stroke();
    }
  }
  for (const c of CROWD) {
    drawCharacter(ctx, c.x, c.y, {
      coat: c.coat, hat: c.hat, scale: c.scale,
      walkPhase: phase * 6 + c.phase, walking: true,
      dir: Math.sin(phase * 0.7 + c.phase) > 0 ? 1 : -1,
    });
  }

  // District name plaques on posts. Cloth Arcade's is nudged right/down
  // clear of the Mother Mango canopy and the player's cover position.
  const plaqueOffsets = { cloth: { dx: 44, dy: 88 } };
  for (const d of DISTRICTS) {
    const off = plaqueOffsets[d.id] ?? { dx: 0, dy: 70 };
    const px = d.x + off.dx, py = d.y + off.dy;
    ctx.strokeStyle = WOOD_DARK; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px, py + 26); ctx.lineTo(px, py + 4); ctx.stroke();
    ctx.font = 'bold 16px Georgia, serif';
    const w = ctx.measureText(d.name).width + 30;
    plaque(ctx, px - w / 2, py, w, 27, d.plaque);
    ctx.fillStyle = CREAM; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(d.name, px, py + 14);
  }

  drawTurtleHead(ctx, phase);

  // Player (on foot, or in the little boat): ~1.45x the crowd in a bright
  // pink coat no merchant wears, so the hero never gets lost in the market.
  if (player) {
    if (boatMode) {
      drawBoat(ctx, player.x, player.y, phase, true, {
        coat: '#ff3860', hat: '#ffd93b', scale: 1.3, player: true,
        walkPhase: phase * 6, walking: player.walking, dir: player.dir,
      });
    } else {
      // Bold double gold ring so the hero reads instantly at thumbnail size.
      ellipse(ctx, player.x, player.y + 28, 38, 14, 0, 'rgba(244,197,66,0.5)');
      ctx.strokeStyle = '#f4c542'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(player.x, player.y + 28, 38, 14, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(player.x, player.y + 28, 30, 10.5, 0, 0, Math.PI * 2); ctx.stroke();
      drawCharacter(ctx, player.x, player.y, {
        coat: '#ff3860', hat: '#ffd93b', scale: 1.45, player: true,
        walkPhase: player.walkPhase, walking: player.walking, dir: player.dir,
      });
    }
    // Bobbing gold marker directly above the head (a down-arrow while a
    // quest is open, a diamond otherwise) plus the dashed quest route.
    const bounce = Math.sin(phase * 5) * 5;
    const markerY = player.y - (boatMode ? 98 : 84) + bounce;
    ctx.save();
    ctx.translate(player.x, markerY);
    ctx.beginPath();
    if (questTarget) {
      ctx.moveTo(0, 20); ctx.lineTo(-16, -4); ctx.lineTo(-6, -4);
      ctx.lineTo(-6, -16); ctx.lineTo(6, -16); ctx.lineTo(6, -4); ctx.lineTo(16, -4);
    } else {
      ctx.moveTo(0, -13); ctx.lineTo(10, 0); ctx.lineTo(0, 13); ctx.lineTo(-10, 0);
    }
    ctx.closePath();
    ctx.fillStyle = '#ffd93b'; ctx.fill();
    ctx.strokeStyle = '#8a5a10'; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.restore();
    if (questTarget) {
      ctx.strokeStyle = 'rgba(244,197,66,0.85)'; ctx.lineWidth = 3.4;
      ctx.setLineDash([9, 9]); ctx.lineDashOffset = -phase * 30;
      ctx.beginPath(); ctx.moveTo(player.x, player.y + 16);
      ctx.quadraticCurveTo((player.x + questTarget.x) / 2, Math.min(player.y, questTarget.y) - 40,
        questTarget.x, questTarget.y + 26);
      ctx.stroke(); ctx.setLineDash([]);
    }
  }

  // Shouted price bubbles over chosen stalls.
  for (const id of bubbleMerchantIds) {
    const m = MERCHANTS.find((mm) => mm.id === id);
    if (m) drawBubble(ctx, m.x, m.y - 62, goodById(m.stock[0]), heading, minute);
  }

  // Final label layer: the Harbor Bell plaque on top of everything.
  drawBellPlaque(ctx);
}
