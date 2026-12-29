import * as THREE from '../vendor/three.module.js';
import { makeTurtle } from './turtle.js?v=3';
import { buildReef, makeSchool, surfY, floorHeight, FLOOR_R } from './reef.js?v=3';
import { addBackdrop, makeSurface, makeRays, makeParticles } from './world.js?v=3';
import { startAudio, toggleMute, playPop, playChime, playChew } from './audio.js?v=3';
import { makeToys } from './toys.js?v=4';

const wrapPi = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

export function boot(){
  const canvas = document.getElementById('c');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x1a7298, 0.0148);
  const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 450);

  scene.add(new THREE.HemisphereLight(0xbff3ff, 0x27504a, 0.95));
  const keyLight = new THREE.DirectionalLight(0xfffdf0, 1.35);
  keyLight.position.set(6, 26, 4);
  scene.add(keyLight);

  const voxMat = new THREE.MeshLambertMaterial();
  const T = makeTurtle(voxMat);      scene.add(T.turtle);
  const R = buildReef(voxMat);        scene.add(R.group);
  const SC = makeSchool(voxMat);      scene.add(SC.mesh);
  addBackdrop(scene);
  const surf = makeSurface();         scene.add(surf.mesh);
  const rays = makeRays();            scene.add(rays.group);
  const fx = makeParticles(surfY, floorHeight); scene.add(fx.group);
  const toys = makeToys(voxMat, floorHeight, FLOOR_R); scene.add(toys.group);
  const TOTAL = T.total + R.total + SC.total;

  /* ------- turtle simulation (pilot + autopilot) ------- */
  const st = { pos: new THREE.Vector3(0, 1.3, 0), ry: -0.62, vy: 0, spd: 1.5,
               stroke: 0, pilot: false, chomp: 0 };
  const keys = new Set();
  const K = c => keys.has(c);
  const MOVE = new Set(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE',
                        'ArrowUp','ArrowDown','ArrowLeft','ArrowRight']);

  /* ------- camera state ------- */
  const DEFAULTS = { theta: -1.02, phi: 1.44, radius: 25.5, focusY: 0.2 };
  let theta = DEFAULTS.theta, phi = DEFAULTS.phi, radius = DEFAULTS.radius, focusY = DEFAULTS.focusY;
  let lookYaw = 0, lookPitch = 0;
  let cur = { theta, phi, radius };
  let curCenter = new THREE.Vector3().copy(st.pos);
  let dragging = false, lastX = 0, lastY = 0, lastInput = -1e9;
  let paused = false, simT = 0;

  const sndEl = document.getElementById('snd');
  const hudEl = document.getElementById('hud');
  const cntEl = document.getElementById('cnt');
  const jellyN = document.getElementById('jellyN');
  const hoopN = document.getElementById('hoopN');
  let firstGesture = false;
  let hideT = 0;
  function flashHint(text, ms){
    if (!sndEl) return;
    sndEl.style.opacity = 1;
    sndEl.textContent = text;
    clearTimeout(hideT);
    hideT = setTimeout(() => { sndEl.style.opacity = 0; }, ms);
  }
  function gesture(){
    if (firstGesture) return;
    firstGesture = true;
    startAudio();
    flashHint('sound on — press M to mute', 3800);
  }

  addEventListener('pointerdown', e => {
    gesture();
    dragging = true; lastX = e.clientX; lastY = e.clientY;
    lastInput = performance.now();
  });
  addEventListener('pointermove', e => {
    if (!dragging) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
    lastInput = performance.now();
    if (st.pilot){
      lookYaw = clampN(lookYaw - dx * 0.004, -1.6, 1.6);
      lookPitch = clampN(lookPitch + dy * 0.003, -0.5, 0.6);
    } else {
      theta -= dx * 0.005;
      phi = clampN(phi - dy * 0.004, 0.55, 2.15);
    }
  });
  addEventListener('pointerup', () => { dragging = false; lastInput = performance.now(); });
  addEventListener('wheel', e => {
    gesture();
    lastInput = performance.now();
    if (e.shiftKey) focusY = clampN(focusY - e.deltaY * 0.02, -15, 16);
    else radius = clampN(radius + e.deltaY * 0.022, 9, 52);
  }, { passive: true });
  addEventListener('keydown', e => {
    gesture();
    lastInput = performance.now();
    if (MOVE.has(e.code) && !st.pilot){
      st.pilot = true;
      flashHint('piloting the turtle — shift boost, T to release', 2600);
    }
    if (!e.repeat) keys.add(e.code);
    if (e.code === 'Space'){ st.chomp = 0.45; playChew(); e.preventDefault(); }
    if (e.code === 'KeyP') paused = !paused;
    if (e.code === 'KeyT' && st.pilot){
      st.pilot = false;
      theta = cur.theta; phi = cur.phi;
      flashHint('camera released — drag to orbit', 2000);
    }
    if (e.code === 'KeyR'){
      theta = DEFAULTS.theta; phi = DEFAULTS.phi; radius = DEFAULTS.radius; focusY = DEFAULTS.focusY;
    }
    if (e.code === 'KeyH') hudEl.classList.toggle('off');
    if (e.code === 'KeyM'){
      const muted = toggleMute();
      flashHint(muted ? 'muted — press M for sound' : 'sound on — press M to mute', 2000);
    }
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });
  const clampN = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ------- fish school plumbing ------- */
  const vmats = SC.fishVox.map(v => new THREE.Matrix4().makeTranslation(v.x, v.y, v.z));
  const dummy = new THREE.Object3D();
  dummy.rotation.order = 'YZX';
  const tmpM = new THREE.Matrix4();
  const _headTip = new THREE.Vector3();
  const _dir = new THREE.Vector3();
  let shown = 0, last = performance.now();
  window.__debug = { st, camera, scene, keys, FLOOR_R,
                     floorHeightAt: (x, z) => floorHeight(x, z),
                     toys: { placeJellyAt: (x, y, z) => toys.placeJellyAt(x, y, z) } };

  function stepTurtle(sdt){
    const boost = K('ShiftLeft') || K('ShiftRight');
    if (st.pilot){
      const turn = 1.45 * (boost ? 1.3 : 1);
      if (K('KeyA') || K('ArrowLeft')) st.ry += turn * sdt;
      if (K('KeyD') || K('ArrowRight')) st.ry -= turn * sdt;
      let vz = 0;
      if (K('KeyQ') || K('ArrowUp')) vz += 3.6;
      if (K('KeyE') || K('ArrowDown')) vz -= 3.2;
      st.vy += (vz - st.vy) * Math.min(1, sdt * 2.6);
      const fwd = (K('KeyW') ? 1 : 0) - (K('KeyS') ? 1 : 0);
      const target = fwd > 0 ? (boost ? 9.2 : 5.0) : fwd < 0 ? -2.2 : boost ? 7 : 2.2;
      st.spd += (target - st.spd) * Math.min(1, sdt * 1.0);
    } else {
      st.ry += (0.05 + Math.sin(simT * 0.13) * 0.22) * sdt;
      st.vy += (Math.sin(simT * 0.31) * 0.9 - st.vy) * Math.min(1, sdt * 0.7);
      st.spd += (1.5 - st.spd) * Math.min(1, sdt * 0.5);
    }
    _dir.set(Math.cos(st.ry), 0, -Math.sin(st.ry));
    st.pos.x += _dir.x * st.spd * sdt;
    st.pos.z += _dir.z * st.spd * sdt;
    st.pos.y += st.vy * sdt;

    /* keep the reef world: soft bounds */
    const r = Math.hypot(st.pos.x, st.pos.z);
    if (r > FLOOR_R - 6){
      const toC = Math.atan2(st.pos.z, -st.pos.x);
      const w = clampN((r - (FLOOR_R - 6)) / 4, 0, 1);
      st.ry += wrapPi(toC - st.ry) * Math.min(1, sdt * (0.9 + 2.0 * w));
      st.spd *= 1 - Math.min(0.9, sdt * (0.5 + 1.4 * w));
    }
    const floor = floorHeight(st.pos.x, st.pos.z) + 2.3;
    if (st.pos.y < floor){ st.pos.y = floor; st.vy = Math.max(0.4, st.vy); }
    if (st.pos.y > 16.5){ st.pos.y = 16.5; st.vy = Math.min(0, st.vy); }
    if (r > FLOOR_R - 2){
      const s = (FLOOR_R - 2) / r;
      st.pos.x *= s; st.pos.z *= s;
    }
    st.stroke += sdt * (3.2 + st.spd * 1.5);
    if (st.chomp > 0) st.chomp = Math.max(0, st.chomp - sdt);
  }

  function animateTurtle(){
    const f = Math.sin(st.stroke), amp = 0.3 + Math.min(0.32, st.spd * 0.026);
    T.bodyPivot.position.set(st.pos.x, st.pos.y + Math.sin(simT * 0.5) * 0.22, st.pos.z);
    T.bodyPivot.rotation.set(
      Math.sin(simT * 0.55) * 0.05,
      st.ry + Math.sin(simT * 0.33) * 0.08,
      clampN(st.vy * 0.1, -0.3, 0.3) + Math.sin(simT * 0.5) * 0.03);
    T.fPivL.rotation.x =  0.05 + amp * 0.45 * f;
    T.fPivR.rotation.x = -0.05 - amp * 0.45 * f;
    T.fPivL.rotation.y =  0.18 * Math.sin(st.stroke + 1.4);
    T.fPivR.rotation.y = -0.18 * Math.sin(st.stroke + 1.4);
    const rf = Math.sin(st.stroke + 1.1);
    T.rPivL.rotation.x =  0.08 + 0.13 * rf * amp * 2.2;
    T.rPivR.rotation.x = -0.08 - 0.13 * rf * amp * 2.2;
    const chompDip = st.chomp > 0 ? 0.3 * Math.sin((0.45 - st.chomp) / 0.45 * Math.PI) : 0;
    T.hPiv.rotation.z = Math.sin(simT * 0.7) * 0.07 - st.vy * 0.04 + chompDip;
    T.hPiv.rotation.y = Math.sin(simT * 0.42) * 0.1;
    T.turtle.updateMatrixWorld(true);
    _headTip.copy(T.headTip).applyMatrix4(T.hPiv.matrixWorld);
  }

  function updateFish(){
    let mi = 0;
    for (const s of SC.items){
      const a = s.ph + s.speed * simT;
      const px = s.cx + Math.cos(a) * s.rx;
      const pz = s.cz + Math.sin(a) * s.rz;
      const vx = -Math.sin(a) * s.rx * s.speed;
      const vz = Math.cos(a) * s.rz * s.speed;
      dummy.position.set(px, s.y + Math.sin(simT * s.speed * 1.7 + s.ph) * 0.35, pz);
      dummy.rotation.set(0, Math.atan2(-vz, vx), Math.sin(simT * 2.6 + s.ph) * 0.08);
      dummy.updateMatrix();
      for (const v of vmats) SC.mesh.setMatrixAt(mi++, tmpM.multiplyMatrices(dummy.matrix, v));
    }
    SC.mesh.instanceMatrix.needsUpdate = true;
  }

  function updateCamera(dt){
    const tgt = new THREE.Vector3();
    if (st.pilot){
      const bTheta = st.ry + Math.PI + lookYaw;
      const bPhi = Math.max(0.85, Math.min(1.9, 1.24 + lookPitch));
      theta += wrapPi(bTheta - theta) * Math.min(1, dt * 3.5);
      phi += (bPhi - phi) * Math.min(1, dt * 3.5);
      tgt.copy(st.pos);
      if (now - lastInput > 4000 && !dragging) lookYaw *= 1 - Math.min(1, dt * 0.8);
    } else {
      if (now - lastInput > 4500 && !dragging) theta += 0.05 * dt;
      tgt.set(st.pos.x, st.pos.y + focusY, st.pos.z);
    }
    curCenter.lerp(tgt, 1 - Math.exp(-dt * 2.5));
    const k = 1 - Math.exp(-dt * 5);
    cur.theta += (theta - cur.theta) * k;
    cur.phi += (phi - cur.phi) * k;
    cur.radius += (radius - cur.radius) * k;
    const sp = Math.sin(cur.phi), cp = Math.cos(cur.phi);
    camera.position.set(
      curCenter.x + cur.radius * sp * Math.sin(cur.theta),
      curCenter.y + cur.radius * cp,
      curCenter.z + cur.radius * sp * Math.cos(cur.theta));
    const camFloor = floorHeight(camera.position.x, camera.position.z) + 1.1;
    if (camera.position.y < camFloor) camera.position.y = camFloor;
    if (camera.position.y > 22) camera.position.y = 22;
    camera.up.set(0, 1, 0);
    camera.lookAt(curCenter);
  }

  let now = performance.now();
  function loop(){
    requestAnimationFrame(loop);
    window.__frame = (window.__frame || 0) + 1;
    const t0 = performance.now();
    const dt = Math.min(0.05, (t0 - last) / 1000);
    last = t0; now = t0;
    const sdt = paused ? 0 : dt;
    simT += sdt;

    if (!paused) stepTurtle(sdt);
    animateTurtle();
    updateFish();
    surf.update(simT);
    rays.update(simT);
    fx.update(simT, sdt, _headTip);
    const ev = toys.update(simT, sdt, _headTip, { pos: st.pos, ry: st.ry }, st.chomp > 0);
    if (ev.ate){ playPop(); jellyN.textContent = ev.jellies; flashHint('yum — a jelly!', 1300); }
    if (ev.hooped){ playChime(); hoopN.textContent = ev.hoops; flashHint('through the hoop!', 1300); }
    updateCamera(dt);

    shown += (TOTAL - shown) * Math.min(1, dt * 3);
    cntEl.textContent = Math.round(shown).toLocaleString('en-GB');

    renderer.render(scene, camera);
  }
  loop();
}
