// Fire crackle and crickets, synthesised with Web Audio.
export function createSound(level) {
  let ctx, out, fireGain, timer;
  const noise = s => { const b = ctx.createBuffer(1, ctx.sampleRate * s, ctx.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * .96 + (Math.random() * 2 - 1) * .2; d[i] = l; } return b; };
  const crack = (v = .3) => {
    const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise(.06);
    f.type = 'bandpass'; f.frequency.value = 900 + Math.random() * 3800; f.Q.value = 1.4; g.gain.setValueAtTime(v * (.4 + Math.random()), t); g.gain.exponentialRampToValueAtTime(.001, t + .015 + Math.random() * .045);
    s.connect(f).connect(g).connect(out); s.start(t);
  };
  const cricket = () => {
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner(); o.frequency.value = 4100 + Math.random() * 500; p.pan.value = Math.random() * 1.8 - .9; g.gain.value = 0;
    for (let i = 0; i < 4; i++) { g.gain.setValueAtTime(0, t + i * .055); g.gain.linearRampToValueAtTime(.007, t + i * .055 + .012); g.gain.linearRampToValueAtTime(0, t + i * .055 + .04); }
    o.connect(g).connect(p).connect(out); o.start(t); o.stop(t + .3);
  };
  const init = () => {
    ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = .9; out.connect(ctx.destination);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = noise(4); s.loop = true; f.type = 'lowpass'; f.frequency.value = 420; fireGain = ctx.createGain(); s.connect(f).connect(fireGain).connect(out); s.start();
  };
  return {
    async set(on) {
      try { if (on) { if (!ctx) init(); await ctx.resume(); timer = setInterval(() => { fireGain.gain.value = .55 * level(); if (Math.random() < .5 * level()) crack(); if (Math.random() < .09) cricket(); }, 90); } else if (ctx) { clearInterval(timer); await ctx.suspend(); } return true; } catch { return false; }
    },
    pop() { if (ctx?.state === 'running') for (let i = 0; i < 14; i++) setTimeout(crack, Math.random() * 500, .8); },
  };
}
