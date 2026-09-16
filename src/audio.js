let AC = null, master = null, muted = false, started = false;

export function startAudio(){
  if (!started){
    started = true;
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain();
    master.gain.value = 0;
    master.connect(AC.destination);

    /* water rumble — looped brown noise through a low-pass */
    const len = AC.sampleRate * 3, buf = AC.createBuffer(1, len, AC.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++){
      const w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.5;
    }
    const src = AC.createBufferSource();
    src.buffer = buf; src.loop = true;
    const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 340; lp.Q.value = 0.6;
    const amb = AC.createGain(); amb.gain.value = 0.3;
    src.connect(lp); lp.connect(amb); amb.connect(master);
    const lfo = AC.createOscillator(); lfo.frequency.value = 0.055;
    const lfoG = AC.createGain(); lfoG.gain.value = 0.1;
    lfo.connect(lfoG); lfoG.connect(amb.gain); lfo.start();
    src.start();

    /* two low drones with slow tremolo */
    [[55, 0.05], [82.3, 0.03]].forEach(([f, gA]) => {
      const o = AC.createOscillator(); o.frequency.value = f;
      const gn = AC.createGain(); gn.gain.value = gA;
      const tr = AC.createOscillator(); tr.frequency.value = 0.09 + f * 0.0008;
      const trg = AC.createGain(); trg.gain.value = gA * 0.5;
      tr.connect(trg); trg.connect(gn.gain);
      o.connect(gn); gn.connect(master);
      o.start(); tr.start();
    });

    scheduleWhale();
    scheduleBlips();
  }
  AC.resume();
  master.gain.setTargetAtTime(muted ? 0 : 0.9, AC.currentTime, 0.6);
}

export function toggleMute(){
  if (!AC) return false;
  muted = !muted;
  master.gain.setTargetAtTime(muted ? 0 : 0.9, AC.currentTime, 0.15);
  return muted;
}

export function playPop(){
  if (!AC || AC.state !== 'running' || muted) return;
  const t0 = AC.currentTime;
  /* bright plip */
  const o1 = AC.createOscillator(); o1.type = 'sine';
  o1.frequency.setValueAtTime(1100, t0);
  o1.frequency.exponentialRampToValueAtTime(1900, t0 + 0.07);
  const g1 = AC.createGain();
  g1.gain.setValueAtTime(0.0001, t0);
  g1.gain.exponentialRampToValueAtTime(0.12, t0 + 0.015);
  g1.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
  /* soft underwater gulp below */
  const o2 = AC.createOscillator(); o2.type = 'sine';
  o2.frequency.setValueAtTime(320, t0 + 0.02);
  o2.frequency.exponentialRampToValueAtTime(120, t0 + 0.22);
  const g2 = AC.createGain();
  g2.gain.setValueAtTime(0.0001, t0 + 0.02);
  g2.gain.exponentialRampToValueAtTime(0.13, t0 + 0.06);
  g2.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.32);
  const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1200;
  o1.connect(g1); g1.connect(lp); lp.connect(master);
  o2.connect(g2); g2.connect(lp);
  o1.start(t0); o1.stop(t0 + 0.2); o2.start(t0 + 0.02); o2.stop(t0 + 0.36);
}

export function playChew(){
  if (!AC || AC.state !== 'running' || muted) return;
  const t0 = AC.currentTime;
  /* two quick short clicks: a tiny "chomp chomp" */
  [0, 0.11].forEach(dt => {
    const o = AC.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(280, t0 + dt);
    o.frequency.exponentialRampToValueAtTime(150, t0 + dt + 0.08);
    const g = AC.createGain();
    g.gain.setValueAtTime(0.0001, t0 + dt);
    g.gain.exponentialRampToValueAtTime(0.09, t0 + dt + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 0.1);
    o.connect(g); g.connect(master);
    o.start(t0 + dt); o.stop(t0 + dt + 0.12);
  });
}

const PENTA = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
export function playChime(){
  if (!AC || AC.state !== 'running' || muted) return;
  const base = PENTA[(Math.random() * PENTA.length) | 0];
  const t0 = AC.currentTime;
  [ [base, 0], [base * 1.5, 0.09] ].forEach(([f, dt]) => {
    const o = AC.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(f, t0 + dt);
    const g = AC.createGain();
    g.gain.setValueAtTime(0.0001, t0 + dt);
    g.gain.exponentialRampToValueAtTime(0.16, t0 + dt + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 0.6);
    o.connect(g); g.connect(master);
    o.start(t0 + dt); o.stop(t0 + dt + 0.7);
  });
}

function scheduleWhale(){
  setTimeout(() => {
    if (AC && AC.state === 'running' && !muted) whaleCall();
    scheduleWhale();
  }, 12000 + Math.random() * 20000);
}

function whaleCall(){
  const t0 = AC.currentTime + 0.5 + Math.random() * 4;
  const o = AC.createOscillator(); o.type = 'sine';
  const f0 = 150 + Math.random() * 80;
  o.frequency.setValueAtTime(f0, t0);
  o.frequency.exponentialRampToValueAtTime(f0 * 0.45, t0 + 3.4);
  o.frequency.exponentialRampToValueAtTime(f0 * 0.7, t0 + 4.4);
  const g = AC.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.10, t0 + 1.1);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 4.6);
  const out = AC.createGain(); out.gain.value = 0.8;
  o.connect(g); g.connect(out); out.connect(master);
  if (AC.createStereoPanner){
    const pan = AC.createStereoPanner(); pan.pan.value = Math.random() * 1.6 - 0.8;
    out.disconnect(); out.connect(pan); pan.connect(master);
  }
  /* cheap distance reverb via feedback delay */
  const dl = AC.createDelay(1.0); dl.delayTime.value = 0.62;
  const dlLp = AC.createBiquadFilter(); dlLp.type = 'lowpass'; dlLp.frequency.value = 700;
  const fb = AC.createGain(); fb.gain.value = 0.45;
  const wet = AC.createGain(); wet.gain.value = 0.5;
  g.connect(dl); dl.connect(dlLp); dlLp.connect(fb); fb.connect(dl);
  dlLp.connect(wet); wet.connect(master);
  o.start(t0); o.stop(t0 + 5);
}

function scheduleBlips(){
  setTimeout(() => {
    if (AC && AC.state === 'running' && !muted) blip();
    scheduleBlips();
  }, 700 + Math.random() * 2600);
}

function blip(){
  const t0 = AC.currentTime + 0.05;
  const o = AC.createOscillator(); o.type = 'sine';
  const f0 = 320 + Math.random() * 380;
  o.frequency.setValueAtTime(f0, t0);
  o.frequency.exponentialRampToValueAtTime(f0 * 2.1, t0 + 0.11);
  const g = AC.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.05, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
  const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
  if (AC.createStereoPanner){
    const pan = AC.createStereoPanner(); pan.pan.value = Math.random() * 1.8 - 0.9;
    o.connect(g); g.connect(lp); lp.connect(pan); pan.connect(master);
  } else {
    o.connect(g); g.connect(lp); lp.connect(master);
  }
  o.start(t0); o.stop(t0 + 0.25);
}
