// All sound is synthesised with WebAudio — no audio files, no network.
// An engine hum that follows speed, a screech while drifting, beeps for the countdown.
export function createAudio() {
  let ctx = null;
  let engine = null;
  let engineGain = null;
  let skid = null;
  let skidGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      ctx = new AudioContext();
      engine = ctx.createOscillator();
      engine.type = 'sawtooth';
      engine.frequency.value = 60;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      engine.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engine.start();
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      skid = ctx.createBufferSource();
      skid.buffer = buffer;
      skid.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1400;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      skid.connect(band);
      band.connect(skidGain);
      skidGain.connect(ctx.destination);
      skid.start();
      return true;
    } catch {
      return false;
    }
  }

  function resume() {
    if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function beep(freq, seconds, when = 0) {
    if (!ensure() || muted) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  return {
    resume,
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      if (skidGain) skidGain.gain.value = 0;
      return muted;
    },
    get muted() {
      return muted;
    },
    countdown(final) {
      beep(final ? 880 : 440, final ? 0.5 : 0.18);
    },
    /** Called every frame while racing: speed 0..1, drifting bool. */
    engine(speed, drifting) {
      if (!ctx || muted) return;
      if (ctx.state === 'suspended') return;
      engine.frequency.value = 55 + speed * 165;
      engineGain.gain.value = 0.045 + speed * 0.05;
      skidGain.gain.value = drifting ? 0.06 : 0;
    },
    stop() {
      if (engineGain) engineGain.gain.value = 0;
      if (skidGain) skidGain.gain.value = 0;
    },
  };
}
