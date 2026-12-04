// Synthesised sound, no audio files: engine hum, scan ping, discovery chime,
// docking clunk and hull thud, all made with WebAudio oscillators. Silent until the
// first user gesture creates the audio context.
export function createSfx() {
  let ctx = null;
  let hum = null;
  let humGain = null;
  let lastThud = 0;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      // A low ambient pad underneath everything, very quiet.
      const pad = ctx.createOscillator();
      pad.type = 'sine';
      pad.frequency.value = 55;
      const padGain = ctx.createGain();
      padGain.gain.value = 0.015;
      pad.connect(padGain).connect(ctx.destination);
      pad.start();
      hum = ctx.createOscillator();
      hum.type = 'sawtooth';
      hum.frequency.value = 48;
      humGain = ctx.createGain();
      humGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      hum.connect(filter).connect(humGain).connect(ctx.destination);
      hum.start();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function blip(freq, dur, type, vol, when = 0) {
    if (!ensure()) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  return {
    /** Call from any user gesture so the browser unlocks audio. */
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    /** Engine hum follows thrust; call every frame, quiet when coasting. */
    thrust(boosting) {
      if (!ensure()) return;
      const target = boosting ? 0.05 : 0.028;
      humGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      hum.frequency.setTargetAtTime(boosting ? 72 : 52, ctx.currentTime, 0.1);
    },
    idle() {
      if (ctx && humGain) humGain.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
    },
    scan() { blip(880, 0.5, 'sine', 0.12); blip(1320, 0.4, 'sine', 0.07, 0.08); },
    discover() {
      blip(523, 0.25, 'triangle', 0.14);
      blip(659, 0.25, 'triangle', 0.14, 0.1);
      blip(784, 0.4, 'triangle', 0.16, 0.2);
      blip(1047, 0.5, 'sine', 0.1, 0.32);
    },
    dock() { blip(180, 0.2, 'square', 0.08); blip(120, 0.3, 'square', 0.08, 0.1); },
    thud() {
      const now = performance.now();
      if (now - lastThud < 250) return;
      lastThud = now;
      blip(70, 0.25, 'sawtooth', 0.16);
    },
    click() { blip(660, 0.08, 'square', 0.05); },
  };
}
