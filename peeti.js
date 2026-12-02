/* Peeti web: the doodle pet, the five backgrounds, and the free Focus timer.
   The pet drawing is a port of the app's PetSprite, so a name draws the same Peeti here as on the phone. */
(() => {
'use strict';

// Set this once the app is live in the App Store.
const APP_STORE_URL = '';

const qs = new URLSearchParams(location.search);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s) => document.querySelector(s);
const rgba = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

const C = {
  plum: [26, 20, 77], aqua: [51, 204, 242], red: [242, 38, 51], orange: [255, 140, 26],
  yellow: [255, 230, 38], lime: [102, 217, 51], blue: [38, 89, 255], pink: [255, 107, 179],
  purple: [128, 64, 230], skyPop: [107, 184, 255], white: [255, 255, 255], black: [0, 0, 0],
};
const RAINBOW = [C.red, C.orange, C.yellow, C.lime, C.aqua, C.blue, C.purple];
const INK = rgba(C.plum);

/* ---------- Repeatable "random" numbers (same recipe as the app) ---------- */

const M64 = (n) => BigInt.asUintN(64, n);
class Dice {
  constructor(seed) { this.s = M64(BigInt(seed)); }
  roll() {
    this.s = M64(this.s * 6364136223846793005n + 1442695040888963407n);
    return Number((this.s >> 33n) % 10000n) / 10000;
  }
}

function nameSeed(name) {
  const cleaned = name.trim().toLowerCase();
  let h = 14695981039346656037n;
  for (const b of new TextEncoder().encode(cleaned)) {
    h ^= BigInt(b);
    h = M64(h * 1099511628211n);
  }
  h ^= h >> 33n; h = M64(h * 0xff51afd7ed558ccdn);
  h ^= h >> 33n; h = M64(h * 0xc4ceb9fe1a85ec53n);
  h ^= h >> 33n;
  return h;
}

const EARS = ['none', 'round', 'pointy', 'antenna', 'tuft'];
const MARKS = ['none', 'belly', 'stripes', 'spots'];
const traitCache = new Map();
function traitsFor(name) {
  const key = name.trim().toLowerCase();
  if (traitCache.has(key)) return traitCache.get(key);
  const d = new Dice(nameSeed(name));
  for (let i = 0; i < 4; i++) d.roll();
  const t = {};
  t.width = 26 + d.roll() * 12;
  t.height = 21 + d.roll() * 15;
  t.eggTop = d.roll() * 0.38;
  t.lean = (d.roll() - 0.5) * 12;
  t.earSize = 0.7 + d.roll() * 0.7;
  t.ears = EARS[Math.floor(d.roll() * EARS.length) % EARS.length];
  t.marks = MARKS[Math.floor(d.roll() * MARKS.length) % MARKS.length];
  t.wobble = 1 + d.roll();
  t.lumps = [];
  for (let i = 0; i < 12; i++) t.lumps.push(1 + (d.roll() - 0.5) * 0.34);
  traitCache.set(key, t);
  return t;
}

/* ---------- The pet ---------- */

function faceFor(o, blinking) {
  if (o.act === 'eat') return { l: 'happy', r: 'happy', m: (o.af % 2 === 0) ? 'open' : 'smile' };
  if (o.act === 'wash') return { l: 'closed', r: 'closed', m: 'smile' };
  if (o.act === 'love') return { l: 'happy', r: 'happy', m: 'smile' };
  if (o.act === 'meditate') return { l: 'closed', r: 'closed', m: 'flat' };
  if (o.action === 'read') return { l: 'open', r: 'open', m: 'flat', glasses: true };
  if (o.action === 'party') return { l: 'happy', r: 'happy', m: 'open' };
  const mood = o.mood;
  let eyes;
  if (blinking || mood === 'sleepy') eyes = 'closed';
  else if (mood === 'happy') eyes = 'happy';
  else if (mood === 'sick') eyes = 'cross';
  else eyes = 'open';
  const mouth = { happy: 'smile', active: 'wide', okay: 'flat', sad: 'frown', angry: 'frown', sick: 'frown', sleepy: 'small' }[mood];
  return { l: eyes, r: eyes, m: mouth, brows: mood === 'angry' && !blinking };
}

/* Draws one frame of the pet into a square of `cssSide` css pixels (the context is already scaled to css px). */
function drawPet(ctx, cssSide, o) {
  const unit = cssSide / 100;
  const tick = o.tick | 0;
  const traits = traitsFor(o.name);
  const penW = Math.max(1.6 / unit, 2.6);
  const bodyColor = rgba(o.color || C.aqua);
  const mood = o.mood || 'happy';

  const lively = mood !== 'sick' && mood !== 'sleepy';
  const quick = mood === 'active' || mood === 'angry';
  const hop = o.still ? false : lively && (quick ? tick % 2 === 0 : Math.floor(tick / 2) % 2 === 0);
  const blinking = o.still ? false : (tick % 16) >= 14;

  const variant = BigInt(Math.abs(tick) % 3 + 1);
  const shake = new Dice(M64(nameSeed(o.name) + variant * 0x9E3779B97F4A7C15n));
  for (let i = 0; i < 3; i++) shake.roll();

  ctx.save();
  ctx.scale(unit, unit);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const curve = (pts, closed) => {
    const p = new Path2D();
    const n = pts.length;
    if (n < 2) return p;
    p.moveTo(pts[0][0], pts[0][1]);
    const last = closed ? n : n - 1;
    for (let i = 0; i < last; i++) {
      const before = closed ? pts[(i - 1 + n) % n] : pts[Math.max(i - 1, 0)];
      const start = pts[i];
      const end = pts[(i + 1) % n];
      const after = closed ? pts[(i + 2) % n] : pts[Math.min(i + 2, n - 1)];
      p.bezierCurveTo(
        start[0] + (end[0] - before[0]) / 6, start[1] + (end[1] - before[1]) / 6,
        end[0] - (after[0] - start[0]) / 6, end[1] - (after[1] - start[1]) / 6,
        end[0], end[1]);
    }
    if (closed) p.closePath();
    return p;
  };
  const shaky = (pts, amount) => pts.map((p) => {
    const dx = (shake.roll() - 0.5) * 2 * amount * traits.wobble;
    const dy = (shake.roll() - 0.5) * 2 * amount * traits.wobble;
    return [p[0] + dx, p[1] + dy];
  });
  const pen = (grid, opt = {}) => {
    const { closed = false, width = penW, color = INK, amount = 1.1 } = opt;
    let pts = grid.map((p) => [p[0], p[1]]);
    if (pts.length === 2) {
      const mid = [(pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2];
      const bow = (shake.roll() - 0.5) * 2.4;
      pts.splice(1, 0, [mid[0] + bow * 0.5, mid[1] + bow]);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(curve(shaky(pts, amount), closed));
  };
  const blob = (cx, cy, rx, ry, opt = {}) => {
    const { fill = null, outline = true, width = penW * 0.85 } = opt;
    const grid = [];
    for (let s = 0; s < 8; s++) {
      const a = s * Math.PI / 4;
      grid.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
    }
    const path = curve(shaky(grid, 0.35), true);
    if (fill) { ctx.fillStyle = fill; ctx.fill(path); }
    if (outline) { ctx.strokeStyle = INK; ctx.lineWidth = width; ctx.stroke(path); }
  };
  const poly = (grid, fill, width = penW, amount = 0.3) => {
    const pts = shaky(grid, amount);
    const p = new Path2D();
    pts.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])));
    p.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(p); }
    ctx.strokeStyle = INK; ctx.lineWidth = width; ctx.stroke(p);
  };

  const lift = hop ? -4 : 0;
  const cx = 50;
  const cy = 60 + lift;
  const rx = traits.width;
  const ry = traits.height;

  // Body outline from the name's fixed bumps.
  const rim = [];
  traits.lumps.forEach((bump, i) => {
    const a = i * 2 * Math.PI / traits.lumps.length - Math.PI / 2;
    const top = Math.max(0, -Math.sin(a));
    const bottom = Math.max(0, Math.sin(a));
    const wScale = 1 - traits.eggTop * top;
    const hScale = 1 - 0.08 * bottom;
    rim.push([cx + Math.cos(a) * rx * bump * wScale + traits.lean * top, cy + Math.sin(a) * ry * bump * hScale]);
  });

  // Ears and other bits behind the body.
  const earY = cy - ry * 0.82;
  if (traits.ears === 'round') {
    for (const side of [-1, 1]) blob(cx + side * rx * 0.55 + traits.lean * 0.7, earY, 8 * traits.earSize, 8 * traits.earSize, { fill: bodyColor });
  } else if (traits.ears === 'pointy') {
    for (const side of [-1, 1]) {
      const bx = cx + side * rx * 0.5 + traits.lean * 0.7;
      const big = traits.earSize;
      const tri = shaky([[bx - 8, earY + 6], [bx + side * 2, earY - 13 * big], [bx + 8, earY + 4]], 0.4);
      const path = curve(tri, true);
      ctx.fillStyle = bodyColor; ctx.fill(path);
      ctx.strokeStyle = INK; ctx.lineWidth = penW; ctx.stroke(path);
    }
  } else if (traits.ears === 'antenna') {
    const reach = traits.earSize * 3;
    pen([[cx + traits.lean * 0.7, cy - ry + 2], [cx + 3 + traits.lean, cy - ry - 8 - reach], [cx + 1 + traits.lean, cy - ry - 15 - reach]]);
    blob(cx + 1 + traits.lean, cy - ry - 18 - reach, 4.5, 4.5, { fill: rgba(C.yellow) });
  } else if (traits.ears === 'tuft') {
    for (let i = 0; i < 3; i++) {
      const dx = (i - 1) * 5;
      pen([[cx + dx, cy - ry + 1], [cx + dx * 1.5, cy - ry - 8]]);
    }
  }

  // Feet.
  for (const side of [-1, 1]) blob(cx + side * rx * 0.42, cy + ry * 0.93, 7, 3.6, { fill: bodyColor });

  // Body fill (a touch off-register), markings, shine and hatching.
  ctx.fillStyle = bodyColor;
  ctx.fill(curve(rim.map((p) => [p[0] + 1.8, p[1] + 1.4]), true));

  if (traits.marks === 'belly') {
    blob(cx + 1, cy + ry * 0.38, rx * 0.46, ry * 0.36, { fill: rgba(C.white, 0.5), outline: false });
  } else if (traits.marks === 'stripes') {
    for (let i = 0; i < 2; i++) {
      const dx = i * 8 - 4;
      pen([[cx + dx - 2, cy - ry * 0.85], [cx + dx + 1, cy - ry * 0.48]], { width: penW * 1.5, color: rgba(C.black, 0.28) });
    }
  } else if (traits.marks === 'spots') {
    blob(cx - rx * 0.62, cy + ry * 0.36, 5, 4.5, { fill: rgba(C.black, 0.2), outline: false });
    blob(cx + rx * 0.5, cy - ry * 0.4, 4, 3.6, { fill: rgba(C.black, 0.2), outline: false });
  }
  pen([[cx - rx * 0.62, cy - ry * 0.18], [cx - rx * 0.54, cy - ry * 0.5], [cx - rx * 0.3, cy - ry * 0.72]],
    { width: penW * 1.4, color: rgba(C.white, 0.8), amount: 0.3 });
  for (let i = 0; i < 3; i++) {
    const shift = i * 3.2;
    pen([[cx + rx * 0.42 + shift, cy + ry * 0.5], [cx + rx * 0.3 + shift, cy + ry * 0.78]],
      { width: penW * 0.6, color: rgba(C.black, 0.3), amount: 0.25 });
  }

  // Outline drawn twice with a different wobble, like a sketch.
  pen(rim, { closed: true, amount: 1.4 });
  pen(rim, { closed: true, width: penW * 0.55, color: rgba(C.plum, 0.7), amount: 2.0 });

  // Face.
  const look = faceFor({ mood, action: o.action, act: o.act, af: o.af | 0 }, blinking);
  const eyeDX = rx * 0.36;
  const eyeY = cy - ry * 0.12;
  const mouthY = cy + ry * 0.3;

  const flushed = mood === 'angry';
  const cheek = rgba(flushed ? C.red : C.orange, 0.55);
  blob(cx - rx * 0.7, cy + ry * 0.14, 4.6, 3.2, { fill: cheek, outline: false });
  blob(cx + rx * 0.7, cy + ry * 0.14, 4.6, 3.2, { fill: cheek, outline: false });

  const drawEye = (x, style) => {
    if (style === 'closed') pen([[x - 4.2, eyeY], [x, eyeY + 1.6], [x + 4.2, eyeY]]);
    else if (style === 'happy') pen([[x - 4.2, eyeY + 2], [x - 2, eyeY - 1.6], [x + 2, eyeY - 1.6], [x + 4.2, eyeY + 2]]);
    else if (style === 'cross') {
      pen([[x - 3.5, eyeY - 3.5], [x + 3.5, eyeY + 3.5]]);
      pen([[x + 3.5, eyeY - 3.5], [x - 3.5, eyeY + 3.5]]);
    } else {
      blob(x, eyeY, 4.2, 4.6, { fill: INK });
      blob(x - 1.4, eyeY - 1.6, 1.3, 1.3, { fill: '#fff', outline: false });
    }
  };
  drawEye(cx - eyeDX, look.l);
  drawEye(cx + eyeDX, look.r);

  if (look.glasses) {
    blob(cx - eyeDX, eyeY, 8.2, 8, { fill: rgba(C.white, 0.25) });
    blob(cx + eyeDX, eyeY, 8.2, 8, { fill: rgba(C.white, 0.25) });
    pen([[cx - eyeDX + 8, eyeY - 1], [cx + eyeDX - 8, eyeY - 1]]);
  }
  if (look.brows) {
    pen([[cx - eyeDX - 5, eyeY - 9], [cx - eyeDX + 4, eyeY - 5.5]], { width: penW * 1.3 });
    pen([[cx + eyeDX + 5, eyeY - 9], [cx + eyeDX - 4, eyeY - 5.5]], { width: penW * 1.3 });
  }

  switch (look.m) {
    case 'smile': pen([[cx - 7, mouthY - 1], [cx - 3, mouthY + 2.6], [cx + 3, mouthY + 2.6], [cx + 7, mouthY - 1]]); break;
    case 'wide': blob(cx, mouthY + 2, 5.2, 4.6, { fill: rgba(C.red) }); break;
    case 'flat': pen([[cx - 4, mouthY + 2], [cx + 4, mouthY + 2]]); break;
    case 'frown': pen([[cx - 6, mouthY + 3], [cx - 2, mouthY], [cx + 2, mouthY], [cx + 6, mouthY + 3]]); break;
    case 'small': blob(cx, mouthY + 2, 2.2, 2.5, { fill: INK }); break;
    case 'open': blob(cx, mouthY + 3, 5, 6, { fill: rgba(C.red) }); break;
  }


  // Care effects for the TV demo: food, bubbles, hearts, sparkles.
  if (o.act) {
    const f = o.af | 0, p = o.ap || 0;
    const star = (x, y, s, fill) => {
      const q = new Path2D();
      q.moveTo(x, y - s); q.quadraticCurveTo(x, y, x + s, y); q.quadraticCurveTo(x, y, x, y + s);
      q.quadraticCurveTo(x, y, x - s, y); q.quadraticCurveTo(x, y, x, y - s);
      ctx.fillStyle = fill; ctx.fill(q);
    };
    const heart = (x, y, s) => {
      const q = new Path2D();
      q.moveTo(x, y + s * 0.9);
      q.bezierCurveTo(x - s * 1.6, y - s * 0.2, x - s * 0.8, y - s * 1.3, x, y - s * 0.4);
      q.bezierCurveTo(x + s * 0.8, y - s * 1.3, x + s * 1.6, y - s * 0.2, x, y + s * 0.9);
      ctx.fillStyle = rgba(C.pink); ctx.fill(q);
      ctx.strokeStyle = INK; ctx.lineWidth = penW * 0.6; ctx.stroke(q);
    };
    if (o.act === 'eat') {
      const s = 7 * (1 - p * 0.65);
      const fx = cx + 24 - p * 15, fy = mouthY - 2 - Math.sin(p * Math.PI) * 4;
      blob(fx, fy, s, s, { fill: rgba(C.red) });
      pen([[fx, fy - s], [fx + 1.5, fy - s - 3]], { width: penW * 0.6, amount: 0.1 });
      blob(fx + 2.5, fy - s - 2, 2.2, 1.3, { fill: rgba(C.lime), outline: false });
      for (let i = 0; i < 3; i++) {
        const k = (f + i * 2) % 6;
        blob(cx - 9 + i * 9 + (k % 2) * 2, mouthY + 6 + k * 1.2, 1.2, 1.2, { fill: rgba(C.yellow), outline: false });
      }
    } else if (o.act === 'wash') {
      for (let i = 0; i < 7; i++) {
        const bx = cx + (i - 3) * 11 + Math.sin(f / 2 + i) * 3;
        const by = cy + ry + 6 - ((f * 6 + i * 19) % 80);
        const br = 2.6 + (i % 3) * 1.6;
        blob(bx, by, br, br, { fill: rgba(C.white, 0.55), width: penW * 0.55 });
      }
      if (p > 0.7) { star(cx - rx * 0.8, cy - ry * 0.6, 5, rgba(C.white)); star(cx + rx * 0.7, cy - ry * 0.2, 4, rgba(C.yellow)); }
    } else if (o.act === 'love') {
      for (let i = 0; i < 4; i++) {
        const ph = ((f + i * 3) % 12) / 12;
        heart(cx + (i - 1.5) * 15 + Math.sin(ph * 6) * 3, cy - ry * 0.4 - ph * 38, 3.4 + (i % 2) * 1.5);
      }
    } else if (o.act === 'meditate') {
      for (let i = 0; i < 4; i++) {
        const a = f / 5 + i * (Math.PI / 2);
        star(cx + Math.cos(a) * (rx + 12), cy - ry * 0.2 + Math.sin(a) * (ry * 0.8), 3.5 + (i % 2) * 1.5, rgba(i % 2 ? C.yellow : C.skyPop));
      }
      pen([[cx - 14, cy + ry + 6], [cx + 14, cy + ry + 6]], { width: penW * 0.6, color: rgba(C.skyPop, 0.9), amount: 0.2 });
    }
  }

  // One rainbow bead for every day lived, in an arc over the head.
  const days = clamp(o.ageDays || 0, 0, 30);
  for (let day = 0; day < days; day++) {
    const progress = day / 29;
    const side = day % 2 === 0 ? 1 : -1;
    const step = Math.floor((day + 1) / 2);
    const theta = -Math.PI / 2 + side * step * (Math.PI / 31);
    const top = Math.max(0, -Math.sin(theta));
    const ringX = (rx + 10) * (1 - traits.eggTop * 0.5 * top);
    const ringY = ry + 10;
    const bx = cx + traits.lean * 0.7 * top + Math.cos(theta) * ringX;
    const by = cy + Math.sin(theta) * ringY;
    const r = 1.7 - 0.7 * progress;
    blob(bx, by, r, r, { fill: rgba(RAINBOW[day % RAINBOW.length]), outline: false });
  }

  // A cozy blanket when napping.
  if (o.napping) {
    const top = cy + ry * 0.52;
    const bottom = cy + ry * 1.03;
    const half = rx * 1.12;
    const blanket = shaky([[cx - half, top + 2], [cx - half * 0.4, top - 1], [cx + half * 0.4, top + 1],
      [cx + half, top - 1], [cx + half * 1.02, bottom], [cx - half * 1.02, bottom]], 0.5);
    const shape = curve(blanket, true);
    ctx.fillStyle = rgba(C.skyPop); ctx.fill(shape);
    ctx.strokeStyle = INK; ctx.lineWidth = penW; ctx.stroke(shape);
    for (let i = 0; i < 4; i++) {
      const x = cx - half * 0.6 + i * half * 0.4;
      pen([[x, top + 6], [x + 2, top + 10], [x, top + 14]], { width: penW * 0.55, color: rgba(C.white, 0.9), amount: 0.2 });
    }
    blob(cx - half * 0.55, bottom - 5, 2.2, 2.2, { fill: rgba(C.yellow), outline: false });
    blob(cx + half * 0.5, top + 9, 2.2, 2.2, { fill: rgba(C.yellow), outline: false });
  }

  // A graduation cap with a tassel.
  if (o.graduated) {
    const capX = cx + traits.lean * 0.7;
    const capY = cy - ry + 3;
    const flat = (pts, fill) => {
      const p = new Path2D();
      pts.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])));
      p.closePath();
      ctx.fillStyle = fill; ctx.fill(p);
      return p;
    };
    flat([[capX - 8, capY - 2], [capX - 8, capY + 6], [capX + 8, capY + 6], [capX + 8, capY - 2]], INK);
    const board = flat([[capX - 18, capY - 4], [capX, capY - 11], [capX + 18, capY - 4], [capX, capY + 3]], 'rgb(36,31,77)');
    ctx.strokeStyle = INK; ctx.lineWidth = penW * 0.8; ctx.stroke(board);
    pen([[capX, capY - 4], [capX + 15, capY - 4], [capX + 17, capY + 6]], { width: penW * 0.7, color: rgba(C.yellow), amount: 0.1 });
    blob(capX + 17, capY + 8, 2, 2.6, { fill: rgba(C.yellow) });
  }

  // A little desk with a laptop and mug, for the Focus timer.
  if (o.desk) {
    const topY = 77;
    poly([[7, topY], [93, topY], [96, topY + 7], [4, topY + 7]], 'rgb(224,120,40)', penW, 0.2);
    poly([[9, topY + 7], [91, topY + 7], [91, 104], [9, 104]], 'rgb(204,82,10)', penW, 0.2);
    // laptop
    poly([[60, topY - 17], [84, topY - 17], [84, topY - 1], [60, topY - 1]], 'rgb(199,235,255)', penW * 0.8, 0.15);
    pen([[57, topY], [87, topY]], { width: penW * 1.1, amount: 0.15 });
    pen([[64, topY - 12], [78, topY - 12]], { width: penW * 0.5, amount: 0.1, color: rgba(C.plum, 0.6) });
    pen([[64, topY - 8], [74, topY - 8]], { width: penW * 0.5, amount: 0.1, color: rgba(C.plum, 0.6) });
    // mug
    poly([[16, topY - 9], [28, topY - 9], [27, topY], [17, topY]], 'rgb(255,107,179)', penW * 0.8, 0.12);
    pen([[28, topY - 7], [32, topY - 6], [28, topY - 2]], { width: penW * 0.7, amount: 0.1 });
    if (o.steam) {
      const s = Math.sin(tick / 2) * 1.2;
      pen([[20, topY - 12], [21 + s, topY - 16], [20, topY - 20]], { width: penW * 0.5, color: rgba(C.white, 0.9), amount: 0.1 });
      pen([[25, topY - 12], [24 - s, topY - 16], [25, topY - 20]], { width: penW * 0.5, color: rgba(C.white, 0.9), amount: 0.1 });
    }
  }

  // Zzz for a napping Peeti.
  if (o.napping && o.zzz) {
    const phase = (tick % 8) / 8;
    ctx.fillStyle = INK;
    ctx.font = `900 italic ${7 + phase * 3}px ui-rounded, "Trebuchet MS", sans-serif`;
    ctx.fillText('z', 76 + phase * 4, 36 - phase * 8);
    ctx.font = `900 italic ${10 + phase * 3}px ui-rounded, "Trebuchet MS", sans-serif`;
    ctx.fillText('Z', 84 + phase * 3, 26 - phase * 6);
  }

  ctx.restore();
}

/* ---------- Canvas helpers ---------- */

function fit(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const r = canvas.getBoundingClientRect();
  const css = Math.max(1, Math.round(Math.min(r.width, r.height || r.width)));
  canvas.width = Math.round(css * dpr);
  canvas.height = Math.round(css * dpr);
  return { dpr, css };
}

function paintPet(canvas, dims, opts) {
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(dims.dpr, 0, 0, dims.dpr, 0, 0);
  drawPet(ctx, dims.css, opts);
}

/* ---------- Backgrounds ---------- */

const glow = (ctx, x, y, r, col, alpha) => {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(col, alpha));
  g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
};
const lin = (ctx, h, stops) => {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  stops.forEach(([at, col]) => g.addColorStop(at, `rgb(${col[0]},${col[1]},${col[2]})`));
  return g;
};
const wrap = (v, span) => ((v % span) + span) % span;

const Backgrounds = {
  space: {
    fps: 12,
    init(w, h) {
      const count = clamp(Math.round(45 * (w * h) / (390 * 844)), 45, 170);
      const d = new Dice(42);
      const stars = [];
      for (let i = 0; i < count; i++) stars.push({ x: d.roll() * w, y: d.roll() * h, speed: 0.3 + d.roll() * 0.6 });
      return { stars, lanes: {} };
    },
    draw(ctx, w, h, t, s) {
      const px = 4;
      ctx.fillStyle = 'rgb(3,3,10)';
      ctx.fillRect(0, 0, w, h);
      const block = (x, y, col, a = 1, span = 1) => {
        ctx.fillStyle = rgba(col, a);
        ctx.fillRect(Math.round(x / px) * px, Math.round(y / px) * px, px * span, px * span);
      };
      const colors = [C.white, C.white, C.white, C.yellow, C.aqua];
      s.stars.forEach((st, i) => {
        const col = colors[i % colors.length];
        const dim = Math.sin(t * st.speed + i) < -0.6;
        if (i % 9 === 0) {
          const arm = dim ? 0.2 : 0.6;
          block(st.x, st.y, col);
          block(st.x - px, st.y, col, arm); block(st.x + px, st.y, col, arm);
          block(st.x, st.y - px, col, arm); block(st.x, st.y + px, col, arm);
        } else {
          block(st.x, st.y, col, dim ? 0.2 : (i % 3 === 0 ? 0.55 : 1));
        }
      });
      // A comet or a little spaceship, once a minute, first one soon after the page loads.
      const T = t + 53, every = 60, lasts = 7;
      const cycle = Math.floor(T / every);
      const phase = T - cycle * every;
      if (phase >= lasts) return;
      const p = phase / lasts;
      if (s.lanes[cycle] === undefined) s.lanes[cycle] = new Dice(cycle + 99).roll();
      const lane = h * (0.08 + s.lanes[cycle] * 0.4);
      if (cycle % 2 === 0) {
        const travel = w + 240, drop = h * 0.18;
        const hx = w + 60 - p * travel, hy = lane + p * drop, slope = drop / travel;
        for (let step = 14; step >= 1; step--) {
          const off = step * px * 1.5;
          const fade = 1 - step / 15;
          const col = step < 4 ? C.white : (step < 9 ? C.aqua : C.blue);
          block(hx + off, hy - off * slope, col, fade);
        }
        block(hx, hy, C.white, 1, 2);
      } else {
        const sprite = ['....cccc....', '...cwwccc...', '.gggggggggg.', 'gyggyggyggyg', '.dddddddddd.', '...d....d...'];
        const map = { c: C.aqua, w: C.white, g: [199, 199, 209], y: C.yellow, d: [115, 115, 133] };
        const sx = -60 + p * (w + 120), sy = lane + Math.sin(t * 3) * px * 2;
        sprite.forEach((line, row) => [...line].forEach((cell, col) => {
          if (map[cell]) block(sx + col * px, sy + row * px, map[cell]);
        }));
      }
    },
  },

  rainbow: {
    fps: 15,
    init(w, h) {
      const sd = new Dice(5), stars = [];
      for (let i = 0; i < 18; i++) stars.push({ x: sd.roll() * w, y: sd.roll() * h * 0.28, r: 0.8 + sd.roll() * 1.6, a: 0.35 + sd.roll() * 0.4 });
      const cd = new Dice(64), clouds = [];
      for (let i = 0; i < 7; i++) clouds.push({ x: cd.roll() * w, y: h * (0.12 + cd.roll() * 0.55), len: w * (0.35 + cd.roll() * 0.4), th: 10 + cd.roll() * 14 });
      return { stars, clouds };
    },
    draw(ctx, w, h, t, s) {
      ctx.fillStyle = lin(ctx, h, [[0, [41, 33, 107]], [0.22, [107, 56, 158]], [0.45, [219, 87, 143]], [0.64, [255, 143, 97]], [0.82, [255, 204, 122]], [1, [255, 235, 173]]]);
      ctx.fillRect(0, 0, w, h);
      s.stars.forEach((st, i) => {
        ctx.fillStyle = `rgba(255,255,255,${st.a * (0.75 + 0.25 * Math.sin(t * 0.8 + i))})`;
        ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, 6.2832); ctx.fill();
      });
      const sx = w * 0.5, sy = h * 0.60;
      glow(ctx, sx, sy, w * 0.9, [255, 217, 128], 0.65);
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, 46);
      g.addColorStop(0, 'rgb(255,250,204)'); g.addColorStop(1, 'rgb(255,214,115)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, 46, 0, 6.2832); ctx.fill();
      s.clouds.forEach((c, i) => {
        const x = wrap(c.x + t * (3 + i), w + c.len) - c.len / 2;
        const warm = c.y > h * 0.40;
        const col = warm ? [255, 199, 140] : [255, 158, 199];
        ctx.fillStyle = rgba(col, 0.35 + (i % 2 === 0 ? 0.15 : 0));
        ctx.beginPath(); ctx.ellipse(x, c.y + c.th / 2, c.len / 2, c.th / 2, 0, 0, 6.2832); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.beginPath(); ctx.ellipse(x, c.y + c.th * 0.35, c.len * 0.3, c.th * 0.35, 0, 0, 6.2832); ctx.fill();
      });
    },
  },

  ocean: {
    fps: 20,
    init(w, h) {
      const bd = new Dice(23), bubbles = [];
      for (let i = 0; i < 60; i++) bubbles.push({ r: 3 + bd.roll() * 9, x: bd.roll() * w, y: bd.roll() * h, sp: 8 + bd.roll() * 18 });
      const fd = new Dice(777), fish = [];
      for (let i = 0; i < 7; i++) fish.push({ y: h * (0.12 + fd.roll() * 0.72), sp: 18 + fd.roll() * 34, off: fd.roll() * 2000, dir: i % 2 ? -1 : 1, size: 0.8 + fd.roll() * 0.8, col: [C.orange, C.yellow, C.pink, C.lime][i % 4] });
      return { bubbles, fish };
    },
    draw(ctx, w, h, t, s) {
      const blues = [[115, 204, 255], [64, 158, 255], [31, 107, 250], [20, 77, 235], [26, 56, 204], [41, 92, 242]];
      const bh = h / blues.length;
      blues.forEach((b, i) => { ctx.fillStyle = `rgb(${b[0]},${b[1]},${b[2]})`; ctx.fillRect(0, i * bh, w, bh + 1); });
      s.bubbles.forEach((b) => {
        const y = h - wrap(h - b.y + t * b.sp, h + 20) + 10;
        const x = b.x + Math.sin(t + b.y) * 6;
        ctx.beginPath(); ctx.arc(x, y, b.r, 0, 6.2832);
        ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.5; ctx.stroke();
      });
      s.fish.forEach((f, i) => {
        const span = w + 160;
        const prog = wrap(t * f.sp + f.off, span);
        const x = f.dir > 0 ? prog - 80 : w + 80 - prog;
        const y = f.y + Math.sin(t * 1.3 + i) * 10;
        const k = 16 * f.size;
        ctx.save(); ctx.translate(x, y); ctx.scale(f.dir, 1);
        ctx.fillStyle = rgba(f.col); ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.ellipse(0, 0, k, k * 0.6, 0, 0, 6.2832); ctx.fill(); ctx.stroke();
        const wag = Math.sin(t * 8 + i) * k * 0.2;
        ctx.beginPath(); ctx.moveTo(-k * 0.9, 0); ctx.lineTo(-k * 1.7, -k * 0.6 + wag); ctx.lineTo(-k * 1.7, k * 0.6 + wag); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(k * 0.5, -k * 0.15, k * 0.2, 0, 6.2832); ctx.fill();
        ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(k * 0.55, -k * 0.15, k * 0.09, 0, 6.2832); ctx.fill();
        ctx.restore();
      });
      // two jellyfish
      for (let j = 0; j < 2; j++) {
        const x = w * (0.2 + j * 0.55) + Math.sin(t * 0.4 + j) * 30;
        const y = h * (0.3 + j * 0.2) + Math.sin(t * 0.9 + j * 2) * 22;
        const r = 26 + j * 8;
        ctx.fillStyle = rgba(j ? C.purple : C.pink, 0.7);
        ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(x, y, r, Math.PI, 0); ctx.quadraticCurveTo(x, y + 8, x - r, y); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = rgba(j ? C.purple : C.pink, 0.9); ctx.lineWidth = 3;
        for (let k = -2; k <= 2; k++) {
          ctx.beginPath(); ctx.moveTo(x + k * r * 0.35, y + 4);
          for (let q = 1; q <= 4; q++) ctx.lineTo(x + k * r * 0.35 + Math.sin(t * 3 + q + k) * 4, y + 4 + q * 10);
          ctx.stroke();
        }
      }
    },
  },

  lava: {
    fps: 20,
    init(w, h) {
      const cd = new Dice(905), clouds = [];
      for (let i = 0; i < 9; i++) clouds.push({ x: cd.roll() * w, y: h * (0.02 + cd.roll() * 0.16), r: 40 + cd.roll() * 60 });
      const ed = new Dice(611), embers = [];
      for (let i = 0; i < 38; i++) embers.push({ x: ed.roll() * w, sp: 14 + ed.roll() * 30, r: 1.2 + ed.roll() * 2.6, off: ed.roll() * 5000 });
      return { clouds, embers };
    },
    draw(ctx, w, h, t, s) {
      ctx.fillStyle = lin(ctx, h, [[0, [41, 3, 13]], [0.42, [140, 20, 15]], [0.70, [245, 92, 20]], [1, [255, 158, 31]]]);
      ctx.fillRect(0, 0, w, h);
      s.clouds.forEach((c) => {
        const dx = Math.sin(t * 0.08 + c.x) * 14;
        ctx.fillStyle = 'rgba(31,8,13,0.65)';
        ctx.beginPath(); ctx.ellipse(c.x + dx, c.y, c.r * 1.4, c.r * 0.5, 0, 0, 6.2832); ctx.fill();
        ctx.fillStyle = 'rgba(140,31,20,0.25)';
        ctx.beginPath(); ctx.ellipse(c.x + dx, c.y + c.r * 0.35, c.r, c.r * 0.25, 0, 0, 6.2832); ctx.fill();
      });
      const volcano = (cx, peakY, baseY, half, crater, ph) => {
        ctx.fillStyle = 'rgb(51,20,20)'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(cx - half, baseY); ctx.lineTo(cx - crater, peakY); ctx.lineTo(cx + crater, peakY); ctx.lineTo(cx + half, baseY); ctx.closePath(); ctx.fill(); ctx.stroke();
        glow(ctx, cx, peakY, crater * 3.4, [255, 140, 26], 0.55 + 0.15 * Math.sin(t * 1.5 + ph));
        ctx.fillStyle = 'rgb(255,166,38)';
        ctx.beginPath(); ctx.ellipse(cx, peakY, crater, crater * 0.28, 0, 0, 6.2832); ctx.fill();
        ctx.strokeStyle = `rgba(255,140,26,${0.6 + 0.3 * Math.sin(t * 2 + ph)})`; ctx.lineWidth = 4;
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath(); ctx.moveTo(cx + k * crater * 0.5, peakY + 4);
          ctx.quadraticCurveTo(cx + k * crater * 1.4, (peakY + baseY) / 2, cx + k * crater * 2.6, baseY - 4); ctx.stroke();
        }
      };
      volcano(w * 0.26, h * 0.32, h * 0.70, w * 0.42, 22, 0);
      volcano(w * 0.80, h * 0.46, h * 0.70, w * 0.30, 15, 1.7);
      ctx.fillStyle = 'rgb(36,15,18)'; ctx.fillRect(0, h * 0.70, w, h * 0.30);
      ctx.strokeStyle = `rgba(255,115,26,${0.8 + 0.2 * Math.sin(t * 1.3)})`; ctx.lineWidth = 5;
      for (let r = 0; r < 3; r++) {
        ctx.beginPath(); ctx.moveTo(0, h * (0.76 + r * 0.08));
        for (let x = 0; x <= w; x += 30) ctx.lineTo(x, h * (0.76 + r * 0.08) + Math.sin(x * 0.02 + t + r) * 5);
        ctx.stroke();
      }
      s.embers.forEach((e, i) => {
        const y = h - ((t * e.sp + e.off) % (h * 1.05));
        const x = e.x + Math.sin(t * 0.8 + i) * 16;
        const fade = clamp(y / (h * 0.8), 0, 1);
        const col = i % 3 === 0 ? C.yellow : [255, 128, 26];
        glow(ctx, x, y, e.r * 3.2, col, 0.45 * fade);
        ctx.fillStyle = rgba(col, 0.4 + 0.6 * fade);
        ctx.beginPath(); ctx.arc(x, y, e.r, 0, 6.2832); ctx.fill();
      });
      const lp = t % 13;
      if (lp < 0.3) { ctx.fillStyle = `rgba(255,240,230,${0.28 * (1 - lp / 0.3)})`; ctx.fillRect(0, 0, w, h); }
    },
  },

  cave: {
    fps: 15,
    init(w, h) {
      const d = new Dice(4242), slabs = [];
      for (let i = 0; i < 11; i++) {
        const sign = i % 2 === 0 ? 1 : -1;
        slabs.push({ x: d.roll() * w, y: h * (0.04 + d.roll() * 0.52), len: 200 + d.roll() * 260, th: 16 + d.roll() * 30, ang: sign * (0.18 + d.roll() * 0.42), a: 0.26 + d.roll() * 0.2 });
      }
      const sd = new Dice(515), drips = [];
      for (let i = 0; i < 11; i++) drips.push({ x: (i + 0.3 + sd.roll() * 0.4) / 11 * w, w: 14 + sd.roll() * 16, len: h * (0.05 + sd.roll() * 0.09) });
      const gd = new Dice(77), glints = [];
      for (let i = 0; i < 18; i++) glints.push({ x: gd.roll() * w, y: h * (0.08 + gd.roll() * 0.56), sp: 0.6 + gd.roll() * 1.2 });
      return { slabs, drips, glints };
    },
    draw(ctx, w, h, t, s) {
      ctx.fillStyle = lin(ctx, h, [[0, [214, 237, 252]], [0.55, [168, 209, 240]], [1, [122, 173, 219]]]);
      ctx.fillRect(0, 0, w, h);
      glow(ctx, w * 0.30, h * 0.20, w * 0.55, [153, 255, 199], 0.28 + 0.06 * Math.sin(t * 0.7));
      glow(ctx, w * 0.85, h * 0.35, w * 0.45, [179, 224, 255], 0.30);
      const slab = (x, y, len, th, ang, a) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
        ctx.fillStyle = `rgba(158,199,240,${a})`; ctx.strokeStyle = `rgba(255,255,255,${Math.min(1, a + 0.3)})`; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(-len / 2, -th / 2, len, th, th * 0.3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fillRect(-len / 2 + th * 0.3, -th / 2 + th * 0.18, len * 0.7, th * 0.22);
        ctx.restore();
      };
      s.slabs.forEach((b, i) => slab(b.x, b.y, b.len, b.th, b.ang, b.a + 0.05 * Math.sin(t * 0.5 + i)));
      for (let r = 0; r < 3; r++) {
        const sx = w * (0.10 + 0.34 * r) + Math.sin(t * 0.25 + r) * 18;
        ctx.fillStyle = `rgba(255,255,255,${0.10 + 0.04 * Math.sin(t * 0.6 + r * 2)})`;
        ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx + 70, 0); ctx.lineTo(sx + 70 + h * 0.35, h * 0.7); ctx.lineTo(sx + h * 0.35 - 20, h * 0.7); ctx.closePath(); ctx.fill();
      }
      // terraces of crystal blocks climbing in from both sides
      const terrace = (ox, oy, dir, sw, sh) => {
        for (let i = 0; i < 6; i++) {
          const x = ox + dir * i * sw, y = oy + i * sh;
          ctx.fillStyle = 'rgba(158,201,242,0.88)'; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.rect(dir > 0 ? x : x - sw, y, sw, h - y); ctx.fill(); ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.3)';
          ctx.fillRect(dir > 0 ? x : x - sw, y, sw, sh * 0.25);
        }
      };
      terrace(-10, h * 0.72, 1, w * 0.075, h * 0.055);
      terrace(w + 10, h * 0.74, -1, w * 0.07, h * 0.052);
      slab(w * 0.12, h * 0.30, w * 0.52, 34, -0.42, 0.7);
      slab(w * 0.90, h * 0.28, w * 0.50, 30, 0.40, 0.7);
      slab(w * 0.5, h * 0.06, w * 0.9, 40, 0.03, 0.6);
      s.drips.forEach((d) => {
        ctx.fillStyle = 'rgba(214,240,255,0.85)'; ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(d.x - d.w / 2, 0); ctx.lineTo(d.x + d.w / 2, 0); ctx.lineTo(d.x, d.len); ctx.closePath(); ctx.fill(); ctx.stroke();
      });
      s.glints.forEach((g, i) => {
        const a = Math.max(0, Math.sin(t * g.sp + i * 1.7));
        if (a < 0.2) return;
        const r = 3 + 5 * a;
        ctx.fillStyle = `rgba(255,255,255,${a})`;
        ctx.beginPath();
        ctx.moveTo(g.x, g.y - r); ctx.lineTo(g.x + r * 0.25, g.y - r * 0.25); ctx.lineTo(g.x + r, g.y); ctx.lineTo(g.x + r * 0.25, g.y + r * 0.25);
        ctx.lineTo(g.x, g.y + r); ctx.lineTo(g.x - r * 0.25, g.y + r * 0.25); ctx.lineTo(g.x - r, g.y); ctx.lineTo(g.x - r * 0.25, g.y - r * 0.25);
        ctx.closePath(); ctx.fill();
      });
    },
  },
};

const THEME_ORDER = ['space', 'ocean', 'lava', 'cave', 'rainbow'];
const bgCanvas = $('#bg');
const bgCtx = bgCanvas.getContext('2d');
let theme = 'space';
try { const saved = localStorage.getItem('peetiTheme'); if (THEME_ORDER.includes(saved)) theme = saved; } catch (e) { /* storage blocked */ }
const forced = qs.get('theme');
if (THEME_ORDER.includes(forced)) theme = forced;
let bgState = null, bgW = 0, bgH = 0, lastBg = 0;

function sizeBackground() {
  bgW = Math.min(window.innerWidth, 1920);
  bgH = Math.min(window.innerHeight, 1200);
  bgCanvas.width = bgW;
  bgCanvas.height = bgH;
  bgState = Backgrounds[theme].init(bgW, bgH);
  paintBackground(performance.now() / 1000);
}
function paintBackground(t) {
  Backgrounds[theme].draw(bgCtx, bgW, bgH, t, bgState);
}

function setTheme(name) {
  theme = name;
  document.body.dataset.theme = name;
  document.querySelectorAll('.themes [data-theme]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.theme === name)));
  try { localStorage.setItem('peetiTheme', name); } catch (e) { /* ignore */ }
  sizeBackground();
}
document.querySelectorAll('.themes [data-theme]').forEach((b) => b.addEventListener('click', () => setTheme(b.dataset.theme)));

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => { sizeBackground(); refit(); }, 150);
});

/* ---------- Hero pet controls ---------- */

const COLORS = [['Aqua', C.aqua], ['Purple', C.purple], ['Red', C.red], ['Pink', C.pink], ['Orange', C.orange], ['Sky', C.skyPop], ['Lime', C.lime]];

const pet = { name: 'Peeti', color: C.aqua, age: 7 };
const deskCanvas = $('#deskPet');
let deskDims = fit(deskCanvas);

function refit() { deskDims = fit(deskCanvas); dirty = true; }

const swatchEl = $('#swatches');
COLORS.forEach(([label, col]) => {
  const b = document.createElement('button');
  b.className = 'swatch'; b.title = label; b.setAttribute('aria-label', label);
  b.style.background = rgba(col); b.dataset.color = label;
  b.setAttribute('aria-pressed', String(col === pet.color));
  b.addEventListener('click', () => { pet.color = col; syncPetUI(); track('pet_color', { color: label }); });
  swatchEl.appendChild(b);
});

const nameInput = $('#petName');
const ageInput = $('#age');
let dirty = true;

function displayName() { return pet.name.trim() || 'Peeti'; }
function syncPetUI() {
  swatchEl.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(rgba(COLORS.find((c) => c[0] === b.dataset.color)[1]) === rgba(pet.color))));
  $('#ageLabel').textContent = pet.age >= 30 ? 'Day 30: graduated!' : `Day ${pet.age}`;
  dirty = true;
}
nameInput.addEventListener('input', () => { pet.name = nameInput.value; syncPetUI(); renderTimer(); });
ageInput.addEventListener('input', () => { pet.age = Number(ageInput.value); syncPetUI(); });
ageInput.addEventListener('change', () => track('pet_age_change', { age: pet.age }));
nameInput.addEventListener('change', () => track('pet_name_change'));
ageInput.value = String(pet.age);

/* ---------- Focus timer ---------- */

const track = (n, o) => { if (window.peetiTrack) window.peetiTrack(n, o); };
const DUR = {
  focus: clamp(Number(qs.get('focus')) || 25 * 60, 1, 3600),
  relax: clamp(Number(qs.get('relax')) || 5 * 60, 1, 3600),
};
const tm = { mode: 'focus', running: false, endAt: 0, left: DUR.focus };
const ORIGINAL_TITLE = document.title;

const store = {
  load() {
    const empty = { lastDay: '', today: 0, todayDay: '', total: 0, streak: 0 };
    try { return Object.assign(empty, JSON.parse(localStorage.getItem('peetiWeb') || '{}')); } catch (e) { return empty; }
  },
  save(v) { try { localStorage.setItem('peetiWeb', JSON.stringify(v)); } catch (e) { /* ignore */ } },
};
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function stats() {
  const s = store.load();
  const today = dayKey();
  if (s.todayDay !== today) { s.today = 0; s.todayDay = today; }
  const y = new Date(); y.setDate(y.getDate() - 1);
  // a streak that was not extended yesterday or today has ended
  if (s.lastDay && s.lastDay !== today && s.lastDay !== dayKey(y)) s.streak = 0;
  return s;
}
function recordSession() {
  const s = stats();
  const today = dayKey();
  const y = new Date(); y.setDate(y.getDate() - 1);
  if (s.lastDay !== today) s.streak = s.lastDay === dayKey(y) ? s.streak + 1 : 1;
  s.lastDay = today;
  s.today += 1;
  s.total += Math.round(DUR.focus / 60);
  store.save(s);
}

// SOUND / MUTE button on the TV: silences chimes, clicks and notifications. Remembered in this browser.
const snd = { checked: true };
try { snd.checked = localStorage.getItem('peetiMuted') !== '1'; } catch (e) { /* ignore */ }

let care = null; // the demo pet's current care action
const el = {
  clock: $('#clock'), fill: $('#tvfill'), tv: $('#tv'), modeLbl: $('#modeLabel'), start: $('#startBtn'), startLbl: $('#startLbl'), stop: $('#stopBtn'), reset: $('#resetBtn'), sw: $('#modeSwitch'), today: $('#statToday'), streak: $('#statStreak'), total: $('#statTotal'),
  sound: snd, notify: $('#notifyBtn'), note: $('#notifyNote'), deskStatus: $('#deskStatus'),
};

let audio = null;
function chime() {
  if (!el.sound.checked || !audio) return;
  try {
    const now = audio.currentTime;
    [660, 880, 1320].forEach((f, i) => {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, now + i * 0.16);
      g.gain.exponentialRampToValueAtTime(0.25, now + i * 0.16 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.16 + 0.5);
      o.connect(g).connect(audio.destination);
      o.start(now + i * 0.16); o.stop(now + i * 0.16 + 0.55);
    });
  } catch (e) { /* audio not available */ }
}
function notify(title, body) {
  if (!snd.checked) return;
  try { if ('Notification' in window && Notification.permission === 'granted') new Notification(title, { body }); } catch (e) { /* ignore */ }
}

const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

function renderTimer() {
  const name = displayName();
  const total = DUR[tm.mode];
  el.clock.textContent = fmt(tm.left);
  el.clock.classList.toggle('relax', tm.mode === 'relax');
  el.fill.style.width = `${clamp((1 - tm.left / total) * 100, 0, 100)}%`;
  el.tv.classList.toggle('relax', tm.mode === 'relax');
  el.tv.classList.toggle('running', tm.running);
  $('#tvName').textContent = tm.mode === 'focus' ? `SESSION ${stats().today + 1}` : 'BREAK';
  $('#tvDay').textContent = performance.now() < osdUntil ? osdMsg : `${Math.round(total / 60)} MIN`;
  $('#tvHint').innerHTML = tm.mode === 'focus' ? 'FLIP SWITCH TO RELAX &#9660;' : 'FLIP SWITCH TO FOCUS &#9650;';
  el.modeLbl.textContent = tm.mode === 'focus' ? 'FOCUS' : 'RELAX';
  el.startLbl.textContent = tm.left < total && !tm.running ? 'RESUME' : 'START';
  el.start.disabled = tm.running;
  el.stop.disabled = !tm.running;
  el.sw.setAttribute('aria-checked', String(tm.mode === 'relax'));
  el.clock.setAttribute('aria-label', `${tm.mode === 'focus' ? 'Focus' : 'Relax'} timer ${fmt(tm.left)}`);
  const s = stats();
  el.today.textContent = s.today;
  el.streak.textContent = s.streak;
  el.total.textContent = s.total;
  if (tm.mode === 'focus') {
    el.deskStatus.textContent = tm.running ? `${name} is hard at work...` : `${name} is ready to focus.`;
  } else {
    el.deskStatus.textContent = tm.running ? `${name} is taking a nap... zzz` : `${name} could use a rest.`;
  }
  if (care) el.deskStatus.textContent = care.msg;
  if (flashMsg && document.hidden) document.title = flashMsg;
  else document.title = tm.running ? `${fmt(tm.left)} ${tm.mode === 'focus' ? 'Focus' : 'Relax'} - Peeti` : ORIGINAL_TITLE;
  dirty = true;
}
// When a session ends while this tab is hidden, the tab title says so until you come back.
let flashMsg = '';
document.addEventListener('visibilitychange', () => { if (!document.hidden) { flashMsg = ''; renderTimer(); } });

function setMode(mode, run) {
  tm.mode = mode;
  tm.left = DUR[mode];
  tm.running = !!run;
  tm.endAt = run ? Date.now() + tm.left * 1000 : 0;
  renderTimer();
}

function complete() {
  track(tm.mode === 'focus' ? 'focus_complete' : 'relax_complete', { minutes: Math.round(DUR[tm.mode] / 60) });
  if (tm.mode === 'focus') {
    recordSession();
    chime();
    notify('Focus complete!', `${displayName()} says nice work. Time for a rest.`);
    flashMsg = '✓ Focus complete! - Peeti';
    setMode('relax', true);
  } else {
    chime();
    notify('Rest is over', `${displayName()} is ready for another focus session.`);
    flashMsg = '✓ Rest is over! - Peeti';
    setMode('focus', false);
  }
}

function elapsedS() {
  const left = tm.running ? Math.max(0, Math.ceil((tm.endAt - Date.now()) / 1000)) : tm.left;
  return Math.max(0, DUR[tm.mode] - left);
}

function tickTimer() {
  if (!tm.running) return;
  tm.left = Math.max(0, Math.ceil((tm.endAt - Date.now()) / 1000));
  if (tm.left <= 0) { complete(); return; }
  renderTimer();
}
setInterval(tickTimer, 250);

function ensureAudio() {
  if (!audio) { try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audio = null; } }
  if (audio && audio.state === 'suspended') audio.resume();
}
el.start.addEventListener('click', () => {
  if (tm.running) return;
  ensureAudio();
  // Ask for alerts the first time you press Start, so the end-of-session notification works.
  if ('Notification' in window && Notification.permission === 'default') {
    try { Notification.requestPermission().then(() => { el.notify.hidden = Notification.permission !== 'default'; refreshNote(); }); } catch (e) { /* ignore */ }
  }
  track('timer_start', { mode: tm.mode, resumed: tm.left < DUR[tm.mode] });
  tm.running = true;
  tm.endAt = Date.now() + tm.left * 1000;
  renderTimer();
});
el.stop.addEventListener('click', () => {
  if (!tm.running) return;
  track('timer_stop', { mode: tm.mode, elapsed_s: elapsedS() });
  tm.running = false;
  tm.left = Math.max(0, Math.ceil((tm.endAt - Date.now()) / 1000));
  renderTimer();
});
el.reset.addEventListener('click', () => { track('timer_reset', { mode: tm.mode, elapsed_s: elapsedS(), was_running: tm.running }); setMode(tm.mode, false); });

// The light switch: up is Focus, down is Relax. It clicks, with a little sound.
function switchClick() {
  if (!el.sound.checked) return;
  ensureAudio();
  if (!audio) return;
  try {
    const t = audio.currentTime;
    [1800, 700].forEach((f, i) => {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = 'square'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + i * 0.03);
      g.gain.exponentialRampToValueAtTime(0.12, t + i * 0.03 + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.03 + 0.035);
      o.connect(g).connect(audio.destination);
      o.start(t + i * 0.03); o.stop(t + i * 0.03 + 0.05);
    });
  } catch (e) { /* ignore */ }
}
el.sw.addEventListener('click', () => {
  track('mode_switch', { to: tm.mode === 'focus' ? 'relax' : 'focus', was_running: tm.running });
  setMode(tm.mode === 'focus' ? 'relax' : 'focus', false);
  switchClick();
  el.sw.classList.remove('clicked'); void el.sw.offsetWidth; el.sw.classList.add('clicked');
});

// FEED / CLEAN / LOVE / CHILL: the live demo pet does the thing.
const CARE = {
  feed:  { act: 'eat',      dur: 2400, msg: 'NOM NOM!', tones: [520, 660, 520, 660] },
  clean: { act: 'wash',     dur: 2600, msg: 'SPLISH!',  tones: [880, 1100, 1320] },
  love:  { act: 'love',     dur: 1800, msg: 'AWWW!',    tones: [660, 880, 1100] },
  chill: { act: 'meditate', dur: 3000, msg: 'AHHH...',  tones: [330, 440] },
};
function careSound(tones) {
  if (!el.sound.checked) return;
  ensureAudio();
  if (!audio) return;
  try {
    const t = audio.currentTime;
    tones.forEach((f, i) => {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + i * 0.09);
      g.gain.exponentialRampToValueAtTime(0.1, t + i * 0.09 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 0.12);
      o.connect(g).connect(audio.destination);
      o.start(t + i * 0.09); o.stop(t + i * 0.09 + 0.14);
    });
  } catch (e) { /* ignore */ }
}
document.querySelectorAll('.key[data-care]').forEach((b) => {
  b.addEventListener('click', () => {
    const c = CARE[b.dataset.care];
    care = { act: c.act, msg: c.msg, t0: performance.now(), dur: reduce ? 1200 : c.dur };
    track('care_action', { type: b.dataset.care });
    careSound(c.tones);
    el.deskStatus.textContent = c.msg;
    dirty = true;
  });
});

let osdUntil = 0, osdMsg = '';
function renderMute() {
  const b = $('#muteBtn');
  b.classList.toggle('muted', !snd.checked);
  b.setAttribute('aria-pressed', String(!snd.checked));
  b.setAttribute('aria-label', snd.checked ? 'Sound is on. Press to mute sound and notifications.' : 'Muted. Press to turn sound and notifications back on.');
  $('#muteLbl').textContent = snd.checked ? 'MUTE' : 'UNMUTE';
}
$('#muteBtn').addEventListener('click', () => {
  snd.checked = !snd.checked;
  try { localStorage.setItem('peetiMuted', snd.checked ? '0' : '1'); } catch (e) { /* ignore */ }
  track('mute_toggle', { muted: !snd.checked });
  renderMute();
  osdMsg = snd.checked ? 'SOUND ON' : 'MUTED'; osdUntil = performance.now() + 1600;
  $('#tvDay').textContent = osdMsg;
  setTimeout(() => renderTimer(), 1650);
  if (snd.checked) { ensureAudio(); switchClick(); }
});
renderMute();

function refreshNote() {
  if (!('Notification' in window)) { el.notify.hidden = true; return; }
  if (Notification.permission === 'granted') { el.notify.hidden = true; el.note.textContent = '\uD83D\uDD14 Notifications on: you will get a pop-up when a session ends.'; }
  else if (Notification.permission === 'denied') { el.notify.hidden = true; el.note.textContent = 'Notifications are blocked in your browser settings, so you will only hear the chime.'; }
}
if ('Notification' in window) {
  el.notify.addEventListener('click', () => { Notification.requestPermission().then((r) => { track('notifications_choice', { permission: r }); refreshNote(); }); });
  refreshNote();
} else {
  el.notify.hidden = true;
}

/* ---------- Store button ---------- */

document.querySelectorAll('.store').forEach((a) => a.addEventListener('click', () => track('app_store_click', { live: !!APP_STORE_URL })));
document.querySelectorAll('details.faq').forEach((d) => d.addEventListener('toggle', () => { if (d.open) track('faq_open', { question: d.querySelector('summary').textContent.slice(0, 80) }); }));

if (APP_STORE_URL) {
  document.querySelectorAll('.store').forEach((a) => {
    a.href = APP_STORE_URL; a.removeAttribute('aria-disabled');
    a.innerHTML = '<small>Download on the</small><b>App Store</b>';
  });
}

/* ---------- TV extras: static noise, wall clock, date ---------- */

const noiseCv = $('#noise');
const noiseCtx = noiseCv.getContext('2d');
let noiseImg = null, lastNoise = 0;
function drawNoise() {
  if (!noiseImg) noiseImg = noiseCtx.createImageData(noiseCv.width, noiseCv.height);
  const d = noiseImg.data;
  for (let i = 0; i < d.length; i += 4) { const v = Math.random() < 0.5 ? 0 : 255; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = Math.random() * 160; }
  noiseCtx.putImageData(noiseImg, 0, 0);
}
function tvWall() {
  const n = new Date();
  $('#tvDate').textContent = n.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase();
}
tvWall();
setInterval(tvWall, 5000);

/* ---------- Main loop ---------- */

function frame(ts) {
  const tick = reduce ? 0 : Math.floor(ts / 250);
  let act = null;
  if (care) {
    const prog = (ts - care.t0) / care.dur;
    if (prog >= 1) { care = null; dirty = true; renderTimer(); }
    else act = { act: care.act, af: Math.floor((ts - care.t0) / 140), ap: Math.max(0, prog) };
  }
  const actKey = act ? act.af : -1;
  if (tick !== frame.lastTick || dirty || actKey !== frame.lastAct) {
    frame.lastTick = tick;
    frame.lastAct = actKey;
    dirty = false;
    const relaxing = tm.mode === 'relax';
    const petOpts = relaxing ? {
      name: displayName(), mood: 'sleepy', color: pet.color, tick, still: reduce, napping: true, zzz: tm.running, ageDays: pet.age,
    } : {
      name: displayName(), mood: tm.running ? 'okay' : 'happy', color: pet.color, tick, still: reduce,
      action: tm.running ? 'read' : null, desk: true, steam: tm.running, ageDays: pet.age,
    };
    paintPet(deskCanvas, deskDims, act ? {
      name: displayName(), mood: 'happy', color: pet.color, tick, still: reduce, ageDays: pet.age, ...act,
    } : petOpts);
  }
  if (!reduce && ts - lastNoise > 200) { lastNoise = ts; drawNoise(); }
  if (!reduce && ts - lastBg > 1000 / Backgrounds[theme].fps) {
    lastBg = ts;
    paintBackground(ts / 1000);
  }
  requestAnimationFrame(frame);
}

setTheme(theme);
syncPetUI();
renderTimer();
refit();
requestAnimationFrame(frame);

// Handy for testing the timer without waiting 25 minutes: peeti.app/?focus=5&relax=3
window.__peeti = { setTheme, getTheme: () => theme, tm, DUR, stats: () => stats(), recordSession };
})();
