import * as THREE from '../vendor/three.module.js';
import { seed, rnd, ss, clamp, lerp, dotTexture } from './util.js?v=3';

export function addBackdrop(scene){
  const bg = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: {
      top: { value: new THREE.Color(0xd6f7ff) },
      mid: { value: new THREE.Color(0x1ca4cc) },
      bot: { value: new THREE.Color(0x0a5c85) }
    },
    vertexShader: [
      'varying float vy;',
      'void main(){',
      '  vy = position.y;',
      '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
      '}'
    ].join('\n'),
    fragmentShader: [
      'varying float vy;',
      'uniform vec3 top, mid, bot;',
      'void main(){',
      '  float t = clamp(vy / 160.0 * 0.5 + 0.5, 0.0, 1.0);',
      '  vec3 c = mix(bot, mid, smoothstep(0.12, 0.52, t));',
      '  c = mix(c, top, smoothstep(0.55, 0.98, t));',
      '  gl_FragColor = vec4(c, 1.0);',
      '}'
    ].join('\n')
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(175, 24, 16), bg));
}

export function makeSurface(){
  const N = 512, cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const g = cv.getContext('2d');
  const img = g.createImageData(N, N);
  seed(555);
  const P = [];
  for (let i = 0; i < 7; i++)
    P.push([0.02 + rnd() * 0.05, 0.01 + rnd() * 0.03, rnd() * 7, rnd() * Math.PI * 2]);
  for (let py = 0; py < N; py++) for (let px = 0; px < N; px++){
    let v = 0.6;
    for (const [fx, fy, amp, ph] of P)
      v += amp * 0.033 * Math.sin(px * fx + Math.sin(py * fy * 1.7 + ph) * 1.8 + ph);
    const b = ss(clamp((v - 0.3) / 0.58, 0, 1));
    const o = (py * N + px) * 4;
    img.data[o]     = lerp(64, 188, b);
    img.data[o + 1] = lerp(158, 244, b);
    img.data[o + 2] = lerp(198, 255, b);
    img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4.5, 4.5);
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(166, 60),
    new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  mesh.rotation.x = Math.PI / 2;   /* faces down */
  mesh.rotation.z = Math.PI;
  mesh.position.y = 23;
  return {
    mesh,
    update(t){
      tex.offset.x = 0.004 * t + 0.02 * Math.sin(t * 0.11);
      tex.offset.y = 0.003 * t + 0.02 * Math.cos(t * 0.09);
      tex.rotation = 0.12 * Math.sin(t * 0.05);
    }
  };
}

export function makeRays(){
  const cv = document.createElement('canvas');
  cv.width = 96; cv.height = 256;
  const g = cv.getContext('2d');
  const lg = g.createLinearGradient(0, 0, 96, 0);
  lg.addColorStop(0, 'rgba(255,255,255,0)');
  lg.addColorStop(0.5, 'rgba(255,255,255,0.9)');
  lg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = lg; g.fillRect(0, 0, 96, 256);
  g.globalCompositeOperation = 'destination-in';
  const vg = g.createLinearGradient(0, 0, 0, 256);
  vg.addColorStop(0, 'rgba(255,255,255,1)');
  vg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = vg; g.fillRect(0, 0, 96, 256);
  const tex = new THREE.CanvasTexture(cv);
  seed(31337);
  const group = new THREE.Group();
  const mats = [];
  for (let i = 0; i < 9; i++){
    const a = i * 0.7 + rnd() * 0.5, r = 4 + rnd() * 23;
    const mat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, opacity: 0.10 + rnd() * 0.08,
      blending: THREE.AdditiveBlending, depthWrite: false,
      side: THREE.DoubleSide, fog: false, toneMapped: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(7 + rnd() * 9, 40 + rnd() * 9), mat);
    mesh.position.set(Math.cos(a) * r, 7, Math.sin(a) * r);
    mesh.rotation.y = -a + 0.3;
    mesh.rotation.x = 0.14 * Math.sign(Math.cos(a) || 1);
    group.add(mesh);
    mats.push(mat);
  }
  return { group, update(t){ group.rotation.y = t * 0.015; } };
}

export function makeParticles(surfY){
  /* plankton motes */
  const PN = 550, ppos = new Float32Array(PN * 3);
  seed(4242);
  for (let i = 0; i < PN; i++){
    ppos[i * 3]     = (rnd() - 0.5) * 130;
    ppos[i * 3 + 1] = -13 + rnd() * 34;
    ppos[i * 3 + 2] = (rnd() - 0.5) * 130;
  }
  const pgeo = new THREE.BufferGeometry();
  pgeo.setAttribute('position', new THREE.BufferAttribute(ppos, 3));
  const plankton = new THREE.Points(pgeo, new THREE.PointsMaterial({
    size: 0.22, map: dotTexture(false), transparent: true, opacity: 0.45,
    depthWrite: false, blending: THREE.AdditiveBlending, color: 0xcfefff, toneMapped: false }));
  plankton.frustumCulled = false;

  /* bubbles: seep + turtle exhalations */
  const BUB = 150, MBUB = 30, TOTB = BUB + MBUB;
  const bpos = new Float32Array(TOTB * 3);
  const bub = [];
  function spawn(i, headTip){
    const mouth = i >= BUB;
    let x, y, z, sp;
    if (mouth){
      x = headTip.x + (rnd() - 0.5) * 1.4;
      y = headTip.y + (rnd() - 0.5) * 1.2;
      z = headTip.z + (rnd() - 0.5) * 1.8;
      sp = 1.4 + rnd() * 1.5;
    } else {
      const a = rnd() * Math.PI * 2, d = 14 + rnd() * 46;
      const bx = Math.cos(a) * d, bz = Math.sin(a) * d;
      x = bx + (rnd() - 0.5) * 2; y = surfY(bx, bz) + rnd() * 1.5; z = bz + (rnd() - 0.5) * 2;
      sp = 0.5 + rnd() * 1.0;
    }
    return { x, z, y, sp, ph: rnd() * 10, mouth };
  }
  const _tip0 = { x: 9, y: 1.4, z: 0 };
  for (let i = 0; i < TOTB; i++){
    bub.push(spawn(i, _tip0));
    bub[i].y = -13 + rnd() * 33;
  }
  const bgeo = new THREE.BufferGeometry();
  bgeo.setAttribute('position', new THREE.BufferAttribute(bpos, 3));
  const bubbles = new THREE.Points(bgeo, new THREE.PointsMaterial({
    size: 0.44, map: dotTexture(true), transparent: true, opacity: 0.7,
    depthWrite: false, blending: THREE.AdditiveBlending, color: 0xdff6ff, toneMapped: false }));
  bubbles.frustumCulled = false;

  return {
    group: new THREE.Group().add(plankton, bubbles),
    update(t, dt, headTip){
      for (let i = 0; i < TOTB; i++){
        const b = bub[i];
        b.y += b.sp * dt;
        b.x += Math.sin(t * 1.4 + b.ph) * 0.25 * dt;
        b.z += Math.cos(t * 1.1 + b.ph) * 0.25 * dt;
        if (b.y > 21.5 - Math.abs(Math.sin(b.ph)) * 2) Object.assign(b, spawn(i, headTip));
        bpos[i * 3] = b.x; bpos[i * 3 + 1] = b.y; bpos[i * 3 + 2] = b.z;
      }
      bgeo.attributes.position.needsUpdate = true;
      plankton.rotation.y = t * 0.004;
      plankton.position.y = Math.sin(t * 0.1) * 0.6;
    }
  };
}
