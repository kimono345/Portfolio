// =====================================================================================================
// Mode « Route infinie » : une route de campagne générée au fil de la conduite, sans fin.
// La route s'allonge loin devant la voiture (virages de plus en plus serrés avec la distance) ; le terrain
// est fait de tuiles de 256 m construites autour de la voiture et libérées derrière elle, chacune avec
// son champ de hauteurs (collision), ses arbres et ses masques de surface. Au loin, un relief simplifié
// (une seule grille, reconstruite de temps en temps) dessine l'horizon.
// Tout est déterministe : la même route à chaque partie.
// =====================================================================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { perlin, fbm, ridged, hash2, smooth, clamp, ROAD_HALF, SHOULDER } from './carte.js?v=13';
import { makeTerrainMaterial, makeRoadMaterials, createTrees } from './decor.js?v=13';

const SEG = 4;            // pas de la route (m)
const TILE = 256, C = 64; // tuile de terrain : 64 × 64 cellules de 4 m
const STEP = TILE / C;
const lerp = (a, b, t) => a + (b - a) * t;

// relief : collines partout, massifs montagneux par régions (la route les traverse en tranchée)
export function naturalInf(x, z) {
  const hills = fbm(x * 0.0028, z * 0.0028, 4) * 40 + fbm(x * 0.011 + 5, z * 0.011, 2) * 7;
  const region = smooth(0.08, 0.42, fbm(x * 0.00065 + 20, z * 0.00065 - 11, 2));
  return hills + region * ridged(x * 0.0021, z * 0.0021, 4) * 230;
}
const forestAt = (x, z) => smooth(-0.02, 0.28, fbm(x * 0.0032 + 11, z * 0.0032 - 4, 3) + 0.12 * fbm(x * 0.021, z * 0.021, 2));

export function createInfiniteWorld({ scene, kit }) {
  const { quality } = kit;
  const group = new THREE.Group(); scene.add(group);
  // pas d'ombres de relief pré-calculées ici : visibilité du soleil = 1 partout
  const white = new THREE.DataTexture(new Uint8Array([255]), 1, 1, THREE.RedFormat); white.needsUpdate = true;
  const shared = { tSunVis: { value: white }, uMapSH: { value: new THREE.Vector2(1, 0) } };
  const terrainMat = makeTerrainMaterial({ kit, shared, splatTex: null });
  const { roadMat, RU, shoulderMat } = makeRoadMaterials({ kit, shared });
  const trees = createTrees({ kit, group, shared });


  // ---------- Route ----------
  const road = { x: [], z: [], y: [], tx: [], tz: [], curv: [], ds: SEG, closed: false, get n() { return this.x.length; } };
  let seed = 9001;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const CELL = 32, grid = new Map();
  const ck = (cx, cz) => cx * 1000003 + cz;
  const cellOf = v => Math.floor(v / CELL);
  function indexSeg(i) {
    const x0 = Math.min(road.x[i], road.x[i + 1]), x1 = Math.max(road.x[i], road.x[i + 1]);
    const z0 = Math.min(road.z[i], road.z[i + 1]), z1 = Math.max(road.z[i], road.z[i + 1]);
    for (let a = cellOf(x0); a <= cellOf(x1); a++) for (let b = cellOf(z0); b <= cellOf(z1); b++) {
      const k = ck(a, b); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(i);
    }
  }
  // point de route le plus proche : { d, side (+1 à droite), i, t, y, s }
  function near(x, z, maxD = 64, minI = 0) {
    const r = Math.ceil(maxD / CELL), cx = cellOf(x), cz = cellOf(z);
    let best = -1, bt = 0, bd = maxD * maxD, bpx = 0, bpz = 0;
    for (let a = cx - r; a <= cx + r; a++) for (let b = cz - r; b <= cz + r; b++) {
      const l = grid.get(ck(a, b)); if (!l) continue;
      for (const i of l) {
        if (i < minI) continue;
        const ax = road.x[i], az = road.z[i], ex = road.x[i + 1] - ax, ez = road.z[i + 1] - az;
        const t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez), 0, 1);
        const px = ax + ex * t, pz = az + ez * t, dd = (x - px) ** 2 + (z - pz) ** 2;
        if (dd < bd) { bd = dd; best = i; bt = t; bpx = px; bpz = pz; }
      }
    }
    if (best < 0) return null;
    const side = (x - bpx) * -road.tz[best] + (z - bpz) * road.tx[best];
    return { d: Math.sqrt(bd), side: Math.sign(side) || 1, i: best, t: bt, y: lerp(road.y[best], road.y[best + 1], bt), s: (best + bt) * SEG };
  }
  road.near = near;

  // génération : la courbure tend vers une cible qui change tous les 100 à 280 m ; la cible est choisie
  // pour que la route ne revienne jamais à moins de 140 m d'elle-même (pas de croisement, pas de boucle)
  let th = 0, k = 0, kT = 0, segLeft = 0, sm = naturalInf(0, 0);
  const G = 0.07 * SEG; // pente maxi 7 %
  function push(x, z, y) {
    road.x.push(x); road.z.push(z); road.y.push(y); road.tx.push(Math.cos(th)); road.tz.push(Math.sin(th)); road.curv.push(k);
    if (road.x.length > 1) indexSeg(road.x.length - 2);
  }
  function clearance(x0, z0, th0, k0, target, steps) {
    let x = x0, z = z0, h = th0, kk = k0, minD = 999;
    const limit = road.n - 45;
    for (let s = 0; s < steps; s++) {
      kk += clamp(target - kk, -0.0009, 0.0009); h += kk * SEG; x += Math.cos(h) * SEG; z += Math.sin(h) * SEG;
      if (s % 3) continue;
      const n = near(x, z, 150);
      if (n && n.i < limit) minD = Math.min(minD, n.d);
    }
    return minD;
  }
  function chooseTarget() {
    const len = road.n * SEG, d = clamp(len / 9000, 0, 1); // difficulté : 0 au départ → 1 vers 9 km
    const maxK = 0.0045 + 0.019 * d;                         // rayon mini ~220 m → ~42 m
    const opts = [0, 0.35, -0.35, 0.7, -0.7, 1, -1].map(f => f * maxK);
    const x = road.x[road.n - 1], z = road.z[road.n - 1];
    let best = 0, bs = -1;
    for (const o of opts) {
      const c = clearance(x, z, th, k, o, 90);
      const score = Math.min(c, 160) + rand() * 60 - (o === 0 ? 25 * d : 0);
      if (score > bs) { bs = score; best = o; }
    }
    kT = best; segLeft = Math.round(25 + rand() * 45);
  }
  function extend(n) {
    for (let s = 0; s < n; s++) {
      if (segLeft-- <= 0) chooseTarget();
      k += clamp(kT - k, -0.0009, 0.0009);
      th += k * SEG;
      const x = road.x[road.n - 1] + Math.cos(th) * SEG, z = road.z[road.n - 1] + Math.sin(th) * SEG;
      const nat = naturalInf(x, z);
      sm += (nat - sm) * 0.045;
      const py = road.y[road.n - 1];
      push(x, z, py + clamp(sm - py, -G, G));
      onExtend(road.n - 2);
    }
  }
  // départ : 240 m en ligne droite
  push(0, 0, sm);
  for (let i = 0; i < 60; i++) { const x = road.x[road.n - 1] + SEG; push(x, 0, sm); }
  segLeft = 10;

  // ---------- Relief final (terrain naturel + route posée, talus) ----------
  const FLAT = ROAD_HALF + SHOULDER + 0.6;
  function shape(x, z, out) {
    let y = naturalInf(x, z), gravel = 0, roadD = 999;
    const n = near(x, z, 90);
    if (n) {
      const diff = y - n.y, bank = FLAT + Math.min(80, Math.abs(diff) * 2.2 + 5);
      const kk = n.d <= FLAT ? 1 : 1 - smooth(FLAT, bank, n.d);
      y = lerp(y, n.y - 0.08, kk);
      roadD = n.d;
      gravel = n.d <= ROAD_HALF + SHOULDER + 1 ? 1 : 1 - smooth(ROAD_HALF + SHOULDER + 1, ROAD_HALF + SHOULDER + 4, n.d);
    }
    out.y = y; out.gravel = gravel; out.roadD = roadD;
    return out;
  }

  // ---------- Tuiles ----------
  const tiles = new Map(), dirty = new Set();
  const VIEW = 2; // tuiles chargées : ±2 autour de la voiture (5 × 5)
  const tkey = (tx, tz) => tx + ',' + tz;
  const tmp = {};
  // Construction d'une tuile, découpée en tranches (générateur) : le calcul du relief (~4 500 points) est
  // réparti sur plusieurs images au lieu de bloquer une image entière (à-coups en roulant).
  function buildTile(tx, tz) { const g = tileJob(tx, tz); let r; do r = g.next(); while (!r.done); return r.value; }
  function* tileJob(tx, tz) {
    const x0 = tx * TILE, z0 = tz * TILE, W = C + 3; // une cellule de bord de chaque côté (normales)
    const H = new Float32Array(W * W), GR = new Float32Array(W * W), RD = new Float32Array(W * W);
    // une tuile loin de toute route : pas de recherche de route pour chaque point
    const roadNear = !!near(x0 + TILE / 2, z0 + TILE / 2, TILE * 0.72 + 95);
    for (let j = 0; j < W; j++) {
      for (let i = 0; i < W; i++) {
        const x = x0 + (i - 1) * STEP, z = z0 + (j - 1) * STEP;
        if (roadNear) shape(x, z, tmp); else { tmp.y = naturalInf(x, z); tmp.gravel = 0; tmp.roadD = 999; }
        H[j * W + i] = tmp.y; GR[j * W + i] = tmp.gravel; RD[j * W + i] = tmp.roadD;
      }
      if (j % 6 === 5) yield;
    }
    const V = C + 1, pos = new Float32Array(V * V * 3), nor = new Float32Array(V * V * 3), spl = new Uint8Array(V * V * 4);
    const hts = new Float32Array(V * V), idx = [];
    for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) {
      const o = (j + 1) * W + (i + 1), v = j * V + i, x = x0 + i * STEP, z = z0 + j * STEP;
      pos[v * 3] = x; pos[v * 3 + 1] = H[o]; pos[v * 3 + 2] = z; hts[v] = H[o];
      const nx = H[o - 1] - H[o + 1], nz = H[o - W] - H[o + W], ny = 2 * STEP, l = Math.hypot(nx, ny, nz);
      nor[v * 3] = nx / l; nor[v * 3 + 1] = ny / l; nor[v * 3 + 2] = nz / l;
      const slope = 1 - ny / l;
      const f = forestAt(x, z) * (1 - smooth(8, 26, 30 - Math.min(30, RD[o]))) * (1 - smooth(0.32, 0.55, slope)) * (1 - smooth(190, 260, H[o]));
      const tall = (1 - f * 0.7) * (1 - smooth(0.3, 0.6, slope)) * (1 - GR[o]);
      spl[v * 4] = GR[o] * 255; spl[v * 4 + 1] = clamp(f * 1.3, 0, 1) * 255; spl[v * 4 + 2] = 0; spl[v * 4 + 3] = clamp(tall, 0, 1) * 255;
    }
    for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { const a = j * V + i, b = a + 1, c = a + V, d = c + 1; idx.push(a, c, d, a, d, b); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('aSplat', new THREE.BufferAttribute(spl, 4, true));
    g.setIndex(idx); g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, terrainMat); mesh.receiveShadow = true;
    group.add(mesh);
    yield;
    // arbres : grille de 7 m tirée au hasard selon la densité de forêt (et quelques arbres isolés)
    const list = [];
    for (let gz = z0; gz < z0 + TILE; gz += 7) for (let gx = x0; gx < x0 + TILE; gx += 7) {
      const x = gx + hash2(gx, gz) * 6.3, z = gz + hash2(gz + 3.1, gx - 7.7) * 6.3;
      const i = Math.min(C, Math.round((x - x0) / STEP)), j = Math.min(C, Math.round((z - z0) / STEP)), v = j * V + i;
      const f = spl[v * 4 + 1] / 255, r = hash2(x * 0.37, z * 0.71);
      if (r > f * 0.6 + 0.008 * (1 - spl[v * 4] / 255)) continue;
      if (RD[(j + 1) * W + i + 1] < ROAD_HALF + SHOULDER + 5) continue;
      const y = heightIn(hts, x - x0, z - z0);
      const kind = hash2(z * 0.9, x * 1.3) < 0.5 + smooth(40, 160, y) * 0.45 ? 0 : 1;
      const t = { x, y, z, kind, s: 0.75 + hash2(x, z * 2.1) * 0.6, r: hash2(z, x) * 6.283 };
      list.push(t);
    }
    const key = tkey(tx, tz);
    trees.addBlock(key, list);
    return { tx, tz, x0, z0, mesh, hts, spl, key, trees: list };
  }
  // hauteur dans une tuile, même découpage en triangles que le maillage et la collision
  function heightIn(hts, lx, lz) {
    const V = C + 1, fx = clamp(lx / STEP, 0, C - 1e-4), fz = clamp(lz / STEP, 0, C - 1e-4);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, o = j * V + i;
    if (u > v) return hts[o] + u * (hts[o + 1] - hts[o]) + v * (hts[o + V + 1] - hts[o + 1]);
    return hts[o] + v * (hts[o + V] - hts[o]) + u * (hts[o + V + 1] - hts[o + V]);
  }
  function disposeTile(t) {
    group.remove(t.mesh); t.mesh.geometry.dispose();
    trees.removeBlock(t.key);
  }
  function heightAt(x, z) {
    const tx = Math.floor(x / TILE), tz = Math.floor(z / TILE), t = tiles.get(tkey(tx, tz));
    if (t) return heightIn(t.hts, x - t.x0, z - t.z0);
    return shape(x, z, tmp).y;
  }
  // nouvelle portion de route : les tuiles qu'elle touche (déjà construites) seront refaites
  function onExtend(i) {
    const r = 95;
    const xa = Math.min(road.x[i], road.x[i + 1]) - r, xb = Math.max(road.x[i], road.x[i + 1]) + r;
    const za = Math.min(road.z[i], road.z[i + 1]) - r, zb = Math.max(road.z[i], road.z[i + 1]) + r;
    for (let a = Math.floor(xa / TILE); a <= Math.floor(xb / TILE); a++) for (let b = Math.floor(za / TILE); b <= Math.floor(zb / TILE); b++) {
      const kk = tkey(a, b); if (tiles.has(kk)) dirty.add(kk);
    }
  }

  // ---------- Morceaux de route (maillages, glissières, balises, collision) ----------
  const CHUNK = 64; // points par morceau (256 m)
  const chunks = new Map();
  const railMat = new THREE.MeshStandardMaterial({ color: 0xb8bcc0, metalness: 0.85, roughness: 0.38, side: THREE.DoubleSide });
  const reflMat = new THREE.MeshStandardMaterial({ color: 0xff8a20, emissive: 0xff6a00, emissiveIntensity: 0.2, roughness: 0.3 });
  const postMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
  const rightAt = i => [-road.tz[i], road.tx[i]];
  const profile = (() => { const s = new THREE.Shape(); [[0, 0], [0.05, 0.03], [0.02, 0.09], [0.05, 0.16], [0.02, 0.22], [0.05, 0.28], [0, 0.31], [-0.01, 0.31], [-0.01, 0], [0, 0]].forEach(([a, b], q) => q ? s.lineTo(a, b) : s.moveTo(a, b)); return s.getPoints(); })();
  function colored(geo, hex) { const c = new THREE.Color(hex), n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let q = 0; q < n; q++) a.set([c.r, c.g, c.b], q * 3); geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); geo.deleteAttribute('uv'); return geo; }
  function buildChunk(c) {
    const s0 = c * CHUNK, s1 = s0 + CHUNK;
    const parts = [], segs = [];
    const strip = (P, mat) => {
      const pos = [], uv = [], idx = [], cols = P.length;
      for (let i = s0; i <= s1; i++) {
        const [rx, rz] = rightAt(i), y = road.y[i];
        for (const [l, dy] of P) { pos.push(road.x[i] + rx * l, y + dy, road.z[i] + rz * l); uv.push(l, i * SEG); }
      }
      for (let r = 0; r < s1 - s0; r++) for (let q = 0; q < cols - 1; q++) { const a = r * cols + q, b = a + 1, d = a + cols, e = d + 1; idx.push(a, b, d, b, e, d); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx); g.computeVertexNormals(); g.computeTangents();
      return g;
    };
    const rg = strip([[-ROAD_HALF, -0.035], [-ROAD_HALF / 2, -0.005], [0, 0.03], [ROAD_HALF / 2, -0.005], [ROAD_HALF, -0.035]]);
    const sg = mergeGeometries([strip([[-ROAD_HALF - SHOULDER - 1.2, -0.45], [-ROAD_HALF - SHOULDER, -0.07], [-ROAD_HALF, -0.035]]), strip([[ROAD_HALF, -0.035], [ROAD_HALF + SHOULDER, -0.07], [ROAD_HALF + SHOULDER + 1.2, -0.45]])]);
    const rm = new THREE.Mesh(rg, roadMat), sm2 = new THREE.Mesh(sg, shoulderMat);
    rm.receiveShadow = sm2.receiveShadow = true;
    parts.push(rm, sm2);
    // glissières côté vide et à l'extérieur des virages serrés ; balises ailleurs
    const OFF = ROAD_HALF + SHOULDER - 0.25, railG = [], postG = [];
    for (const side of [-1, 1]) {
      let run = [];
      const flush = () => {
        if (run.length > 6) {
          const pos = [], idx = [], cols = profile.length;
          run.forEach((i, r) => {
            const [rx, rz] = rightAt(i), y = road.y[i] + 0.42, bx = road.x[i] + rx * side * OFF, bz = road.z[i] + rz * side * OFF;
            profile.forEach(p => pos.push(bx + rx * side * p.x, y + p.y, bz + rz * side * p.x));
            if (r % 1 === 0) { const pg = new THREE.BoxGeometry(0.1, 1.05, 0.14); pg.translate(bx + rx * side * 0.1, road.y[i] - 0.3 + 0.52, bz + rz * side * 0.1); postG.push(colored(pg, 0x9a9ea2)); }
            if (r) { const j = run[r - 1], [qx, qz] = rightAt(j); segs.push([road.x[j] + qx * side * OFF, road.z[j] + qz * side * OFF, bx, bz]); }
          });
          for (let r = 0; r < run.length - 1; r++) for (let q = 0; q < cols - 1; q++) { const a = r * cols + q, b = a + 1, d = a + cols, e = d + 1; idx.push(a, b, d, b, e, d); }
          const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
          railG.push(g);
        }
        run = [];
      };
      for (let i = s0; i <= s1; i++) {
        const [rx, rz] = rightAt(i), ox = road.x[i] + rx * side * 11, oz = road.z[i] + rz * side * 11;
        const drop = road.y[i] - shape(ox, oz, tmp).y;
        const outer = Math.sign(road.curv[i]) === -side && Math.abs(road.curv[i]) > 1 / 70;
        if (drop > 2.4 || outer) run.push(i); else { flush(); if (i % 12 === 0) {
          const L = ROAD_HALF + SHOULDER + 0.6, x = road.x[i] + rx * side * L, z = road.z[i] + rz * side * L, y = shape(x, z, tmp).y - 0.05;
          const a = new THREE.BoxGeometry(0.11, 1.0, 0.11); a.translate(x, y + 0.5, z);
          const b = new THREE.BoxGeometry(0.115, 0.22, 0.115); b.translate(x, y + 0.78, z);
          const ref = new THREE.BoxGeometry(0.12, 0.08, 0.12); ref.translate(x, y + 0.9, z);
          postG.push(colored(a, 0xeeeeea), colored(b, 0x111111), colored(ref, 0xff7a10));
        } }
      }
      flush();
    }
    if (railG.length) { const m = new THREE.Mesh(mergeGeometries(railG), railMat); m.castShadow = m.receiveShadow = true; parts.push(m); }
    if (postG.length) { const m = new THREE.Mesh(mergeGeometries(postG), postMat); m.castShadow = true; m.receiveShadow = true; parts.push(m); }
    parts.forEach(m => group.add(m));
    return { parts, segs };
  }
  function disposeChunk(ch) {
    ch.parts.forEach(m => { group.remove(m); m.geometry.dispose(); });
  }

  // ---------- Horizon : relief simplifié sur 9 km, reconstruit quand on s'est éloigné ----------
  const FAR_N = 96, FAR_SIZE = 9000;
  const farGeo = new THREE.PlaneGeometry(FAR_SIZE, FAR_SIZE, FAR_N, FAR_N); farGeo.rotateX(-Math.PI / 2);
  farGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(farGeo.attributes.position.count * 3), 3));
  const farMat = kit.MATTE({ vertexColors: true, roughness: 1 });
  farMat.onBeforeCompile = sh => {
    sh.uniforms.uHole = farU.uHole; sh.uniforms.uCenter = farU.uCenter;
    // le relief simplifié ne se dessine pas là où les tuiles détaillées existent : les sommets de cette zone
    // sont envoyés loin sous le sol (pas de « discard » par pixel, qui empêche d'éliminer tôt les pixels cachés)
    sh.vertexShader = 'uniform float uHole; uniform vec2 uCenter;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  { vec2 dd = abs((modelMatrix * vec4(position, 1.0)).xz - uCenter); if (max(dd.x, dd.y) < uHole) transformed.y -= 400.0; }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <fog_fragment>', '#ifdef USE_FOG\n float fogFactor = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth * 2.2);\n gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, clamp(fogFactor, 0.0, 0.95));\n#endif');
  };
  const farU = { uHole: { value: 0 }, uCenter: { value: new THREE.Vector2() } };
  const far = new THREE.Mesh(farGeo, farMat); far.frustumCulled = false;
  far.renderOrder = 1; // après le terrain proche : ses pixels cachés sont rejetés avant d'être calculés
  group.add(far);
  let farAt = null;
  function* farJob(cx, cz) {
    const p = farGeo.attributes.position, col = farGeo.attributes.color, half = FAR_SIZE / 2, st = FAR_SIZE / FAR_N;
    for (let q = 0; q < p.count; q++) {
      const i = q % (FAR_N + 1), j = Math.floor(q / (FAR_N + 1));
      const x = cx - half + i * st, z = cz - half + j * st, y = naturalInf(x, z);
      p.setXYZ(q, x, y - 3, z);
      const f = forestAt(x, z) * (1 - smooth(190, 260, y)), snow = smooth(240, 330, y);
      const c = [0.13 - f * 0.04, 0.18 - f * 0.05, 0.07 - f * 0.02];
      col.setXYZ(q, c[0] + (0.9 - c[0]) * snow, c[1] + (0.92 - c[1]) * snow, c[2] + (0.95 - c[2]) * snow);
      if (q % 600 === 599) yield;
    }
    p.needsUpdate = col.needsUpdate = true; farGeo.computeVertexNormals();
    farAt = { x: cx, z: cz };
  }

  // ---------- Mise à jour (à chaque image) ----------
  let carS = 0;
  function stream(cam, carPos, force) {
    // la route doit toujours exister 1,3 km devant la voiture
    const n = near(carPos.x, carPos.z, 60, Math.max(0, lastI - 80));
    if (n) { lastI = n.i; carS = n.s; }
    // (par petits morceaux : choisir les virages coûte, la route a de toute façon ~1 km d'avance)
    if (force) while (road.n * SEG < carS + 1300) extend(40);
    else if (road.n * SEG < carS + 1300) extend(8);
    // morceaux de route : de 2 morceaux derrière à tout ce qui est généré
    const ci = Math.floor(lastI / CHUNK);
    let madeChunk = false;
    for (let c = Math.max(0, ci - 2); (c + 1) * CHUNK < road.n - 1 && c <= ci + 5; c++) if (!chunks.has(c) && (force || !madeChunk)) { chunks.set(c, buildChunk(c)); madeChunk = true; }
    for (const [c, ch] of chunks) if (c < ci - 2 || c > ci + 6) { disposeChunk(ch); chunks.delete(c); }
    // tuiles : la plus proche manquante d'abord, une seule par image (sauf au départ)
    const tx = Math.floor(carPos.x / TILE), tz = Math.floor(carPos.z / TILE);
    const todo = [];
    for (let a = tx - VIEW; a <= tx + VIEW; a++) for (let b = tz - VIEW; b <= tz + VIEW; b++) {
      const kk = tkey(a, b); if (!tiles.has(kk) || dirty.has(kk)) todo.push([a, b, (a - tx) ** 2 + (b - tz) ** 2]);
    }
    todo.sort((p, q) => p[2] - q[2]);
    if (force) for (const [a, b] of todo) { const kk = tkey(a, b); if (tiles.has(kk)) disposeTile(tiles.get(kk)); tiles.set(kk, buildTile(a, b)); dirty.delete(kk); }
    else {
      // au plus ~3 ms de construction par image ; l'ancienne tuile reste affichée jusqu'à ce que la nouvelle soit prête
      if (job && !todo.some(([a, b]) => tkey(a, b) === job.key)) job = null; // plus utile (on s'est éloigné)
      const t0 = performance.now();
      while (performance.now() - t0 < 3) {
        if (!job) { if (!todo.length) break; const [a, b] = todo.shift(); job = { key: tkey(a, b), gen: tileJob(a, b) }; }
        const r = job.gen.next();
        if (r.done) { const kk = job.key; if (tiles.has(kk)) disposeTile(tiles.get(kk)); tiles.set(kk, r.value); dirty.delete(kk); job = null; }
      }
    }
    for (const [kk, t] of tiles) if (Math.abs(t.tx - tx) > VIEW + 1 || Math.abs(t.tz - tz) > VIEW + 1) { disposeTile(t); tiles.delete(kk); }
    // horizon
    if (!farJ && (!farAt || Math.hypot(carPos.x - farAt.x, carPos.z - farAt.z) > 700)) farJ = farJob(Math.round(carPos.x / 500) * 500, Math.round(carPos.z / 500) * 500);
    if (farJ) { const t1 = performance.now(); let r; do r = farJ.next(); while (!r.done && (force || performance.now() - t1 < 1.5)); if (r.done) farJ = null; }
    farU.uCenter.value.set((tx + 0.5) * TILE, (tz + 0.5) * TILE); farU.uHole.value = (VIEW + 0.5) * TILE - 60; // en deçà du bord des tuiles : pas de trou visible
  }
  let lastI = 0, job = null, farJ = null;

  return {
    group, road, trees, RU, reflMat, shared, waterLevel: -1e4,
    startI: 30,
    heightAt,
    // obstacles proches pour les collisions de la voiture
    treesNear(x, z, r, out) {
      out.length = 0;
      const tx = Math.floor(x / TILE), tz = Math.floor(z / TILE);
      for (let a = tx - 1; a <= tx + 1; a++) for (let b = tz - 1; b <= tz + 1; b++) {
        const t = tiles.get(tkey(a, b)); if (!t) continue;
        if (x < t.x0 - r || x > t.x0 + TILE + r || z < t.z0 - r || z > t.z0 + TILE + r) continue;
        for (const tr of t.trees) if (Math.abs(tr.x - x) < r && Math.abs(tr.z - z) < r) out.push(tr);
      }
      return out;
    },
    railsNear(x, z, r, out) {
      out.length = 0;
      for (const ch of chunks.values()) for (const sg of ch.segs) {
        if (Math.min(sg[0], sg[2]) - r > x || Math.max(sg[0], sg[2]) + r < x || Math.min(sg[1], sg[3]) - r > z || Math.max(sg[1], sg[3]) + r < z) continue;
        out.push(sg);
      }
      return out;
    },
    difficulty: () => clamp(carS / 9000, 0, 1),
    get carS() { return carS; },
    reset() { lastI = 0; carS = 0; },
    update(cam, dt, carPos, force) {
      stream(cam, carPos, force);
      trees.update(cam);
    },
  };
}
