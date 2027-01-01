// Tour : étages fixes (équipe ennemie tirée à partir du numéro d'étage), récompenses, victoires du jour.
import * as db from '../db.js';
import { rngDe } from './battle.js';
import { PERSONNAGES, SOLITAIRES } from './personnages.js';
import { ECO, niveauMax, parClasse } from './regles.js';
import { jourDe } from './compte.js';

export const estBoss = (f) => f % 10 === 0;
export const estPalier = (f) => f % ECO.tourPalier === 0;

/** Étoiles et niveau des ennemis d'un étage : +1★ tous les 10 étages, niveau = étage (dans la limite des étoiles). */
export function rangEtage(f) {
  const stars = Math.min(5, /* les ennemis s'arrêtent à l'éveil +4 : la Tour ne change pas */ 1 + Math.floor(f / 10));
  return { stars, level: Math.min(niveauMax(stars), f) };
}

/** Multiplicateur caché : premiers étages plus doux, +5 % par étage après le 40e, boss +10 %. */
export function forceEtage(f) {
  let force = f <= 5 ? 0.7 + 0.06 * f : 1;
  if (f > 40) force *= 1 + 0.05 * (f - 40);
  if (estBoss(f)) force *= 1.1;
  return Math.round(force * 1000) / 1000;
}

/** Équipe ennemie d'un étage (toujours la même) : entrées { id, level, stars, force } prêtes à enregistrer. */
export function equipeEtage(f) {
  const rng = rngDe((Math.imul(f, 2654435761) ^ 0x5eed) >>> 0);
  const pSSR = Math.min(0.35, 0.006 * f);
  const pSR = Math.min(0.5, 0.1 + 0.015 * f);
  const raretes = [0, 1, 2, 3].map(() => { const x = rng(); return x < pSSR ? 'SSR' : x < pSSR + pSR ? 'SR' : 'R'; });
  if (estBoss(f) && !raretes.includes('SSR')) raretes[0] = 'SSR';
  const pris = new Set();
  const choix = raretes.map((r) => {
    const pool = PERSONNAGES.filter((p) => p.rarete === r && !pris.has(p.id) && !SOLITAIRES.has(p.id));
    const p = pool[Math.floor(rng() * pool.length)];
    pris.add(p.id);
    return p;
  });
  choix.sort(parClasse);
  const { stars, level } = rangEtage(f);
  const force = forceEtage(f);
  return choix.map((p) => ({ id: p.id, level, stars, force }));
}

/** Récompenses d'une victoire : Or à chaque fois, Cristaux aux paliers la première fois. */
export function recompenseEtage(f, premiereFois) {
  const or = ECO.tourOrBase + ECO.tourOrParEtage * f;
  const cristaux = premiereFois && estPalier(f) ? (estBoss(f) ? ECO.tourCristauxBoss : ECO.tourCristauxPalier) : 0;
  return { or, cristaux };
}

/** Victoires déjà récompensées aujourd'hui. */
export function victoiresDuJour(j) {
  return j.tower_day === jourDe() ? j.tower_wins_today : 0;
}

/**
 * Enregistre l'issue d'un combat de Tour. Une victoire donne ses récompenses (dans la limite du jour)
 * et fait avancer le record si c'était le nouvel étage. Une défaite ne coûte rien.
 * → { gagne, or, cristaux, nouveau, record, restantes }
 */
export function noterEtage(userId, f, gagne) {
  return db.transaction(() => {
    const j = db.joueur(userId);
    const deja = victoiresDuJour(j);
    if (!gagne) return { gagne, or: 0, cristaux: 0, nouveau: false, record: j.tower_best, restantes: ECO.tourVictoiresJour - deja };
    const nouveau = f === j.tower_best + 1;
    const r = recompenseEtage(f, nouveau);
    db.majJoueur(userId, {
      gold: j.gold + r.or,
      crystals: j.crystals + r.cristaux,
      tower_best: nouveau ? f : j.tower_best,
      tower_day: jourDe(),
      tower_wins_today: deja + 1,
    });
    return { gagne, ...r, nouveau, record: nouveau ? f : j.tower_best, restantes: ECO.tourVictoiresJour - deja - 1 };
  });
}
