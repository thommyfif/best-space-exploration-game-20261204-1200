// NEBULA CARTOGRAPHER — scan.js
// The survey rules: what a scan is, what the log keeps, what wins and
// what ends the run. No combat anywhere — the only verb that scores is
// the scanner, and the only way home is the relay.

import { CONFIG } from './config.js';
import { dist } from './world.js';

// A log entry: a mission-clock stamp and one plain sentence.
export function makeLog() {
  return [];
}

export function logLine(log, clock, text) {
  const mm = String(Math.floor(clock / 60)).padStart(2, '0');
  const ss = String(Math.floor(clock % 60)).padStart(2, '0');
  log.unshift({ time: `${mm}:${ss}`, text });
  if (log.length > 5) log.length = 5;
}

export function chartedCount(world) {
  let n = 0;
  for (const a of world.anomalies) if (a.scanned) n++;
  return n;
}

export function chartPercent(world) {
  return Math.round((chartedCount(world) / world.anomalies.length) * 100);
}

// Nearest unscanned anomaly inside scan range, or null.
export function scanCandidate(world, ship) {
  let best = null;
  let bestD = Infinity;
  for (const a of world.anomalies) {
    if (a.scanned) continue;
    const d = dist(ship.x, ship.y, a.x, a.y);
    if (d < CONFIG.scanRange + a.radius * 0.4 && d < bestD) {
      best = a;
      bestD = d;
    }
  }
  return best;
}

// One fixed step of survey work. `events` collects what happened this step
// so main.js can answer with juice and sound: 'scan-complete', 'pod',
// 'storm-hit', 'transmit-done', 'adrift', 'hull-lost', 'scan-start'.
// Returns nothing; mutates world, ship and log.
export function stepSurvey(world, ship, log, scanHeld, dt, events) {
  // Sensor sweep: an anomaly the ship has passed near is "seen" and shows
  // on the chart as a "?" — the chart fills in by flying, not by guessing.
  for (const a of world.anomalies) {
    if (!a.seen && dist(ship.x, ship.y, a.x, a.y) < CONFIG.sensorRange) {
      a.seen = true;
      logLine(log, world.time, `Sensor contact — unknown mass at ${Math.round(a.x)}, ${Math.round(a.y)}.`);
    }
  }

  // Scanning: hold the scanner inside range. Releasing (or drifting out)
  // keeps the progress already made — a survey is patient work.
  const target = scanCandidate(world, ship);
  if (scanHeld && target && ship.fuel > 0) {
    if (ship.scanTarget !== target) {
      ship.scanTarget = target;
      events.push('scan-start');
    }
    target.scanProgress += dt / CONFIG.scanTime;
    ship.fuel = Math.max(0, ship.fuel - CONFIG.fuelDrainScan * dt);
    if (target.scanProgress >= 1) {
      target.scanned = true;
      target.scanProgress = 1;
      ship.scanTarget = null;
      ship.fuel = Math.min(CONFIG.fuelMax, ship.fuel + CONFIG.fuelScanBonus);
      events.push('scan-complete');
      logLine(log, world.time, `Charted ${target.name} — ${target.log}.`);
    }
  } else {
    ship.scanTarget = null;
  }

  // Supply pods: drift through one to take its fuel cells.
  for (const p of world.pods) {
    if (!p.taken && dist(ship.x, ship.y, p.x, p.y) < p.r + CONFIG.shipRadius) {
      p.taken = true;
      ship.fuel = Math.min(CONFIG.fuelMax, ship.fuel + CONFIG.fuelPodBonus);
      events.push('pod');
      logLine(log, world.time, `Supply pod recovered — +${CONFIG.fuelPodBonus} fuel.`);
    }
  }

  // Storms: inside a cell the hull burns, in real time, no matter what.
  let inStorm = false;
  for (const s of world.storms) {
    if (dist(ship.x, ship.y, s.x, s.y) < s.r) {
      inStorm = true;
      ship.hull = Math.max(0, ship.hull - CONFIG.stormDamage * dt);
      events.push('storm-hit');
      break;
    }
  }
  if (!inStorm) events.stormClear = true;

  // Transmit: all six charted, hold at the relay, and the chart goes home.
  const allCharted = chartedCount(world) === world.anomalies.length;
  const nearRelay = dist(ship.x, ship.y, world.relay.x, world.relay.y) < CONFIG.transmitRange;
  if (allCharted && nearRelay && scanHeld) {
    ship.transmitting = true;
    ship.transmitProgress += dt / CONFIG.transmitTime;
    if (ship.transmitProgress >= 1) {
      events.push('transmit-done');
      logLine(log, world.time, 'Chart transmitted. The Veil is mapped.');
    }
  } else {
    ship.transmitting = false;
    if (!allCharted || !nearRelay) ship.transmitProgress = 0;
  }

  // Endings.
  if (ship.fuel <= 0) events.push('adrift');
  if (ship.hull <= 0) events.push('hull-lost');
}
