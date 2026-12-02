// =====================================================================================================
// Circulation de la route infinie : des voitures dans les deux sens, sur leur voie.
// Chacune suit sa voie ; pour les collisions, c'est une boîte orientée de 4,6 × 1,9 m.
// Celles qui vont dans notre sens roulent moins vite (on les rattrape, il faut doubler quand la voie d'en
// face est libre) ; celles d'en face arrivent à 60-90 km/h. Plus on va loin, plus il y en a.
// =====================================================================================================
import * as THREE from 'three';

const LANE = 1.75;

export function createTraffic({ scene, road, template, paints }) {
  const cars = [];
  let seed = 4242;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const q = { x: 0, y: 0, z: 0, w: 1 };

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
    const g = template.clone(true);
    // peinture au hasard (matériau propre à cette voiture)
    const paint = template.userData.paint.clone();
    paint.color.set(paints[Math.floor(rand() * paints.length)]).convertSRGBToLinear();
    g.traverse(o => { if (o.isMesh && o.material === template.userData.paint) o.material = paint; });
    scene.add(g);
    const v = dir > 0 ? 13 + rand() * 7 : 16 + rand() * 9;
    const car = { g, paint, dir, s, v, vWant: v, pose: {}, x: 0, z: 0, yaw: 0 };
    place(car);
    cars.push(car);
    return car;
  }
  function remove(car) {
    scene.remove(car.g); car.paint.dispose();
    cars.splice(cars.indexOf(car), 1);
  }
  function place(car) {
    const p = poseAt(car.s, car.dir > 0 ? LANE : -LANE, car.pose);
    const yaw = p.yaw + (car.dir > 0 ? 0 : Math.PI), pitch = car.dir > 0 ? p.pitch : -p.pitch;
    // quaternion : lacet (y) puis tangage (autour de l'axe z local)
    const cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2), cp = Math.cos(pitch / 2), sp = Math.sin(pitch / 2);
    q.x = sy * sp; q.y = sy * cp; q.z = cy * sp; q.w = cy * cp;
    car.x = p.x; car.z = p.z; car.yaw = yaw;
    car.g.position.set(p.x, p.y, p.z); car.g.quaternion.set(q.x, q.y, q.z, q.w);
  }

  return {
    cars,
    clear() { while (cars.length) remove(cars[0]); },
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
    },
  };
}
