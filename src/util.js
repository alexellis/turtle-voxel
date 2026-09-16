import * as THREE from '../vendor/three.module.js';

let _s = 0x9e3779b9;
export function seed(v){ _s = (v >>> 0) || 1; }
export function rnd(){ _s ^= _s << 13; _s >>>= 0; _s ^= _s >>> 17; _s ^= _s << 5; _s >>>= 0; return _s / 4294967296; }
export function hash3(x, y, z){
  let h = (x * 374761393 + y * 668265263 + z * 1442695041) * 1 | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
export const hash2 = (x, y) => hash3(x, y, 7);
export const ss = t => t * t * (3 - 2 * t);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export function n2(x, z){
  const xi = Math.floor(x), zi = Math.floor(z), a = ss(x - xi), b = ss(z - zi);
  return lerp(lerp(hash2(xi, zi), hash2(xi + 1, zi), a),
              lerp(hash2(xi, zi + 1), hash2(xi + 1, zi + 1), a), b);
}
export function n3(x, y, z){
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const a = ss(x - xi), b = ss(y - yi), c = ss(z - zi);
  return lerp(lerp(lerp(hash3(xi,yi,zi),hash3(xi+1,yi,zi),a), lerp(hash3(xi,yi+1,zi),hash3(xi+1,yi+1,zi),a), b),
              lerp(lerp(hash3(xi,yi,zi+1),hash3(xi+1,yi,zi+1),a), lerp(hash3(xi,yi+1,zi+1),hash3(xi+1,yi+1,zi+1),a), b), c);
}
const _ca = new THREE.Color(), _cb = new THREE.Color();
export function mixc(a, b, t){ _ca.setHex(a); _cb.setHex(b); return _ca.lerp(_cb, t).getHex(); }
export function put(map, x, y, z, c, S, over){
  const i = Math.round(x / S), j = Math.round(y / S), k = Math.round(z / S);
  const key = i + '|' + j + '|' + k;
  if (over || !map.has(key)) map.set(key, c);
}
export function ball(map, cx, cy, cz, rx, ry, rz, c, S, fn){
  for (let x = Math.ceil((cx - rx) / S) * S; x <= cx + rx; x += S)
    for (let y = Math.ceil((cy - ry) / S) * S; y <= cy + ry; y += S)
      for (let z = Math.ceil((cz - rz) / S) * S; z <= cz + rz; z += S){
        const e = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2;
        if (e <= 1) put(map, x, y, z, fn ? fn(x, y, z, c, e) : c, S);
      }
}
export function bake(map, S, group, voxMat, ox, oy, oz){
  ox = ox || 0; oy = oy || 0; oz = oz || 0;
  const geo = new THREE.BoxGeometry(S * 0.97, S * 0.97, S * 0.97).translate(ox, oy, oz);
  const mesh = new THREE.InstancedMesh(geo, voxMat, map.size);
  const m = new THREE.Matrix4(), c = new THREE.Color();
  let i = 0;
  for (const [k, col] of map){
    const p = k.split('|');
    m.makeTranslation(+p[0] * S + ox, +p[1] * S + oy, +p[2] * S + oz);
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.setHex(col));
    i++;
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.frustumCulled = false;
  group.add(mesh);
  return map.size;
}
export function dotTexture(ring){
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(32, 32, ring ? 20 : 0, 32, 32, 30);
  if (ring){
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.6, 'rgba(210,245,255,0.05)');
    gr.addColorStop(0.78, 'rgba(235,252,255,0.9)');
    gr.addColorStop(0.94, 'rgba(190,235,255,0.2)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
  } else {
    gr.addColorStop(0, 'rgba(255,255,255,0.95)');
    gr.addColorStop(0.4, 'rgba(210,245,255,0.35)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
  }
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
}
