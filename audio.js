// Звук салюта синтезом, без записей: хлопок пуска, свист, разрыв, треск, шипение фитиля и фонтана.
// Телефон разрешает звук только после касания экрана — включаем по первому касанию.
window.SFX = (() => {
  let ctx = null, out = null, noise = null;

  function unlock() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!ctx) {
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.connect(ctx.destination);
      out = ctx.createGain(); out.gain.value = 0.8; out.connect(comp);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(out); s.start();
    }
    if (ctx.state !== 'running') ctx.resume();
    document.dispatchEvent(new Event('sfx-on'));
  }
  ['touchend', 'click'].forEach(e => window.addEventListener(e, unlock, { passive: true }));

  const ready = () => ctx && ctx.state === 'running';
  function env(g, t, a, peak, dec) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  }
  function noiseSrc(t, dur) {
    const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true;
    s.start(t, Math.random() * 1.9); s.stop(t + dur + 0.05);
    return s;
  }
  function filt(type, f, q) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q) b.Q.value = q; return b; }

  return {
    thump(v = 1) {                                   // пуск из трубки
      if (!ready()) return; const t = ctx.currentTime;
      const g = ctx.createGain(); env(g, t, 0.004, 0.8 * v, 0.22);
      noiseSrc(t, 0.3).connect(filt('lowpass', 350)).connect(g).connect(out);
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.18);
      env(og, t, 0.004, 0.5 * v, 0.2); o.connect(og).connect(out); o.start(t); o.stop(t + 0.3);
    },
    whistle(dur) {                                   // свист летящего заряда
      if (!ready() || dur < 0.3) return; const t = ctx.currentTime;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(700, t); o.frequency.exponentialRampToValueAtTime(2300, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.08);
      g.gain.setValueAtTime(0.05, t + dur - 0.1); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 17; lg.gain.value = 30;
      lfo.connect(lg).connect(o.frequency); lfo.start(t); lfo.stop(t + dur);
      o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02);
    },
    boom(size = 1) {                                 // разрыв
      if (!ready()) return; const t = ctx.currentTime;
      const cg = ctx.createGain(); env(cg, t, 0.002, 0.45 * size, 0.05);
      noiseSrc(t, 0.08).connect(filt('highpass', 1500)).connect(cg).connect(out);
      const lp = filt('lowpass', 900); lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(120, t + 1.5);
      const g = ctx.createGain(); env(g, t, 0.006, 0.9 * size, 1.4 + 0.8 * size);
      noiseSrc(t, 2.6).connect(lp).connect(g).connect(out);
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(35, t + 0.6);
      env(og, t, 0.005, 0.6 * size, 0.6); o.connect(og).connect(out); o.start(t); o.stop(t + 0.8);
    },
    crackle(count = 4, spread = 0.08) {              // треск догорающих звёзд
      if (!ready()) return; const t0 = ctx.currentTime;
      for (let i = 0; i < count; i++) {
        const t = t0 + Math.random() * spread;
        const s = ctx.createBufferSource(); s.buffer = noise;
        const g = ctx.createGain(); env(g, t, 0.001, 0.12 + Math.random() * 0.22, 0.012 + Math.random() * 0.02);
        s.connect(filt('highpass', 2500 + Math.random() * 2000)).connect(g).connect(out);
        s.start(t, Math.random() * 1.9, 0.05);
      }
    },
    hiss(dur, v = 0.05) {                            // фитиль, фонтан
      if (!ready() || dur < 0.5) return; const t = ctx.currentTime;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.15);
      g.gain.setValueAtTime(v, t + dur - 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      noiseSrc(t, dur).connect(filt('bandpass', 4500, 0.7)).connect(g).connect(out);
    },
  };
})();
