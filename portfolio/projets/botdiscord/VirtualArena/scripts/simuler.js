// Simulation d'équilibrage : npm run simuler [nombre de duels] [--sans-boosts]
// 1. Archétypes types (AD, AP, tank, hybride…) en tournoi.
// 2. Duels entre builds aléatoires cohérents → taux de victoire de chaque élément du catalogue.

import {
  creerDuel, debutTour, resoudreTour, choixIA, tourBoost, rareteTirage, offrirBoosts, choisirBoost,
  etapeDuTour, objetsProposes, choisirObjet, choixObjetIA, OBJETS,
  verifierBuild, ATTAQUES, COMPETENCES, TALENTS, BOOSTS,
} from '../src/jeu/moteur.js';
import { ULTIMES } from '../src/jeu/ultimes.js';

const N = Number(process.argv[2]) || 40000;
const BOOSTS_ON = !process.argv.includes('--sans-boosts');

export function jouer(b1, b2, rng = Math.random) {
  const d = creerDuel({ ...b1, id: 'a', nom: 'A' }, { ...b2, id: 'b', nom: 'B' }, { rng });
  while (!d.fini) {
    debutTour(d);
    if (d.fini) break;
    const etape = etapeDuTour(d);
    if (BOOSTS_ON && etape && etape !== 'boost') {
      // Moitié du temps l'objet de l'IA (adapté au profil), moitié au hasard : pour mesurer chaque objet.
      for (const f of d.j) {
        const liste = objetsProposes(f, etape);
        choisirObjet(d, f, rng() < 0.5 ? choixObjetIA(d, f, etape) : liste[Math.floor(rng() * liste.length)].id);
      }
    }
    if (BOOSTS_ON && tourBoost(d)) {
      const r = rareteTirage(d);
      for (const f of d.j) { const o = offrirBoosts(d, f, r); choisirBoost(d, f, o[Math.floor(rng() * o.length)]); }
    }
    resoudreTour(d, d.j.map((f) => choixIA(d, f)));
  }
  return d;
}

const S = (o) => ({ for: 0, int: 0, vit: 0, agi: 0, esp: 0, rob: 0, ...o });
export const ARCHETYPES = {
  'Guerrier AD':   { stats: S({ for: 10, vit: 6, agi: 4 }), attaque: 'taillade', comps: ['cri', 'guillotine'], talent: 'conquerant' },
  'Assassin AGI':  { stats: S({ for: 8, agi: 10, vit: 2 }), attaque: 'double', comps: ['entaille', 'tempete'], talent: 'critique' },
  'Mage feu':      { stats: S({ int: 10, esp: 4, vit: 6 }), attaque: 'trait', comps: ['boule_feu', 'barriere'], talent: 'electrocution' },
  'Mage contrôle': { stats: S({ int: 9, esp: 5, vit: 4, agi: 2 }), attaque: 'trait', comps: ['eclair', 'sceau'], talent: 'electrocution' },
  'Tank':          { stats: S({ vit: 10, rob: 8, for: 2 }), attaque: 'bouclier', comps: ['peau_pierre', 'brise_armure'], talent: 'epines' },
  'Tank mage':     { stats: S({ vit: 8, rob: 6, int: 6 }), attaque: 'drainante', comps: ['barriere', 'drain'], talent: 'poigne' },
  'Berserker':     { stats: S({ for: 10, vit: 8, rob: 2 }), attaque: 'taillade', comps: ['sacrifice', 'tonnerre'], talent: 'berserker' },
  'Vampire':       { stats: S({ for: 8, vit: 8, agi: 4 }), attaque: 'taillade', comps: ['cri', 'marque'], talent: 'soif' },
  'Hybride':       { stats: S({ for: 6, int: 6, vit: 6, esp: 2 }), attaque: 'dard', comps: ['embrasement', 'drain'], talent: 'executeur' },
  'Soigneur':      { stats: S({ int: 8, vit: 8, esp: 4 }), attaque: 'trait', comps: ['soin', 'meteore'], talent: 'flux' },
  'Colosse':       { stats: S({ vit: 10, rob: 5, esp: 5 }), attaque: 'masse', comps: ['ecrasement', 'armure_sombre'], talent: 'titan' },
  'Forteresse':    { stats: S({ rob: 10, vit: 8, for: 2 }), attaque: 'charge', comps: ['belier', 'peau_pierre'], talent: 'armure_vivante' },
  'Duelliste':     { stats: S({ agi: 10, for: 6, vit: 4 }), attaque: 'dagues', comps: ['danse', 'tempete'], talent: 'critique' },
  'Archimage':     { stats: S({ esp: 10, int: 6, vit: 4 }), attaque: 'etheree', comps: ['deferlante', 'barriere'], talent: 'bouclier_mana' },
};

// Builds aléatoires mais cohérents : un profil (la stat principale), puis un kit qui va avec.
const NEUTRES = ['embrasement', 'bond', 'cri', 'peau_pierre', 'malediction', 'marque', 'contre', 'concentration', 'dissipation', 'purification', 'epuisement', 'entrave', 'miroir'];
const PROFILS = {
  for: { att: ['taillade', 'double', 'drainante', 'dard', 'posture', 'morsure', 'coup_bas'],
    comps: ['brise_armure', 'guillotine', 'entaille', 'tempete', 'tonnerre', 'sacrifice'] },
  int: { att: ['trait', 'drainante', 'dard', 'posture', 'toucher_vital', 'etincelle', 'sapeuse'],
    comps: ['boule_feu', 'eclair', 'barriere', 'soin', 'drain', 'siphon', 'sceau', 'meteore'] },
  vit: { att: ['masse', 'posture', 'seve'], comps: ['ecrasement', 'sacrifice', 'guillotine', 'armure_sombre', 'regeneration'] },
  rob: { att: ['charge', 'bouclier', 'posture', 'protectrice'], comps: ['belier', 'brise_armure', 'mur_fer'] },
  agi: { att: ['dagues', 'double', 'feinte'], comps: ['danse', 'entaille', 'tempete', 'voile'] },
  esp: { att: ['etheree', 'trait'], comps: ['deferlante', 'siphon', 'barriere', 'soin', 'meditation'] },
};
const pick = (a, rng) => a[Math.floor(rng() * a.length)];

export function buildAleatoire(rng = Math.random) {
  const profil = pick(Object.keys(PROFILS), rng), p = PROFILS[profil];
  const stats = S({});
  stats[profil] = 6 + Math.floor(rng() * 5);
  let reste = 20 - stats[profil];
  const autres = Object.keys(stats).filter((k) => k !== profil);
  while (reste > 0) { const k = pick(autres, rng); if (stats[k] < 10) { stats[k]++; reste--; } }
  const pool = [...p.comps, ...p.comps, ...NEUTRES]; // les compétences du profil 2× plus souvent
  const c1 = pick(pool, rng); let c2; do c2 = pick(pool, rng); while (c2 === c1);
  const ults = ULTIMES.filter((u) => !u.pour || u.pour === profil || (profil === 'vit' && u.pour === 'rob') || (profil === 'esp' && u.pour === 'int'));
  return { profil, stats, attaque: pick(p.att, rng), comps: [c1, c2], talent: pick(TALENTS, rng).id, ultime: pick(ults, rng).id };
}

// ─── 1. Archétypes ──────────────────────────────────────────────────────────
const noms = Object.keys(ARCHETYPES);
for (const n of noms) { const e = verifierBuild(ARCHETYPES[n]); if (e.length) throw new Error(`${n} : ${e.join(', ')}`); }
const par = Math.max(200, Math.round(N / (noms.length * noms.length)));
const pct = (x) => `${(x * 100).toFixed(0)}%`.padStart(4);
console.log(`\n=== Archétypes (${par} duels par paire, boosts ${BOOSTS_ON ? 'activés' : 'désactivés'}) ===`);
console.log(''.padEnd(15) + noms.map((n) => n.slice(0, 5).padStart(6)).join('') + '   total');
let toursTotal = 0, duels = 0, temps = 0;
for (const a of noms) {
  let v = 0, t = 0, ligne = a.padEnd(15);
  for (const b of noms) {
    let w = 0;
    for (let i = 0; i < par; i++) {
      const d = jouer(ARCHETYPES[a], ARCHETYPES[b]);
      if (d.gagnant?.id === 'a') w++; else if (!d.gagnant) w += 0.5;
      toursTotal += d.tour; duels++; if (d.raison === 'temps') temps++;
    }
    ligne += pct(w / par).padStart(6);
    if (a !== b) { v += w; t += par; }
  }
  console.log(`${ligne}   ${pct(v / t)}`);
}
console.log(`Durée moyenne : ${(toursTotal / duels).toFixed(1)} tours · duels finis au temps : ${pct(temps / duels)}`);

// ─── 2. Builds aléatoires : taux de victoire par élément ───────────────────
const compte = new Map();
const noter = (cle, gagne) => { const c = compte.get(cle) ?? { v: 0, n: 0 }; c.v += gagne; c.n++; compte.set(cle, c); };
let tours2 = 0;
for (let i = 0; i < N; i++) {
  const b1 = buildAleatoire(), b2 = buildAleatoire();
  const d = jouer(b1, b2);
  tours2 += d.tour;
  for (const [k, b, f] of [['a', b1, d.j[0]], ['b', b2, d.j[1]]]) {
    const g = d.gagnant ? (d.gagnant.id === k ? 1 : 0) : 0.5;
    noter(`att:${b.attaque}`, g); noter(`tal:${b.talent}`, g); noter(`ult:${b.ultime}`, g);
    for (const c of b.comps) noter(`comp:${c}`, g);
    for (const a of f.augments) noter(`boost:${a}`, g);
    for (const o of f.objets) noter(`obj:${o}`, g);
    noter(`stat:${b.profil.toUpperCase()}`, g);
  }
}
console.log(`\n=== ${N} duels entre builds aléatoires (durée moyenne ${(tours2 / N).toFixed(1)} tours) ===`);
const nom = (id) => [...ATTAQUES, ...COMPETENCES, ...TALENTS, ...BOOSTS, ...OBJETS, ...ULTIMES].find((x) => x.id === id)?.nom ?? id;
for (const [titre, pref] of [['Profil', 'stat'], ['Attaques de base', 'att'], ['Compétences', 'comp'], ['Talents', 'tal'], ['Ultimes', 'ult'], ['Objets', 'obj'], ['Boosts', 'boost']]) {
  const lignes = [...compte].filter(([k]) => k.startsWith(pref + ':'))
    .map(([k, c]) => [k.slice(pref.length + 1), c.v / c.n, c.n]).sort((a, b) => b[1] - a[1]);
  if (!lignes.length) continue;
  console.log(`\n${titre}`);
  for (const [id, r, n] of lignes) {
    const alerte = r > 0.56 ? '  ⬆ trop fort' : r < 0.44 ? '  ⬇ trop faible' : '';
    console.log(`  ${(pref === 'stat' ? id : nom(id)).padEnd(24)} ${pct(r)}  (${n})${alerte}`);
  }
}
