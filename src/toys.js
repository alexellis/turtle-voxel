import * as THREE from '../vendor/three.module.js';
import { seed, rnd, hash3, mixc, put, ball, bake } from './util.js?v=3';

const S = 0.4;

/* a cute upright jellyfish: violet bell + splaying tentacles */
function buildJellyMap(){
  seed(0x57ac55);
  const m = new Map();
  const top = 1.0, R = 0.95;
  for (let y = 0; y <= top + 0.001; y += S){
    const r = R * Math.sqrt(Math.max(0, 1 - (y / top) ** 2));
    const ir = Math.ceil(r / S);
    for (let ix = -ir; ix <= ir; ix++)
      for (let iz = -ir; iz <= ir; iz++){
        if (Math.hypot(ix * S, iz * S) > r + S * 0.4) continue;
        const yy = y + 0.15;
        let c = mixc(0xa25ac2, 0xc98ce0, hash3(Math.round((ix * 13) | 0), Math.round((iz * 17) | 0), Math.round((y * 29) | 0)));
        if (y < 0.22) c = mixc(c, 0xe2b2f0, 0.6);
        if (hash3(ix * 7, iz * 11, (y * 17) | 0) > 0.9) c = mixc(c, 0xf4e0ff, 0.55);
        put(m, ix * S, yy, iz * S, c, S);
      }
  }
  /* tentacles around the bell rim */
  const TIPS = 8;
  for (let t = 0; t < TIPS; t++){
    const a = (t / TIPS) * Math.PI * 2;
    const baseR = 0.82;
    let px = Math.cos(a) * baseR, pz = Math.sin(a) * baseR;
    const len = 1.5 + hash3(t, 3, 9) * 0.6;
    for (let d = 0; d < len; d += S){
      px += Math.cos(a + Math.sin(d * 1.6 + t) * 0.35) * S * 0.9;
      pz += Math.sin(a + Math.sin(d * 1.4 + t * 2) * 0.35) * S * 0.9;
      put(m, px, -d * 0.95, pz, hash3(Math.round(px * 20), Math.round(d * 20), Math.round(pz * 20)) > 0.75
        ? 0xe4b6f4 : 0xd19cec, S);
    }
  }
  return m;
}

/* a hula-loop: a big striped ring of balls, lying flat (faces +Z) so the
   turtle can swim straight through the middle */
export const HOOP_RADIUS = 7.2;
export const HOOP_OUTER = HOOP_RADIUS + 1.6;   /* lateral acceptance when passing */
function buildHoopMap(){
  seed(0xbeadac);
  const m = new Map();
  const tube = 0.5;   /* a clean thin ring, ~2 voxels thick */
  const steps = 96;
  for (let i = 0; i < steps; i++){
    const a = (i / steps) * Math.PI * 2;
    const cx = Math.cos(a) * HOOP_RADIUS, cy = Math.sin(a) * HOOP_RADIUS;
    ball(m, cx, cy, 0, tube, tube, tube, 0xffc04a, S,
         (x, y, z, c) => hash3(Math.round(x * 20), Math.round(y * 20), Math.round(z * 20)) > 0.74
           ? mixc(c, 0xffffff, 0.35) : c);
  }
  return m;
}

export function makeToys(voxMat, floorHeight, FLOOR_R){
  const group = new THREE.Group();
  const jellyRoot = new THREE.Group(); group.add(jellyRoot);
  const hoopRoot = new THREE.Group(); group.add(hoopRoot);
  bake(buildJellyMap(), S, jellyRoot, voxMat);
  bake(buildHoopMap(),  S, hoopRoot, voxMat);
  hoopRoot.visible = false;   /* stays hidden until its random-delay spawn */

  const jellyPos = new THREE.Vector3(9, 1, 0);
  const hoopPos = new THREE.Vector3(12, 2, 2);
  const hoopQuat = new THREE.Quaternion();
  let spawned = false, jellyT = 0, hoopActive = false, hoopT = 5 + rnd() * 5;
  let prevSide = 0;
  const state = { jellies: 0, hoops: 0 };
  const _n = new THREE.Vector3(), _v = new THREE.Vector3(), _per = new THREE.Vector3();

  function clampSpot(p){
    const r = Math.hypot(p.x, p.z);
    const rr = Math.min(r, FLOOR_R - 5);
    if (r) { p.x *= rr / r; p.z *= rr / r; }
    const floor = floorHeight(p.x, p.z) + 3;
    p.y = clamp01(p.y, floor, 14.5);   /* below surface, above seabed */
    return p;
  }
  function clamp01(v, lo, hi){
    if (v !== v) v = (lo + hi) / 2;
    return Math.min(hi, Math.max(lo, v));
  }
  function pickAhead(ref, vert){
    const a = ref.ry + (rnd() - 0.5) * 0.9;
    const d = 9 + rnd() * 7;
    return clampSpot(new THREE.Vector3(
      ref.pos.x + Math.cos(a) * d,
      ref.pos.y + vert + (rnd() - 0.5) * 4,
      ref.pos.z - Math.sin(a) * d));
  }
  function hideHoop(){ hoopActive = false; hoopRoot.visible = false; }
  /* random spot elsewhere in the reef */
  function pickElsewhere(ref){
    const a = rnd() * Math.PI * 2;
    const d = 8 + rnd() * 12;
    return clampSpot(new THREE.Vector3(
      ref.pos.x + Math.cos(a) * d,
      ref.pos.y + (rnd() - 0.5) * 6,
      ref.pos.z - Math.sin(a) * d));
  }
  function respawnJelly(ref){
    const p = pickElsewhere(ref);
    /* Check after clamping at the reef edge. Retry next tick if too close
       to the turtle or within 45 degrees of its heading. */
    const dx = p.x - ref.pos.x, dz = p.z - ref.pos.z;
    const distance = Math.hypot(dx, dz);
    const forward = dx * Math.cos(ref.ry) - dz * Math.sin(ref.ry);
    if (distance < 14 || forward > distance * Math.SQRT1_2) return;
    jellyPos.copy(p);
    jellyRoot.visible = true;
  }
  function spawnHoop(ref, anywhere){
    const p = anywhere ? pickElsewhere(ref) : pickAhead(ref, (rnd() - 0.5) * 2);
    hoopPos.copy(p);
    hoopRoot.position.copy(p);
    hoopRoot.lookAt(ref.pos);
    hoopQuat.copy(hoopRoot.quaternion);
    prevSide = 0;
    hoopActive = true;
    hoopRoot.visible = true;
  }

  function update(t, dt, headTip, ref, chomping){
    if (!spawned){
      jellyPos.copy(pickAhead(ref, 0));
      spawnHoop(ref, true);        /* first hoop appears right away, somewhere else */
      spawned = true;
    }

    let ate = false, hooped = false;

    if (!jellyRoot.visible && dt > 0){
      jellyT -= dt;
      if (jellyT <= 0) respawnJelly(ref);
    }
    if (jellyRoot.visible){
      jellyRoot.position.set(jellyPos.x, jellyPos.y + Math.sin(t * 1.4) * 0.4, jellyPos.z);
      jellyRoot.rotation.z = Math.sin(t * 1.1) * 0.1;
      const eatR = chomping ? 4.2 : 2.4;
      if (headTip.distanceTo(jellyRoot.position) < eatR){
        ate = true; state.jellies++;
        jellyRoot.visible = false;
        jellyT = 4 + rnd() * 5;
      }
    }

    /* the hoop hides, then after a random jitter delay pops up elsewhere;
       a fresh one only appears once you've actually threaded the previous one */
    if (!hoopActive){
      hoopT -= dt;
      if (hoopT <= 0) spawnHoop(ref, true);
    } else {
      /* drift a touch, always face the player */
      hoopRoot.position.set(hoopPos.x, hoopPos.y + Math.sin(t * 0.8 + 1) * 0.2, hoopPos.z);
      hoopRoot.lookAt(ref.pos);
      hoopQuat.copy(hoopRoot.quaternion);

      /* thread the hoop: plane-crossing while inside the ring */
      _n.set(0, 0, 1).applyQuaternion(hoopQuat);
      _v.copy(headTip).sub(hoopPos);
      const side = _v.dot(_n);
      _per.copy(_v).addScaledVector(_n, -side);
      const radial = _per.length();
      if (prevSide !== 0 && Math.sign(prevSide) !== Math.sign(side) && radial < HOOP_OUTER){
        hooped = true; state.hoops++;
        hideHoop();
        /* random jittering delay before the next hoop appears elsewhere */
        hoopT = 4 + rnd() * 5;
      }
      if (side !== 0) prevSide = side;
    }

    return { ate, hooped, jellies: state.jellies, hoops: state.hoops };
  }

  /* hidden test hook: teleport the jelly for automated play tests */
  function placeJellyAt(x, y, z){ jellyPos.set(x, y, z); }

  return { group, update, placeJellyAt };
}
