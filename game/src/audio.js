// NEBULA CARTOGRAPHER — audio.js
// Small synthesized sounds, no audio files. The AudioContext is created
// lazily inside the first user gesture, so nothing autoplays, and every
// call is wrapped so a missing or blocked audio API can never break the
// game. M toggles mute; the button on screen does the same.

export function makeAudio() {
  return { ctx: null, muted: false, scanTickAt: 0 };
}

// Must be called from a user gesture (key, tap) at least once.
export function unlockAudio(audio) {
  try {
    if (!audio.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audio.ctx = new AC();
    }
    if (audio.ctx.state === 'suspended') void audio.ctx.resume();
  } catch (_e) {
    audio.ctx = null;
  }
}

function tone(audio, freq, dur, type, vol, when = 0, slideTo = 0) {
  if (!audio.ctx || audio.muted) return;
  try {
    const t0 = audio.ctx.currentTime + when;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo > 0) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(audio.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  } catch (_e) {
    // Sound is garnish; a failure here must never stop the game.
  }
}

export function playScanTick(audio) {
  // A soft tick while the scanner runs, at most ~7 a second.
  const now = performance.now();
  if (now - audio.scanTickAt < 140) return;
  audio.scanTickAt = now;
  tone(audio, 1180, 0.05, 'sine', 0.05);
}

export function playDiscovery(audio) {
  // Two-note chime, low then high: a discovery landing.
  tone(audio, 523.25, 0.16, 'sine', 0.12);
  tone(audio, 783.99, 0.28, 'sine', 0.12, 0.09);
}

export function playPod(audio) {
  tone(audio, 659.25, 0.1, 'triangle', 0.09);
  tone(audio, 987.77, 0.14, 'triangle', 0.08, 0.07);
}

export function playStormWarning(audio) {
  tone(audio, 140, 0.22, 'sawtooth', 0.06, 0, 90);
}

export function playTransmit(audio) {
  tone(audio, 392.0, 0.14, 'sine', 0.1);
  tone(audio, 523.25, 0.14, 'sine', 0.1, 0.12);
  tone(audio, 659.25, 0.22, 'sine', 0.1, 0.24);
  tone(audio, 1046.5, 0.4, 'sine', 0.09, 0.38);
}

export function playLose(audio) {
  tone(audio, 220, 0.5, 'sine', 0.1, 0, 110);
}
