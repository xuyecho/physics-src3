// sound.js — tiny procedural WebAudio sounds for Gravity Yard: a soft thock
// on hard impacts and a low boom for explosions. No audio files, everything
// is synthesised, and nothing plays until the player first interacts.

export function createSound() {
  let ctx = null;
  function ensure() {
    if (!ctx) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (AudioCtor) ctx = new AudioCtor();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function blip(freq, duration, gain, type = 'sine') {
    const audio = ensure();
    if (!audio) return;
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, audio.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
    osc.connect(amp).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + duration);
  }
  return {
    unlock() { ensure(); },
    impact(strength) {
      const s = Math.min(1, strength / 500);
      if (s > 0.12) blip(90 + s * 60, 0.09, 0.12 * s, 'triangle');
    },
    boom() {
      blip(55, 0.5, 0.35, 'sawtooth');
      blip(38, 0.7, 0.3, 'sine');
    },
    pop() { blip(520, 0.06, 0.08, 'square'); },
    win() { blip(660, 0.12, 0.12); setTimeout(() => blip(880, 0.18, 0.12), 110); },
  };
}
