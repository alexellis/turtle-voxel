import * as THREE from '../vendor/three.module.js';
import { seed, rnd, hash3, hash2, n2, n3, mixc, put, bake, clamp } from './util.js?v=3';

const S = 0.32;

export function makeTurtle(voxMat){
  seed(8675309);
  const turtle = new THREE.Group();
  const bodyPivot = new THREE.Group();
  turtle.add(bodyPivot);
  let total = 0;

  /* plastron — cream belly plates with scutellation seams */
  const body = new Map();
  for (let x = -4.25; x <= 4.3; x += S) for (let z = -3.65; z <= 3.7; z += S){
    const e = (x / 4.35) ** 2 + (z / 3.65) ** 2;
    if (e > 1) continue;
    const u = Math.sin(x * 2.7 + z * 1.1) * Math.sin(x * 1.3 - z * 2.3) * Math.sin(z * 3.7);
    for (let y = -1.72; y <= -0.72; y += S){
      let c = mixc(0xcdbb92, 0xa89468, n2(x * 0.7 + 5, z * 0.7 + 2));
      if (u > 0.9 || e > 0.86) c = mixc(c, 0x7d6a45, 0.5);
      put(body, x, y, z, c, S, true);
    }
  }

  /* carapace — solid dome with scute palette, cracks, moss and marginals */
  const shellPal = [0x6a5a34, 0x544822, 0x7c6a41, 0x453e1c, 0x5e5228];
  for (let ix = -18; ix <= 18; ix++) for (let iz = -15; iz <= 15; iz++){
    const x = ix * S, z = iz * S;
    const e = (x * x) / (5.15 * 5.15) + (z * z) / (4.35 * 4.35);
    if (e > 1.03) continue;
    const s = Math.sqrt(Math.max(0, 1 - e));
    const top = 0.3 + 2.62 * s + n3(x * 1.7, 0.5, z * 1.7) * 0.1;
    const bot = -0.28 - 0.58 * s;
    const u = Math.floor(x / 1.55), w = Math.floor(z / 1.45);
    const sc = shellPal[(hash2(u, w) * 5) | 0];
    const fx = x / 1.55 - u, fz = z / 1.45 - w;
    const crack = fx < 0.075 || fx > 0.925 || fz < 0.075 || fz > 0.925;
    for (let j = Math.ceil(bot / S); j <= Math.floor(top / S); j++){
      const y = j * S;
      let c = crack ? mixc(0x3a2f18, sc, 0.35) : sc;
      const f = (y - bot) / Math.max(0.001, top - bot);
      if (f > 0.72 && n2(x * 0.7 + 9, z * 0.7 + 3) > 0.55) c = mixc(c, 0x5f7038, 0.55);
      if (f > 0.93) c = mixc(c, 0x8a7c4a, 0.3);
      if (f < 0.16) c = mixc(c, 0x33291a, 0.6);
      if (e > 0.86) c = mixc(c, 0x6b4e2e, 0.62 * clamp((e - 0.86) / 0.17, 0, 1));
      put(body, x, y, z, c, S, true);
    }
  }

  /* tail */
  for (let x = -6.7; x <= -4.3; x += S){
    const t = clamp((x + 6.8) / 2.5, 0, 1);
    for (let y = -1.1; y <= -0.2; y += S) for (let z = -0.95; z <= 0.95; z += S){
      const e = ((y + 0.55 - 0.15 * t) / (0.18 + 0.24 * t)) ** 2 + (z / (0.25 + 0.5 * t)) ** 2;
      if (e > 1) continue;
      put(body, x, y, z, hash3(Math.round(x * 7), Math.round(y * 7), Math.round(z * 7)) > 0.78 ? 0x37421e : 0x4c5c31, S, true);
    }
  }
  total += bake(body, S, bodyPivot, voxMat);

  /* head — local frame, pivot at neck */
  const hPiv = new THREE.Group();
  hPiv.position.set(4.5, 0.15, 0);
  bodyPivot.add(hPiv);
  const headMap = new Map();
  for (let ix = -7; ix <= 19; ix++) for (let iy = -7; iy <= 7; iy++) for (let iz = -8; iz <= 8; iz++){
    const x = ix * S, y = iy * S, z = iz * S;
    const kSn = 1 - 0.34 * clamp((x - 3.0) / 1.4, 0, 1);
    const eHead = ((x - 2.2) / 2.15) ** 2 + ((y - 0.2) / (1.18 * kSn)) ** 2 + (z / (1.5 * kSn)) ** 2;
    const eNeck = ((x + 0.1) / 1.6) ** 2 + ((y + 0.05) / 1.0) ** 2 + (z / 1.12) ** 2;
    if (eHead > 1 && eNeck > 1) continue;
    let c = n3(x * 3.1, y * 3.1, z * 3.1) > 0.5 ? 0x4d5e2c : 0x5b6b36;
    if (y < -0.4) c = mixc(c, 0xb3a06e, 0.75);
    if (y > 0.9 && Math.abs(z) < 1.1) c = mixc(c, 0x36401f, 0.5);
    if (hash3(ix * 7 + 3, iy * 5, iz * 3 + 1) > 0.87) c = 0x2e3a1c;
    if (y > 0.2 && y < 0.7 && Math.abs(z) > 1.0 && x > 0.4 && x < 3.1 && hash2(Math.floor(x * 2), 21) > 0.4)
      c = mixc(c, 0xa8863f, 0.75);
    if (x > 2.7 && x < 3.6 && y > 0.1 && y < 0.7 && Math.abs(z) > 1.0 && Math.abs(z) < 1.8) c = 0x0b1218;
    put(headMap, x, y, z, c, S, true);
  }
  total += bake(headMap, S, hPiv, voxMat);

  /* flippers — local frames, pivots at shoulders and hips */
  function flipperFront(sign){
    const map = new Map(), L = Math.round(5.5 / S);
    for (let iz = 0; iz <= L; iz++){
      const z = iz * S * sign, t = iz / L;
      const xc = Math.round((0.25 + 0.8 * t * t) / S) * S;
      const halfW = 1.2 - 0.82 * t;
      const droop = Math.round((-0.12 - 0.32 * t) / S) * S;
      for (let wi = -3; wi <= 3; wi++){
        const v = wi * S / (halfW + 0.3), u = (iz * S) / 5.45;
        if (u * u + v * v > 1) continue;
        put(map, xc + wi * S, droop, z,
            hash3(wi * 13 + 9, iz * 7 + 3, sign * 5) > 0.72 ? 0x333f1f : 0x46552c, S, true);
        if (t > 0.85 && Math.abs(wi) <= 1)
          put(map, xc + wi * S, droop + S, z, 0x6d7a4c, S, true);
      }
    }
    return map;
  }
  function flipperRear(sign){
    const map = new Map(), L = Math.round(3.1 / S);
    for (let iz = 0; iz <= L; iz++){
      const z = iz * S * sign, t = iz / L;
      const xc = Math.round((-0.05 - 1.05 * t) / S) * S;
      const halfW = 0.62 - 0.4 * t;
      const droop = Math.round((-0.18 - 0.1 * t) / S) * S;
      for (let wi = -2; wi <= 2; wi++){
        const v = wi * S / (halfW + 0.26), u = (iz * S) / 3.2;
        if (u * u + v * v > 1) continue;
        put(map, xc + wi * S, droop, z, hash3(wi * 11, iz * 9, sign) > 0.8 ? 0x333f1f : 0x44522b, S, true);
      }
    }
    return map;
  }
  const fPivL = new THREE.Group(), fPivR = new THREE.Group();
  const rPivL = new THREE.Group(), rPivR = new THREE.Group();
  fPivL.position.set(3.2, -0.5, 2.9);  fPivR.position.set(3.2, -0.5, -2.9);
  rPivL.position.set(-3.3, -0.5, 2.0); rPivR.position.set(-3.3, -0.5, -2.0);
  bodyPivot.add(fPivL, fPivR, rPivL, rPivR);
  total += bake(flipperFront(1), S, fPivL, voxMat);
  total += bake(flipperFront(-1), S, fPivR, voxMat);
  total += bake(flipperRear(1), S, rPivL, voxMat);
  total += bake(flipperRear(-1), S, rPivR, voxMat);

  return { turtle, bodyPivot, hPiv, fPivL, fPivR, rPivL, rPivR,
           headTip: new THREE.Vector3(4.3, 0.2, 0), total };
}
