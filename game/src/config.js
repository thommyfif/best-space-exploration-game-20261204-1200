// NEBULA CARTOGRAPHER — config.js
// Every tunable number in the game lives here. Nothing else in the game
// hard-codes a balance value; the loop reads CONFIG only.

export const CONFIG = {
  // World
  worldWidth: 3600,
  worldHeight: 2600,
  worldSeed: 0,

  // Ship
  shipThrust: 270,        // px/s^2 while a thrust input is held
  shipDrag: 0.55,         // 1/s velocity damping
  shipMaxSpeed: 285,      // px/s
  shipRadius: 16,         // collision circle, slightly smaller than the drawing
  shipTurnRate: 9.0,      // rad/s toward the velocity heading

  // Fuel — thrust is the only real cost; drifting is free, so a route is a decision
  fuelMax: 100,
  fuelStart: 100,
  fuelDrainThrust: 2.1,   // per second of thrust
  fuelDrainScan: 1.4,     // per second while the scanner runs
  fuelPodBonus: 35,       // supply pod pickup
  fuelScanBonus: 6,       // volatiles vented by a finished scan

  // Hull and storms
  hullMax: 100,
  stormDamage: 14,        // hull per second inside a storm cell
  stormCount: 5,
  stormMinRadius: 85,
  stormMaxRadius: 135,
  stormDriftMin: 10,
  stormDriftMax: 22,

  // Scanning and the chart
  scanRange: 175,         // px from an anomaly's centre to hold a scan
  scanTime: 2.2,          // seconds of held scan to chart one anomaly
  sensorRange: 540,       // px: an uncharted anomaly shows as "?" inside this
  transmitRange: 185,     // px from the relay to hold a transmission
  transmitTime: 3.0,      // seconds of held transmit to win

  // Pickups
  podCount: 3,
  podRadius: 26,

  // Feel (game-feel tiers: small 0.1-0.2, medium 0.3-0.5, large 0.7-1.0 trauma)
  traumaScanComplete: 0.45,
  traumaStormHit: 0.35,
  traumaPodPickup: 0.2,
  traumaTransmitDone: 0.8,
  hitStopScanComplete: 0.07,   // seconds of frozen time on a discovery
  hitStopStormHit: 0.05,
  shakeDecay: 1.4,             // trauma lost per real second
  shakeMaxOffset: 11,          // px at trauma 1

  // Timing
  step: 1 / 60,                // fixed timestep
  maxFrameDt: 1 / 30,          // clamp so a background tab never teleports the ship

  // Presentation
  title: 'NEBULA CARTOGRAPHER',
  subtitle: 'Chart the Veil of Kestrel',
  storageBestKey: 'nebula-cartographer-best',
};

// The six anomalies of the Veil. Each is a place, not a target: a name, a
// shape the renderer draws, a colour, and the one line the field log keeps
// when the surveyor charts it.
export const ANOMALIES = [
  {
    id: 'choir-stone',
    name: 'CHOIR STONE',
    shape: 'rings',
    color: '#e8b34a',
    glow: '#f7d774',
    x: 640, y: 520,
    radius: 52,
    log: 'a rock that hums in B-flat when the scanner passes over it',
  },
  {
    id: 'glass-tide',
    name: 'GLASS TIDE',
    shape: 'lens',
    color: '#7fd4ff',
    glow: '#bfe9ff',
    x: 1560, y: 420,
    radius: 58,
    log: 'a lens of frozen light; the tide inside it runs backwards',
  },
  {
    id: 'widows-lantern',
    name: "WIDOW'S LANTERN",
    shape: 'spire',
    color: '#ff9d5c',
    glow: '#ffc08a',
    x: 2620, y: 700,
    radius: 48,
    log: 'a spire that sweeps its beam once a minute, looking for someone',
  },
  {
    id: 'ember-reef',
    name: 'EMBER REEF',
    shape: 'crystals',
    color: '#ff6a4d',
    glow: '#ffab8a',
    x: 3050, y: 1560,
    radius: 56,
    log: 'crystals warm to the touch; something below them is still burning',
  },
  {
    id: 'pale-choir',
    name: 'PALE CHOIR',
    shape: 'spores',
    color: '#a8e6a1',
    glow: '#d6f5cf',
    x: 1980, y: 1980,
    radius: 50,
    log: 'spores drift in formation, spelling nothing, spelling it twice',
  },
  {
    id: 'long-silence',
    name: 'THE LONG SILENCE',
    shape: 'monolith',
    color: '#b9a7ff',
    glow: '#ddd2ff',
    x: 820, y: 2050,
    radius: 54,
    log: 'a monolith with one glyph, worn smooth by nobody passing',
  },
];

// Palette: one ground (deep indigo night), one warm survey amber, one cool
// scan teal, plus the anomalies' own colours. The HUD is amber on ink.
export const PALETTE = {
  spaceTop: '#070a1d',
  spaceBottom: '#120a2e',
  nebulaTeal: 'rgba(46, 164, 168, 0.26)',
  nebulaViolet: 'rgba(124, 92, 220, 0.26)',
  nebulaAmber: 'rgba(232, 179, 74, 0.16)',
  starWhite: '#ffffff',
  starWarm: '#ffe9b8',
  starCool: '#bcd8ff',
  hudAmber: '#f2c14e',
  hudTeal: '#6fd3c9',
  hudInk: 'rgba(7, 10, 29, 0.78)',
  hudLine: 'rgba(242, 193, 78, 0.45)',
  danger: '#ff5d47',
  ok: '#7ddc8a',
  textDim: '#9aa3c7',
};
