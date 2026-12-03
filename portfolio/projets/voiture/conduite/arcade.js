// =====================================================================================================
// Conduite arcade : la voiture colle à la route et va là où on la dirige.
// Pas de simulation de pneus : une accélération qui faiblit vers la vitesse maxi, un freinage franc, un
// rayon de virage qui s'élargit avec la vitesse, et un dérapage contrôlé au frein à main. La caisse
// suit le relief (quatre points de contact), décolle sur les bosses, penche dans les virages et plonge
// au freinage, pour le ressenti. Collisions simples avec les arbres, les glissières et la circulation.
// =====================================================================================================
import { ROAD_HALF, SHOULDER } from './carte.js?v=17';

const G = 9.81;
const CAR_HALF_L = 2.25, CAR_HALF_W = 0.95;

// spec : { top (km/h), zero100 (s), brake100 (m, freinage de 100 à 0 km/h), grip (g en virage), mass (kg), wheels }
// Chaque voiture a ses vraies performances : vitesse maxi, et accélération tirée de son 0 à 100 km/h
// (la force motrice baisse avec la vitesse et s'annule à la vitesse maxi).
export function createArcadeCar(spec) {
  // (valeurs de secours si elles manquent, par exemple avec un ancien fichier encore en cache)
  if (!(spec.top > 0)) spec.top = 300;
  if (!(spec.zero100 > 0)) spec.zero100 = 4;
  if (!(spec.brake100 > 0)) spec.brake100 = 35;
  if (!(spec.grip > 0)) spec.grip = 1;
  const vmax = spec.top / 3.6;
  // accélération au départ telle que 0 → 100 km/h prenne zero100 secondes avec a(v) = a0·(1 − (v/vmax)²)
  const v1 = 100 / 3.6, accel = vmax / (2 * spec.zero100) * Math.log((vmax + v1) / (vmax - v1));
  // décélération au freinage tirée de la distance réelle de 100 à 0 km/h
  const brake = (v1 * v1) / (2 * spec.brake100);
  return {
    spec, vmax, accel, brake,
    x: 0, z: 0, y: 0, vy: 0, yaw: 0, v: 0, slip: 0, steer: 0, yawRate: 0,
    roll: 0, pitch: 0, gPitch: 0, gRoll: 0, air: false, onRoad: true, roadD: 0,
    wheelSpin: 0, wheelY: [0, 0, 0, 0], a: 0,
  };
}

export function placeArcade(st, x, y, z, yaw) {
  Object.assign(st, { x, y, z, yaw, v: 0, vy: 0, slip: 0, steer: 0, yawRate: 0, roll: 0, pitch: 0, air: false, crash: null });
}

// Accident : la voiture rebondit (à l'opposé du choc), part en tête-à-queue avec un petit saut et tangue,
// puis glisse jusqu'à l'arrêt. impact : vitesse du choc (m/s).
export function startCrash(st, impact) {
  const spin = (Math.random() < 0.5 ? -1 : 1) * (2.5 + Math.min(4, impact * 0.12));
  const back = Math.min(9, 2 + impact * 0.3);
  st.crash = { t: 0, dir: st.yaw - st.slip + Math.PI + (Math.random() - 0.5) * 0.8, speed: back, rollAmp: Math.min(0.35, 0.08 + impact * 0.01) };
  st.yawRate = spin;
  st.v = 0; st.slip = 0;
  st.vy = Math.min(6, 1.8 + impact * 0.12); st.air = true;
}
function stepCrash(st, world, dt) {
  const c = st.crash;
  c.t += dt;
  st.yawRate *= Math.max(0, 1 - dt * 1.4);
  st.yaw += st.yawRate * dt;
  c.speed = Math.max(0, c.speed - 6 * dt);
  st.x += Math.cos(c.dir) * c.speed * dt;
  st.z -= Math.sin(c.dir) * c.speed * dt;
  const yg = groundAt(world, st.x, st.z, tmpG);
  if (st.air) {
    st.vy -= G * 1.35 * dt; st.y += st.vy * dt;
    if (st.y <= yg) { st.y = yg; st.vy = Math.abs(st.vy) > 3 ? -st.vy * 0.3 : 0; st.air = st.vy > 0; }
  } else st.y = yg;
  // la caisse tangue et roule, de moins en moins
  const k = Math.exp(-c.t * 2.2);
  st.roll = Math.sin(c.t * 11) * c.rollAmp * k;
  st.pitch = Math.sin(c.t * 8 + 1) * c.rollAmp * 0.6 * k;
  st.wheelSpin += c.speed * dt / st.spec.wheels.y;
  st.moved = 0;
  return 0;
}

// hauteur du sol : la chaussée si l'on est dessus (ou sur l'accotement), sinon le terrain
function groundAt(world, x, z, out) {
  const n = world.road.near(x, z, 14);
  const t = world.heightAt(x, z);
  if (n && n.d < ROAD_HALF + SHOULDER + 0.3) { out.d = n.d; return Math.max(t, n.y - (n.d > ROAD_HALF ? 0.06 : 0)); }
  out.d = n ? n.d : 99;
  return t;
}

const tmpG = { d: 0 }, treeList = [], railList = [];

// Un pas. input : { throttle, brake, steer (−1 droite … 1 gauche), handbrake } ; env : { grip }
// Renvoie la gravité d'un choc éventuel (vitesse d'impact en m/s, 0 sinon).
export function stepArcade(st, input, world, env, dt, traffic) {
  if (st.crash) return stepCrash(st, world, dt);
  const grip = env.grip;
  const fx = Math.cos(st.yaw), fz = -Math.sin(st.yaw);

  // ---------- sol sous la voiture (avant, arrière, gauche, droite) ----------
  const wl = st.spec.wheels, L = wl.fx - wl.rx, Wd = wl.z * 2;
  const rx = -fz, rz = fx; // droite
  const hF = groundAt(world, st.x + fx * wl.fx, st.z + fz * wl.fx, tmpG);
  const hB = groundAt(world, st.x + fx * wl.rx, st.z + fz * wl.rx, tmpG);
  const hR = groundAt(world, st.x + rx * wl.z, st.z + rz * wl.z, tmpG);
  const hL = groundAt(world, st.x - rx * wl.z, st.z - rz * wl.z, tmpG);
  const hC = groundAt(world, st.x, st.z, tmpG);
  st.roadD = tmpG.d;
  st.onRoad = tmpG.d < ROAD_HALF + SHOULDER + 0.3;
  const yg = Math.max(hC, (hF + hB) / 2);

  // ---------- longitudinal ----------
  const v = st.v, av = Math.abs(v);
  let a = 0;
  if (input.throttle) {
    if (v < -0.5) a += 16;                                                    // freine la marche arrière
    // (la résistance de l'air est comprise dans la courbe : on atteint vraiment la vitesse maxi)
    else a += st.accel * Math.max(0, 1 - (v / st.vmax) ** 2) * (st.onRoad ? 1 : 0.65) * (0.6 + 0.4 * grip) + (0.35 + 0.0032 * v * v);
  }
  if (input.brake) {
    if (v > 0.5) a -= st.brake * (0.55 + 0.45 * grip);
    else if (v > -9) a -= 6;                                                  // marche arrière
  }
  const braking = input.brake && v > 0.5;
  if (!braking) a -= Math.sign(v) * (0.35 + 0.0032 * v * v + (input.throttle ? 0 : 0.9)); // air, roulement, frein moteur (compris dans le freinage)
  if (!st.onRoad) a -= Math.sign(v) * (1.6 + 0.07 * av);                     // l'herbe freine
  if (input.handbrake) a -= Math.sign(v) * 4;
  if (st.air) a *= 0.1;
  st.v += a * dt;
  if (!input.throttle && !input.brake && Math.abs(st.v) < 0.4) st.v = 0;
  if (Math.sign(st.v) !== Math.sign(v) && v !== 0 && !input.brake && !input.throttle) st.v = 0;
  st.a = a;

  // ---------- virage : rayon qui s'élargit avec la vitesse ----------
  // rayon qui s'élargit avec la vitesse, selon l'adhérence réelle de la voiture (g en virage),
  // un peu au-delà du réel pour rester une conduite arcade
  const R = 5 + st.v * st.v / (st.spec.grip * G * 2.5); // rayon mini 5 m (braquage complet)
  st.steer = input.steer;
  let yawRate = st.air ? st.yawRate * 0.98 : input.steer * st.v / R;
  const hb = input.handbrake && av > 5;
  if (hb) yawRate *= 1.7;
  if (!st.onRoad) yawRate *= 0.85;
  // un peu d'inertie : la voiture ne pivote pas instantanément
  st.yawRate += (yawRate - st.yawRate) * Math.min(1, dt * 30);
  st.yaw += st.yawRate * dt;

  // ---------- dérapage : la trajectoire (yaw − slip) rattrape la caisse selon l'adhérence ----------
  if (av > 3 && !st.air) {
    st.slip += st.yawRate * dt * (hb ? 0.9 : 0.12);
    const drifting = Math.abs(st.slip) > 0.2;
    const recover = (hb ? 0.6 : drifting ? (input.throttle ? 1.4 : 2.6) : 7) * (0.5 + 0.5 * grip);
    st.slip -= st.slip * Math.min(1, recover * dt);
    if (Math.abs(st.slip) > 0.15) st.v -= Math.sign(st.v) * Math.abs(Math.sin(st.slip)) * 3 * dt; // la glisse freine
  } else st.slip *= Math.max(0, 1 - dt * 5);
  st.slip = Math.max(-0.9, Math.min(0.9, st.slip));
  const head = st.yaw - st.slip;
  const px = st.x, pz = st.z;
  st.x += Math.cos(head) * st.v * dt;
  st.z -= Math.sin(head) * st.v * dt;

  // ---------- vertical : suit le sol, décolle si le sol descend plus vite que la gravité ----------
  if (st.air) {
    st.vy -= G * 1.35 * dt; st.y += st.vy * dt;
    if (st.y <= yg) { st.y = yg; st.air = false; st.land = Math.max(0, -st.vy); st.vy = 0; }
  } else {
    const vyG = (yg - st.y) / dt;
    if (vyG < st.vy - G * dt * 2 && av > 14 && yg < st.y - 0.05) { st.air = true; st.vy -= G * dt; st.y += st.vy * dt; }
    else { st.vy = Math.max(-30, Math.min(30, vyG)); st.y = yg; }
  }
  // assiette : inclinaison du sol + roulis dans les virages + plongée au freinage
  const gP = Math.atan2(hF - hB, L), gR = Math.atan2(hL - hR, Wd);
  st.gPitch += (gP - st.gPitch) * Math.min(1, dt * 12); st.gRoll += (gR - st.gRoll) * Math.min(1, dt * 12);
  const latG = st.yawRate * st.v;
  st.roll += (Math.max(-0.07, Math.min(0.07, latG * 0.006)) - st.roll) * Math.min(1, dt * 6);
  st.pitch += (Math.max(-0.045, Math.min(0.045, -a * 0.004)) - st.pitch) * Math.min(1, dt * 6);
  st.wheelSpin += st.v * dt / wl.y;

  // ---------- collisions ----------
  let impact = 0;
  const cx = Math.cos(st.yaw), cz = -Math.sin(st.yaw);
  const vx = Math.cos(head) * st.v, vz = -Math.sin(head) * st.v;
  // la voiture = trois cercles le long de la caisse
  const circles = [-1.45, 0, 1.45].map(o => [st.x + cx * o, st.z + cz * o]);
  // arbres
  for (const t of world.treesNear(st.x, st.z, 4, treeList)) {
    const r = 0.35 * t.s + 0.95;
    for (const [ox, oz] of circles) {
      const dx = ox - t.x, dz = oz - t.z, d = Math.hypot(dx, dz);
      if (d >= r || d < 1e-4) continue;
      const nx = dx / d, nz = dz / d, vn = -(vx * nx + vz * nz);
      if (vn > 0) impact = Math.max(impact, vn);
      st.x += nx * (r - d); st.z += nz * (r - d);
      st.v *= 0.3;
    }
  }
  // glissières : on glisse le long, sauf choc franc
  for (const [x0, z0, x1, z1] of world.railsNear(st.x, st.z, 3, railList)) {
    const ex = x1 - x0, ez = z1 - z0, l2 = ex * ex + ez * ez || 1;
    for (const [ox, oz] of circles) {
      const t = Math.max(0, Math.min(1, ((ox - x0) * ex + (oz - z0) * ez) / l2));
      const qx = x0 + ex * t, qz = z0 + ez * t, dx = ox - qx, dz = oz - qz, d = Math.hypot(dx, dz);
      if (d >= 0.95 || d < 1e-4) continue;
      const nx = dx / d, nz = dz / d, vn = -(vx * nx + vz * nz);
      if (vn > 0) impact = Math.max(impact, vn);
      st.x += nx * (0.95 - d); st.z += nz * (0.95 - d);
      // la caisse s'aligne sur la glissière, en perdant de la vitesse
      const tl = Math.sqrt(l2), tx = ex / tl, tz = ez / tl, along = cx * tx + cz * tz;
      const want = Math.atan2(-(tz * Math.sign(along || 1)), tx * Math.sign(along || 1));
      let dy = want - st.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      st.yaw += dy * Math.min(1, dt * 6); st.v *= 1 - Math.min(0.5, dt * 2.5);
    }
  }
  // circulation : boîtes orientées (axes séparateurs)
  if (traffic) for (const c of traffic.cars) {
    const dx = c.x - st.x, dz = c.z - st.z;
    if (dx * dx + dz * dz > 49) continue;
    const ox = Math.cos(c.yaw), oz = -Math.sin(c.yaw);
    const axes = [[cx, cz], [-cz, cx], [ox, oz], [-oz, ox]];
    let minO = 1e9, nAx = null;
    for (const [axx, axz] of axes) {
      const proj = (hx, hz, ux, uz) => Math.abs(hx * (ux * axx + uz * axz)) + Math.abs(hz * (-uz * axx + ux * axz));
      const ra = proj(CAR_HALF_L, CAR_HALF_W, cx, cz), rb = proj(2.3, 0.95, ox, oz);
      const dist = Math.abs(dx * axx + dz * axz), o = ra + rb - dist;
      if (o <= 0) { nAx = null; minO = -1; break; }
      if (o < minO) { minO = o; nAx = [axx, axz]; }
    }
    if (!nAx || minO <= 0) continue;
    let [nx, nz] = nAx; if (nx * dx + nz * dz > 0) { nx = -nx; nz = -nz; }
    const cvx = ox * c.v, cvz = oz * c.v; // chaque voiture roule dans le sens de sa caisse
    const rel = -((vx - cvx) * nx + (vz - cvz) * nz);
    impact = Math.max(impact, Math.abs(rel), Math.hypot(vx - cvx, vz - cvz) * 0.8);
    st.x += nx * minO; st.z += nz * minO;
    st.v *= 0.5;
  }
  st.moved = Math.hypot(st.x - px, st.z - pz);
  return impact;
}
