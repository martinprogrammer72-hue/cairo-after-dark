// Engine, exhaust and turbo, all synthesised with Web Audio (no sound files)
const TOPS = [12, 21, 30, 40, 48, 56]; // top speed of each gear, m/s

export function createSound(ctx: BaseAudioContext) {
  const master = ctx.createGain(), limit = ctx.createDynamicsCompressor();
  master.gain.value = .55; master.connect(limit).connect(ctx.destination);
  const noise = ctx.createBuffer(1, ctx.sampleRate*2, ctx.sampleRate);
  const data = noise.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = Math.random()*2 - 1;
  const gain = (v: number, to: AudioNode) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  const filter = (type: BiquadFilterType, f: number, q: number, to: AudioNode) => {
    const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(to); return n;
  };
  const osc = (type: OscillatorType, to: AudioNode) => { const o = ctx.createOscillator(); o.type = type; o.connect(to); o.start(); return o; };
  const hiss = (to: AudioNode) => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.connect(to); s.start(); return s; };

  // engine: detuned saws and a sub-octave, driven into soft clipping
  const engineGain = gain(.2, master), tone = filter('lowpass', 600, 1.5, engineGain);
  const shaper = ctx.createWaveShaper(); shaper.curve = Float32Array.from({ length: 512 }, (_, i) => Math.tanh((i/256 - 1)*3)); shaper.connect(tone);
  const mix = gain(.45, shaper), a = osc('sawtooth', mix), b = osc('sawtooth', mix), sub = osc('square', gain(.6, mix));

  // exhaust: low rumble chopped at the firing rate
  const exhaustGain = gain(.2, master), chop = gain(.6, exhaustGain), rumble = filter('lowpass', 250, 2, chop);
  hiss(rumble);
  const lfoDepth = ctx.createGain(); lfoDepth.gain.value = .55; lfoDepth.connect(chop.gain);
  const lfo = osc('square', lfoDepth);

  // turbo: a whistle plus a narrow band of air
  const whistleGain = gain(0, master), whistle = osc('sine', whistleGain);
  const airGain = gain(0, master), air = filter('bandpass', 3000, 6, airGain); hiss(air);

  // one-off noise burst, used for exhaust pops and the blow-off valve
  function burst(at: number, length: number, level: number, from: number, to: number, q: number) {
    const g = gain(0, master), f = filter('bandpass', from, q, g), s = ctx.createBufferSource();
    s.buffer = noise; s.connect(f);
    f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(to, at + length);
    g.gain.setValueAtTime(level, at); g.gain.exponentialRampToValueAtTime(.001, at + length);
    s.start(at, Math.random(), length);
  }

  let rpm = .18, boost = 0, gear = 0, wasGas = false, muted = false;
  return {
    update(speed: number, gas: boolean, dt: number) {
      const t = ctx.currentTime, before = gear;
      while (gear < TOPS.length-1 && speed > TOPS[gear]) gear++;
      while (gear > 0 && speed < TOPS[gear-1] - 2) gear--;
      const target = Math.max(gas ? .32 : .18, Math.min(1, speed/TOPS[gear]));
      rpm += (target - rpm) * Math.min(1, dt*(gear === before ? 7 : 20));
      if (gear > before && gas) burst(t, .09, .5, 500, 150, .8); // gear change crack
      if (wasGas && !gas) {
        if (boost > .4) { burst(t, .5, boost*.5, 4200, 900, 1.2); boost = 0; } // blow-off valve
        if (rpm > .5) for (let k = 0; k < 6; k++) burst(t + .12 + k*.09 + Math.random()*.06, .05, .3 + Math.random()*.4, 900, 180, .7);
      }
      wasGas = gas;
      boost += ((gas && rpm > .4 ? 1 : 0) - boost) * Math.min(1, dt*(gas ? 1.6 : 5));

      const f = 38 + rpm*170, set = (p: AudioParam, v: number) => p.setTargetAtTime(v, t, .03);
      set(a.frequency, f); set(b.frequency, f*1.008); set(sub.frequency, f/2); set(lfo.frequency, f/2);
      set(tone.frequency, 350 + rpm*1700 + (gas ? 900 : 0));
      set(engineGain.gain, (gas ? .24 : .13) + rpm*.08);
      set(rumble.frequency, 180 + rpm*520); set(exhaustGain.gain, (gas ? .36 : .2) + (1-rpm)*.08);
      set(whistle.frequency, 1600 + boost*3200 + rpm*900); set(whistleGain.gain, boost*boost*.035);
      set(air.frequency, 2200 + boost*3500); set(airGain.gain, boost*boost*.16);
    },
    toggle() { muted = !muted; master.gain.setTargetAtTime(muted ? 0 : .55, ctx.currentTime, .05); return muted; },
  };
}
