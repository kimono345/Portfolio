// =====================================================================================================
// Essai routier : la route infinie.
// Une route de campagne sans fin (infini.js) au milieu de la circulation (trafic.js), conduite arcade
// (arcade.js). Le but : aller le plus loin possible, sans choc franc ni plus de 3 s hors de la route.
// Ce fichier gère la lumière selon l'heure, les saisons, les caméras, la direction progressive, les traces
// de pneus, la fumée, le pilote automatique et le rendu (post-traitement).
// La voiture affichée est celle de l'atelier (même objet 3D, mêmes matériaux).
// =====================================================================================================
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeKit, createAtmosphere } from './decor.js?v=17';
import { createInfiniteWorld } from './infini.js?v=17';
import { createTraffic } from './trafic.js?v=17';
import { createArcadeCar, placeArcade, stepArcade, startCrash } from './arcade.js?v=17';

const LANE = 1.75;
const DT = 1 / 120;
const lin = h => new THREE.Color(h).convertSRGBToLinear();

// Heures : soleil (élévation, azimut en degrés), ciel (turbidité, Rayleigh, Mie), lumière, brume, exposition
const TIMES = {
  jour: { elev: 52, az: 140, turb: 3.2, ray: 1.1, mie: 0.004, sun: 0xfff3e3, sunI: 3.4, amb: 0.75, skyCol: 0xa9c6ee, hemiI: 1.45, fog: 0xb9cbe0, fogD: 0.00036, exp: 0.8, cloud: [0xffffff, 0x8f9cb0, 0.42] },
  soir: { elev: 9, az: 250, turb: 7.5, ray: 2.6, mie: 0.006, sun: 0xffa865, sunI: 3.1, amb: 0.6, skyCol: 0xa596c0, hemiI: 1.45, fog: 0xd8a98c, fogD: 0.00045, exp: 1.0, cloud: [0xffc49a, 0x6a5d78, 0.48] },
  nuit: { elev: 38, az: 60, turb: 0, ray: 0, mie: 0, sun: 0x8ea6d8, sunI: 0.4, amb: 0.22, skyCol: 0x2a3a66, hemiI: 0.35, fog: 0x0b1120, fogD: 0.0008, exp: 1.15, cloud: [0x2a3550, 0x0c111d, 0.35], night: true },
};
const SEASONS = {
  ete: { fr: 'Été', en: 'Summer', grip: 1, snow: 0, dry: 0.35, grass: [0x1c2a0c, 0x6d8a32], ground2: [[0.09, 0.15, 0.04], [0.16, 0.19, 0.06]], forest: [1, 1, 1], leaf: [0.95, 1.05, 0.9], needle: [0.85, 1, 0.9], dens: 1, fx: null, ground: 0x4a5a32 },
  automne: { fr: 'Automne', en: 'Autumn', grip: 0.92, snow: 0, dry: 0.75, grass: [0x2a2a10, 0x8a7a3a], ground2: [[0.13, 0.13, 0.05], [0.2, 0.15, 0.06]], forest: [1.15, 0.9, 0.7], leaf: [1.75, 0.72, 0.28], needle: [0.8, 0.88, 0.78], dens: 0.85, ground: 0x5a4a2a,
    fx: { color: 0xc8742a, size: 0.12, count: 0.18, fall: 1.4, wind: 1.8, sway: 1.2 } },
  hiver: { fr: 'Hiver', en: 'Winter', grip: 0.7, snow: 1, dry: 0, grass: [0x3a3f3a, 0x8a9088], ground2: [[0.12, 0.12, 0.08], [0.15, 0.14, 0.1]], forest: [1, 1, 1], leaf: [0.45, 0.4, 0.36], needle: [0.72, 0.82, 0.78], dens: 0, ground: 0xc8d0d8,
    fx: { color: 0xffffff, size: 0.16, count: 1, fall: 2.2, wind: 0.8, sway: 0.7 } },
  printemps: { fr: 'Printemps', en: 'Spring', grip: 0.96, snow: 0, dry: 0, grass: [0x1a300c, 0x7da23a], ground2: [[0.08, 0.17, 0.035], [0.15, 0.22, 0.05]], forest: [0.95, 1.05, 0.9], leaf: [0.9, 1.2, 0.75], needle: [0.85, 1.05, 0.88], dens: 1, fx: null, ground: 0x4f6a30 },
};
const SEASON_ORDER = ['ete', 'automne', 'hiver', 'printemps'];

export async function createDrive(ctx) {
  const { renderer, D, car, tr, EN, $ } = ctx;
  // Niveau de qualité selon la machine : « high » (carte graphique dédiée), « medium » (puce graphique
  // intégrée, Intel UHD/Iris…), « low » (téléphones, tablettes). Il baisse tout seul si l'image rame.
  const quality = { tier: detectTier(renderer) };

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(58, 1, 0.1, 20000);
  const kit = makeKit({ renderer, quality });
  const atmo = createAtmosphere(scene);
  ctx.setLoading(tr('Préparation de la route…', 'Preparing the road…'));
  await new Promise(r => setTimeout(r, 30));
  const W = createInfiniteWorld({ scene, kit });

  // ---------- Lumières ----------
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  let SH = 2048, SR = 60;
  Object.assign(sun.shadow.camera, { near: 1, far: 1600 });
  sun.shadow.bias = -0.00025; sun.shadow.normalBias = 0.035;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xbfd4ff, 0x404830, 0.4);
  scene.add(hemi);
  const sunDir = new THREE.Vector3();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envSky = new atmo.sky.constructor(); envSky.scale.setScalar(1000); envScene.add(envSky);
  const envGround = new THREE.Mesh(new THREE.CircleGeometry(900, 32), new THREE.MeshBasicMaterial({ color: 0x445533 }));
  envGround.rotation.x = -Math.PI / 2; envGround.position.y = -20; envScene.add(envGround);
  const nightBg = (() => {
    const c = document.createElement('canvas'); c.width = 4; c.height = 256;
    const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#02040b'); gr.addColorStop(0.5, '#0a1426'); gr.addColorStop(0.58, '#16223a'); gr.addColorStop(1, '#0a0d14');
    g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
    const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const envCache = {};

  // ---------- Post-traitement ----------
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: quality.tier === 'high' ? 4 : 0 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, cam));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.22, 0.55, 0.92);
  composer.addPass(bloom);
  // Une seule passe finale : saturation, vignettage, mise en couleurs (tone mapping « Neutral ») et sRGB
  // (avant : une passe d'étalonnage puis l'OutputPass de Three.js, soit un plein écran de plus par image)
  const grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uVig: { value: 0.32 }, uSat: { value: 1.12 }, uExposure: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    // (fonctions à noms propres : Three.js ajoute déjà les siennes à certains shaders, un doublon ne compile pas)
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uVig, uSat, uExposure; varying vec2 vUv;
      // tone mapping « Khronos PBR Neutral » (le même que THREE.NeutralToneMapping)
      vec3 neutralTM(vec3 color) {
        const float StartCompression = 0.8 - 0.04, Desaturation = 0.15;
        color *= uExposure;
        float x = min(color.r, min(color.g, color.b));
        float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
        color -= offset;
        float peak = max(color.r, max(color.g, color.b));
        if (peak < StartCompression) return color;
        float d = 1. - StartCompression;
        float newPeak = 1. - d * d / (peak + d - StartCompression);
        color *= newPeak / peak;
        float g = 1. - 1. / (Desaturation * (peak - newPeak) + 1.);
        return mix(color, vec3(newPeak), g);
      }
      vec3 toSRGB(vec3 c) { return mix(c * 12.92, pow(c, vec3(0.41666)) * 1.055 - 0.055, step(0.0031308, c)); }
      void main() { vec4 c = texture2D(tDiffuse, vUv); float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
        c.rgb = max(mix(vec3(l), c.rgb, uSat), 0.0);
        vec2 d = vUv - 0.5; c.rgb *= 1.0 - uVig * dot(d, d) * 1.6;
        gl_FragColor = vec4(toSRGB(clamp(neutralTM(c.rgb), 0.0, 1.0)), c.a); }`,
  });
  composer.addPass(grade);
  // sans anticrénelage matériel (MSAA), un FXAA après la mise en couleurs finale
  const fxaa = new ShaderPass(FXAAShader);
  composer.addPass(fxaa);

  function setTier(t) {
    quality.tier = t;
    const S = { high: [4096, 75], medium: [2048, 55], low: [1024, 40] }[t];
    SH = S[0]; SR = S[1];
    sun.shadow.mapSize.set(SH, SH);
    Object.assign(sun.shadow.camera, { left: -SR, right: SR, top: SR, bottom: -SR });
    sun.shadow.camera.updateProjectionMatrix();
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    bloom.enabled = t === 'high';
    fxaa.enabled = rt.samples === 0;
  }
  setTier(quality.tier);
  // baisse automatique : plus de 30 ms par image en moyenne sur 4 s (après le démarrage)
  const perf = { acc: 0, n: 0, wait: 3 };
  function watchPerf(dt) {
    if (perf.wait > 0) { perf.wait -= dt; return; }
    perf.acc += dt; perf.n++;
    if (perf.acc < 4) return;
    const avg = perf.acc / perf.n; perf.acc = 0; perf.n = 0;
    if (avg > 0.03 && quality.tier !== 'low') { setTier(quality.tier === 'high' ? 'medium' : 'low'); perf.wait = 3; }
  }

  // ---------- Voiture ----------
  let veh = null, vehModel = null, visual = null;
  const MODEL_SPECS = {};
  // Performances : 0 à 100 km/h des vraies voitures et vitesse maxi du jeu (≈ 72 % de la vraie, pour un jeu
  // plus calme), tous deux lus dans la fiche de l'atelier ; adhérence et freinage identiques pour toutes,
  // et généreux, pour que la conduite reste facile.
  const TOP_K = 1, BRAKE100 = 20, GRIP = 1.15; // freinage : 100 → 0 km/h en 20 m (fort, arcade)
  const num = t => parseFloat(String(t).replace(/(\d)[\s,](?=\d{3}(?!\d))/g, '$1').replace(',', '.'));
  ctx.MODELS.forEach(m => {
    MODEL_SPECS[m.id] = { mass: num(m.specs[2][0]) + 90, zero100: num(m.specs[1][0]) || 4,
      top: Math.round(((m.specs[3] && num(m.specs[3][0])) || 280) * TOP_K), brake100: BRAKE100, grip: GRIP };
  });
  function buildVehicle() {
    const id = ctx.modelId(), L = ctx.MODEL_LAYOUT[id];
    vehModel = id;
    veh = createArcadeCar(Object.assign({ wheels: { ...L.wheels } }, MODEL_SPECS[id]));
    D.vmax = veh.vmax; // le son règle sa boîte de vitesses sur la vitesse maxi
    // roues affichées : celles du modèle Orage, ou celles du modèle importé
    const imp = ctx.IMPORTED[id];
    visual = [0, 1, 2, 3].map(k => {
      const front = k < 2, right = k % 2 === 1;
      if (imp) {
        const v = imp.wheels.find(q => q.front === front && (q.steer.position.z > 0) === right);
        if (v && v.baseY === undefined) v.baseY = v.steer.position.y;
        return v ? { imp: v, front } : null;
      }
      const i = ctx.wheelSlots.findIndex(s => (s.x > 0) === front && (s.z > 0) === right);
      return { own: ctx.wheels[i], side: ctx.wheelSlots[i].side, front };
    });
  }

  // ---------- Voiture « cuite » pour la route ----------
  // Dans l'atelier chaque pièce est un objet à part ; sur la route, ~160 pièces = ~300 appels de dessin
  // par image avec les ombres. On fusionne donc les pièces par matériau, en gardant à part ce qui bouge.
  let baked = null;
  function bakeCar() {
    unbakeCar();
    const imp = ctx.IMPORTED[vehModel];
    const roots = new Set([car, ...ctx.wheels, ctx.steerSpin]);
    if (imp) { imp.wheels.forEach(w => { roots.add(w.steer); roots.add(w.spin); }); if (imp.steerWheel) roots.add(imp.steerWheel.pivot); }
    car.updateMatrixWorld(true);
    const groups = new Map(), hidden = [], inv = new THREE.Matrix4(), m = new THREE.Matrix4();
    const shown = o => { for (let p = o; p && p !== car; p = p.parent) if (!p.visible) return false; return true; };
    const toFloat = (c, n) => { const a = c.attributes[n]; if (!a || (!a.normalized && a.array.constructor === Float32Array)) return; const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) f[i * a.itemSize + k] = a.getComponent(i, k); c.setAttribute(n, new THREE.BufferAttribute(f, a.itemSize)); };
    car.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || !shown(o) || o.morphTargetInfluences) return;
      let root = o.parent; while (root && !roots.has(root)) root = root.parent;
      if (!root) return;
      const g = o.geometry;
      if (!g.attributes.position) return;
      const key = [root.id, o.material.uuid, o.castShadow, o.receiveShadow, o.renderOrder].join('|');
      let e = groups.get(key); if (!e) groups.set(key, e = { root, mat: o.material, cast: o.castShadow, recv: o.receiveShadow, order: o.renderOrder, geos: [], src: [] });
      const c = new THREE.BufferGeometry();
      c.setAttribute('position', g.attributes.position.clone());
      if (g.attributes.normal) c.setAttribute('normal', g.attributes.normal.clone()); else c.computeVertexNormals();
      c.setAttribute('uv', g.attributes.uv ? g.attributes.uv.clone() : new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      if (g.index) c.setIndex(g.index.clone()); else c.setIndex([...Array(g.attributes.position.count).keys()]);
      ['position', 'normal', 'uv'].forEach(n => toFloat(c, n)); // positions quantifiées (glTF compressé) : en flottants
      inv.copy(root.matrixWorld).invert();
      c.applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld));
      e.geos.push(c); e.src.push(o);
    });
    const added = [];
    for (const e of groups.values()) {
      let geo = null;
      try { geo = e.geos.length === 1 ? e.geos[0] : mergeGeometries(e.geos); } catch (err) { geo = null; }
      if (!geo) continue; // fusion impossible : les pièces d'origine restent affichées
      hidden.push(...e.src);
      const mesh = new THREE.Mesh(geo, e.mat);
      mesh.castShadow = e.cast; mesh.receiveShadow = e.recv; mesh.renderOrder = e.order;
      e.root.add(mesh); added.push(mesh);
    }
    hidden.forEach(o => { o.visible = false; });
    // reflets d'environnement : seulement sur la voiture, le décor a une lumière ambiante (moins coûteuse)
    const mats = new Set();
    car.traverse(o => { if (o.isMesh && o.material && !Array.isArray(o.material) && 'envMap' in o.material) mats.add(o.material); });
    baked = { added, hidden, mats: [...mats].map(m => ({ m, env: m.envMap })) };
    setCarEnv(scene.userData.driveEnv || null);
  }
  function setCarEnv(env) {
    if (!baked) return;
    baked.mats.forEach(({ m }) => { if (m.envMap !== env) { m.envMap = env; m.needsUpdate = true; } });
  }
  function unbakeCar() {
    if (!baked) return;
    baked.added.forEach(o => { o.parent.remove(o); o.geometry.dispose(); });
    baked.hidden.forEach(o => { o.visible = true; });
    baked.mats.forEach(({ m, env }) => { m.envMap = env; m.needsUpdate = true; });
    baked = null;
  }

  // ---------- Traces de pneus ----------
  const SKID_MAX = 1600;
  const skidGeo = new THREE.BufferGeometry();
  const skidPos = new Float32Array(SKID_MAX * 4 * 3), skidA = new Float32Array(SKID_MAX * 4);
  skidGeo.setAttribute('position', new THREE.BufferAttribute(skidPos, 3));
  skidGeo.setAttribute('alpha', new THREE.BufferAttribute(skidA, 1));
  const sIdx = []; for (let i = 0; i < SKID_MAX; i++) { const o = i * 4; sIdx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  skidGeo.setIndex(sIdx);
  const skidMat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uColor: { value: new THREE.Color(0.02, 0.02, 0.02) } }]),
    vertexShader: 'attribute float alpha; varying float vA;\n#include <fog_pars_vertex>\nvoid main() { vA = alpha; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: 'uniform vec3 uColor; varying float vA;\n#include <fog_pars_fragment>\nvoid main() { gl_FragColor = vec4(uColor, vA * 0.75);\n#include <fog_fragment>\n}',
    transparent: true, depthWrite: false, fog: true, polygonOffset: true, polygonOffsetFactor: -4,
  });
  const skidMesh = new THREE.Mesh(skidGeo, skidMat); skidMesh.frustumCulled = false; skidMesh.renderOrder = 2; scene.add(skidMesh);
  let skidHead = 0; const skidPrev = [null, null];
  function addSkid(i, p, strength) {
    const prev = skidPrev[i];
    if (prev && prev.distanceToSquared(p) < 0.04) return;
    if (prev && prev.distanceToSquared(p) < 4) {
      const dx = p.x - prev.x, dz = p.z - prev.z, l = Math.hypot(dx, dz) || 1, hw = 0.13, nx = -dz / l * hw, nz = dx / l * hw;
      const o = skidHead * 12;
      skidPos.set([prev.x + nx, prev.y + 0.03, prev.z + nz, prev.x - nx, prev.y + 0.03, prev.z - nz, p.x + nx, p.y + 0.03, p.z + nz, p.x - nx, p.y + 0.03, p.z - nz], o);
      skidA.fill(Math.min(1, strength), skidHead * 4, skidHead * 4 + 4);
      skidHead = (skidHead + 1) % SKID_MAX;
      skidGeo.attributes.position.needsUpdate = true; skidGeo.attributes.alpha.needsUpdate = true;
    }
    skidPrev[i] = (prev || new THREE.Vector3()).copy(p);
  }
  function clearSkids() { skidA.fill(0); skidGeo.attributes.alpha.needsUpdate = true; skidPrev.fill(null); }

  // ---------- Fumée et poussière ----------
  const puffTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(0.6, 'rgba(255,255,255,.2)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
  })();
  const puffs = Array.from({ length: 70 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0 }));
    s.visible = false; scene.add(s); return { s, life: 0, max: 1, v: new THREE.Vector3() };
  });
  let puffNext = 0;
  function puff(p, vx, vz, color, size) {
    const P = puffs[puffNext]; puffNext = (puffNext + 1) % puffs.length;
    P.s.position.copy(p); P.s.material.color.set(color); P.s.visible = true; P.life = 0; P.max = 1.2 + Math.random() * 0.8; P.size = size;
    P.v.set(vx * 0.25 + (Math.random() - 0.5), 0.6 + Math.random() * 0.6, vz * 0.25 + (Math.random() - 0.5));
  }
  function updatePuffs(dt) {
    for (const P of puffs) {
      if (!P.s.visible) continue;
      P.life += dt; if (P.life > P.max) { P.s.visible = false; continue; }
      const t = P.life / P.max;
      P.s.position.addScaledVector(P.v, dt); P.v.multiplyScalar(1 - dt * 1.2);
      P.s.scale.setScalar(P.size * (0.6 + t * 2.4)); P.s.material.opacity = (1 - t) * 0.5;
    }
  }

  // ---------- Heure et saison ----------
  function applyEnv() {
    const T = TIMES[D.time], S = SEASONS[D.season] || SEASONS.ete, key = D.time + '-' + D.season;
    const el = THREE.MathUtils.degToRad(T.elev), az = THREE.MathUtils.degToRad(T.az);
    sunDir.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)).normalize();
    // ciel
    const skyOn = !T.night;
    [atmo.sky, envSky].forEach(s => {
      s.visible = skyOn;
      const u = s.material.uniforms;
      u.turbidity.value = T.turb; u.rayleigh.value = T.ray; u.mieCoefficient.value = T.mie; u.mieDirectionalG.value = 0.82;
      u.sunPosition.value.copy(sunDir).multiplyScalar(1000);
    });
    atmo.stars.visible = !!T.night;
    scene.background = T.night ? nightBg : null;
    envGround.material.color.copy(lin(S.ground)).multiplyScalar(T.night ? 0.05 : 0.5);
    if (!envCache[key]) {
      envScene.background = T.night ? nightBg : null;
      envCache[key] = pmrem.fromScene(envScene, 0.03).texture;
    }
    // pas d'environnement global (coûteux sur chaque pixel du décor) : seule la voiture le reçoit
    scene.environment = null;
    scene.userData.driveEnv = envCache[key];
    setCarEnv(envCache[key]);
    scene.fog = new THREE.FogExp2(lin(T.fog), T.fogD * (S.snow ? 1.4 : 1));
    sun.color.set(T.sun); sun.intensity = T.sunI;
    // lumière du ciel (remplace l'éclairage d'environnement pour le décor)
    hemi.color.copy(lin(T.skyCol)); hemi.groundColor.copy(lin(S.ground)).multiplyScalar(T.night ? 0.15 : 0.55); baseHemi = T.hemiI;
    baseExp = T.exp;
    // nuages
    const cu = atmo.clouds.material.uniforms;
    cu.uSunDir.value.copy(sunDir); cu.uSun.value.copy(lin(T.cloud[0])); cu.uShade.value.copy(lin(T.cloud[1])); cu.uCover.value = T.cloud[2] + (S.snow ? 0.12 : 0);
    // arbres lointains
    W.trees.setLight(new THREE.Color().copy(sun.color).multiplyScalar(0.2 * sun.intensity).add(new THREE.Color(T.night ? 0.03 : 0.25, T.night ? 0.04 : 0.28, T.night ? 0.07 : 0.32).multiplyScalar(T.amb * 1.6)));
    // saison
    const se = kit.season;
    se.snow.value = S.snow; se.dry.value = S.dry; se.water.value = W.waterLevel;
    se.grassTint.value.setRGB(...S.ground2[0]); se.grassB.value.setRGB(...S.ground2[1]); se.forestTint.value.setRGB(...S.forest);
    se.leafTint.value.setRGB(...S.leaf); se.needleTint.value.setRGB(...S.needle);
    W.RU.uSnowRoad.value = S.snow;
    atmo.weather.set(S.fx);
    // phares, catadioptres
    ctx.setHeadlights(!!T.night || ctx.C.lights);
    W.reflMat.emissiveIntensity = T.night ? 2.5 : 0.2;
    grade.uniforms.uVig.value = T.night ? 0.45 : 0.32;
    bloom.strength = T.night ? 0.45 : 0.18;
    document.querySelectorAll('[data-time]').forEach(b => b.classList.toggle('on', b.dataset.time === D.time));
    const sl = $('d-season'); if (sl) sl.textContent = tr('Saison : ', 'Season: ') + (EN ? S.en : S.fr);
  }

  // ---------- Placement ----------
  function spawnAt(i) {
    const r = W.road;
    i = Math.max(1, Math.min(r.n - 2, i));
    const x = r.x[i] - r.tz[i] * LANE, z = r.z[i] + r.tx[i] * LANE;
    const yaw = Math.atan2(-r.tz[i], r.tx[i]);
    placeArcade(veh, x, r.y[i], z, yaw);
    clearSkids();
    camYaw = yaw; steerIn = 0; D.offT = 0;
  }

  // ---------- Caméra ----------
  let camYaw = 0;
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), look = new THREE.Vector3(), fwd = new THREE.Vector3(), upV = new THREE.Vector3();
  function updateCamera(dt) {
    const lay = ctx.MODEL_LAYOUT[vehModel], cab = lay.cabin, mode = D.camMode;
    const q = car.quaternion;
    fwd.set(1, 0, 0).applyQuaternion(q);
    // cap de la caméra lissé, et en partie aligné sur la trajectoire en glisse (on voit la voiture de travers)
    let target = veh.yaw - veh.slip * 0.55 * (Math.abs(veh.v) > 4 ? 1 : 0);
    let d = target - camYaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    camYaw += d * Math.min(1, dt * 8);
    const L = D.look;
    L.idle = L.drag ? 0 : L.idle + dt;
    L.yaw = Math.atan2(Math.sin(L.yaw), Math.cos(L.yaw));
    if (!L.drag && L.idle > 1.2 && Math.abs(veh.v) > 3) { const r = Math.min(1, dt * 2.5); L.yaw -= L.yaw * r; L.pitch -= L.pitch * r; }
    const p = car.position;
    if (mode <= 2) {
      const [back, up, side, lookF, lookUp] = [[7.4, 2.5, 0, 4, 0.95], [11.5, 3.6, 0, 6, 1.1], [3.4, 0.9, 5.2, 1.2, 0.7]][mode];
      const yaw = camYaw + L.yaw;
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      const pitchK = Math.max(-0.6, Math.min(1.2, L.pitch));
      const dist = Math.hypot(back, side), el = Math.atan2(up, dist) - pitchK * 0.8;
      const bx = -back, bz = side;
      const h = Math.max(0.6, Math.sin(Math.max(0.03, el)) * Math.hypot(dist, up));
      const k = Math.cos(Math.max(0.03, el)) * Math.hypot(dist, up) / dist;
      tmp.set(p.x + (bx * cy + bz * sy) * k, p.y + h, p.z + (-bx * sy + bz * cy) * k);
      look.set(p.x + lookF * cy, p.y + lookUp, p.z - lookF * sy);
      const g = W.heightAt(tmp.x, tmp.z) + 0.5; if (tmp.y < g) tmp.y = g;
      cam.position.copy(tmp);
      cam.up.set(0, 1, 0);
      cam.lookAt(look);
    } else {
      const off = mode === 3 ? lay.hood : [ctx.EYE[0] + cab[0], ctx.EYE[1] + cab[1], ctx.EYE[2] + (cab[2] || 0)];
      const lk = mode === 3 ? [12, 1.0, 0] : [12, 0.85 + cab[1], ctx.DRV_Z + (cab[2] || 0)];
      tmp.set(...off); car.localToWorld(tmp); look.set(...lk); car.localToWorld(look);
      cam.position.copy(tmp);
      upV.set(0, 1, 0).applyQuaternion(q); cam.up.copy(upV).lerp(tmp2.set(0, 1, 0), 0.6).normalize();
      cam.lookAt(look);
      if (L.yaw || L.pitch) { L.yaw = Math.max(-2.4, Math.min(2.4, L.yaw)); L.pitch = Math.max(-0.7, Math.min(0.9, L.pitch)); cam.rotateY(L.yaw); cam.rotateX(L.pitch); }
    }
    const near = mode === 4 ? 0.05 : 0.12, fov = mode === 4 ? 64 : 58;
    if (cam.near !== near || cam.fov !== fov) { cam.near = near; cam.fov = fov; cam.updateProjectionMatrix(); }
    // ombre portée : la zone d'ombre suit la voiture, calée sur la grille de texels (pas de scintillement)
    const texel = (SR * 2) / SH;
    const c0 = tmp2.copy(p).addScaledVector(fwd, SR * 0.35);
    const lq = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(sunDir, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)));
    const ls = c0.clone().applyQuaternion(lq.clone().invert());
    ls.x = Math.round(ls.x / texel) * texel; ls.y = Math.round(ls.y / texel) * texel;
    ls.applyQuaternion(lq);
    sun.target.position.copy(ls); sun.position.copy(ls).addScaledVector(sunDir, 800);
    sun.target.updateMatrixWorld();
  }

  // ---------- Pilote automatique : suit la voie de droite et garde ses distances ----------
  function autopilot(input) {
    const r = W.road, R = r.n, n = r.near(veh.x, veh.z, 40);
    if (!n) return;
    const v = Math.max(0, veh.v);
    const at = q => Math.min(R - 1, q);
    const ahead = Math.round((8 + v * 0.7) / r.ds), j = at(n.i + ahead);
    const tx = r.x[j] - r.tz[j] * LANE, tz = r.z[j] + r.tx[j] * LANE;
    const want = Math.atan2(-(tz - veh.z), tx - veh.x);
    let diff = want - veh.yaw; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    input.steer = Math.max(-1, Math.min(1, diff * 3));
    let curv = 0;
    for (let k = 0; k < Math.round((30 + v * 2.2) / r.ds); k++) curv = Math.max(curv, Math.abs(r.curv[at(n.i + k)]));
    let vMax = Math.max(9, Math.min(40, Math.sqrt(7 * SEASONS[D.season].grip / Math.max(curv, 1e-4))));
    for (const c of traffic.cars) {
      if (c.dir < 0) continue;
      const gap = c.s - n.s - 5, safe = 12 + v * 0.9;
      if (gap > -3 && gap < safe + 40) vMax = Math.min(vMax, gap < safe ? c.v * Math.max(0, gap) / safe : c.v + (gap - safe) * 0.3);
    }
    if (v < vMax - 1) input.throttle = 0.8;
    else if (v > vMax + 2) input.brake = 1;
  }

  // ---------- Circulation, distance, fin de partie ----------
  const OFF_MAX = 3, CRASH = 6; // s hors de la route ; choc franc : vitesse d'impact > 6 m/s (~22 km/h)
  const RECORD_KEY = 'atelier-orage-record';
  const fmtDist = d => d < 1000 ? Math.round(d) + ' m' : (d / 1000).toLocaleString(EN ? 'en-US' : 'fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' km';
  function trafficTemplate() {
    // une Orage GT-1 fusionnée par matériau (une dizaine d'appels de dessin par voiture)
    const g = new THREE.Group(), byMat = new Map(), inv = new THREE.Matrix4().copy(car.matrixWorld).invert(), m = new THREE.Matrix4();
    // feux arrière et vitres propres à la circulation (ceux du joueur changent : freinage, vue intérieure)
    const tail = ctx.M.tail.clone(), glass = ctx.M.glass.clone(), add = (geo, mat, mtx) => {
      const mm = mat === ctx.M.tail ? tail : mat === ctx.M.glass ? glass : mat;
      const c = new THREE.BufferGeometry();
      c.setAttribute('position', geo.attributes.position.clone()); c.setAttribute('normal', geo.attributes.normal ? geo.attributes.normal.clone() : geo.attributes.position.clone());
      c.setAttribute('uv', geo.attributes.uv ? geo.attributes.uv.clone() : new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
      c.setIndex(geo.index ? geo.index.clone() : [...Array(geo.attributes.position.count).keys()]);
      c.applyMatrix4(mtx);
      let l = byMat.get(mm); if (!l) byMat.set(mm, l = []); l.push(c);
    };
    car.updateMatrixWorld(true);
    const shownIn = (o, root) => { for (let p = o; p && p !== root; p = p.parent) if (!p.visible) return false; return true; };
    ctx.gtGroup.traverse(o => { if (o.isMesh && !Array.isArray(o.material) && shownIn(o, ctx.gtGroup)) add(o.geometry, o.material, m.multiplyMatrices(inv, o.matrixWorld)); });
    const w0 = ctx.wheels[0], wl = ctx.MODEL_LAYOUT.gt.wheels, winv = new THREE.Matrix4().copy(w0.matrixWorld).invert();
    ctx.wheelSlots.forEach(sl => {
      const slot = new THREE.Matrix4().compose(new THREE.Vector3(sl.x > 0 ? wl.fx : wl.rx, wl.y, sl.side * wl.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), sl.side < 0 ? Math.PI : 0), new THREE.Vector3(wl.s, wl.s, wl.s));
      w0.traverse(o => { if (o.isMesh && !Array.isArray(o.material)) add(o.geometry, o.material, new THREE.Matrix4().multiplyMatrices(slot, m.multiplyMatrices(winv, o.matrixWorld))); });
    });
    byMat.forEach((geos, mat) => {
      let geo; try { geo = mergeGeometries(geos); } catch (e) { geo = null; }
      if (!geo) return;
      const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh);
    });
    const paint = ctx.M.paint.clone(); paint.clippingPlanes = null;
    g.traverse(o => { if (o.material === ctx.M.paint) o.material = paint; });
    g.userData.paint = paint;
    return g;
  }
  let traffic = null;
  function gameOver(reason) {
    if (D.over) return;
    D.over = reason;
    D.keys = {}; D.touch = {}; document.querySelectorAll('[data-touch]').forEach(b => b.classList.remove('on'));
    let best = 0;
    try { best = +localStorage.getItem(RECORD_KEY) || 0; } catch (e) {}
    const record = D.dist > best && D.dist > 50;
    if (D.dist > best) { best = D.dist; try { localStorage.setItem(RECORD_KEY, String(Math.round(best))); } catch (e) {} }
    $('d-over-title').textContent = reason === 'crash' ? tr('Accident !', 'Crash!') : tr('Sortie de route', 'Off the road');
    $('d-over-msg').innerHTML = (reason === 'crash' ? tr('Un choc trop violent.', 'Too hard a hit.')
      : tr(`Plus de ${OFF_MAX} secondes hors de la route.`, `More than ${OFF_MAX} seconds off the road.`))
      + (record ? ' <strong>' + tr('Nouveau record !', 'New record!') + '</strong>' : '');
    $('d-over-dist').textContent = fmtDist(D.dist);
    $('d-over-best').textContent = fmtDist(best);
    $('d-over').classList.toggle('crash', reason === 'crash');
    $('d-over').hidden = false;
    document.body.classList.add('game-over-on');
    if (D.audio) D.audio.ac.suspend();
    $('d-retry').focus({ preventScroll: true });
  }
  function hideGameOver() {
    D.over = null; D.offT = 0;
    $('d-over').hidden = true;
    document.body.classList.remove('game-over-on');
  }
  function retry() {
    hideGameOver();
    traffic.clear();
    const n = W.road.near(veh.x, veh.z, 400);
    spawnAt(n ? n.i : W.startI);
    D.dist = 0;
    if (D.audio) D.audio.ac.resume();
  }

  // ---------- Direction progressive ----------
  // Comme un volant : la voiture répond tout de suite (≈ 60 % du braquage en 0,12 s), puis plus on garde
  // la touche, plus elle tourne (braquage complet vers 0,8 s). Relâché, le volant revient vite au centre.
  let steerIn = 0;
  const STEER_QUICK = 0.6, STEER_QUICK_T = 0.12, STEER_FULL_T = 0.8, STEER_BACK = 8;
  function steerFrom(dir, dt) {
    if (dir) {
      if (steerIn && Math.sign(steerIn) !== dir) steerIn += dir * Math.min(Math.abs(steerIn), dt * STEER_BACK * 1.5);
      else {
        const a = Math.abs(steerIn);
        // rapide jusqu'à 60 %, puis montée lente jusqu'au maximum
        const rate = a < STEER_QUICK ? STEER_QUICK / STEER_QUICK_T : (1 - STEER_QUICK) / (STEER_FULL_T - STEER_QUICK_T);
        steerIn = dir * Math.min(1, a + rate * dt);
      }
    } else steerIn -= Math.sign(steerIn) * Math.min(Math.abs(steerIn), dt * STEER_BACK);
    return steerIn;
  }

  // ---------- Boucle ----------
  let acc = 0, impactCool = 0, hudT = 0, crashT = 0;
  const wp = new THREE.Vector3(), steerQ = new THREE.Quaternion(), AXIS_Z = new THREE.Vector3(0, 0, 1);
  function update(dt) {
    if (D.over) { W.update(cam, 0, car.position); atmo.update(cam, dt); grade.uniforms.uExposure.value = renderer.toneMappingExposure; composer.render(dt); return; }
    const k = D.keys, Tch = D.touch;
    const dir = ((k.KeyA || k.ArrowLeft || Tch.left) ? 1 : 0) - ((k.KeyD || k.ArrowRight || Tch.right) ? 1 : 0);
    const input = {
      throttle: (k.KeyW || k.ArrowUp || Tch.gas) ? 1 : 0,
      brake: (k.KeyS || k.ArrowDown || Tch.brake) ? 1 : 0,
      steer: steerFrom(dir, dt),
      handbrake: !!(k.Space || Tch.hb),
    };
    if (D.auto && !input.handbrake && !dir) { autopilot(input); steerIn = input.steer; }
    if (veh.crash) { input.throttle = input.brake = 0; input.steer = steerIn = 0; }
    const env = { grip: SEASONS[D.season].grip };
    // accident : tout passe au ralenti (×0,35) le temps de la séquence
    acc += veh.crash ? dt * 0.35 : dt;
    let steps = 0, impact = 0, moved = 0;
    while (acc >= DT && steps < 6) {
      traffic.step(DT, W.carS, W.difficulty());
      impact = Math.max(impact, stepArcade(veh, input, W, env, DT, traffic));
      moved += veh.moved || 0;
      acc -= DT; steps++;
    }
    if (steps === 6) acc = 0;
    traffic.sync();
    impactCool -= dt;
    if (impact > 2.5 && impactCool <= 0) { ctx.playImpact(); impactCool = 0.6; }
    D.dist += moved;
    if (!veh.crash) D.offT = !veh.onRoad ? D.offT + dt : Math.max(0, D.offT - dt * 2);

    // voiture affichée
    car.position.set(veh.x, veh.y, veh.z);
    car.rotation.order = 'YXZ';
    car.rotation.set(veh.gRoll + veh.roll, veh.yaw, veh.gPitch + veh.pitch);
    car.updateMatrixWorld();
    const lay = ctx.MODEL_LAYOUT[vehModel].wheels, steerA = veh.steer * 0.5 / (1 + Math.abs(veh.v) * 0.03);
    visual.forEach(vw => {
      if (!vw) return;
      const st = vw.front ? steerA : 0;
      if (vw.imp) { vw.imp.spin.rotation.z = -veh.wheelSpin; vw.imp.steer.rotation.y = st; }
      else { const o = vw.own; o.rotation.set(0, (vw.side < 0 ? Math.PI : 0) + st, (vw.side > 0 ? -1 : 1) * veh.wheelSpin); }
    });
    // volant de l'habitacle : démultiplication ~13 (braquage complet ≈ un tour)
    const imp = ctx.IMPORTED[vehModel];
    if (imp && imp.steerWheel) imp.steerWheel.pivot.quaternion.copy(imp.steerWheel.base).multiply(steerQ.setFromAxisAngle(AXIS_Z, steerA * 13));
    ctx.steerSpin.rotation.x = -steerA * 13;

    // traces de pneus (roues arrière en glisse ou au frein à main), fumée, poussière hors route
    const sl = Math.abs(veh.slip) * Math.min(1, Math.abs(veh.v) / 10), hb = input.handbrake && Math.abs(veh.v) > 4;
    const strength = Math.max(sl > 0.12 ? (sl - 0.08) * 3 : 0, hb ? 0.9 : 0, input.throttle && veh.v < 8 && veh.v > 0.5 ? 0.6 : 0);
    const cx = Math.cos(veh.yaw), cz = -Math.sin(veh.yaw);
    const vx = Math.cos(veh.yaw - veh.slip) * veh.v, vz = -Math.sin(veh.yaw - veh.slip) * veh.v;
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1;
      wp.set(veh.x + cx * lay.rx - cz * side * lay.z, veh.y, veh.z + cz * lay.rx + cx * side * lay.z);
      if (strength > 0.15 && veh.onRoad && !veh.air) { addSkid(i, wp, strength); if (Math.random() < strength * 0.5) puff(wp.clone().setY(wp.y + 0.3), vx, vz, 0xdddddd, 1.2); }
      else skidPrev[i] = null;
      if (!veh.onRoad && Math.abs(veh.v) > 5 && Math.random() < 0.25) puff(wp.clone().setY(wp.y + 0.2), vx, vz, SEASONS[D.season].snow ? 0xf0f4f8 : 0x9a8466, 1.0);
    }
    updatePuffs(dt);

    // fin de partie : un choc franc lance la séquence d'accident, l'écran de fin vient 1,7 s plus tard
    if (veh.crash) { crashT += dt; if (crashT > 1.7) gameOver('crash'); }
    else if (impact > CRASH) {
      startCrash(veh, impact); crashT = 0; ctx.playImpact(); impactCool = 1;
      for (let n = 0; n < 16; n++) puff(new THREE.Vector3(veh.x + (Math.random() - 0.5) * 3, veh.y + 0.4 + Math.random(), veh.z + (Math.random() - 0.5) * 3), (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, 0x8a8a8a, 1.6);
    }
    else if (D.offT > OFF_MAX) gameOver('offroad');

    // interface
    D.v = veh.v; D.slip = veh.slip; D.offroad = !veh.onRoad;
    hudT -= dt;
    if (hudT <= 0) {
      hudT = 0.05;
      $('d-speed').textContent = Math.round(Math.abs(veh.v) * 3.6);
      ctx.drawCluster(Math.abs(veh.v) * 3.6);
      let best = 0; try { best = +localStorage.getItem(RECORD_KEY) || 0; } catch (e) {}
      $('d-dist').textContent = fmtDist(D.dist) + tr(' parcourus', ' driven') + (best ? ' · ' + tr('record ', 'best ') + fmtDist(best) : '');
      const badge = $('d-terrain');
      if (D.offT > 0.05) {
        badge.hidden = false; badge.classList.toggle('warn', D.offT > OFF_MAX / 2);
        badge.textContent = tr(`Hors route · revenez sur la route (${Math.max(0, Math.ceil(OFF_MAX - D.offT))} s)`, `Off road · get back on the road (${Math.max(0, Math.ceil(OFF_MAX - D.offT))} s)`);
      } else badge.hidden = true;
      const hw = $('d-wheel'); if (hw) hw.style.transform = `rotate(${(-steerA * 13 * 180 / Math.PI).toFixed(1)}deg)`;
    }
    ctx.setBrakeLights(input.brake > 0 && veh.v > 0.5 || input.handbrake);
    ctx.updateAudio(input.throttle, !veh.onRoad);

    // pendant l'accident : caméra extérieure (on voit la voiture partir en tête-à-queue) qui tremble
    const userCam = D.camMode;
    if (veh.crash && D.camMode >= 3) D.camMode = 0;
    updateCamera(dt);
    D.camMode = userCam;
    if (veh.crash) {
      const a = 0.4 * Math.exp(-crashT * 2.5);
      cam.position.x += (Math.random() - 0.5) * a; cam.position.y += (Math.random() - 0.5) * a; cam.position.z += (Math.random() - 0.5) * a;
    }
    cabinView(D.camMode === 4 && !veh.crash, dt);
    W.update(cam, dt, car.position);
    atmo.update(cam, dt);
    ctx.updateCabinClip();
    const pr = renderer.getPixelRatio();
    if (pr !== lastPR) { lastPR = pr; composer.setPixelRatio(pr); const sz = renderer.getSize(new THREE.Vector2()); fxaa.material.uniforms.resolution.value.set(1 / (sz.x * pr), 1 / (sz.y * pr)); }
    watchPerf(dt);
    grade.uniforms.uExposure.value = renderer.toneMappingExposure;
    composer.render(dt);
  }
  let lastPR = 0;

  // ---------- Vue intérieure ----------
  // Vu de dedans, un vitrage teinté assombrit peu ; rendu tel quel (plaque sombre à 70-95 % d'opacité),
  // il noircissait toute la route. En vue intérieure les vitres deviennent presque claires, et l'exposition
  // remonte doucement (les yeux s'habituent à la pénombre de l'habitacle).
  // La lumière du ciel (hémisphérique) est renforcée en même temps : l'habitacle, à l'ombre du toit, n'est
  // éclairé que par elle, et les intérieurs en cuir sombre devenaient presque noirs. Coût nul : cette
  // lumière est déjà calculée par tous les matériaux.
  let baseExp = 1, exp = 1, baseHemi = 1, hemiK = 1, inside = false, glassSave = [];
  // lumière douce d'habitacle, près de la tête du conducteur (comme la lumière qui entre par les vitres)
  const cabinLight = new THREE.PointLight(0xfff2e2, 0, 3.2, 1.6);
  let cabinI = 0;
  function cabinView(on, dt) {
    if (on !== inside) {
      inside = on;
      if (on) {
        const mats = new Set();
        car.traverse(o => { if (o.isMesh && o.visible && o.material && !Array.isArray(o.material) && (o.material.transparent || o.material.transmission > 0)) mats.add(o.material); });
        glassSave = [...mats].map(m => ({ m, opacity: m.opacity, metalness: m.metalness, transmission: m.transmission, transparent: m.transparent }));
        glassSave.forEach(({ m }) => {
          if (m.transmission > 0) { m.transmission = 0; m.needsUpdate = true; }
          m.transparent = true; m.opacity = Math.min(m.opacity, 0.12); if ('metalness' in m) m.metalness = 0;
        });
      } else restoreGlass();
    }
    const k = dt ? Math.min(1, dt * 2.5) : 1;
    exp += (baseExp * (on ? 1.3 : 1) - exp) * k;
    hemiK += ((on ? 2.6 : 1) - hemiK) * k;
    renderer.toneMappingExposure = exp;
    hemi.intensity = baseHemi * hemiK;
    const night = TIMES[D.time].night;
    cabinI += ((on ? (night ? 1.0 : 4.0) : 0) - cabinI) * k;
    cabinLight.intensity = cabinI;
  }
  function restoreGlass() {
    glassSave.forEach(({ m, opacity, metalness, transmission, transparent }) => {
      m.opacity = opacity; if (metalness !== undefined) m.metalness = metalness; m.transparent = transparent;
      if (transmission > 0) { m.transmission = transmission; m.needsUpdate = true; }
    });
    glassSave = []; inside = false;
  }

  function resize(w, h) {
    cam.aspect = w / Math.max(1, h); cam.updateProjectionMatrix();
    composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h);
    bloom.resolution.set(w / 2, h / 2);
    const pr = renderer.getPixelRatio();
    fxaa.material.uniforms.resolution.value.set(1 / (w * pr), 1 / (h * pr));
  }

  return {
    scene, cam, renderer, composer, quality, setTier, spawnAt,
    get world() { return W; },
    get veh() { return veh; },
    async enter() {
      buildVehicle();
      scene.add(car);
      renderer.toneMapping = THREE.NeutralToneMapping;
      hideGameOver();
      if (!traffic) traffic = createTraffic({ scene, road: W.road, template: trafficTemplate(), paints: ctx.PAINTS.map(p => p.hex) });
      traffic.clear();
      W.reset();
      W.update(cam, 0, new THREE.Vector3(W.road.x[W.startI], 0, W.road.z[W.startI]), true); // terrain du départ, d'un coup
      spawnAt(W.startI);
      D.dist = 0;
      bakeCar();
      // lumière d'habitacle : à hauteur des yeux, un peu au-dessus et en avant
      const lay = ctx.MODEL_LAYOUT[vehModel], cab = lay.cabin;
      cabinLight.position.set(ctx.EYE[0] + cab[0] + 0.45, ctx.EYE[1] + cab[1] + 0.15, ctx.EYE[2] + (cab[2] || 0) + 0.3);
      car.add(cabinLight);
      applyEnv();
    },
    retry,
    exit() {
      restoreGlass();
      car.remove(cabinLight); cabinLight.intensity = cabinI = 0;
      hideGameOver();
      if (traffic) traffic.clear();
      unbakeCar();
      scene.remove(car);
      car.rotation.order = 'XYZ';
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      clearSkids();
      puffs.forEach(P => { P.s.visible = false; });
    },
    applyEnv, update, resize, seasons: SEASON_ORDER, SEASONS,
  };
}

function detectTier(renderer) {
  if (matchMedia('(pointer: coarse)').matches) return 'low';
  let gpu = '';
  try { const gl = renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); gpu = e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; } catch (err) {}
  if (/SwiftShader|llvmpipe|Software|Mali|Adreno|PowerVR/i.test(gpu)) return 'low';
  if (/Intel|UHD|Iris|HD Graphics|Radeon\(TM\) Graphics|Vega \d+ Graphics/i.test(gpu) || (navigator.hardwareConcurrency || 8) <= 4) return 'medium';
  return 'high';
}
