// NEBULA CARTOGRAPHER — ship.js
// The surveyor SSV Meridian: one small ship, no weapons, one scanner.
// Thrust in a held direction, drift when released. The ship banks toward
// its velocity, so the frame always shows where it is going.

import { CONFIG } from './config.js';
import { clamp } from './world.js';

export function makeShip(world) {
  return {
    x: world.relay.x + 90,
    y: world.relay.y,
    vx: 0,
    vy: 0,
    angle: 0,          // nose heading, radians
    thrusting: false,
    thrustAngle: 0,    // direction of the current thrust input
    fuel: CONFIG.fuelStart,
    hull: CONFIG.hullMax,
    scanTarget: null,  // anomaly being scanned, or null
    transmitting: false,
    transmitProgress: 0,
    engineGlow: 0,     // 0..1, eases in while thrusting for the render
  };
}

// One fixed step of flight. `input` carries a unit thrust vector (tx, ty)
// already combined from keyboard and touch. Returns whether thrust was
// applied, so the caller can drain fuel and play the engine note.
export function stepShip(ship, input, dt) {
  const mag = Math.hypot(input.tx, input.ty);
  ship.thrusting = mag > 0.05 && ship.fuel > 0;
  if (ship.thrusting) {
    const nx = input.tx / mag;
    const ny = input.ty / mag;
    ship.vx += nx * CONFIG.shipThrust * dt;
    ship.vy += ny * CONFIG.shipThrust * dt;
    ship.thrustAngle = Math.atan2(ny, nx);
  }
  // Drag, then clamp to max speed.
  const drag = Math.exp(-CONFIG.shipDrag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.shipMaxSpeed) {
    ship.vx = (ship.vx / speed) * CONFIG.shipMaxSpeed;
    ship.vy = (ship.vy / speed) * CONFIG.shipMaxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // Soft walls: the Veil has an edge, and the chart stops there.
  const m = CONFIG.shipRadius;
  if (ship.x < m) { ship.x = m; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > CONFIG.worldWidth - m) { ship.x = CONFIG.worldWidth - m; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < m) { ship.y = m; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > CONFIG.worldHeight - m) { ship.y = CONFIG.worldHeight - m; ship.vy = -Math.abs(ship.vy) * 0.4; }

  // Bank the nose toward the velocity, or toward the thrust while pushing.
  const target = ship.thrusting ? ship.thrustAngle : (speed > 24 ? Math.atan2(ship.vy, ship.vx) : ship.angle);
  let diff = target - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const turn = clamp(diff, -CONFIG.shipTurnRate * dt, CONFIG.shipTurnRate * dt);
  ship.angle += turn;

  // Engine glow eases toward 1 while thrusting, back to 0 when released.
  const glowTarget = ship.thrusting ? 1 : 0;
  ship.engineGlow += clamp(glowTarget - ship.engineGlow, -dt * 6, dt * 6);
  return ship.thrusting;
}

export function resetShip(ship, world) {
  const fresh = makeShip(world);
  Object.assign(ship, fresh);
}
