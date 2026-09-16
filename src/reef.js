import * as THREE from '../vendor/three.module.js';
import { seed, rnd, hash3, hash2, n2, mixc, put, ball, bake, clamp } from './util.js?v=3';

const S = 0.5;      /* decor / coral grid */
const RS = 0.65;    /* fine sand grid */
export const FLOOR_R = 50;

export function bump(x, z, px, pz, r, amp){
  const d = ((x - px) / r) ** 2 + ((z - pz) / r) ** 2;
  return d < 1 ? amp * (1 - d) * (1 - d) : 0;
}
export function floorHeight(x, z){
  let h = -14 + 0.65 * n2(x * 0.05 + 11, z * 0.05 + 7) + 1.1 * n2(x * 0.21 + 3, z * 0.21);
  h += bump(x, z, 16, -14, 10, 1.8) + bump(x, z, -4, 17, 8, 1.3)
     + bump(x, z, 33, 23, 9, 2.0)  + bump(x, z, -30, -20, 8, 1.4);
  return h;
}
export const surfY = (x, z) => Math.round(floorHeight(x, z) / S) * S;
export const underTurtle = (x, z) => floorHeight(x, z) + 2.4;

function putCoral(deco, x, y, z, c){ put(deco, x, y, z, c, S); }

export function buildReef(voxMat){
  seed(24601);
  const sand = new Map(), deco = new Map();

  /* fine sand, single crisp layer */
  for (let ix = -78; ix <= 78; ix++) for (let iz = -78; iz <= 78; iz++){
    const x = ix * RS, z = iz * RS;
    if (x * x + z * z > FLOOR_R * FLOOR_R) continue;
    const y = Math.round(floorHeight(x, z) / RS) * RS;
    const m = Math.max(bump(x, z, 16, -14, 10, 1), bump(x, z, -4, 17, 8, 1),
                       bump(x, z, 33, 23, 9, 1), bump(x, z, -30, -20, 8, 1)) > 0.15;
    let c = mixc(0xc9ad7a, 0xab9264, n2(x * 0.23 + 30, z * 0.23 + 12));
    const r = hash2(ix, iz);
    if (r > 0.93) c = 0x93805a;
    if (r > 0.985) c = 0xdcc496;
    if (n2(x * 0.06 + 4, z * 0.06) > 0.6) c = mixc(c, 0x96a56a, 0.3);
    if (m && ((Math.floor(x / 1.4) + Math.floor(z / 1.4)) & 1) === 0) c = mixc(c, 0xc2b96e, 0.38);
    put(sand, x, y - RS * 0.5, z, c, RS, true);
  }

  function growBranch(x, y, z, dx, dy, dz, r, steps, depth, col){
    const dark = mixc(col, 0x1e1626, 0.55);
    for (let i = 0; i < steps; i++){
      ball(deco, x, y, z, r, r * 0.9, r, col, S,
           (bx, by, bz, c, e) => hash3(Math.round(bx * 20), Math.round(by * 20), Math.round(bz * 20)) > 0.82
             ? mixc(c, 0xffffff, 0.3) : (e > 0.6 ? mixc(c, dark, 0.5) : c));
      x += dx; y += dy; z += dz;
      dx = clamp(dx + (rnd() - 0.5) * 0.55, -0.7, 0.7);
      dz = clamp(dz + (rnd() - 0.5) * 0.55, -0.7, 0.7);
      dy = clamp(dy + 0.02, 0.42, 0.88);
      const n = Math.hypot(dx, dy, dz); dx /= n * 0.6; dy /= n * 0.6; dz /= n * 0.6;
      if (depth < 3 && i > steps * 0.35 && rnd() < 0.22)
        growBranch(x, y, z, dx + (rnd() - 0.5) * 0.8, dy, dz + (rnd() - 0.5) * 0.8,
                   Math.max(0.68, r * 0.7), Math.max(3, (steps * 0.55) | 0), depth + 1, col);
    }
  }
  function tubeCluster(cx, cz, col){
    const y0 = surfY(cx, cz) + 0.3;
    const nTubes = 3 + (rnd() * 4 | 0);
    const leanX = -0.5 + rnd() * 0.35, leanZ = (rnd() - 0.5) * 0.6;
    const dark = mixc(col, 0x2a1e08, 0.6);
    for (let t = 0; t < nTubes; t++){
      const bx = cx + (rnd() - 0.5) * 2.2, bz = cz + (rnd() - 0.5) * 2.2;
      const h = 5 + (rnd() * 5 | 0);
      const jx = (rnd() - 0.5) * 0.6, jz = (rnd() - 0.5) * 0.6;
      for (let j = 0; j <= h; j++){
        const wx = bx + leanX * (j / h) + jx * (j / h) * 0.5;
        const wz = bz + leanZ * (j / h) + jz * (j / h) * 0.5;
        const r = 0.68 + 0.14 * Math.sin(j * 0.9);
        ball(deco, wx, y0 + j * S, wz, r, S * 0.55, r,
             j > h - 1.2 ? dark : col, S,
             (qx, qy, qz, c) => hash3(Math.round(qx * 17), Math.round(qy * 13), Math.round(qz * 19)) > 0.74 ? mixc(c, 0xffffff, 0.2) : c);
        if (j === h) put(deco, wx, y0 + h * S + S, wz, dark, S);
      }
    }
  }
  function fanCoral(cx, cz, col){
    const y0 = surfY(cx, cz) + 0.2;
    const h = 4 + (rnd() * 4 | 0), face = rnd() < 0.5 ? 1 : 2;
    const dark = mixc(col, 0x241a30, 0.6);
    for (let j = 1; j <= h; j++){
      const t = j / h, hy = y0 + j * S, spread = 2.1 * t;
      for (let k = -5; k <= 5; k++){
        const off = k * S;
        if (Math.abs(off) > spread) continue;
        if (hash2(k * 3 + j * 17, j * 7 + face * 61) > 0.52) continue;
        const wob = Math.sin(off * 2 + t * 3) * 0.25 * t;
        if (face === 1) put(deco, cx + wob + t * 0.4, hy, cz + off, t < 0.3 ? dark : col, S);
        else put(deco, cx + off, hy, cz + wob + t * 0.4, t < 0.3 ? dark : col, S);
      }
    }
  }
  function grass(x, z){
    const y = surfY(x, z) + 0.4;
    const h = 4 + (rnd() * 6 | 0);
    const gx = (rnd() - 0.5) * 0.26, gz = (rnd() - 0.5) * 0.26;
    const pal = [0x2f6b3e, 0x3f7f46, 0x27502f];
    for (let k = 0; k < h; k++)
      put(deco, x + gx * k, y + k * S * 0.62, z + gz * k, pal[rnd() * 3 | 0], S);
  }
  function rock(x, z){
    const y = surfY(x, z) + 0.1;
    ball(deco, x, y, z, 0.9 + rnd() * 1.7, 0.7 + rnd() * 0.6, 0.9 + rnd() * 1.7, 0x5c705a, S,
         (bx, by, bz, c) => by > y + 0.8 && rnd() < 0.55 ? 0x607a52
           : (hash3(Math.round(bx * 31), Math.round(by * 31), Math.round(bz * 31)) > 0.72 ? mixc(c, 0x33402e, 0.6) : c));
  }

  const coralPal = [0x9a72c2, 0x5fa855, 0xc05448, 0xd98a3c, 0xd76fa0, 0x4fae8c, 0x7a5aa8];
  const hills = [[16, -14], [-4, 17], [33, 23], [-30, -20]];
  for (let i = 0; i < 34; i++){
    const nearHill = rnd() < 0.5;
    const a = rnd() * Math.PI * 2;
    let x, z;
    if (nearHill){
      const b = hills[rnd() * hills.length | 0], d = 4 + rnd() * 6;
      x = b[0] + Math.cos(a) * d; z = b[1] + Math.sin(a) * d;
    } else {
      const d = 14 + rnd() * 24;
      x = Math.cos(a) * d; z = Math.sin(a) * d;
    }
    if (x * x + z * z > (FLOOR_R - 3) ** 2) continue;
    const kind = rnd(), col = coralPal[rnd() * coralPal.length | 0];
    const y0 = surfY(x, z) + 0.6;
    if (kind < 0.42) growBranch(x, y0, z, 0, 0.6, 0, 0.95, 7 + (rnd() * 5 | 0), 0, col);
    else if (kind < 0.62) tubeCluster(x, z, rnd() < 0.5 ? col : 0xd1a63e);
    else if (kind < 0.82) fanCoral(x, z, col);
    else { rock(x, z); growBranch(x + 2.1, surfY(x + 2.1, z + 1) + 0.6, z + 1, 0, 0.6, 0, 0.8, 5, 0, col); }
  }
  for (let i = 0; i < 170; i++){
    const a = rnd() * Math.PI * 2, d = 11 + rnd() * 30;
    grass(Math.cos(a) * d, Math.sin(a) * d);
  }
  for (let i = 0; i < 12; i++){
    const a = rnd() * Math.PI * 2, d = 14 + rnd() * 26;
    rock(Math.cos(a) * d, Math.sin(a) * d);
  }
  for (let i = 0; i < 12; i++){
    const a = rnd() * Math.PI * 2, d = 13 + rnd() * 26;
    tubeCluster(Math.cos(a) * d, Math.sin(a) * d, rnd() < 0.4 ? 0xc05448 : 0xd1a63e);
  }

  const group = new THREE.Group();
  let total = bake(sand, RS, group, voxMat) + bake(deco, S, group, voxMat);

  /* cliff wall + deep apron so the world never ends in thin air */
  const wall = new THREE.Mesh(
    new THREE.CylinderGeometry(FLOOR_R + 2, FLOOR_R + 4, 30, 30, 1, true),
    new THREE.MeshLambertMaterial({ color: 0x6a5a42, side: THREE.DoubleSide }));
  wall.position.y = -14 - 15 + 0.4;
  group.add(wall);
  const apron = new THREE.Mesh(
    new THREE.RingGeometry(FLOOR_R + 3.4, 220, 40),
    new THREE.MeshLambertMaterial({ color: 0x4d7d99, side: THREE.DoubleSide }));
  apron.rotation.x = Math.PI / 2;
  apron.position.y = -29;
  group.add(apron);
  const shelf = new THREE.Mesh(
    new THREE.RingGeometry(FLOOR_R - 1.2, FLOOR_R + 3.6, 40),
    new THREE.MeshLambertMaterial({ color: 0x93805a, side: THREE.DoubleSide }));
  shelf.rotation.x = Math.PI / 2;
  shelf.position.y = -14.2;
  group.add(shelf);

  return { group, total };
}

export function makeSchool(voxMat){
  seed(90210);
  const fishVox = [];
  const fm = new Map();
  for (let i = -4; i <= 4; i++) for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++){
    const inBody = (i / 4.3) ** 2 + (j / 1.55) ** 2 + (k / 2.1) ** 2 <= 1;
    const inTail = i > 3 && Math.abs(j) <= 1 && Math.abs(k) <= 1;
    if (!inBody && !inTail) continue;
    put(fm, i, j, k,
        j > 0.7 ? 0xdfeef7 : (i > 3 ? 0x35526e : mixc(0xdfeef7, 0x41637f, hash3(i * 5, j * 11, k * 17))), 1);
  }
  for (const [key, c] of fm){
    const p = key.split('|');
    fishVox.push({ x: +p[0] * 0.27, y: +p[1] * 0.27, z: +p[2] * 0.27, c });
  }
  const NF = 7, FV = fishVox.length;
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.26, 0.26, 0.26), voxMat, NF * FV);
  mesh.frustumCulled = false;
  const col = new THREE.Color();
  for (let f = 0; f < NF; f++)
    for (let v = 0; v < FV; v++){
      mesh.setMatrixAt(f * FV + v, new THREE.Matrix4());
      mesh.setColorAt(f * FV + v, col.setHex(fishVox[v].c));
    }
  const territories = [
    [-17, -8, 4.0, 2.8], [-12, 12, 3.4, 4.2], [-1, 8, 4.8, 3.0],
    [12, 12, 3.5, 2.8], [18, -4, 4.2, 3.4], [7, -18, 3.2, 4.4],
    [-13, -20, 4.5, 3.2]
  ];
  const items = territories.map(([cx, cz, rx, rz]) => ({
    cx, cz, rx, rz, y: -3.4 - rnd() * 2.6, ph: rnd() * Math.PI * 2,
    speed: 0.045 + rnd() * 0.035
  }));
  return { mesh, NF, FV, fishVox, items, total: NF * FV };
}
