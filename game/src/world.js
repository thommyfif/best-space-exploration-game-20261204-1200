// NEBULA CARTOGRAPHER — world.js
// Builds the Veil of Kestrel from a seed: three parallax star layers, soft
// nebula clouds, five drifting storm cells, three supply pods, the relay
// beacon at the surveyor's start, and the six anomalies from config.js.
// The anomalies keep their charted positions — the chart is the same map
// every run, because a surveyor returns to the same sky.

import { CONFIG, ANOMALIES, PALETTE } from './config.js';
import { makeRng } from './random.js';

export function buildWorld(seed) {
  const rng = makeRng(seed);
  const w = CONFIG.worldWidth;
  const h = CONFIG.worldHeight;

  // Stars in three parallax layers: far (dim, many), mid, near (bright, few).
  // Each star keeps its world position; the renderer offsets by camera * depth.
  const stars = [];
  const layers = [
    { count: 430, depth: 0.25, sizeMin: 0.6, sizeMax: 1.4, alphaMin: 0.25, alphaMax: 0.6 },
    { count: 260, depth: 0.5, sizeMin: 0.9, sizeMax: 1.9, alphaMin: 0.4, alphaMax: 0.85 },
    { count: 110, depth: 0.8, sizeMin: 1.4, sizeMax: 2.6, alphaMin: 0.6, alphaMax: 1.0 },
  ];
  for (const layer of layers) {
    for (let i = 0; i < layer.count; i++) {
      stars.push({
        x: rng.range(0, w),
        y: rng.range(0, h),
        r: rng.range(layer.sizeMin, layer.sizeMax),
        a: rng.range(layer.alphaMin, layer.alphaMax),
        depth: layer.depth,
        tint: rng.pick([PALETTE.starWhite, PALETTE.starWarm, PALETTE.starCool]),
        twinkle: rng.range(0.6, 2.4), // twinkle speed; phase comes from index
      });
    }
  }

  // Nebula clouds: big soft radial blobs, placed by the soft (bell) draw so
  // they cluster toward the middle of the map instead of the corners.
  const clouds = [];
  const cloudTints = [PALETTE.nebulaTeal, PALETTE.nebulaViolet, PALETTE.nebulaAmber];
  for (let i = 0; i < 26; i++) {
    clouds.push({
      x: rng.soft() * w,
      y: rng.soft() * h,
      r: rng.range(260, 600),
      tint: rng.pick(cloudTints),
      depth: 0.35,
    });
  }

  // Storm cells: drift slowly, wrap inside the world, hurt the hull.
  const storms = [];
  for (let i = 0; i < CONFIG.stormCount; i++) {
    const angle = rng.angle();
    const speed = rng.range(CONFIG.stormDriftMin, CONFIG.stormDriftMax);
    storms.push({
      x: rng.range(300, w - 300),
      y: rng.range(300, h - 300),
      r: rng.range(CONFIG.stormMinRadius, CONFIG.stormMaxRadius),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      phase: rng.range(0, Math.PI * 2),
      spin: rng.range(-0.25, 0.25),
    });
  }

  // Supply pods: fuel caches left by an earlier survey, adrift and blinking.
  const pods = [];
  const podSpots = [
    { x: 1180, y: 1180 },
    { x: 2380, y: 1300 },
    { x: 1420, y: 2100 },
  ];
  for (let i = 0; i < CONFIG.podCount; i++) {
    pods.push({
      x: podSpots[i].x,
      y: podSpots[i].y,
      r: CONFIG.podRadius,
      taken: false,
      phase: rng.range(0, Math.PI * 2),
    });
  }

  // The relay beacon: home. The run starts here and the chart is won here.
  const relay = { x: 300, y: 1300, r: 42 };

  // Anomalies: charted positions from config, runtime state added here.
  const anomalies = ANOMALIES.map((a) => ({
    ...a,
    scanned: false,
    scanProgress: 0,
    seen: false, // inside sensor range at least once
    spin: rng.range(-0.2, 0.2),
    phase: rng.range(0, Math.PI * 2),
  }));

  return { seed, stars, clouds, storms, pods, relay, anomalies, time: 0 };
}

// Storms drift and wrap; called once per fixed step.
export function stepStorms(world, dt) {
  const w = CONFIG.worldWidth;
  const h = CONFIG.worldHeight;
  for (const s of world.storms) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.phase += s.spin * dt;
    if (s.x < -s.r) s.x = w + s.r;
    if (s.x > w + s.r) s.x = -s.r;
    if (s.y < -s.r) s.y = h + s.r;
    if (s.y > h + s.r) s.y = -s.r;
  }
}

export function dist(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}
