type Scene = "start" | "won" | "lost";

type Active = {
  ctx: AudioContext;
  master: GainNode;
  white: AudioBuffer;
  timers: number[];
};

let active: Active | null = null;
let currentScene: Scene | null = null;

function audioEnabled(): boolean {
  try {
    return JSON.parse(localStorage.getItem("settings") || "{}").audio !== false;
  } catch {
    return true;
  }
}

function makeNoise(ctx: AudioContext, seconds: number, brown: boolean): AudioBuffer {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1;
    if (brown) {
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.5;
    } else {
      d[i] = w;
    }
  }
  return buf;
}

export function stopScene() {
  currentScene = null;
  if (!active) return;
  const a = active;
  active = null;
  a.timers.forEach((t) => window.clearTimeout(t));
  try {
    const now = a.ctx.currentTime;
    a.master.gain.cancelScheduledValues(now);
    a.master.gain.setValueAtTime(a.master.gain.value, now);
    a.master.gain.linearRampToValueAtTime(0, now + 0.8);
    window.setTimeout(() => {
      void a.ctx.close();
    }, 1000);
  } catch {
    /* ignore */
  }
}

// run fn repeatedly at random intervals while this scene is still playing
function every(a: Active, fn: () => void, minMs: number, maxMs: number, startMs: number) {
  const tick = () => {
    if (active !== a) return;
    if (a.ctx.state === "running") fn();
    a.timers.push(window.setTimeout(tick, minMs + Math.random() * (maxMs - minMs)));
  };
  a.timers.push(window.setTimeout(tick, startMs));
}

function windLayer(a: Active, cutoff: number, gust: number, level: number) {
  const { ctx, master } = a;
  const src = ctx.createBufferSource();
  src.buffer = makeNoise(ctx, 4, true);
  src.loop = true;
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = cutoff;
  const g = ctx.createGain();
  g.gain.value = level;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.12;
  const amt = ctx.createGain();
  amt.gain.value = gust;
  lfo.connect(amt);
  amt.connect(lp.frequency);
  src.connect(lp);
  lp.connect(g);
  g.connect(master);
  src.start();
  lfo.start();
}

function hum(a: Active, freqs: number[], level: number) {
  const { ctx, master } = a;
  freqs.forEach((f) => {
    const o = ctx.createOscillator();
    o.frequency.value = f;
    const g = ctx.createGain();
    g.gain.value = level;
    o.connect(g);
    g.connect(master);
    o.start();
  });
}

// short burst of filtered noise (crackle, tracer, explosion, crash)
function burst(a: Active, when: number, dur: number, type: BiquadFilterType, freq: number, level: number) {
  const { ctx, master } = a;
  const src = ctx.createBufferSource();
  src.buffer = a.white;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(level, when);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  src.connect(f);
  f.connect(g);
  g.connect(master);
  src.start(when, Math.random() * 1.5, dur + 0.05);
}

// low falling thud
function thud(a: Active, when: number, from: number, to: number, len: number, level: number) {
  const { ctx, master } = a;
  const o = ctx.createOscillator();
  o.type = "sine";
  o.frequency.setValueAtTime(from, when);
  o.frequency.exponentialRampToValueAtTime(to, when + len);
  const g = ctx.createGain();
  g.gain.setValueAtTime(level, when);
  g.gain.exponentialRampToValueAtTime(0.0001, when + len);
  o.connect(g);
  g.connect(master);
  o.start(when);
  o.stop(when + len + 0.05);
}

// helicopter rotor: pulsing low noise that fades in, holds, fades out
function thump(a: Active, when: number, rise: number, hold: number, fall: number, level: number) {
  const { ctx, master } = a;
  const src = ctx.createBufferSource();
  src.buffer = makeNoise(ctx, 4, true);
  src.loop = true;
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 240;
  const pulse = ctx.createGain();
  pulse.gain.value = 0.5;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 11;
  const lfoAmt = ctx.createGain();
  lfoAmt.gain.value = 0.5;
  lfo.connect(lfoAmt);
  lfoAmt.connect(pulse.gain);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, when);
  env.gain.linearRampToValueAtTime(level, when + rise);
  env.gain.setValueAtTime(level, when + rise + hold);
  env.gain.linearRampToValueAtTime(0, when + rise + hold + fall);
  src.connect(lp);
  lp.connect(pulse);
  pulse.connect(env);
  env.connect(master);
  src.start();
  lfo.start();
}

function ping(a: Active) {
  const { ctx, master } = a;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  o.frequency.value = 880;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.05, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
  o.connect(g);
  g.connect(master);
  o.start(t);
  o.stop(t + 1.9);
}

function chirp(a: Active) {
  const { ctx, master } = a;
  const t = ctx.currentTime;
  const f = 2200 + Math.random() * 1800;
  const o = ctx.createOscillator();
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(f * 1.4, t + 0.08);
  o.frequency.exponentialRampToValueAtTime(f * 0.9, t + 0.16);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.06, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
  o.connect(g);
  g.connect(master);
  o.start(t);
  o.stop(t + 0.2);
}

function startScene(a: Active) {
  const { ctx, master } = a;
  const t = ctx.currentTime;
  master.gain.setValueAtTime(0, t);
  master.gain.linearRampToValueAtTime(0.5, t + 4);
  windLayer(a, 380, 140, 0.55);
  hum(a, [55, 82.4, 110], 0.04);
  // faint radio crackle
  every(
    a,
    () => {
      const n = 2 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) {
        burst(a, ctx.currentTime + i * 0.06, 0.03 + Math.random() * 0.05, "highpass", 2500, 0.05 + Math.random() * 0.08);
      }
    },
    700,
    2600,
    1500,
  );
  // slow distant ping, like a signal
  every(a, () => ping(a), 6500, 6500, 3000);
}

function wonScene(a: Active) {
  const { ctx, master } = a;
  const t = ctx.currentTime;
  master.gain.setValueAtTime(0, t);
  master.gain.linearRampToValueAtTime(0.5, t + 2);
  windLayer(a, 300, 100, 0.3);
  // helicopter spins up, lifts off and leaves
  thump(a, t + 1.5, 2, 5, 3.5, 0.8);
  // warm chord swells as the light returns
  [261.63, 329.63, 392, 523.25].forEach((f, i) => {
    const o = ctx.createOscillator();
    o.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t + 2);
    g.gain.linearRampToValueAtTime(0.045, t + 10 + i * 0.4);
    o.connect(g);
    g.connect(master);
    o.start();
  });
  // birdsong once the sky is clear
  every(
    a,
    () => {
      chirp(a);
      if (Math.random() > 0.4) window.setTimeout(() => active === a && chirp(a), 140);
    },
    700,
    2200,
    8000,
  );
}

function lostScene(a: Active) {
  const { ctx, master } = a;
  const t = ctx.currentTime;
  master.gain.setValueAtTime(0, t);
  master.gain.linearRampToValueAtTime(0.55, t + 1);
  windLayer(a, 320, 120, 0.4);
  hum(a, [73.4, 77.8], 0.05);
  // helicopter approaches
  thump(a, t, 1.5, 3, 0.8, 0.8);
  // tracer shots
  [3.6, 4.0, 4.4].forEach((s) => burst(a, t + s, 0.12, "highpass", 3000, 0.2));
  // hit
  burst(a, t + 4.9, 1.6, "lowpass", 700, 0.6);
  thud(a, t + 4.9, 70, 28, 0.9, 0.8);
  // falling whine
  const w = ctx.createOscillator();
  w.type = "sawtooth";
  w.frequency.setValueAtTime(520, t + 5);
  w.frequency.exponentialRampToValueAtTime(70, t + 9);
  const wl = ctx.createBiquadFilter();
  wl.type = "lowpass";
  wl.frequency.value = 1200;
  const wg = ctx.createGain();
  wg.gain.setValueAtTime(0.0001, t + 5);
  wg.gain.exponentialRampToValueAtTime(0.07, t + 5.3);
  wg.gain.exponentialRampToValueAtTime(0.0001, t + 9);
  w.connect(wl);
  wl.connect(wg);
  wg.connect(master);
  w.start(t + 5);
  w.stop(t + 9.1);
  // crash
  burst(a, t + 9, 2.2, "lowpass", 500, 0.7);
  thud(a, t + 9, 55, 25, 1.2, 0.9);
  // fire rumble that grows
  const fire = ctx.createBufferSource();
  fire.buffer = makeNoise(ctx, 4, true);
  fire.loop = true;
  const fl = ctx.createBiquadFilter();
  fl.type = "lowpass";
  fl.frequency.value = 150;
  const fg = ctx.createGain();
  fg.gain.setValueAtTime(0, t + 5);
  fg.gain.linearRampToValueAtTime(0.7, t + 12);
  fire.connect(fl);
  fl.connect(fg);
  fg.connect(master);
  fire.start();
  // crackling flames
  every(
    a,
    () => {
      const n = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) {
        burst(a, ctx.currentTime + i * 0.04, 0.02 + Math.random() * 0.05, "highpass", 1200, 0.15 + Math.random() * 0.2);
      }
    },
    90,
    380,
    6000,
  );
}

export function playScene(scene: Scene) {
  if (currentScene === scene && active) return;
  stopScene();
  if (!audioEnabled()) return;
  const AC =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  const ctx = new AC();
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);
  const a: Active = { ctx, master, white: makeNoise(ctx, 2, false), timers: [] };
  active = a;
  currentScene = scene;
  // browsers keep sound paused until the first click or key press
  if (ctx.state === "suspended") {
    const resume = () => {
      void ctx.resume();
    };
    document.addEventListener("pointerdown", resume, { once: true });
    document.addEventListener("keydown", resume, { once: true });
    void ctx.resume();
  }
  if (scene === "start") startScene(a);
  else if (scene === "won") wonScene(a);
  else lostScene(a);
}