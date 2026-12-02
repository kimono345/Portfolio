// =====================================================================================================
// Circulation de la route infinie : des voitures dans les deux sens, sur leur voie.
// Chacune suit sa voie ; pour les collisions, c'est une boîte orientée de 4,6 × 1,9 m.
// Celles qui vont dans notre sens roulent moins vite (on les rattrape, il faut doubler quand la voie d'en
// face est libre) ; celles d'en face arrivent à 60-90 km/h. Plus on va loin, plus il y en a.
// Rendu en instances : toutes les voitures partagent un maillage par matériau (≈ 10 appels de dessin au
// total, au lieu d'≈ 10 par voiture), la couleur de carrosserie est propre à chaque instance.
// =====================================================================================================
import * as THREE from 'three';

const LANE = 1.75, MAX = 12;

export function createTraffic({ scene, road, template, paints }) {
  const cars = [];
  let seed = 4242;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const q = { x: 0, y: 0, z: 0, w: 1 };
  const mtx = new THREE.Matrix4(), qt = new THREE.Quaternion(), pos = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
  // un maillage en instances par pièce du modèle ; la carrosserie (peinture) prend la couleur de chaque voiture
  const paint = template.userData.paint.clone(); paint.color.set(0xffffff);
  const parts = [];
  template.traverse(o => {
    if (!o.isMesh) return;
    const isPaint = o.material === template.userData.paint;
    const im = new THREE.InstancedMesh(o.geometry, isPaint ? paint : o.material, MAX);
    im.count = 0; im.frustumCulled = false; im.castShadow = o.castShadow; im.receiveShadow = true;
    if (isPaint) { im.setColorAt(0, col.set(0xffffff)); }
    parts.push({ im, isPaint });
    scene.add(im);
  });

  // position sur la route à l'abscisse s (m), décalée latéralement de lat (m, > 0 à droite)
  function poseAt(s, lat, out) {
    const ds = road.ds, n = road.n;
    const f = Math.max(0, Math.min(n - 1.001, s / ds)), i = Math.floor(f), t = f - i;
    const tx = road.tx[i] + (road.tx[i + 1] - road.tx[i]) * t, tz = road.tz[i] + (road.tz[i + 1] - road.tz[i]) * t;
    const l = Math.hypot(tx, tz) || 1;
    out.x = road.x[i] + (road.x[i + 1] - road.x[i]) * t - tz / l * lat;
    out.z = road.z[i] + (road.z[i + 1] - road.z[i]) * t + tx / l * lat;
    out.y = road.y[i] + (road.y[i + 1] - road.y[i]) * t;
    out.yaw = Math.atan2(-tz / l, tx / l);
    out.pitch = Math.atan2(road.y[Math.min(n - 1, i + 1)] - road.y[i], ds);
    return out;
  }

  function spawn(dir, s) {
    if (cars.length >= MAX) return null;
    const v = dir > 0 ? 13 + rand() * 7 : 16 + rand() * 9;
    const color = new THREE.Color(paints[Math.floor(rand() * paints.length)]).convertSRGBToLinear();
    const car = { dir, s, v, vWant: v, pose: {}, x: 0, y: 0, z: 0, yaw: 0, q: { x: 0, y: 0, z: 0, w: 1 }, color };
    place(car);
    cars.push(car);
    return car;
  }
  function remove(car) { cars.splice(cars.indexOf(car), 1); }
  // recopie les positions de toutes les voitures dans les maillages en instances
  function sync() {
    for (const { im, isPaint } of parts) {
      cars.forEach((c, i) => {
        im.setMatrixAt(i, mtx.compose(pos.set(c.x, c.y, c.z), qt.set(c.q.x, c.q.y, c.q.z, c.q.w), one));
        if (isPaint) im.setColorAt(i, c.color);
      });
      im.count = cars.length;
      im.instanceMatrix.needsUpdate = true;
      if (isPaint && im.instanceColor) im.instanceColor.needsUpdate = true;
    }
  }
  function place(car) {
    const p = poseAt(car.s, car.dir > 0 ? LANE : -LANE, car.pose);
    const yaw = p.yaw + (car.dir > 0 ? 0 : Math.PI), pitch = car.dir > 0 ? p.pitch : -p.pitch;
    // quaternion : lacet (y) puis tangage (autour de l'axe z local)
    const cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2), cp = Math.cos(pitch / 2), sp = Math.sin(pitch / 2);
    q.x = sy * sp; q.y = sy * cp; q.z = cy * sp; q.w = cy * cp;
    car.x = p.x; car.y = p.y; car.z = p.z; car.yaw = yaw;
    car.q.x = q.x; car.q.y = q.y; car.q.z = q.z; car.q.w = q.w;
  }

  let dirtySync = true;
  return {
    cars,
    clear() { cars.length = 0; sync(); },
    // un pas de simulation (avant le pas du moteur physique)
    step(dt, playerS, difficulty) {
      // nombre de voitures voulu : 2 au départ, jusqu'à 9 au-delà de ~9 km
      const want = Math.min(9, 2 + Math.floor(difficulty * 7.5));
      if (cars.length < want && rand() < dt * 1.5) {
        const dir = rand() < 0.55 ? -1 : 1;
        const s = dir > 0 ? playerS + 220 + rand() * 300 : playerS + 450 + rand() * 450;
        const free = cars.every(c => c.dir !== dir || Math.abs(c.s - s) > 70);
        if (free && s < road.n * road.ds - 40) spawn(dir, s);
      }
      for (const c of cars) {
        // distance à la voiture de devant sur la même voie (pas d'accrochage entre elles)
        let gap = 1e9, lead = null;
        for (const o of cars) if (o !== c && o.dir === c.dir) { const d = (o.s - c.s) * c.dir; if (d > 0 && d < gap) { gap = d; lead = o; } }
        let target = c.vWant;
        // ralentit dans les virages serrés (accélération latérale ≈ 3 m/s²)
        const i = Math.max(0, Math.min(road.n - 1, Math.round(c.s / road.ds + c.dir * 8)));
        const k = Math.abs(road.curv[i]) || 1e-5;
        target = Math.min(target, Math.sqrt(3 / k));
        if (lead && gap < 45) target = Math.min(target, lead.v * Math.max(0, (gap - 10) / 35));
        c.v += Math.max(-6 * dt, Math.min(2.5 * dt, target - c.v));
        c.s += c.v * c.dir * dt;
        place(c);
      }
      // celles qu'on a dépassées ou croisées disparaissent
      for (let n = cars.length - 1; n >= 0; n--) {
        const c = cars[n];
        if (c.s < playerS - 160 || c.s > playerS + 1100 || c.s < 5 || c.s > road.n * road.ds - 10) remove(c);
      }
      dirtySync = true;
    },
    // une fois par image (et non à chaque pas de simulation)
    sync() { if (dirtySync) { sync(); dirtySync = false; } },
  };
}
