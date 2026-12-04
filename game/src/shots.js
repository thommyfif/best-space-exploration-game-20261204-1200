// NEBULA CARTOGRAPHER — shots.js
// Deterministic staging for the four screenshots. A `?shot=<name>` URL
// puts the game in one fixed, staged state (same seed, same positions,
// same log lines) and freezes it after `?prewarm=` fixed steps, so the
// screenshots are reproducible renders of the game's own code — never
// edited, never composited, never borrowed.
//
//   title       the title screen over a slow drift of the Veil
//   play        mid-survey: three anomalies charted, scanning a fourth
//   char-closeup a close zoom on the Meridian beside the Choir Stone
//   hero-effect the discovery burst, ring still expanding, log just written

import { CONFIG } from './config.js';
import { logLine } from './scan.js';

export const SHOT_NAMES = ['title', 'play', 'char-closeup', 'hero-effect'];

export function stageShot(game, name) {
  const { world, ship, cam } = game;
  game.shot = name;

  if (name === 'title') {
    game.state = 'title';
    cam.x = CONFIG.worldWidth / 2;
    cam.y = CONFIG.worldHeight / 2;
    cam.zoom = 1;
    game.best = 67;
    return;
  }

  // The three play shots share one staged survey: three anomalies already
  // charted, the log already telling the story, fuel and hull mid-mission.
  game.state = 'playing';
  const charted = ['choir-stone', 'glass-tide', 'widows-lantern'];
  for (const a of world.anomalies) {
    if (charted.includes(a.id)) {
      a.scanned = true;
      a.scanProgress = 1;
      a.seen = true;
    }
  }
  world.anomalies.find((a) => a.id === 'ember-reef').seen = true;
  world.time = 214;
  game.clockText = '03:34';
  ship.fuel = 62;
  ship.hull = 88;
  game.log.length = 0;
  logLine(game.log, 48, 'Charted CHOIR STONE — a rock that hums in B-flat when the scanner passes over it.');
  logLine(game.log, 121, 'Sensor contact — unknown mass at 2620, 700.');
  logLine(game.log, 163, 'Charted GLASS TIDE — a lens of frozen light; the tide inside it runs backwards.');
  logLine(game.log, 197, 'Supply pod recovered — +35 fuel.');
  logLine(game.log, 214, "Charted WIDOW'S LANTERN — a spire that sweeps its beam once a minute, looking for someone.");
  game.allCharted = false;

  if (name === 'play') {
    // Beside the Ember Reef, scanner running, storm closing in at the edge.
    const reef = world.anomalies.find((a) => a.id === 'ember-reef');
    ship.x = reef.x - 190;
    ship.y = reef.y + 120;
    ship.vx = 40;
    ship.vy = -25;
    ship.angle = -0.5;
    ship.scanTarget = reef;
    reef.scanProgress = 0.62;
    ship.thrusting = true;
    ship.engineGlow = 1;
    cam.zoom = 1;
    cam.x = ship.x + 40;
    cam.y = ship.y;
    game.toast = { text: 'CHART 50% — 3 OF 6 ANOMALIES', until: 9999 };
    return;
  }

  if (name === 'char-closeup') {
    // Tight on the Meridian beside the Choir Stone, dish swung toward it.
    const stone = world.anomalies.find((a) => a.id === 'choir-stone');
    ship.x = stone.x - 130;
    ship.y = stone.y + 60;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = 0.35;
    ship.thrusting = false;
    ship.engineGlow = 0;
    cam.zoom = 1.9;
    cam.x = (ship.x + stone.x) / 2;
    cam.y = (ship.y + stone.y) / 2;
    game.toast = null;
    return;
  }

  // hero-effect: the moment a scan completes — burst particles, expanding
  // ring, flash, and the log entry landing.
  const reef = world.anomalies.find((a) => a.id === 'ember-reef');
  reef.scanned = true;
  reef.scanProgress = 1;
  ship.x = reef.x - 210;
  ship.y = reef.y + 90;
  ship.vx = 10;
  ship.vy = 0;
  ship.angle = -0.3;
  ship.scanTarget = null;
  cam.zoom = 1;
  cam.x = reef.x - 60;
  cam.y = reef.y;
  game.toast = { text: 'DISCOVERY — EMBER REEF CHARTED', until: 9999 };
  game.flash = 0.5;
  game.trauma = 0.45;
  game.particles.length = 0;
  for (let i = 0; i < 46; i++) {
    const ang = (i / 46) * Math.PI * 2 + 0.13;
    const speed = 60 + (i % 5) * 34;
    game.particles.push({
      x: reef.x, y: reef.y,
      vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
      life: 0.9, maxLife: 0.9,
      size: 2 + (i % 3), color: i % 2 === 0 ? '#ffab8a' : '#f2c14e',
    });
  }
  game.rings.push({ x: reef.x, y: reef.y, r: reef.radius, maxR: 260, life: 0.9, maxLife: 0.9 });
  game.log.length = 0;
  logLine(game.log, 48, 'Charted CHOIR STONE — a rock that hums in B-flat when the scanner passes over it.');
  logLine(game.log, 163, 'Charted GLASS TIDE — a lens of frozen light; the tide inside it runs backwards.');
  logLine(game.log, 214, "Charted WIDOW'S LANTERN — a spire that sweeps its beam once a minute, looking for someone.");
  logLine(game.log, 226, 'Charted EMBER REEF — crystals warm to the touch; something below them is still burning.');
  game.allCharted = false;
}
