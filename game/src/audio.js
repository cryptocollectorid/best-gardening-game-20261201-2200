// Synthesised sound: every effect is a few WebAudio oscillators, so the game needs no
// audio files and makes no network request. The context is created on the first user
// gesture; until then the game is silent.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freq, at, dur, type, gain) {
    if (muted || !context) return;
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(0, context.currentTime + at);
    amp.gain.linearRampToValueAtTime(gain, context.currentTime + at + 0.02);
    amp.gain.exponentialRampToValueAtTime(0.001, context.currentTime + at + dur);
    osc.connect(amp);
    amp.connect(context.destination);
    osc.start(context.currentTime + at);
    osc.stop(context.currentTime + at + dur + 0.05);
  }

  function noise(at, dur, gain) {
    if (muted || !context) return;
    const length = Math.floor(context.sampleRate * dur);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1800;
    const amp = context.createGain();
    amp.gain.value = gain;
    source.connect(filter);
    filter.connect(amp);
    amp.connect(context.destination);
    source.start(context.currentTime + at);
  }

  return {
    /** Call on the first pointer or key gesture so later sounds are allowed. */
    unlock() {
      const ctx = ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    playPlant() {
      ensure();
      tone(180, 0, 0.12, 'sine', 0.25);
      tone(320, 0.06, 0.1, 'triangle', 0.15);
    },
    playWater() {
      ensure();
      noise(0, 0.35, 0.18);
      tone(520, 0.05, 0.2, 'sine', 0.08);
    },
    playHarvest() {
      ensure();
      tone(523, 0, 0.12, 'triangle', 0.2);
      tone(659, 0.09, 0.12, 'triangle', 0.2);
      tone(784, 0.18, 0.18, 'triangle', 0.2);
    },
    playCoin() {
      ensure();
      tone(988, 0, 0.09, 'square', 0.07);
      tone(1319, 0.07, 0.14, 'square', 0.07);
    },
    playClear() {
      ensure();
      noise(0, 0.15, 0.15);
      tone(240, 0.05, 0.1, 'sine', 0.15);
    },
    playError() {
      ensure();
      tone(140, 0, 0.15, 'sawtooth', 0.1);
    },
    playDayChime() {
      ensure();
      tone(392, 0, 0.15, 'triangle', 0.18);
      tone(523, 0.12, 0.15, 'triangle', 0.18);
      tone(659, 0.24, 0.25, 'triangle', 0.18);
    },
    playSeason() {
      ensure();
      tone(523, 0, 0.15, 'triangle', 0.2);
      tone(659, 0.12, 0.15, 'triangle', 0.2);
      tone(784, 0.24, 0.15, 'triangle', 0.2);
      tone(1047, 0.36, 0.3, 'triangle', 0.2);
    },
  };
}
