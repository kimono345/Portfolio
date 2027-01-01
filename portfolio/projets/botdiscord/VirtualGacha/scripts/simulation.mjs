// Simulations communes à `npm run equilibrer` et `npm run page`. Réparties sur les cœurs du PC (sauf un).
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { cpus } from 'node:os';
import { createHash } from 'node:crypto';
import { PERSONNAGES as TOUS, SOLITAIRES } from '../src/jeu/personnages.js';
import { ARMES_ENNEMIS as ARMES } from '../src/jeu/armes.js'; // les armes de la tier list ne changent pas avec les nouvelles
import { boss } from '../src/jeu/boss.js';
import { modulesAttendus, roleModules } from '../src/jeu/modules.js';
import { combat, rngDe, REGLES, REGLES_COMMUNES as RC, REGLES_RAPIDES as RR } from '../src/jeu/battle.js';

const TYPE = [['dps'], ['debuffer'], ['controller', 'support'], ['healer']]; // équipe type
const ORDRE = ['dps', 'debuffer', 'controller', 'support', 'healer'];
const CAS = [[10, 1, RC], [10, 1, RR], [30, 5, RC], [30, 5, RR]];            // [niveau, étoiles, règles]
const P = TOUS.filter((p) => !SOLITAIRES.has(p.id)); // jamais dans une équipe tirée au hasard ; ils ont leurs propres mesures (seul, seulZone)
const perso = (id) => TOUS.find((p) => p.id === id);
const place = (p) => TYPE.findIndex((c) => c.includes(p.role));
const monter = (t, level, stars) => t.map((def) => ({ def, level, stars }));
/** Vrai si a bat b ; inverse : a joue du côté B, pour qu'aucun côté ne soit avantagé. */
const bat = (a, b, graine, regles, inverse) => (inverse ? combat(b, a, graine, null, regles).gagnant === 'B' : combat(a, b, graine, null, regles).gagnant === 'A');
const tirage = (g) => { const r = rngDe(g); return { r, pick: (l) => l[Math.floor(r() * l.length)] }; };

const TACHES = {
  /** Victoires de id dans des équipes de sa rareté, avec PV et ATK × k. */
  niveau({ id, k, n, graine }) {
    const x = perso(id), pool = P.filter((p) => p.rarete === x.rarete), base = x.stats;
    x.stats = { ...base, pv: Math.round(base.pv * k), atk: Math.round(base.atk * k) };
    const { r, pick } = tirage(graine);
    const equipe = (y) => { for (;;) {
      const t = r() < 0.6 ? TYPE.map((c, i) => (y && i === place(y) ? y : pick(pool.filter((p) => c.includes(p.role))))) : [pick(pool), pick(pool), pick(pool), y ?? pick(pool)];
      if (new Set(t).size === 4 && t.some((p) => p.role === 'dps')) return t; } };
    const v = CAS.map(([lv, st, R]) => { let w = 0; for (let i = 0; i < n; i++) if (bat(monter(equipe(x), lv, st), monter(equipe(), lv, st), graine + i, R, i % 2)) w++; return 100 * w / n; });
    x.stats = base;
    return v;
  },
  /** Tier list : il prend la place de sa classe dans une équipe type de SSR, contre des équipes types de SSR. */
  /**
   * Tier list : n combats entre équipes type de SSR tirées au hasard, au niveau lv et à l'éveil st, une fois sur deux en règles rapides.
   * → [[indices des SSR de A], [indices de B], 1 si A gagne, 0 si B gagne, 0,5 sinon] (indices dans la liste des SSR).
   */
  duels({ lv, st, n, graine }) {
    const SSR = P.filter((p) => p.rarete === 'SSR'), { pick } = tirage(graine), equipe = () => TYPE.map((c) => pick(SSR.filter((p) => c.includes(p.role))));
    return Array.from({ length: n }, (_, i) => { const a = equipe(), b = equipe(), g = combat(monter(a, lv, st), monter(b, lv, st), graine + i, null, i % 2 ? RR : RC).gagnant;
      return [a.map((p) => SSR.indexOf(p)), b.map((p) => SSR.indexOf(p)), g === 'A' ? 1 : g === 'B' ? 0 : 0.5]; });
  },
  /**
   * Zone Exclusive (jeu web) : n combats d'équipes type de SSR tirées au hasard, avec armes SSR et modules attendus, contre un boss.
   * z : { equipe, force, level, stars, mods } (voir ZONE et DIFFICULTES dans jouer/moteur/web.js). → même forme que duels, B vide.
   */
  zone({ z, n, graine }) {
    const SSR = P.filter((p) => p.rarete === 'SSR'), { pick } = tirage(graine), mods = new Map(SSR.map((p) => [p, modulesAttendus(z.mods, roleModules(p))]));
    const ennemis = z.equipe.map((x) => ({ def: boss(x), level: z.level, stars: z.stars, force: z.force, modules: modulesAttendus(z.mods, 'boss') }));
    const bot = REGLES.parNiveau;
    REGLES.parNiveau = REGLES.parNiveauWeb; // la Zone n'existe que dans le jeu web : ses combats suivent ses règles
    const l = Array.from({ length: n }, (_, i) => {
      const t = TYPE.map((c) => pick(SSR.filter((p) => c.includes(p.role)))), l = t.map((p) => ARMES.filter((a) => a.rarete === 'SSR' && a.roles.includes(p.role)));
      const A = t.map((def, k) => ({ def, level: z.level, stars: z.stars, arme: { id: pick(l[k].length ? l[k] : ARMES.filter((a) => a.rarete === 'SSR')).id, niveau: 30, stars: 1 }, modules: mods.get(def) }));
      return [t.map((p) => SSR.indexOf(p)), [], +(combat(A, ennemis, graine + i, null, RR).gagnant === 'A')];
    });
    REGLES.parNiveau = bot;
    return l;
  },
  /** Héros solitaire : n combats seul contre des équipes type de SSR, comme dans duels. → nombre de victoires. */
  seul({ id, lv, st, n, graine }) {
    const SSR = P.filter((p) => p.rarete === 'SSR'), { pick } = tirage(graine), x = [perso(id)]; let w = 0;
    for (let i = 0; i < n; i++) if (bat(monter(x, lv, st), monter(TYPE.map((c) => pick(SSR.filter((p) => c.includes(p.role)))), lv, st), graine + i, i % 2 ? RR : RC, (i >> 1) % 2)) w++;
    return w;
  },
  /** Héros solitaire : n combats seul contre un boss, avec une arme SSR et les modules attendus, comme dans zone. → nombre de victoires. */
  seulZone({ id, z, n, graine }) {
    const { pick } = tirage(graine), def = perso(id), armes = ARMES.filter((a) => a.rarete === 'SSR' && a.roles.includes(def.role)), modules = modulesAttendus(z.mods, roleModules(def));
    const ennemis = z.equipe.map((x) => ({ def: boss(x), level: z.level, stars: z.stars, force: z.force, modules: modulesAttendus(z.mods, 'boss') })), bot = REGLES.parNiveau; let w = 0;
    REGLES.parNiveau = REGLES.parNiveauWeb;
    for (let i = 0; i < n; i++) if (combat([{ def, level: z.level, stars: z.stars, arme: { id: pick(armes).id, niveau: 30, stars: 1 }, modules }], ennemis, graine + i, null, RR).gagnant === 'A') w++;
    REGLES.parNiveau = bot;
    return w;
  },
  /** Comportement en combat : change dès que ses stats, sa capacité ou son passif changent (pas ses textes). Testé avec des alliés R, puis SSR : Aldric ne les aide pas pareil. */
  empreinte({ id }) {
    const fixe = (l) => l.map((i) => (i === id ? 'lucan' : i)).map(perso), h = createHash('sha1');
    for (let i = 0; i < 20; i++) { const [lv, st, R] = CAS[i % 4], c = combat(monter([perso(id), ...fixe(SOLITAIRES.has(id) ? [] : i < 12 ? ['brannoc', 'alba', 'lysa'] : ['ashkar', 'morvaine', 'elwyn'])], lv, st), monter(fixe(['pique', 'gorm', 'fenna', 'aube']), lv + 15, st), i, null, R);
      h.update(JSON.stringify([c.gagnant, c.tours, c.unites.map((u) => [u.pv, u.energie])])); }
    return h.digest('hex').slice(0, 12);
  },
  /**
   * Balayage commun : chaque équipe de 4 (ids) contre les mêmes adversaires, n combats. Sert de premier tri à toutes les recherches
   * d'équipes du groupe (ssr : 4 SSR ; sans : 4 personnages qui ne sont pas SSR), au lieu d'un balayage par personnage.
   * → note de chaque équipe (% de victoires), dans le même ordre.
   */
  balayage({ equipes, sans, g, n }) {
    const pool = P.filter((p) => (p.rarete === 'SSR') === !sans), { pick } = tirage(g);
    const A = Array.from({ length: n }, () => { for (;;) { const e = pick(pool), t = TYPE.map((c, i) => (i === place(e) ? e : pick(pool.filter((p) => c.includes(p.role))))); if (new Set(t).size === 4) return t; } });
    return equipes.map((ids) => { const t = ids.map(perso).sort((a, b) => ORDRE.indexOf(a.role) - ORDRE.indexOf(b.role)); let w = 0;
      for (let i = 0; i < n; i++) { const [lv, st] = i % 2 ? [30, 5] : [10, 1]; if (bat(monter(t, lv, st), monter(A[i], lv, st), g + i, RC, (i >> 1) % 2)) w++; }
      return +(100 * w / n).toFixed(1); });
  },
  /**
   * Meilleures équipes avec des coéquipiers SSR (2 équipes) ou sans SSR (1 équipe).
   * pre : trios de coéquipiers déjà triés par le balayage commun (on saute le premier tri) ;
   * candidats : trios les plus prometteurs d'après le balayage, seuls essayés au premier tri.
   * avant + nouveaux : on n'essaie que les équipes qui contiennent un nouveau, face aux équipes déjà trouvées.
   * Adversaires : équipe type, un personnage de sa rareté + 3 du même groupe que ses coéquipiers.
   */
  equipes({ id, sans, avant, nouveaux, pre, candidats }) {
    const x = perso(id), pool = P.filter((p) => p !== x && (p.rarete === 'SSR') === !sans), meme = P.filter((p) => p.rarete === x.rarete), T = [];
    const ajout = (c) => { const t = [x, ...c].sort((a, b) => ORDRE.indexOf(a.role) - ORDRE.indexOf(b.role)); return { t, c: c.map((p) => p.id) }; };
    if (pre || candidats) for (const c of (pre ?? candidats).map((l) => l.map(perso))) { if ([x, ...c].some((p) => p.role === 'dps')) T.push(ajout(c)); }
    else for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < pool.length; j++) for (let k = j + 1; k < pool.length; k++) {
      const c = [pool[i], pool[j], pool[k]]; if ([x, ...c].some((p) => p.role === 'dps') && (!avant || c.some((p) => nouveaux.includes(p.id)))) T.push(ajout(c)); }
    const noter = (L, g, n) => { // mêmes adversaires pour toutes les équipes d'une étape
      const { pick } = tirage(g), A = Array.from({ length: n }, () => { for (;;) { const e = pick(meme), t = TYPE.map((c, i) => (i === place(e) ? e : pick(pool.filter((p) => c.includes(p.role))))); if (new Set(t).size === 4) return t; } });
      for (const e of L) { let w = 0; for (let i = 0; i < n; i++) { const [lv, st] = i % 2 ? [30, 5] : [10, 1]; if (bat(monter(e.t, lv, st), monter(A[i], lv, st), g + i, RC, (i >> 1) % 2)) w++; } e.w = 100 * w / n; }
      return L.sort((a, b) => b.w - a.w); };
    const commun = (a, b) => a.c.filter((q) => b.c.includes(q)).length, cle = (e) => [...e.c].sort().join();
    const vieux = (avant ?? []).map((e) => ajout(e.t.filter((q) => q !== id).map(perso)));
    // Tri en trois passes : peu de combats pour écarter les équipes faibles, de plus en plus pour départager les bonnes
    let L = noter((pre ? T : noter(T, 1e5, !sans && x.rarete !== 'SSR' ? 12 : 4)).slice(0, avant ? 80 : pre ? 400 : 240), 15e4, 16).slice(0, avant ? 20 : 45).concat(vieux);
    noter(L, 2e5, 64);
    const large = [...L]; // si aucune finaliste n'est assez différente de la meilleure équipe, la 2e est cherchée ici, puis dans toutes les équipes
    const [a, b] = avant ? [4, 3] : [8, 6];
    L = noter([...new Set([...L.slice(0, a), ...L.filter((e) => commun(e, L[0]) <= 1).slice(0, b), ...vieux])], 3e5, 200);
    const R = sans ? [L[0]] : [L[0], [...L, ...large, ...T].find((e) => commun(e, L[0]) <= 1)].filter(Boolean);
    if (avant && R.map(cle).sort().join('|') === vieux.map(cle).sort().join('|')) return avant;
    return noter(R, 4e5, 1000).map((e) => ({ t: e.t.map((p) => p.id), w: +e.w.toFixed(1) }));
  },
};

if (!isMainThread && workerData?.simulation) parentPort.on('message', ([i, nom, args]) => parentPort.postMessage([i, TACHES[nom](args)]));

/** taches : [[nom, arguments]…] → résultats dans le même ordre. suivi(faites, total) à chaque fin de tâche. */
export function simuler(taches, suivi) {
  return new Promise((ok, ko) => {
    const R = Array(taches.length); let suivante = 0, faites = 0;
    if (!taches.length) return ok(R);
    const equipe = Array.from({ length: Math.min(taches.length, Math.max(1, cpus().length - 1)) }, () => new Worker(new URL(import.meta.url), { workerData: { simulation: true } }));
    const fin = (f, v) => { for (const w of equipe) w.terminate(); f(v); };
    const donner = (w) => { if (suivante < taches.length) { const i = suivante++; w.postMessage([i, ...taches[i]]); } };
    for (const w of equipe) { w.on('error', (e) => fin(ko, e)); w.on('message', ([i, r]) => { R[i] = r; faites++; suivi?.(faites, taches.length); if (faites === taches.length) fin(ok, R); else donner(w); }); donner(w); }
  });
}
export const avancement = (titre) => (n, t) => { if (process.stdout.isTTY) process.stdout.write(`\r${titre} ${n}/${t}${n === t ? '\n' : ''}`); else if (n === t) console.log(titre, t); };
