// =====================================================================================================
// Décor de l'essai routier : terrain (tuiles à niveaux de détail, mélange de textures), route et marquages,
// glissières, balises, portique d'arrivée, forêt (arbres 3D proches + imposteurs au loin), rochers,
// herbe en brins animés par le vent, lac, montagnes lointaines, ciel, nuages, étoiles, neige.
// =====================================================================================================
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ROAD_HALF, SHOULDER, perlin, fbm, hash2, smooth, clamp } from './carte.js';

const TEX_DIR = 'textures/';

// ---------- Textures ----------
const loader = new THREE.TextureLoader();
const texCache = {};
function tex(name, srgb, aniso) {
  if (texCache[name]) return texCache[name];
  const t = loader.load(TEX_DIR + name + '.jpg');
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  return (texCache[name] = t);
}
function canvasTexture(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
let rs = 7;
const rnd = () => { rs = (rs * 16807) % 2147483647; return rs / 2147483647; };

// Rameau de conifère : une tige et des centaines d'aiguilles (texture RGBA, fond transparent)
function needleTexture() {
  return canvasTexture(512, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const twig = (x0, y0, len, ang, thick, depth) => {
      const x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len;
      // aiguilles le long de la tige
      const n = Math.floor(len / 1.5);
      for (let i = 0; i < n; i++) {
        const t = i / n, px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t;
        const L = (20 + rnd() * 12) * (1 - t * 0.5) * (depth ? 0.85 : 1);
        for (const s of [-1, 1]) {
          const a = ang + s * (0.75 + rnd() * 0.35) - 0.12;
          const v = 40 + rnd() * 50, gr = 70 + rnd() * 60;
          g.strokeStyle = `rgba(${v * 0.55 | 0},${gr | 0},${v * 0.6 | 0},${0.92})`;
          g.lineWidth = 2.2 + rnd() * 1.2;
          g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a) * L, py + Math.sin(a) * L); g.stroke();
        }
      }
      g.strokeStyle = '#4a3523'; g.lineWidth = thick;
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      if (depth < 1) for (let k = 0; k < 8; k++) {
        const t = 0.1 + k * 0.105, px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t;
        twig(px, py, len * (0.5 - t * 0.3), ang + (k % 2 ? 0.55 : -0.55), thick * 0.5, depth + 1);
      }
    };
    twig(6, h / 2, w - 30, 0, 5, 0);
  });
}
// Bouquet de feuilles (feuillus)
function leafTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = '#4a3a28'; g.lineWidth = 4;
    for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2 + Math.cos(k) * 190, h / 2 + Math.sin(k * 1.7) * 190); g.stroke(); }
    for (let i = 0; i < 260; i++) {
      const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 215, x = w / 2 + Math.cos(a) * r, y = h / 2 + Math.sin(a) * r;
      const L = 22 + rnd() * 16, ang = rnd() * 6.283, v = 0.65 + rnd() * 0.5;
      g.save(); g.translate(x, y); g.rotate(ang);
      g.fillStyle = `rgb(${90 * v | 0},${150 * v | 0},${60 * v | 0})`;
      g.beginPath(); g.moveTo(-L / 2, 0); g.quadraticCurveTo(0, -L * 0.42, L / 2, 0); g.quadraticCurveTo(0, L * 0.42, -L / 2, 0); g.fill();
      g.strokeStyle = 'rgba(40,60,25,.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-L / 2, 0); g.lineTo(L / 2, 0); g.stroke();
      g.restore();
    }
  });
}

// ---------- Morceaux de shader partagés ----------
const NOISE_GLSL = /* glsl */`
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y); }
`;
// visibilité du soleil pré-calculée (ombres du relief), appliquée à la lumière directionnelle
const SUNVIS_PARS = /* glsl */`uniform sampler2D tSunVis; uniform vec2 uMapSH; varying vec3 vWPos;
float sunVisAt(vec3 p) { return texture2D(tSunVis, (p.xz + uMapSH.y) / uMapSH.x).r; }`;
function hookSun(shader, expr = 'sunVisAt(vWPos)') {
  shader.fragmentShader = shader.fragmentShader.replace(
    'getDirectionalLightInfo( directionalLight, directLight );',
    `getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= ${expr};`);
}
// position monde transmise au fragment shader (instances comprises)
function hookWorldPos(shader) {
  shader.vertexShader = 'varying vec3 vWPos;\n' + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  #ifdef USE_INSTANCING
    vWPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
  #else
    vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
  #endif`);
}

// =====================================================================================================
// Outils communs aux deux modes (textures, matières mates, réglages de saison partagés)
export function makeKit({ renderer, quality }) {
  const ANISO = Math.min(quality.tier === 'high' ? 8 : 4, renderer.capabilities.getMaxAnisotropy());
  const T = (n, s) => tex(n, s, ANISO);
  // Surfaces mates (terrain, rochers, feuillage, montagnes) : éclairage Lambert hors qualité haute,
  // nettement moins coûteux par pixel, sans différence visible sur des matières sans reflet.
  const MATTE = (params) => {
    if (quality.tier === 'high') return new THREE.MeshStandardMaterial(params);
    const p = { ...params }; delete p.roughness; delete p.metalness; delete p.roughnessMap;
    return new THREE.MeshLambertMaterial(p);
  };
  const season = { snow: { value: 0 }, snowLine: { value: 330 }, grassTint: { value: new THREE.Color(0.1, 0.16, 0.045) }, grassB: { value: new THREE.Color(0.17, 0.2, 0.065) },
    forestTint: { value: new THREE.Color(1, 1, 1) }, leafTint: { value: new THREE.Color(1, 1, 1) }, needleTint: { value: new THREE.Color(1, 1, 1) },
    water: { value: -1e4 }, dry: { value: 0 } };
  return { renderer, quality, T, MATTE, season };
}
export { tex, canvasTexture, rnd, NOISE_GLSL, SUNVIS_PARS, hookSun, hookWorldPos };

// =====================================================================================================
// Arbres : maillages 3D près de la caméra (reconstruits quand elle s'est déplacée), imposteurs (cartes
// tournées vers la caméra, dessinées une fois à partir du modèle 3D) pour tous les autres.
// Transition en fondu tramé : pas de saut visible entre les deux.
// =====================================================================================================
export function createTrees({ kit, group, shared }) {
  const { renderer, quality, T, MATTE, season } = kit;
  const NEAR = { high: 200, medium: 140, low: 100 }[quality.tier], BAND = 30;
  const fadeU = { uNear: { value: NEAR }, uBand: { value: BAND }, uCam: { value: new THREE.Vector3() } };
  const needle = needleTexture(), leaves = leafTexture();
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

  // --- modèles ---
  // cartes : quadrilatère de a (base) à b (pointe), largeur w, normales arrondies (depuis l'axe du houppier)
  function cards(list, axisY0, axisY1) {
    const pos = [], nrm = [], uv = [], idx = [];
    list.forEach(({ a, b, w, up, flip }) => {
      const dir = b.clone().sub(a), side = dir.clone().cross(up).normalize().multiplyScalar(w / 2);
      const base = pos.length / 3;
      const P = [a.clone().sub(side), a.clone().add(side), b.clone().add(side), b.clone().sub(side)];
      const U = flip ? [[0, 1], [0, 0], [1, 0], [1, 1]] : [[0, 0], [0, 1], [1, 1], [1, 0]];
      P.forEach((p, k) => {
        pos.push(p.x, p.y, p.z); uv.push(...U[k]);
        const c = V3(0, THREE.MathUtils.clamp(p.y, axisY0, axisY1), 0), n = p.clone().sub(c); n.y += 0.35 * n.length() + 0.2; n.normalize();
        nrm.push(n.x, n.y, n.z);
      });
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); return g;
  }
  function trunk(r0, r1, h, seg = 7) {
    const g = new THREE.CylinderGeometry(r1, r0, h, seg, 4, true); g.translate(0, h / 2, 0);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * h / 2.5);
    return g;
  }
  // conifère (~15 m) : verticilles de rameaux tombants
  const coniferCrown = (() => {
    const L = [];
    const H = 15.5, levels = 11;
    for (let k = 0; k < levels; k++) {
      const t = k / (levels - 1), y = 2.6 + t * (H - 3.2), r = (1 - t) ** 0.95 * 3.3 + 0.35;
      const n = Math.max(4, Math.round(8 - t * 4));
      for (let j = 0; j < n; j++) {
        const ang = j / n * Math.PI * 2 + k * 0.9 + rnd() * 0.4;
        const dx = Math.cos(ang), dz = Math.sin(ang), droop = 0.35 + t * 0.2 + rnd() * 0.15;
        const a = V3(dx * 0.15, y, dz * 0.15), b = V3(dx * r, y - r * droop, dz * r);
        // un rameau = une carte presque horizontale ; un sur deux reçoit une carte verticale (volume vu de côté)
        L.push({ a, b, w: 1.6 + r * 0.9, up: V3(0, 1, 0), flip: j % 2 });
        if (j % 2 === 0) L.push({ a, b: b.clone().add(V3(0, 0.3, 0)), w: 1.2 + r * 0.5, up: V3(-dz, 0, dx), flip: 0 });
      }
    }
    L.push({ a: V3(0, H - 1.6, 0), b: V3(0, H + 0.6, 0), w: 0.9, up: V3(1, 0, 0) });
    L.push({ a: V3(0, H - 1.6, 0), b: V3(0, H + 0.6, 0), w: 0.9, up: V3(0, 0, 1) });
    return cards(L, 2.5, H);
  })();
  const coniferTrunk = trunk(0.32, 0.06, 15.5);
  // feuillu (~11 m) : tronc, charpentières, bouquets de feuilles sur un houppier ovoïde
  const broadCrown = (() => {
    const L = [];
    for (let k = 0; k < 42; k++) {
      const u = rnd() * 2 - 1, a = rnd() * 6.283, r = Math.sqrt(1 - u * u);
      const c = V3(Math.cos(a) * r * 3.4, 7.4 + u * 2.6, Math.sin(a) * r * 3.4);
      const out = c.clone().sub(V3(0, 7.2, 0)).normalize();
      const sz = 2.4 + rnd() * 1.5;
      const up = V3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(out).normalize();
      L.push({ a: c.clone().addScaledVector(out, -sz / 2), b: c.clone().addScaledVector(out, sz / 2), w: sz, up });
    }
    return cards(L, 6.5, 8);
  })();
  const broadTrunk = (() => {
    const parts = [trunk(0.34, 0.2, 6)];
    for (let k = 0; k < 5; k++) {
      const b = trunk(0.16, 0.05, 3.4, 5); b.rotateZ(0.7 + rnd() * 0.3); b.rotateY(k / 5 * 6.283); b.translate(0, 4.2 + rnd() * 1.4, 0); parts.push(b);
    }
    return mergeGeometries(parts);
  })();

  // --- matériaux ---
  const fadeGLSL = /* glsl */`uniform vec3 uCam; uniform float uNear, uBand;
  float bayer4(vec2 p) { ivec2 q = ivec2(mod(p, 4.0)); int i = q.x + q.y * 4;
    float m[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (m[i] + 0.5) / 16.0; }`;
  function nearMat(params, tint, kind) {
    const m = MATTE(params);
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, shared, fadeU, { uTint: tint, uSnow: season.snow });
      hookWorldPos(sh);
      sh.vertexShader = 'varying float vUpN;\n' + sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vUpN = normalize(mat3(modelMatrix) * objectNormal).y;');
      sh.fragmentShader = `uniform vec3 uTint; uniform float uSnow; varying float vUpN;\n${SUNVIS_PARS}\n${fadeGLSL}\n` + sh.fragmentShader
        .replace('void main() {', `void main() {
  float dCam = distance(vWPos.xz, uCam.xz);
  if (bayer4(gl_FragCoord.xy) < smoothstep(uNear - uBand, uNear, dCam)) discard;`)
        .replace('#include <map_fragment>', `#include <map_fragment>
  diffuseColor.rgb *= uTint;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.95, 1.0), uSnow * smoothstep(0.25, 0.7, vUpN) * ${kind === 'crown' ? '0.85' : '0.0'});`);
      hookSun(sh);
    };
    return m;
  }
  const one = { value: new THREE.Color(1, 1, 1) };
  const needleMat = nearMat({ map: needle, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85, alphaToCoverage: quality.tier === 'high' }, season.needleTint, 'crown');
  const leafMat = nearMat({ map: leaves, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.8, alphaToCoverage: quality.tier === 'high' }, season.leafTint, 'crown');
  const pineBark = nearMat({ map: T('pine_bark_diff', true), normalMap: T('pine_bark_nor'), roughness: 0.95 }, one, 'trunk');
  const brownBark = nearMat({ map: T('bark_brown_02_diff', true), normalMap: T('bark_brown_02_nor'), roughness: 0.95 }, one, 'trunk');
  const depthMat = map => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.45, side: THREE.DoubleSide });

  // --- imposteurs : chaque modèle photographié de face, une fois ---
  const KINDS = [
    { crown: coniferCrown, trunk: coniferTrunk, cmat: needleMat, tmat: pineBark, h: 16.4, w: 7.6, tint: season.needleTint },
    { crown: broadCrown, trunk: broadTrunk, cmat: leafMat, tmat: brownBark, h: 11.6, w: 9.4, tint: season.leafTint },
  ];
  KINDS.forEach(K => {
    const rt = new THREE.WebGLRenderTarget(256, 512, { samples: 4 });
    const s = new THREE.Scene(), cam = new THREE.OrthographicCamera(-K.w / 2, K.w / 2, K.h, 0, -50, 50);
    cam.position.set(0, 0, 10); cam.lookAt(0, 0, 0);
    s.add(new THREE.HemisphereLight(0xffffff, 0x666666, 2.2));
    const dl = new THREE.DirectionalLight(0xffffff, 2.4); dl.position.set(0.3, 1, 1); s.add(dl);
    const plain = mat => new THREE.MeshStandardMaterial({ map: mat.map, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 1 });
    s.add(new THREE.Mesh(K.crown, plain(K.cmat)), new THREE.Mesh(K.trunk, plain(K.tmat)));
    const prevT = renderer.getRenderTarget(), prevC = renderer.getClearAlpha(), prevCol = renderer.getClearColor(new THREE.Color());
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(s, cam);
    renderer.setRenderTarget(prevT); renderer.setClearColor(prevCol, prevC);
    K.imp = rt.texture;
  });

  // --- maillages proches (reconstruits quand la caméra s'est déplacée) ---
  const CAP = { high: 3200, medium: 2000, low: 1200 }[quality.tier];
  const near = KINDS.map(K => {
    const crown = new THREE.InstancedMesh(K.crown, K.cmat, CAP), tr = new THREE.InstancedMesh(K.trunk, K.tmat, CAP);
    crown.customDepthMaterial = depthMat(K.cmat.map);
    [crown, tr].forEach(m => { m.castShadow = true; m.receiveShadow = true; m.count = 0; m.frustumCulled = false; group.add(m); });
    return { crown, tr };
  });
  // --- imposteurs : un maillage par bloc d'arbres, les deux espèces ensemble ---
  // matrice d'instance : position (colonne 3), échelle (élément [1][1]), espèce (élément [0][0] : 0 ou 1)
  const impMat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uLight: { value: new THREE.Color(1, 1, 1) } }]),
    vertexShader: /* glsl */`
      uniform vec3 uCam; uniform float uNear, uBand; uniform vec2 uSize0, uSize1;
      varying vec2 vUv; varying float vFade; varying vec3 vWPos; varying float vKind;
      #include <fog_pars_vertex>
      void main() {
        vec3 base = instanceMatrix[3].xyz;
        float sc = instanceMatrix[1].y;
        vKind = instanceMatrix[0].x;
        vec2 size = vKind > 0.5 ? uSize1 : uSize0;
        vec3 toCam = cameraPosition - base; toCam.y = 0.0; toCam = normalize(toCam);
        vec3 right = vec3(toCam.z, 0.0, -toCam.x);
        vec3 wp = base + right * position.x * size.x * sc + vec3(0.0, position.y * size.y * sc - 0.15, 0.0) + toCam * 0.5 * sc;
        vWPos = wp; vUv = uv;
        vFade = smoothstep(uNear - uBand, uNear, distance(base.xz, uCam.xz));
        vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D map0, map1; uniform vec3 uLight, uTint0, uTint1; uniform float uSnow;
      varying vec2 vUv; varying float vFade; varying float vKind;
      ${SUNVIS_PARS}
      ${fadeGLSL}
      #include <fog_pars_fragment>
      void main() {
        if (bayer4(gl_FragCoord.xy) >= vFade) discard;
        vec4 c = vKind > 0.5 ? texture2D(map1, vUv) : texture2D(map0, vUv);
        if (c.a < 0.5) discard;
        vec3 col = c.rgb * (vKind > 0.5 ? uTint1 : uTint0);
        col = mix(col, vec3(0.85, 0.9, 0.95) * dot(c.rgb, vec3(0.6)) * 2.2, uSnow * 0.55 * smoothstep(0.2, 1.0, vUv.y));
        float vis = sunVisAt(vWPos);
        gl_FragColor = vec4(col * uLight * (0.55 + 0.45 * vis), 1.0);
        #include <fog_fragment>
        #include <colorspace_fragment>
      }`,
    fog: true, side: THREE.DoubleSide,
  });
  // (la texture d'une cible de rendu n'est pas copiée par UniformsUtils.merge : on la pose après)
  Object.assign(impMat.uniforms, fadeU, shared, {
    map0: { value: KINDS[0].imp }, map1: { value: KINDS[1].imp }, uTint0: KINDS[0].tint, uTint1: KINDS[1].tint, uSnow: season.snow,
    uSize0: { value: new THREE.Vector2(KINDS[0].w, KINDS[0].h) }, uSize1: { value: new THREE.Vector2(KINDS[1].w, KINDS[1].h) },
  });
  const quad = new THREE.PlaneGeometry(1, 1); quad.translate(0, 0.5, 0);
  quad.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 8, 0), 12);

  const blocks = new Map(); // clé → { list, mesh, x0, x1, z0, z1 }
  let dirty = true;
  function addBlock(key, list) {
    removeBlock(key);
    if (!list.length) return;
    const mesh = new THREE.InstancedMesh(quad, impMat, list.length), e = new THREE.Matrix4().elements;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    list.forEach((t, i) => {
      e.fill(0); e[0] = t.kind; e[5] = t.s; e[10] = 1; e[12] = t.x; e[13] = t.y - 0.05; e[14] = t.z; e[15] = 1;
      mesh.instanceMatrix.array.set(e, i * 16);
      x0 = Math.min(x0, t.x); x1 = Math.max(x1, t.x); z0 = Math.min(z0, t.z); z1 = Math.max(z1, t.z);
    });
    mesh.computeBoundingSphere();
    group.add(mesh);
    blocks.set(key, { list, mesh, x0, x1, z0, z1 });
    dirty = true;
  }
  function removeBlock(key) {
    const b = blocks.get(key); if (!b) return;
    group.remove(b.mesh); b.mesh.dispose(); blocks.delete(key); dirty = true;
  }

  const last = new THREE.Vector3(1e9, 0, 0), mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), sc = new THREE.Vector3();
  function rebuild(c) {
    const counts = [0, 0], R = NEAR + 20, R2 = R * R;
    for (const b of blocks.values()) {
      if (c.x < b.x0 - R || c.x > b.x1 + R || c.z < b.z0 - R || c.z > b.z1 + R) continue;
      for (const t of b.list) {
        const dx = t.x - c.x, dz = t.z - c.z;
        if (dx * dx + dz * dz > R2) continue;
        const k = t.kind, n = counts[k]; if (n >= CAP) continue;
        q.setFromAxisAngle(up, t.r); mtx.compose(p.set(t.x, t.y - 0.2, t.z), q, sc.set(t.s, t.s * (0.9 + (t.r % 1) * 0.2), t.s));
        near[k].crown.setMatrixAt(n, mtx); near[k].tr.setMatrixAt(n, mtx);
        counts[k] = n + 1;
      }
    }
    near.forEach((nm, k) => { nm.crown.count = nm.tr.count = counts[k]; nm.crown.instanceMatrix.needsUpdate = nm.tr.instanceMatrix.needsUpdate = true; });
    last.copy(c); dirty = false;
  }
  return {
    impMat, near, addBlock, removeBlock,
    update(cam) {
      fadeU.uCam.value.copy(cam.position);
      if (dirty || Math.hypot(cam.position.x - last.x, cam.position.z - last.z) > 12) rebuild(cam.position);
    },
    setLight(color) { impMat.uniforms.uLight.value.copy(color); },
  };
}

// =====================================================================================================
// Herbe : des brins en instances autour de la caméra. Chaque brin a une place fixe dans le monde
// (la grille glisse avec la caméra par modulo) ; hauteur prise dans la texture du relief, densité dans
// les masques (ni sur la route, ni dans le sable, peu en forêt). Vent : ondulation de grandes rafales.
// =====================================================================================================
export function createGrass({ kit, group, shared, field }) {
  const { quality, season } = kit;
  const LV = { high: [40, 110000], medium: [30, 50000], low: [22, 20000] }, [R, COUNT] = LV[quality.tier];
  const blade = new THREE.InstancedBufferGeometry();
  // brin à 7 sommets, de y = 0 à 1, x de −0.5 à 0.5 (rétréci vers la pointe)
  const ys = [0, 0.3, 0.6, 1], P = [], I = [];
  ys.forEach((y, k) => { const w = (1 - y) ** 0.9 * 0.5; if (k < 3) { P.push(-w, y, 0, w, y, 0); } else P.push(0, y, 0); });
  for (let k = 0; k < 2; k++) { const a = k * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  I.push(4, 5, 6);
  blade.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  blade.setIndex(I);
  const off = new Float32Array(COUNT * 4);
  for (let i = 0; i < COUNT; i++) off.set([rnd(), rnd(), rnd(), rnd()], i * 4);
  blade.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 4));
  blade.instanceCount = COUNT;
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uCam: { value: new THREE.Vector3() }, uFwd: { value: new THREE.Vector2(1, 0) }, uR: { value: R }, uTime: { value: 0 }, tH: { value: field.hTex }, tSplat: { value: field.splatTex },
      uStep: { value: field.step }, uOrigin: { value: field.origin }, uExt: { value: field.ext }, uDens: { value: 1 }, uHeight: { value: 0.75 },
      uBase: { value: new THREE.Color(0.11, 0.17, 0.05) }, uTip: { value: new THREE.Color(0.42, 0.52, 0.2) },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uAmb: { value: new THREE.Color(0.4, 0.45, 0.5) },
      uWind: { value: new THREE.Vector2(0.6, 0.25) },
    }]),
    vertexShader: /* glsl */`
      attribute vec4 aOff;
      uniform vec3 uCam; uniform float uR, uTime, uStep, uDens, uHeight, uExt; uniform sampler2D tH, tSplat; uniform vec2 uOrigin, uWind, uFwd;
      varying float vH; varying vec3 vN; varying vec3 vWPos; varying float vAO; varying float vVar;
      ${NOISE_GLSL}
      #include <fog_pars_vertex>
      float hAt(vec2 p) {
        vec2 f = (p - uOrigin) / uStep; ivec2 i = ivec2(floor(f)); vec2 t = f - floor(f);
        float a = texelFetch(tH, i, 0).r, b = texelFetch(tH, i + ivec2(1, 0), 0).r, c = texelFetch(tH, i + ivec2(0, 1), 0).r, d = texelFetch(tH, i + ivec2(1, 1), 0).r;
        return t.x > t.y ? a + t.x * (b - a) + t.y * (d - b) : a + t.y * (c - a) + t.x * (d - c);
      }
      void main() {
        float S = uR * 2.0;
        // carré de brins centré devant la caméra (peu de brins derrière elle), place fixe dans le monde
        vec2 ctr = uCam.xz + uFwd * uR * 0.5;
        vec2 wp = ctr + (fract(aOff.xy - ctr / S) - 0.5) * S;
        float d = distance(wp, uCam.xz);
        vec4 sp = texture2D(tSplat, (wp - uOrigin) / uExt);
        float hx = hAt(wp + vec2(1.0, 0.0)) - hAt(wp - vec2(1.0, 0.0)), hz = hAt(wp + vec2(0.0, 1.0)) - hAt(wp - vec2(0.0, 1.0));
        float slope = length(vec2(hx, hz)) * 0.5;
        float dens = (1.0 - smoothstep(0.02, 0.4, sp.r)) * (1.0 - sp.b) * (1.0 - sp.g * 0.7) * (1.0 - smoothstep(0.45, 0.8, slope)) * uDens;
        dens *= 0.55 + 0.45 * vnoise(wp * 0.08);
        float keep = step(aOff.z, dens);
        // hors de la fenêtre de données (hauteurs inconnues) : pas de brin ; ni juste sous la caméra
        vec2 fw = (wp - uOrigin) / uExt;
        keep *= step(0.01, fw.x) * step(fw.x, 0.99) * step(0.01, fw.y) * step(fw.y, 0.99) * step(1.5, d);
        float fade = 1.0 - smoothstep(uR * 0.6, uR * 0.98, d);
        float h = uHeight * (0.45 + aOff.w * 0.75) * (0.55 + sp.a * 0.9) * keep * fade;
        float ang = aOff.z * 37.0;
        float ca = cos(ang), sa = sin(ang);
        float y = position.y;
        vec3 p = vec3(position.x * 0.09 * (0.7 + aOff.w * 0.6), 0.0, 0.0);
        p = vec3(p.x * ca, 0.0, p.x * sa);
        // vent : rafales qui se propagent, plus la flexion naturelle du brin
        float gust = vnoise(wp * 0.05 - uWind * uTime * 0.6) * 1.4;
        vec2 bend = uWind * (0.35 + gust) + vec2(sin(uTime * 2.3 + wp.x * 0.7), cos(uTime * 1.9 + wp.y * 0.6)) * 0.08 + vec2(cos(ang * 1.7), sin(ang * 1.7)) * 0.25;
        p.xz += bend * y * y * h * 0.8;
        p.y = y * h * (1.0 - 0.25 * dot(bend, bend) * y);
        vec3 world = vec3(wp.x, hAt(wp) - 0.03, wp.y) + p;
        vWPos = world; vH = y; vVar = aOff.w;
        vN = normalize(vec3(-sa, 0.0, ca) * 0.6 + vec3(bend.x, 1.0, bend.y) * 0.8);
        vAO = mix(0.35, 1.0, y);
        vec4 mvPosition = viewMatrix * vec4(world, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uBase, uTip, uSunDir, uSunCol, uAmb;
      varying float vH; varying vec3 vN; varying float vAO; varying float vVar;
      ${SUNVIS_PARS}
      #include <fog_pars_fragment>
      void main() {
        vec3 col = mix(uBase, uTip, vH) * (0.8 + 0.4 * vVar);
        vec3 n = normalize(gl_FrontFacing ? vN : vec3(-vN.x, vN.y, -vN.z));
        float vis = sunVisAt(vWPos);
        float ndl = max(dot(n, uSunDir), 0.0) * 0.7 + 0.3;
        vec3 V = normalize(cameraPosition - vWPos);
        float trans = pow(max(dot(-V, uSunDir), 0.0), 4.0) * vH * 0.8; // contre-jour : la lumière traverse les brins
        vec3 lit = col * (uAmb * vAO + uSunCol * vis * (ndl + trans) * vAO);
        gl_FragColor = vec4(lit, 1.0);
        #include <fog_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.DoubleSide, fog: true,
  });
  Object.assign(mat.uniforms, { uMapSH: shared.uMapSH, tSunVis: shared.tSunVis });
  // les uniformes de la fenêtre restent liés aux objets du champ (le mode infini les déplace)
  mat.uniforms.uOrigin = { value: field.origin };
  // UniformsUtils.merge copie les textures : le shader lirait une copie figée (vide) de la fenêtre de
  // données, jamais mise à jour → de l'herbe partout, route comprise, à une hauteur fausse
  mat.uniforms.tH = { value: field.hTex };
  mat.uniforms.tSplat = { value: field.splatTex };
  const mesh = new THREE.Mesh(blade, mat), dir = new THREE.Vector3();
  mesh.frustumCulled = false;
  mesh.receiveShadow = false;
  group.add(mesh);
  return {
    mesh, mat,
    update(cam, dt) {
      mat.uniforms.uCam.value.copy(cam.position); mat.uniforms.uTime.value += dt;
      cam.getWorldDirection(dir); const l = Math.hypot(dir.x, dir.z) || 1; mat.uniforms.uFwd.value.set(dir.x / l, dir.z / l);
    },
    setLevel(tier) { const [r, c] = LV[tier]; mat.uniforms.uR.value = r; blade.instanceCount = Math.min(COUNT, c); },
  };
}

// =====================================================================================================
// Nuages : une voûte de cumulus (bruit fractal) éclairés par le soleil, qui défilent lentement.
// =====================================================================================================
function createClouds() {
  const g = new THREE.SphereGeometry(9000, 48, 16, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSun: { value: new THREE.Color(1, 1, 1) }, uShade: { value: new THREE.Color(0.6, 0.65, 0.75) }, uCover: { value: 0.45 }, uOpacity: { value: 1 } },
    vertexShader: `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uCover, uOpacity; uniform vec3 uSunDir, uSun, uShade; varying vec3 vDir;
      ${NOISE_GLSL}
      float f(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { s += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= 0.5; } return s; }
      void main() {
        if (vDir.y < 0.01) discard;
        vec2 p = vDir.xz / (vDir.y + 0.12) * 2.2 + vec2(uTime * 0.004, uTime * 0.0015);
        float n = f(p);
        float c = smoothstep(1.0 - uCover, 1.0 - uCover + 0.35, n);
        float lit = smoothstep(0.0, 0.25, n - f(p + uSunDir.xz * 0.06)) ;
        vec3 col = mix(uShade, uSun, 0.45 + 0.55 * lit);
        float hor = smoothstep(0.01, 0.2, vDir.y);
        gl_FragColor = vec4(col, c * hor * uOpacity * 0.95);
      }`,
    transparent: true, depthWrite: false, side: THREE.BackSide, fog: false,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  return mesh;
}

// =====================================================================================================
// Météo : flocons (hiver) ou feuilles (automne) dans une boîte qui suit la caméra.
// =====================================================================================================
function createWeather(scene) {
  const NW = 2500, BOX = [80, 30, 80];
  const pos = new Float32Array(NW * 3), ph = Float32Array.from({ length: NW }, () => rnd() * 6.28);
  for (let i = 0; i < NW; i++) pos.set([(rnd() - 0.5) * BOX[0], (rnd() - 0.5) * BOX[1], (rnd() - 0.5) * BOX[2]], i * 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dot = canvasTexture(32, 32, (c) => { const gr = c.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 32, 32); });
  const m = new THREE.PointsMaterial({ size: 0.16, map: dot, transparent: true, depthWrite: false, color: 0xffffff });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.visible = false; scene.add(pts);
  let fx = null, time = 0;
  return {
    set(f) { fx = f; pts.visible = !!f; if (f) { m.color.set(f.color); m.size = f.size; } },
    update(cam, dt) {
      if (!fx) return;
      time += dt;
      const c = cam.position, n = Math.floor(NW * fx.count);
      for (let i = 0; i < n; i++) {
        const o = i * 3, p = ph[i];
        pos[o] += (fx.wind + Math.sin(time * 1.3 + p) * fx.sway) * dt;
        pos[o + 1] -= fx.fall * (0.7 + (p % 1) * 0.6) * dt;
        pos[o + 2] += Math.cos(time * 1.1 + p * 1.7) * fx.sway * dt;
        for (let a = 0; a < 3; a++) {
          const half = BOX[a] / 2, cc = a === 0 ? c.x : a === 1 ? c.y : c.z;
          let r = pos[o + a] - cc;
          if (r < -half || r > half) { r = ((r + half) % BOX[a] + BOX[a]) % BOX[a] - half; pos[o + a] = cc + r; }
        }
      }
      g.setDrawRange(0, n); g.attributes.position.needsUpdate = true;
    },
  };
}

// Matériau du terrain : mélange herbe / sous-bois / terre / sable / roche / neige (voir le shader)
export function makeTerrainMaterial({ kit, shared, splatTex }) {
  const { quality, T, MATTE, season } = kit;
  const terrainMat = MATTE({ roughness: 0.95, metalness: 0 });
  terrainMat.defines = {};
  if (quality.tier !== 'high') terrainMat.defines.TERRAIN_LQ = '';
  if (!splatTex) terrainMat.defines.SPLAT_ATTR = ''; // masques par sommet (mode infini) au lieu d'une texture
  const TU = {
    tSplat: { value: splatTex },
    tGrassD: { value: T('leafy_grass_diff', true) }, tGrassN: { value: T('leafy_grass_nor') },
    tGrass2D: { value: T('sparse_grass_diff', true) },
    tForestD: { value: T('leaves_forest_ground_diff', true) }, tForestN: { value: T('leaves_forest_ground_nor') },
    tRockD: { value: T('aerial_rocks_02_diff', true) }, tRockN: { value: T('aerial_rocks_02_nor') },
    tGravelD: { value: T('dirt_diff', true) }, tGravelN: { value: T('dirt_nor') },
    tSandD: { value: T('coast_sand_01_diff', true) }, tSnowD: { value: T('snow_02_diff', true) },
  };
  terrainMat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, TU, shared, { uSnow: season.snow, uSnowLine: season.snowLine, uGrassTint: season.grassTint, uGrassB: season.grassB, uForestTint: season.forestTint, uWater: season.water, uDry: season.dry });
    sh.vertexShader = 'varying vec3 vNW;\n#ifdef SPLAT_ATTR\nattribute vec4 aSplat; varying vec4 vSplat;\n#endif\n' + sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vNW = objectNormal;\n#ifdef SPLAT_ATTR\n vSplat = aSplat;\n#endif');
    hookWorldPos(sh);
    sh.fragmentShader = `varying vec3 vNW;
#ifdef SPLAT_ATTR
varying vec4 vSplat;
#endif
uniform sampler2D tSplat, tGrassD, tGrassN, tGrass2D, tForestD, tForestN, tRockD, tRockN, tGravelD, tGravelN, tSandD, tSnowD;
uniform float uSnow, uSnowLine, uWater, uDry; uniform vec3 uGrassTint, uGrassB, uForestTint;
${SUNVIS_PARS}
${NOISE_GLSL}
vec3 TN; float TROUGH;
` + sh.fragmentShader
      .replace('#include <map_fragment>', /* glsl */`
  // Chaque texture n'est lue que si sa couche est présente (branches) ; au loin, ni relief fin ni 2e herbe.
  vec2 wuv = vWPos.xz;
  #ifdef SPLAT_ATTR
  vec4 sp = vSplat;
  #else
  vec4 sp = texture2D(tSplat, (wuv + uMapSH.y) / uMapSH.x);
  #endif
  vec3 nW = normalize(vNW);
  float camD = distance(vWPos, cameraPosition);
  float near = 1.0 - smoothstep(90.0, 160.0, camD);
  float macro = vnoise(wuv * 0.006) * 0.6 + vnoise(wuv * 0.031) * 0.4;
  float slope = 1.0 - nW.y;
  float wRock = smoothstep(0.26, 0.42, slope + (macro - 0.5) * 0.14);
  float wGravel = smoothstep(0.3, 0.95, sp.r) * 0.9, wForest = sp.g * 0.9, wSand = sp.b;
  float snow = uSnow * smoothstep(0.5, 0.8, nW.y) * (1.0 - 0.6 * wGravel)
    + smoothstep(uSnowLine, uSnowLine + 70.0, vWPos.y + (macro - 0.5) * 90.0) * smoothstep(0.45, 0.75, nW.y);
  snow = clamp(snow, 0.0, 1.0);
  vec2 uvA = wuv / 3.2;
  vec3 gt = texture2D(tGrassD, uvA).rgb;
  #ifndef TERRAIN_LQ
  if (near > 0.0) gt = mix(gt, texture2D(tGrass2D, mat2(0.8, -0.6, 0.6, 0.8) * wuv / 7.5).rgb, smoothstep(0.35, 0.75, macro) * near);
  #endif
  // la photo ne donne que le détail (luminance) ; la teinte vient de la saison, variée par un bruit large
  float gl = dot(gt, vec3(0.3, 0.59, 0.11)) / 0.28;
  vec3 col = mix(uGrassTint, uGrassB, smoothstep(0.25, 0.85, macro)) * gl;
  col = mix(col, gt * 0.85, 0.18);
  col = mix(col, col * vec3(1.5, 1.15, 0.55), uDry * smoothstep(0.45, 0.8, vnoise(wuv * 0.011 + 7.0)));
  if (wForest > 0.01) col = mix(col, texture2D(tForestD, wuv / 3.6).rgb * uForestTint * 0.8, wForest);
  if (wGravel > 0.01) col = mix(col, texture2D(tGravelD, wuv / 2.4).rgb * 0.8, wGravel);
  if (wSand > 0.01) col = mix(col, texture2D(tSandD, wuv / 3.5).rgb, wSand);
  if (wRock > 0.01) {
    vec3 rock = texture2D(tRockD, wuv / 11.0).rgb;
    #ifndef TERRAIN_LQ
    // pentes raides : projection sur trois axes (pas d'étirement de la texture sur les falaises)
    if (slope > 0.3) {
      vec3 bw = pow(abs(nW), vec3(4.0)); bw /= dot(bw, vec3(1.0));
      rock = texture2D(tRockD, vWPos.zy / 11.0).rgb * bw.x + rock * bw.y + texture2D(tRockD, vWPos.xy / 11.0).rgb * bw.z;
    }
    #endif
    col = mix(col, rock * (0.9 + 0.2 * macro), wRock);
  }
  if (snow > 0.01) col = mix(col, texture2D(tSnowD, wuv / 4.5).rgb * 1.08, snow);
  // sous l'eau : plus sombre, bleu-vert
  float uw = smoothstep(uWater + 0.2, uWater - 2.5, vWPos.y);
  col *= mix(vec3(1.0), vec3(0.35, 0.5, 0.5), uw);
  // sous-bois : ombre diffuse des arbres
  col *= 1.0 - 0.45 * wForest;
  diffuseColor.rgb *= col;
  // normale perturbée (repère monde : u → x, v → z), seulement de près
  TN = nW;
  if (near > 0.0) {
    vec3 tn = texture2D(tGrassN, uvA).xyz * 2.0 - 1.0; tn.xy *= 0.7;
    #ifndef TERRAIN_LQ
    if (wForest > 0.05) tn = mix(tn, texture2D(tForestN, wuv / 3.6).xyz * 2.0 - 1.0, wForest);
    if (wGravel > 0.05) tn = mix(tn, texture2D(tGravelN, wuv / 2.6).xyz * 2.0 - 1.0, wGravel);
    #endif
    if (wRock > 0.05) tn = mix(tn, (texture2D(tRockN, wuv / 11.0).xyz * 2.0 - 1.0) * vec3(1.3, 1.3, 1.0), wRock);
    tn = mix(tn, vec3(0.0, 0.0, 1.0), snow * 0.8 + wSand * 0.5 + (1.0 - near));
    vec3 Tt = normalize(vec3(1.0, 0.0, 0.0) - nW * nW.x), Bt = normalize(cross(Tt, nW));
    TN = normalize(Tt * tn.x + Bt * tn.y + nW * max(tn.z, 0.2));
  }
  TROUGH = mix(0.94, 0.55, snow) - wSand * 0.08;
`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(TN, 0.0)).xyz);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = TROUGH;');
    hookSun(sh);
  };
  return terrainMat;
}

// Matériaux de la chaussée (marquages, traces de roues, neige) et des accotements
export function makeRoadMaterials({ kit, shared }) {
  const { T, season } = kit;
  const roadMat = new THREE.MeshStandardMaterial({
    map: T('asphalt_02_diff', true), normalMap: T('asphalt_02_nor'), roughnessMap: T('asphalt_02_rough'),
    roughness: 1, metalness: 0, color: 0x8d8d8d, normalScale: new THREE.Vector2(0.8, 0.8),
  });
  const RU = { uWet: { value: 0 }, uSnowRoad: { value: 0 } };
  roadMat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, RU, shared);
    sh.vertexShader = 'varying vec2 vRoad;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vRoad = uv;\n#ifdef USE_MAP\n vMapUv = uv / 4.0;\n#endif\n#ifdef USE_NORMALMAP\n vNormalMapUv = uv / 4.0;\n#endif\n#ifdef USE_ROUGHNESSMAP\n vRoughnessMapUv = uv / 4.0;\n#endif');
    hookWorldPos(sh);
    sh.fragmentShader = `varying vec2 vRoad; uniform float uWet, uSnowRoad; float PAINT;\n${SUNVIS_PARS}\n${NOISE_GLSL}\n` + sh.fragmentShader
      .replace('#include <map_fragment>', /* glsl */`#include <map_fragment>
  float lat = vRoad.x, s = vRoad.y;
  float aw = fwidth(lat) * 1.2 + 0.005;
  // lignes de rive (continues) et ligne axiale (tirets 6 m / 9 m)
  float edge = 1.0 - smoothstep(0.075 - aw, 0.075 + aw, abs(abs(lat) - 3.3));
  float dash = step(mod(s, 15.0), 6.0);
  float axis = (1.0 - smoothstep(0.065 - aw, 0.065 + aw, abs(lat))) * dash;
  float wear = smoothstep(0.25, 0.65, vnoise(vec2(s * 0.7, lat * 3.0)) * 0.6 + texture2D(map, vMapUv * 3.0).r * 0.7);
  PAINT = max(edge, axis) * wear;
  // traces de roues : bandes plus sombres et plus lisses au milieu de chaque voie
  float tracks = 0.0;
  for (int k = 0; k < 4; k++) { float c = (float(k) < 2.0 ? -1.0 : 1.0) * (float(k - (k / 2) * 2) * 1.6 + 0.95); tracks += 1.0 - smoothstep(0.15, 0.5, abs(lat - c)); }
  diffuseColor.rgb *= mix(1.0, 0.82, clamp(tracks, 0.0, 1.0)) * (0.92 + 0.16 * vnoise(vec2(s * 0.05, lat * 0.2)));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78), PAINT);
  // neige tassée sur les bords en hiver
  float sn = uSnowRoad * smoothstep(2.4, 3.7, abs(lat) + vnoise(vec2(s * 0.3, lat)) * 0.9);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.86, 0.9), sn);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  roughnessFactor = mix(roughnessFactor, 0.55, PAINT);
  roughnessFactor = mix(roughnessFactor, 0.12, uWet);`);
    hookSun(sh);
  };
  const shoulderMat = new THREE.MeshStandardMaterial({ map: T('gravel_ground_01_diff', true), normalMap: T('gravel_ground_01_nor'), roughness: 1, color: 0x9a9a96 });
  shoulderMat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, shared, { uSnow: season.snow });
    hookWorldPos(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv = uv / 2.6;\n#endif\n#ifdef USE_NORMALMAP\n vNormalMapUv = uv / 2.6;\n#endif');
    sh.fragmentShader = `uniform float uSnow;\n${SUNVIS_PARS}\n` + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.85, 0.88, 0.92), uSnow * 0.85);');
    hookSun(sh);
  };
  return { roadMat, RU, shoulderMat };
}

// Ciel, nuages, étoiles, neige / feuilles qui tombent : communs aux deux modes
export function createAtmosphere(scene) {
  const updaters = [];
  const sky = new Sky(); sky.scale.setScalar(20000); sky.material.depthWrite = false;
  sky.renderOrder = -2; scene.add(sky);
  const clouds = createClouds(); clouds.renderOrder = -1; scene.add(clouds);
  const stars = (() => {
    const n = 2400, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const z = rnd() * 0.95 + 0.05, a = rnd() * 6.283, r = Math.sqrt(1 - z * z); p.set([Math.cos(a) * r * 9000, z * 9000, Math.sin(a) * r * 9000], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const s = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85, depthWrite: false }));
    s.renderOrder = -1; s.visible = false; scene.add(s); return s;
  })();
  updaters.push((cam, dt) => { sky.position.copy(cam.position); stars.position.copy(cam.position); clouds.position.set(cam.position.x, 0, cam.position.z); clouds.material.uniforms.uTime.value += dt; });

  const weather = createWeather(scene);
  updaters.push((cam, dt) => weather.update(cam, dt));
  return { sky, clouds, stars, weather, update(cam, dt) { updaters.forEach(f => f(cam, dt)); } };
}
