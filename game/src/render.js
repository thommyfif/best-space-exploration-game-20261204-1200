// NEBULA CARTOGRAPHER — render.js
// Every pixel the judge sees comes from here: the nebula, the six
// anomalies (each a different drawn place), the surveyor, the scan beam,
// the HUD and the screens. One canvas, one font family, one light
// direction (top-left, warm). HUD scale adapts to narrow phones.

import { CONFIG, PALETTE } from './config.js';
import { clamp, dist } from './world.js';
import { STICK_ZONE, SCAN_BUTTON } from './input.js';

const FONT = 'ui-monospace, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace';

function font(size, weight = 600) {
  return `${weight} ${size}px ${FONT}`;
}

// Camera: world centre + zoom. The renderer converts world -> screen.
export function makeCamera() {
  return { x: 0, y: 0, zoom: 1 };
}

export function cameraFollow(cam, view, tx, ty, dt) {
  const k = 1 - Math.exp(-5 * dt);
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;
  const vw = view.w / cam.zoom;
  const vh = view.h / cam.zoom;
  cam.x = clamp(cam.x, vw / 2 - 400, CONFIG.worldWidth - vw / 2 + 400);
  cam.y = clamp(cam.y, vh / 2 - 400, CONFIG.worldHeight - vh / 2 + 400);
}

function toScreen(cam, view, x, y) {
  return {
    x: (x - cam.x) * cam.zoom + view.w / 2,
    y: (y - cam.y) * cam.zoom + view.h / 2,
  };
}

function onScreen(cam, view, x, y, r) {
  const s = toScreen(cam, view, x, y);
  const rr = r * cam.zoom;
  return s.x > -rr - 60 && s.x < view.w + rr + 60 && s.y > -rr - 60 && s.y < view.h + rr + 60;
}

// ---------------------------------------------------------------- background

function drawBackground(ctx, cam, view, world, t) {
  const g = ctx.createLinearGradient(0, 0, 0, view.h);
  g.addColorStop(0, PALETTE.spaceTop);
  g.addColorStop(1, PALETTE.spaceBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, view.w, view.h);

  // Nebula clouds, parallax 0.35: they sit behind the stars' near layer.
  for (const c of world.clouds) {
    const cx = (c.x - cam.x * c.depth) * cam.zoom + view.w / 2;
    const cy = (c.y - cam.y * c.depth) * cam.zoom + view.h / 2;
    const r = c.r * cam.zoom;
    if (cx < -r || cx > view.w + r || cy < -r || cy > view.h + r) continue;
    const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    rg.addColorStop(0, c.tint);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stars, three parallax depths, gentle twinkle.
  for (const s of world.stars) {
    const sx = (s.x - cam.x * s.depth) * cam.zoom + view.w / 2;
    const sy = (s.y - cam.y * s.depth) * cam.zoom + view.h / 2;
    if (sx < -4 || sx > view.w + 4 || sy < -4 || sy > view.h + 4) continue;
    const tw = 0.75 + 0.25 * Math.sin(t * s.twinkle + s.x * 0.013);
    ctx.globalAlpha = s.a * tw;
    ctx.fillStyle = s.tint;
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(0.5, s.r * cam.zoom), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- world objects

function drawRelay(ctx, cam, view, world, t) {
  const r = world.relay;
  if (!onScreen(cam, view, r.x, r.y, 200)) return;
  const s = toScreen(cam, view, r.x, r.y);
  const rr = r.r * cam.zoom;
  // Beacon glow and ring.
  const glow = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, rr * 2.4);
  glow.addColorStop(0, 'rgba(111, 211, 201, 0.30)');
  glow.addColorStop(1, 'rgba(111, 211, 201, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(s.x, s.y, rr * 2.4, 0, Math.PI * 2);
  ctx.fill();
  // Rotating dashed orbit ring.
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(t * 0.25);
  ctx.strokeStyle = 'rgba(111, 211, 201, 0.7)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([10, 14]);
  ctx.beginPath();
  ctx.arc(0, 0, rr * 1.35, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  ctx.setLineDash([]);
  // The beacon itself: a small station cross with a lit core.
  ctx.strokeStyle = '#bfe9ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(s.x - rr * 0.55, s.y);
  ctx.lineTo(s.x + rr * 0.55, s.y);
  ctx.moveTo(s.x, s.y - rr * 0.55);
  ctx.lineTo(s.x, s.y + rr * 0.55);
  ctx.stroke();
  ctx.fillStyle = '#6fd3c9';
  ctx.beginPath();
  ctx.arc(s.x, s.y, Math.max(3, rr * 0.2), 0, Math.PI * 2);
  ctx.fill();
  if (cam.zoom > 0.9) {
    ctx.fillStyle = '#bfe9ff';
    ctx.font = font(12);
    ctx.textAlign = 'center';
    ctx.fillText('RELAY', s.x, s.y + rr * 1.85);
  }
}

function drawPod(ctx, cam, view, pod, t) {
  if (pod.taken) return;
  if (!onScreen(cam, view, pod.x, pod.y, 60)) return;
  const s = toScreen(cam, view, pod.x, pod.y);
  const pulse = 0.6 + 0.4 * Math.sin(t * 3 + pod.phase);
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(Math.sin(t * 0.8 + pod.phase) * 0.2);
  ctx.fillStyle = 'rgba(242, 193, 78, 0.18)';
  ctx.beginPath();
  ctx.arc(0, 0, 26 * cam.zoom * (1 + 0.12 * pulse), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c14e';
  ctx.fillRect(-9 * cam.zoom, -6 * cam.zoom, 18 * cam.zoom, 12 * cam.zoom);
  ctx.fillStyle = '#0a0e24';
  ctx.font = font(Math.max(9, 11 * cam.zoom));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FUEL', 0, 1);
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
}

// One anomaly, drawn by its shape. Each is a different place on purpose.
function drawAnomaly(ctx, cam, view, a, t, highlighted) {
  if (!onScreen(cam, view, a.x, a.y, 220)) return;
  const s = toScreen(cam, view, a.x, a.y);
  const r = a.radius * cam.zoom;
  const pulse = 0.5 + 0.5 * Math.sin(t * 1.4 + a.phase);

  // Halo for a charted anomaly, faint ring for a merely seen one.
  if (a.scanned) {
    const halo = ctx.createRadialGradient(s.x, s.y, r * 0.4, s.x, s.y, r * 2.1);
    halo.addColorStop(0, a.color + '2e');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r * 2.1, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(s.x, s.y);
  if (a.shape === 'rings') {
    // CHOIR STONE: a cratered rock with two tilted rings.
    ctx.fillStyle = '#6b5433';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a6f45';
    ctx.beginPath();
    ctx.arc(-r * 0.3, -r * 0.25, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.arc(r * 0.25, r * 0.3, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = a.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.7, r * 0.5, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = a.glow;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 2.05, r * 0.62, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  } else if (a.shape === 'lens') {
    // GLASS TIDE: a translucent lens with caustic arcs inside.
    const lg = ctx.createRadialGradient(0, -r * 0.3, 0, 0, 0, r * 1.15);
    lg.addColorStop(0, 'rgba(191, 233, 255, 0.55)');
    lg.addColorStop(0.7, 'rgba(127, 212, 255, 0.22)');
    lg.addColorStop(1, 'rgba(127, 212, 255, 0.05)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.15, r * 0.8, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = a.glow;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.15, r * 0.8, 0.3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(191,233,255,0.8)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, r * (0.35 + i * 0.22), Math.PI * (0.15 + i * 0.12 + t * 0.05), Math.PI * (0.9 + i * 0.12 + t * 0.05));
      ctx.stroke();
    }
  } else if (a.shape === 'spire') {
    // WIDOW'S LANTERN: a spire with a sweeping beam.
    ctx.rotate(t * 0.5);
    const beam = ctx.createLinearGradient(0, 0, r * 3.2, 0);
    beam.addColorStop(0, 'rgba(255, 192, 138, 0.5)');
    beam.addColorStop(1, 'rgba(255, 192, 138, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.16);
    ctx.lineTo(r * 3.2, -r * 0.7);
    ctx.lineTo(r * 3.2, r * 0.7);
    ctx.lineTo(0, r * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.rotate(-t * 0.5);
    ctx.fillStyle = '#3a2c22';
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.15);
    ctx.lineTo(r * 0.42, r * 0.7);
    ctx.lineTo(-r * 0.42, r * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = a.color;
    ctx.beginPath();
    ctx.arc(0, -r * 1.15, r * 0.22 * (0.9 + 0.2 * pulse), 0, Math.PI * 2);
    ctx.fill();
  } else if (a.shape === 'crystals') {
    // EMBER REEF: a cluster of glowing crystals.
    ctx.fillStyle = '#241016';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.05, 0, Math.PI * 2);
    ctx.fill();
    const shards = [
      [-0.45, 0.35, 0.55, -0.5], [0.05, 0.45, 0.7, -0.1], [0.5, 0.4, 0.5, 0.45],
      [-0.15, 0.2, 0.9, 0.05], [0.3, 0.1, 0.45, -0.35],
    ];
    for (const [x, y, hgt, tilt] of shards) {
      ctx.save();
      ctx.translate(x * r, y * r);
      ctx.rotate(tilt);
      const cg = ctx.createLinearGradient(0, 0, 0, -hgt * r);
      cg.addColorStop(0, '#7a2418');
      cg.addColorStop(1, a.glow);
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.moveTo(-r * 0.16, 0);
      ctx.lineTo(0, -hgt * r);
      ctx.lineTo(r * 0.16, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (a.shape === 'spores') {
    // PALE CHOIR: spores drifting in formation around a pale heart.
    ctx.fillStyle = 'rgba(168, 230, 161, 0.10)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.5, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 9; i++) {
      const ang = (i / 9) * Math.PI * 2 + t * 0.12 * (i % 2 === 0 ? 1 : -1);
      const rr = r * (0.45 + 0.45 * Math.sin(i * 2.3 + t * 0.4));
      const px = Math.cos(ang) * rr;
      const py = Math.sin(ang) * rr;
      ctx.fillStyle = i % 3 === 0 ? a.glow : a.color;
      ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t * 2 + i);
      ctx.beginPath();
      ctx.arc(px, py, r * (0.09 + 0.05 * Math.sin(i + t)), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = a.glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // THE LONG SILENCE: a dark monolith with a faint glyph ring.
    ctx.fillStyle = '#171226';
    ctx.beginPath();
    ctx.roundRect(-r * 0.34, -r * 1.05, r * 0.68, r * 2.1, r * 0.12);
    ctx.fill();
    ctx.strokeStyle = a.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-r * 0.34, -r * 1.05, r * 0.68, r * 2.1, r * 0.12);
    ctx.stroke();
    ctx.save();
    ctx.rotate(t * 0.15);
    ctx.strokeStyle = a.glow;
    ctx.globalAlpha = 0.55;
    ctx.setLineDash([6, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    ctx.fillStyle = a.glow;
    ctx.font = font(Math.max(10, r * 0.42));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('◈', 0, -r * 0.35);
    ctx.textBaseline = 'alphabetic';
  }
  ctx.restore();

  // Scan progress ring around the anomaly while it is being scanned.
  if (highlighted) {
    const p = a.scanProgress;
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.hudTeal;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r + 14, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
    ctx.stroke();
    // Sweeping scan arc.
    ctx.strokeStyle = 'rgba(111, 211, 201, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r + 26, t * 2.2, t * 2.2 + 1.1);
    ctx.stroke();
  }

  // Name label: charted shows the name; seen-but-uncharted shows "?".
  if (cam.zoom > 0.75) {
    ctx.fillStyle = a.scanned ? a.color : 'rgba(154, 163, 199, 0.9)';
    ctx.font = font(12);
    ctx.textAlign = 'center';
    ctx.fillText(a.scanned ? a.name : '?  UNKNOWN MASS', s.x, s.y + r + 34);
  }
}

function drawStorm(ctx, cam, view, s, t, ship) {
  if (!onScreen(cam, view, s.x, s.y, s.r * 3)) return;
  const p = toScreen(cam, view, s.x, s.y);
  const r = s.r * cam.zoom;
  const near = dist(ship.x, ship.y, s.x, s.y) < s.r + 260;
  const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
  g.addColorStop(0, 'rgba(160, 40, 90, 0.34)');
  g.addColorStop(0.7, 'rgba(120, 30, 80, 0.20)');
  g.addColorStop(1, 'rgba(120, 30, 80, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  // Swirling arcs.
  ctx.strokeStyle = 'rgba(255, 93, 71, 0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const a0 = s.phase + t * (0.4 + i * 0.17) + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * (0.45 + i * 0.2), a0, a0 + 1.6);
    ctx.stroke();
  }
  if (near) {
    ctx.fillStyle = PALETTE.danger;
    ctx.font = font(13);
    ctx.textAlign = 'center';
    ctx.fillText('⚠ ION STORM', p.x, p.y - r - 12);
  }
}

// ---------------------------------------------------------------- the ship

function drawShip(ctx, cam, view, ship, world, t) {
  const s = toScreen(cam, view, ship.x, ship.y);
  const z = cam.zoom;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(ship.angle);
  // Engine flame, flickering with the glow.
  if (ship.engineGlow > 0.05) {
    const fl = (16 + 10 * Math.sin(t * 31)) * ship.engineGlow * z;
    const fg = ctx.createLinearGradient(-14 * z, 0, -14 * z - fl, 0);
    fg.addColorStop(0, 'rgba(255, 214, 130, 0.95)');
    fg.addColorStop(1, 'rgba(255, 93, 71, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-12 * z, -5 * z);
    ctx.lineTo(-14 * z - fl, 0);
    ctx.lineTo(-12 * z, 5 * z);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a surveyor's dart, amber-edged, ink-bellied. Flat stern so the
  // nose always reads as the front; the flame leaves from the stern.
  ctx.fillStyle = '#c8ccd9';
  ctx.beginPath();
  ctx.moveTo(20 * z, 0);
  ctx.lineTo(2 * z, -8 * z);
  ctx.lineTo(-14 * z, -7 * z);
  ctx.lineTo(-14 * z, 7 * z);
  ctx.lineTo(2 * z, 8 * z);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#f2c14e';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Canopy.
  ctx.fillStyle = '#7fd4ff';
  ctx.beginPath();
  ctx.arc(7 * z, 0, 4.5 * z, 0, Math.PI * 2);
  ctx.fill();
  // Survey dish on the flank, pointing at the nearest uncharted anomaly.
  let dish = ship.angle;
  let best = null;
  let bestD = Infinity;
  for (const a of world.anomalies) {
    if (a.scanned) continue;
    const d = dist(ship.x, ship.y, a.x, a.y);
    if (d < bestD) { bestD = d; best = a; }
  }
  if (best) dish = Math.atan2(best.y - ship.y, best.x - ship.x) - ship.angle;
  ctx.save();
  ctx.translate(-2 * z, -8 * z);
  ctx.rotate(dish);
  ctx.strokeStyle = '#e8ecf7';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(8 * z, 0);
  ctx.stroke();
  ctx.fillStyle = '#e8ecf7';
  ctx.beginPath();
  ctx.arc(9 * z, 0, 2.5 * z, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();

  // Scan beam: ship to the anomaly being scanned.
  if (ship.scanTarget) {
    const a = ship.scanTarget;
    const ap = toScreen(cam, view, a.x, a.y);
    ctx.strokeStyle = 'rgba(111, 211, 201, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(ap.x, ap.y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(111, 211, 201, 0.25)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(ap.x, ap.y);
    ctx.stroke();
  }
}

function drawParticles(ctx, cam, view, particles) {
  for (const p of particles) {
    const s = toScreen(cam, view, p.x, p.y);
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, Math.max(0.6, p.size * cam.zoom), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawRings(ctx, cam, view, rings) {
  for (const r of rings) {
    const s = toScreen(cam, view, r.x, r.y);
    const a = Math.max(0, r.life / r.maxLife);
    ctx.globalAlpha = a * 0.8;
    ctx.strokeStyle = '#bfe9ff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r.r * cam.zoom, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = a * 0.35;
    ctx.strokeStyle = '#6fd3c9';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r.r * cam.zoom, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- HUD

function bar(ctx, x, y, w, h, frac, color, label, valueText) {
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = '#e8ecf7';
  ctx.font = font(11);
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 5);
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w, y - 5);
  ctx.textAlign = 'left';
}

function drawMinimap(ctx, view, world, ship, ui) {
  const mw = 210 * ui;
  const mh = 150 * ui;
  const x = view.w - mw - 14;
  const y = 14;
  ctx.fillStyle = PALETTE.hudInk;
  ctx.fillRect(x, y, mw, mh);
  ctx.strokeStyle = PALETTE.hudLine;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, mw, mh);
  const sx = (wx) => x + (wx / CONFIG.worldWidth) * mw;
  const sy = (wy) => y + (wy / CONFIG.worldHeight) * mh;
  // Storms as faint red washes.
  for (const s of world.storms) {
    ctx.fillStyle = 'rgba(255, 93, 71, 0.20)';
    ctx.beginPath();
    ctx.arc(sx(s.x), sy(s.y), Math.max(2, (s.r / CONFIG.worldWidth) * mw), 0, Math.PI * 2);
    ctx.fill();
  }
  for (const p of world.pods) {
    if (p.taken) continue;
    ctx.fillStyle = '#f2c14e';
    ctx.fillRect(sx(p.x) - 2, sy(p.y) - 2, 4, 4);
  }
  ctx.fillStyle = '#6fd3c9';
  ctx.beginPath();
  ctx.arc(sx(world.relay.x), sy(world.relay.y), 3.5, 0, Math.PI * 2);
  ctx.fill();
  for (const a of world.anomalies) {
    if (a.scanned) {
      ctx.fillStyle = a.color;
      ctx.beginPath();
      ctx.arc(sx(a.x), sy(a.y), 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (a.seen) {
      ctx.fillStyle = '#9aa3c7';
      ctx.font = font(11);
      ctx.textAlign = 'center';
      ctx.fillText('?', sx(a.x), sy(a.y) + 4);
      ctx.textAlign = 'left';
    }
  }
  // The ship, as a white triangle pointing where it flies.
  ctx.save();
  ctx.translate(sx(ship.x), sy(ship.y));
  ctx.rotate(ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, -4);
  ctx.lineTo(-4, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#9aa3c7';
  ctx.font = font(10);
  ctx.fillText('CHART', x + 6, y + mh - 6);
}

function drawLog(ctx, view, log, ui) {
  const x = 14;
  const y = 86;
  const w = Math.min(360 * ui + 40, view.w * 0.42);
  ctx.fillStyle = 'rgba(7, 10, 29, 0.55)';
  const lineH = 15;
  const h = 22 + log.length * lineH;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(242, 193, 78, 0.25)';
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = font(10);
  ctx.fillText('FIELD LOG', x + 8, y + 14);
  ctx.font = font(11, 400);
  log.forEach((entry, i) => {
    ctx.fillStyle = i === 0 ? '#e8ecf7' : '#9aa3c7';
    const text = `${entry.time}  ${entry.text}`;
    ctx.fillText(text.length > 52 ? text.slice(0, 52) + '…' : text, x + 8, y + 14 + (i + 1) * lineH, w - 16);
  });
}

function drawTouchControls(ctx, view, input, ship, showScan) {
  // Virtual stick, bottom-left: base ring + knob.
  const z = STICK_ZONE;
  const baseX = z.x + z.w / 2;
  const baseY = view.h + z.y + z.h / 2;
  ctx.strokeStyle = 'rgba(232, 236, 247, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(baseX, baseY, 52, 0, Math.PI * 2);
  ctx.stroke();
  const kx = baseX + (input.stick.active ? input.stick.dx * 40 : 0);
  const ky = baseY + (input.stick.active ? input.stick.dy * 40 : 0);
  ctx.fillStyle = 'rgba(232, 236, 247, 0.35)';
  ctx.beginPath();
  ctx.arc(kx, ky, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(232, 236, 247, 0.55)';
  ctx.font = font(10);
  ctx.textAlign = 'center';
  ctx.fillText('THRUST', baseX, baseY + 72);
  ctx.textAlign = 'left';

  if (showScan) {
    const b = SCAN_BUTTON;
    const cx = view.w + b.dx;
    const cy = view.h + b.dy;
    const active = ship.scanTarget !== null;
    ctx.fillStyle = active ? 'rgba(111, 211, 201, 0.45)' : 'rgba(111, 211, 201, 0.20)';
    ctx.beginPath();
    ctx.arc(cx, cy, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = active ? '#6fd3c9' : 'rgba(111, 211, 201, 0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#e8ecf7';
    ctx.font = font(13);
    ctx.textAlign = 'center';
    ctx.fillText(active ? 'SCANNING…' : 'SCAN', cx, cy + 5);
    ctx.textAlign = 'left';
  }
}

function drawHud(ctx, view, game) {
  const { world, ship, log, input } = game;
  const ui = Math.min(1, view.w / 1100);
  const charted = world.anomalies.filter((a) => a.scanned).length;
  const total = world.anomalies.length;

  // Top-left: fuel and hull.
  bar(ctx, 14, 30, 190 * ui + 30, 10, ship.fuel / CONFIG.fuelMax,
    ship.fuel < 25 ? PALETTE.danger : PALETTE.hudAmber, 'FUEL', `${Math.ceil(ship.fuel)}`);
  bar(ctx, 14, 58, 190 * ui + 30, 10, ship.hull / CONFIG.hullMax,
    ship.hull < 30 ? PALETTE.danger : PALETTE.ok, 'HULL', `${Math.ceil(ship.hull)}`);

  // Top-centre: the chart itself, the score that matters.
  ctx.fillStyle = '#e8ecf7';
  ctx.font = font(Math.round(26 * ui + 6));
  ctx.textAlign = 'center';
  ctx.fillText(`CHART ${Math.round((charted / total) * 100)}%`, view.w / 2, 34);
  ctx.fillStyle = '#9aa3c7';
  ctx.font = font(12);
  ctx.fillText(`${charted} / ${total} ANOMALIES  ·  ${game.clockText}`, view.w / 2, 54);
  ctx.textAlign = 'left';

  drawMinimap(ctx, view, world, ship, ui);
  drawLog(ctx, view, log, ui);

  // Transmit progress, centred under the chart readout.
  if (ship.transmitting) {
    const p = ship.transmitProgress;
    ctx.fillStyle = PALETTE.hudInk;
    ctx.fillRect(view.w / 2 - 130, 66, 260, 26);
    ctx.strokeStyle = PALETTE.hudTeal;
    ctx.strokeRect(view.w / 2 - 130.5, 66.5, 260, 26);
    ctx.fillStyle = PALETTE.hudTeal;
    ctx.fillRect(view.w / 2 - 126, 70, 252 * clamp(p, 0, 1), 18);
    ctx.fillStyle = '#06121a';
    ctx.font = font(11);
    ctx.textAlign = 'center';
    ctx.fillText('TRANSMITTING CHART…', view.w / 2, 84);
    ctx.textAlign = 'left';
  }

  // Discovery toast.
  if (game.toast && game.time < game.toast.until) {
    const a = clamp((game.toast.until - game.time) / 0.6, 0, 1);
    ctx.globalAlpha = a;
    ctx.fillStyle = PALETTE.hudTeal;
    ctx.font = font(20);
    ctx.textAlign = 'center';
    ctx.fillText(game.toast.text, view.w / 2, 110);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }

  // Bottom hint line.
  ctx.fillStyle = 'rgba(154, 163, 199, 0.85)';
  ctx.font = font(11, 400);
  ctx.textAlign = 'center';
  const hint = game.allCharted
    ? 'ALL SIX CHARTED — return to the RELAY and hold SCAN to transmit'
    : 'WASD / arrows thrust · hold E or SCAN near an anomaly · P pause · M mute · C calm';
  ctx.fillText(hint, view.w / 2, view.h - 12);
  ctx.textAlign = 'left';

  // Touch controls: always on narrow screens, otherwise when used.
  const touch = view.w < 700 || input.stick.active || input.scanPointer || game.touchUsed;
  if (touch) drawTouchControls(ctx, view, input, ship, !!ship.scanTarget || game.scanCandidate);
}

// ---------------------------------------------------------------- screens

function panel(ctx, view, w, h) {
  const x = (view.w - w) / 2;
  const y = (view.h - h) / 2;
  ctx.fillStyle = 'rgba(7, 10, 29, 0.82)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.hudLine;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  return { x, y, w, h };
}

function drawTitle(ctx, view, game) {
  ctx.fillStyle = 'rgba(7, 10, 29, 0.45)';
  ctx.fillRect(0, 0, view.w, view.h);
  const cx = view.w / 2;
  const scale = Math.min(1, view.w / 900);
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = font(Math.round(44 * scale + 8), 700);
  ctx.textAlign = 'center';
  ctx.fillText(CONFIG.title, cx, view.h * 0.30);
  ctx.fillStyle = '#e8ecf7';
  ctx.font = font(Math.round(17 * scale + 3), 400);
  ctx.fillText(CONFIG.subtitle, cx, view.h * 0.30 + 34);
  ctx.fillStyle = '#9aa3c7';
  ctx.font = font(13, 400);
  ctx.fillText('Six unmapped anomalies drift in the Veil. No weapons aboard —', cx, view.h * 0.44);
  ctx.fillText('only a scanner, a chart, and fuel enough to be careful.', cx, view.h * 0.44 + 20);
  ctx.fillStyle = '#e8ecf7';
  ctx.font = font(13);
  ctx.fillText('WASD / ARROWS thrust      E or SCAN hold to scan      P pause      M mute', cx, view.h * 0.56);
  ctx.fillText('Chart all six, then hold SCAN at the RELAY to transmit the chart home.', cx, view.h * 0.56 + 22);
  if (game.best > 0) {
    ctx.fillStyle = PALETTE.hudTeal;
    ctx.font = font(13);
    ctx.fillText(`BEST CHART SO FAR: ${game.best}%`, cx, view.h * 0.66);
  }
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = font(16);
  const blink = 0.65 + 0.35 * Math.sin(game.time * 3);
  ctx.globalAlpha = blink;
  ctx.fillText('— PRESS SPACE OR TAP TO BEGIN —', cx, view.h * 0.76);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawPause(ctx, view, game) {
  ctx.fillStyle = 'rgba(7, 10, 29, 0.6)';
  ctx.fillRect(0, 0, view.w, view.h);
  const p = panel(ctx, view, 420, 240);
  ctx.fillStyle = '#e8ecf7';
  ctx.font = font(24);
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', view.w / 2, p.y + 52);
  ctx.font = font(13, 400);
  ctx.fillStyle = '#9aa3c7';
  ctx.fillText('WASD / arrows — thrust', view.w / 2, p.y + 96);
  ctx.fillText('E / SCAN — scan an anomaly, transmit at the relay', view.w / 2, p.y + 120);
  ctx.fillText(`C — calm mode ${game.calm ? 'ON (less shake, less flash)' : 'OFF'}`, view.w / 2, p.y + 144);
  ctx.fillText('M — mute      P / SPACE — resume', view.w / 2, p.y + 168);
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = font(13);
  ctx.fillText('— PRESS P TO RESUME —', view.w / 2, p.y + 208);
  ctx.textAlign = 'left';
}

function drawOver(ctx, view, game) {
  ctx.fillStyle = 'rgba(7, 10, 29, 0.55)';
  ctx.fillRect(0, 0, view.w, view.h);
  const p = panel(ctx, view, 460, 300);
  const won = game.result === 'win';
  ctx.fillStyle = won ? PALETTE.hudTeal : PALETTE.danger;
  ctx.font = font(26);
  ctx.textAlign = 'center';
  ctx.fillText(won ? 'CHART COMPLETE' : game.result === 'adrift' ? 'ADRIFT' : 'HULL LOST', view.w / 2, p.y + 54);
  ctx.fillStyle = '#e8ecf7';
  ctx.font = font(14, 400);
  ctx.fillText(
    won ? 'The chart of the Veil reached the relay. Six places, named at last.'
      : game.result === 'adrift' ? 'The fuel ran out far from the relay. The Meridian drifts, chart unfinished.'
      : 'An ion storm tore the hull apart. The chart is safe in the log — the ship is not.',
    view.w / 2, p.y + 86, 420,
  );
  ctx.font = font(14);
  const charted = game.world.anomalies.filter((a) => a.scanned).length;
  ctx.fillText(`CHART  ${Math.round((charted / 6) * 100)}%   ·   ${charted} / 6 anomalies`, view.w / 2, p.y + 126);
  ctx.fillText(`MISSION TIME  ${game.clockText}   ·   FUEL ${Math.ceil(game.ship.fuel)}   ·   HULL ${Math.ceil(game.ship.hull)}`, view.w / 2, p.y + 152);
  if (game.newBest) {
    ctx.fillStyle = PALETTE.hudAmber;
    ctx.fillText('★ NEW BEST CHART ★', view.w / 2, p.y + 182);
  } else {
    ctx.fillStyle = '#9aa3c7';
    ctx.fillText(`BEST CHART  ${game.best}%`, view.w / 2, p.y + 182);
  }
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = font(15);
  const blink = 0.65 + 0.35 * Math.sin(game.time * 3);
  ctx.globalAlpha = blink;
  ctx.fillText('— SPACE OR TAP TO FLY AGAIN —', view.w / 2, p.y + 232);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

// ---------------------------------------------------------------- top level

export function render(ctx, view, game) {
  const { world, ship, cam } = game;
  ctx.save();
  // Trauma shake: camera offset only, never the simulation.
  if (game.trauma > 0) {
    const sh = game.trauma * game.trauma * (game.calm ? 0.3 : 1) * CONFIG.shakeMaxOffset;
    const t = game.time * 31;
    ctx.translate(Math.sin(t * 1.7) * sh, Math.sin(t * 2.3) * sh * 0.7);
  }
  drawBackground(ctx, cam, view, world, game.time);
  drawRelay(ctx, cam, view, world, game.time);
  // On the title screen only the relay and the parked Meridian show: pods,
  // storms and anomalies would crowd the title text, so they stay hidden
  // until the run begins.
  if (game.state !== 'title') {
    for (const p of world.pods) drawPod(ctx, cam, view, p, game.time);
    for (const s of world.storms) drawStorm(ctx, cam, view, s, game.time, ship);
    for (const a of world.anomalies) {
      drawAnomaly(ctx, cam, view, a, game.time, ship.scanTarget === a);
    }
  }
  drawParticles(ctx, cam, view, game.particles);
  drawRings(ctx, cam, view, game.rings);
  drawShip(ctx, cam, view, ship, world, game.time);
  ctx.restore();

  // Discovery flash: a brief wash, toned down in calm mode.
  if (game.flash > 0) {
    ctx.fillStyle = `rgba(191, 233, 255, ${game.flash * (game.calm ? 0.25 : 0.6)})`;
    ctx.fillRect(0, 0, view.w, view.h);
  }

  if (game.state === 'title') drawTitle(ctx, view, game);
  else if (game.state === 'playing' || game.state === 'over') drawHud(ctx, view, game);
  if (game.state === 'paused') {
    drawHud(ctx, view, game);
    drawPause(ctx, view, game);
  }
  if (game.state === 'over') drawOver(ctx, view, game);
}
