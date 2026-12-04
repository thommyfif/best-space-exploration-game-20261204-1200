// NEBULA CARTOGRAPHER — main.js
// The loop and the states. Fixed timestep (1/60 s), a render clock that
// always runs and a mission clock that runs only while playing, one
// reset() that rebuilds the whole run, and the ?shot= / ?seed= /
// ?prewarm= hooks the screenshots and the play-test drive.
//
// States: title -> playing -> paused -> playing; playing -> over (win,
// adrift, hull-lost); over -> playing via reset().

import { CONFIG } from './config.js';
import { buildWorld, stepStorms } from './world.js';
import { makeShip, stepShip, resetShip } from './ship.js';
import { makeLog, logLine, chartedCount, scanCandidate, stepSurvey } from './scan.js';
import { makeAudio, unlockAudio, playScanTick, playDiscovery, playPod, playStormWarning, playTransmit, playLose } from './audio.js';
import { makeInput, attachInput, thrustVector, scanHeld, consumePressed, consumeTaps } from './input.js';
import { makeCamera, cameraFollow, render } from './render.js';
import { stageShot, SHOT_NAMES } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number.parseInt(params.get('seed') ?? '', 10);
const shotName = params.get('shot');
const prewarm = Number.parseInt(params.get('prewarm') ?? '', 10);

const game = {
  state: 'title',
  result: null,
  world: null,
  ship: null,
  cam: makeCamera(),
  log: makeLog(),
  input: makeInput(),
  audio: makeAudio(),
  particles: [],
  rings: [],
  trauma: 0,
  hitStop: 0,
  flash: 0,
  toast: null,
  time: 0,        // render clock: always advances, drives twinkle and blinks
  best: 0,
  newBest: false,
  overAt: 0,
  calm: false,
  touchUsed: false,
  allCharted: false,
  scanCandidate: false,
  shot: null,
  clockText: '00:00',
  stormWarnAt: 0,
};

function loadBest() {
  try {
    const raw = localStorage.getItem(CONFIG.storageBestKey);
    game.best = raw === null ? 0 : Math.max(0, Math.min(100, Number.parseInt(raw, 10) || 0));
  } catch (_e) {
    game.best = 0;
  }
}

function saveBest() {
  const pct = Math.round((chartedCount(game.world) / game.world.anomalies.length) * 100);
  game.newBest = pct > game.best;
  if (game.newBest) {
    game.best = pct;
    try {
      localStorage.setItem(CONFIG.storageBestKey, String(pct));
    } catch (_e) {
      // Best score is nice to have; a blocked store must never break play.
    }
  }
  return pct;
}

function reset() {
  const worldSeed = Number.isFinite(seed) ? seed : CONFIG.worldSeed;
  game.world = buildWorld(worldSeed);
  game.ship = makeShip(game.world);
  game.log = makeLog();
  game.particles = [];
  game.rings = [];
  game.trauma = 0;
  game.hitStop = 0;
  game.flash = 0;
  game.toast = null;
  game.result = null;
  game.newBest = false;
  game.allCharted = false;
  game.state = 'playing';
  game.cam.x = game.ship.x;
  game.cam.y = game.ship.y;
  game.cam.zoom = 1;
  logLine(game.log, 0, 'Meridian away from the relay. Six anomalies, unmapped. Chart them all.');
}

function view() {
  return { w: canvas.clientWidth, h: canvas.clientHeight };
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function spawnBurst(x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const sp = speed * (0.4 + Math.random() * 0.8);
    game.particles.push({
      x, y,
      vx: Math.cos(ang) * sp,
      vy: Math.sin(ang) * sp,
      life: 0.7 + Math.random() * 0.4,
      maxLife: 1.1,
      size: 1.5 + Math.random() * 2.5,
      color,
    });
  }
  if (game.particles.length > 320) game.particles.splice(0, game.particles.length - 320);
}

function spawnRing(x, y, maxR) {
  game.rings.push({ x, y, r: 10, maxR, life: 0.9, maxLife: 0.9 });
}

function stepParticles(dt) {
  for (const p of game.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.exp(-1.6 * dt);
    p.vy *= Math.exp(-1.6 * dt);
    p.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  for (const r of game.rings) {
    r.life -= dt;
    r.r = r.maxR * (1 - Math.max(0, r.life) / r.maxLife) + 10;
  }
  game.rings = game.rings.filter((r) => r.life > 0);
}

function addTrauma(amount) {
  game.trauma = Math.min(1, game.trauma + amount);
}

function hitStop(seconds) {
  if (game.hitStop <= 0) game.hitStop = seconds;
}

// One fixed step of the game. Called at 60 Hz while playing; never while
// paused, on the title screen, or after the run ends.
function update(dt) {
  game.time += dt;
  const { world, ship } = game;

  // Juice decays on real time, even during hit-stop.
  game.trauma = Math.max(0, game.trauma - CONFIG.shakeDecay * dt);
  game.flash = Math.max(0, game.flash - dt * 1.8);

  if (game.state === 'title') {
    // Slow drift over the relay and the Meridian, parked beneath the title.
    game.cam.x = 830 + Math.cos(game.time * 0.05) * 60;
    game.cam.y = 1140 + Math.sin(game.time * 0.04) * 25;
    stepParticles(dt);
    return;
  }
  if (game.state !== 'playing') {
    stepParticles(dt);
    return;
  }

  world.time += dt;
  const mm = String(Math.floor(world.time / 60)).padStart(2, '0');
  const ss = String(Math.floor(world.time % 60)).padStart(2, '0');
  game.clockText = `${mm}:${ss}`;

  const input = thrustVector(game.input);
  const thrusting = stepShip(ship, input, dt);
  if (thrusting) ship.fuel = Math.max(0, ship.fuel - CONFIG.fuelDrainThrust * dt);
  stepStorms(world, dt);

  const events = [];
  stepSurvey(world, ship, game.log, scanHeld(game.input), dt, events);
  game.allCharted = chartedCount(world) === world.anomalies.length;
  game.scanCandidate = scanCandidate(world, ship) !== null;

  // Scanner feedback: a tick and a thin stream of motes toward the target.
  if (ship.scanTarget) {
    playScanTick(game.audio);
    if (Math.random() < 0.5) {
      const a = ship.scanTarget;
      game.particles.push({
        x: ship.x + (Math.random() - 0.5) * 20,
        y: ship.y + (Math.random() - 0.5) * 20,
        vx: (a.x - ship.x) * 0.9 + (Math.random() - 0.5) * 30,
        vy: (a.y - ship.y) * 0.9 + (Math.random() - 0.5) * 30,
        life: 0.5, maxLife: 0.5, size: 1.6, color: '#6fd3c9',
      });
    }
  }

  for (const ev of events) {
    if (ev === 'scan-start') {
      // The beam answers at once; the tick does the rest.
    } else if (ev === 'scan-complete') {
      const a = world.anomalies.find((x) => x.scanned && x.scanProgress >= 1 && !x.burstShown);
      const target = a ?? ship.scanTarget ?? world.anomalies[world.anomalies.length - 1];
      if (target) {
        target.burstShown = true;
        spawnBurst(target.x, target.y, target.glow, 42, 150);
        spawnRing(target.x, target.y, 240);
      }
      addTrauma(CONFIG.traumaScanComplete);
      hitStop(CONFIG.hitStopScanComplete);
      game.flash = 0.55;
      playDiscovery(game.audio);
      const last = world.anomalies.filter((x) => x.scanned).pop();
      game.toast = { text: `DISCOVERY — ${last ? last.name : 'ANOMALY'} CHARTED`, until: game.time + 2.4 };
    } else if (ev === 'pod') {
      addTrauma(CONFIG.traumaPodPickup);
      playPod(game.audio);
      spawnBurst(ship.x, ship.y, '#f2c14e', 16, 90);
      game.toast = { text: `SUPPLY POD — +${CONFIG.fuelPodBonus} FUEL`, until: game.time + 2.0 };
    } else if (ev === 'storm-hit') {
      addTrauma(CONFIG.traumaStormHit);
      hitStop(CONFIG.hitStopStormHit);
      if (game.time - game.stormWarnAt > 0.8) {
        game.stormWarnAt = game.time;
        playStormWarning(game.audio);
      }
    } else if (ev === 'transmit-done') {
      addTrauma(CONFIG.traumaTransmitDone);
      playTransmit(game.audio);
      saveBest();
      game.result = 'win';
      game.state = 'over';
      game.overAt = performance.now();
    } else if (ev === 'adrift') {
      playLose(game.audio);
      saveBest();
      game.result = 'adrift';
      game.state = 'over';
      game.overAt = performance.now();
    } else if (ev === 'hull-lost') {
      addTrauma(1);
      playLose(game.audio);
      saveBest();
      game.result = 'hull-lost';
      game.state = 'over';
      game.overAt = performance.now();
    }
  }

  stepParticles(dt);
  cameraFollow(game.cam, view(), ship.x, ship.y, dt);
}

function handleActions() {
  for (const code of consumePressed(game.input)) {
    if (code === 'Space' || code === 'Enter') {
      unlockAudio(game.audio);
      if (game.state === 'title') reset();
      else if (game.state === 'over' && performance.now() - game.overAt > 400) reset();
      else if (game.state === 'paused') game.state = 'playing';
    } else if (code === 'KeyP') {
      if (game.state === 'playing') game.state = 'paused';
      else if (game.state === 'paused') game.state = 'playing';
    } else if (code === 'KeyM') {
      game.audio.muted = !game.audio.muted;
    } else if (code === 'KeyC') {
      game.calm = !game.calm;
    } else if (code === 'KeyR') {
      if (game.state === 'over' && performance.now() - game.overAt > 400) reset();
    }
  }
  for (const tap of consumeTaps(game.input)) {
    void tap;
    unlockAudio(game.audio);
    if (game.state === 'title') reset();
    else if (game.state === 'over' && performance.now() - game.overAt > 400) reset();
    else if (game.state === 'paused') game.state = 'playing';
  }
}

// The frame loop: fixed-step simulation, render every frame.
let last = performance.now();
let acc = 0;
function frame(now) {
  const frameDt = Math.min((now - last) / 1000, CONFIG.maxFrameDt);
  last = now;
  handleActions();
  if (game.hitStop > 0) {
    game.hitStop -= frameDt;
    // Frozen pose: shake still decays, nothing else simulates.
    game.trauma = Math.max(0, game.trauma - CONFIG.shakeDecay * frameDt);
  } else {
    acc += frameDt;
    let steps = 0;
    while (acc >= CONFIG.step && steps < 5) {
      update(CONFIG.step);
      acc -= CONFIG.step;
      steps++;
    }
    if (steps === 5) acc = 0;
  }
  render(ctx, view(), game);
  requestAnimationFrame(frame);
}

function boot() {
  loadBest();
  game.calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  attachInput(game.input, canvas);
  window.addEventListener('resize', resize);
  window.addEventListener('pointerdown', () => {
    game.touchUsed = true;
    unlockAudio(game.audio);
  }, { passive: true });
  window.addEventListener('keydown', () => unlockAudio(game.audio));
  resize();

  if (shotName && SHOT_NAMES.includes(shotName)) {
    // Screenshot mode: build the world, stage the shot, advance the
    // visual clock `prewarm` fixed steps (particles, twinkle, drift),
    // render once and stop. Nothing here depends on wall-clock time.
    reset();
    game.state = 'title';
    stageShot(game, shotName);
    const warm = Number.isFinite(prewarm) ? prewarm : 0;
    for (let i = 0; i < warm; i++) {
      game.time += CONFIG.step;
      game.flash = Math.max(0, game.flash - CONFIG.step * 1.8);
      game.trauma = Math.max(0, game.trauma - CONFIG.shakeDecay * CONFIG.step);
      stepParticles(CONFIG.step);
      if (shotName === 'title') {
        game.cam.x = 830 + Math.cos(game.time * 0.05) * 60;
        game.cam.y = 1140 + Math.sin(game.time * 0.04) * 25;
      }
    }
    render(ctx, view(), game);
    document.title = `shot:${shotName}`;
    return;
  }

  reset();
  game.state = 'title';
  requestAnimationFrame(frame);
}

// A tiny read-only handle so the play-test can ask the game what happened.
window.__game = {
  get state() { return game.state; },
  get result() { return game.result; },
  get chart() { return Math.round((chartedCount(game.world) / game.world.anomalies.length) * 100); },
  get fuel() { return game.ship.fuel; },
  get hull() { return game.ship.hull; },
  get shipX() { return game.ship.x; },
  get shipY() { return game.ship.y; },
  get best() { return game.best; },
  get time() { return game.world.time; },
  get log() { return game.log.map((e) => `${e.time} ${e.text}`); },
  get nearestAnomaly() {
    let best = null;
    let bestD = Infinity;
    for (const a of game.world.anomalies) {
      if (a.scanned) continue;
      const d = Math.hypot(a.x - game.ship.x, a.y - game.ship.y);
      if (d < bestD) { bestD = d; best = a; }
    }
    return best ? { x: best.x, y: best.y, name: best.name, dist: Math.round(bestD) } : null;
  },
  get relay() { return { x: game.world.relay.x, y: game.world.relay.y }; },
  get pods() { return game.world.pods.filter((p) => !p.taken).map((p) => ({ x: p.x, y: p.y })); },
  get transmit() { return game.ship.transmitProgress; },
};

boot();
