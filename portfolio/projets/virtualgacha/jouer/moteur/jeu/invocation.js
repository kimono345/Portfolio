// Copie de src/jeu/invocation.js du bot, faite par « npm run web » : ne pas modifier ici.
// Invocation : tirage des personnages, pity, doublons (éveils ou Cristaux).
import { PERSONNAGES, personnage } from './personnages.js';
import { RARETES, ECO } from './regles.js';
import * as db from '../db.js';

const hasard = (rng, liste) => liste[Math.floor(rng() * liste.length)];

/**
 * Chance de SSR de la prochaine invocation. pity = invocations déjà faites sans SSR.
 * Pity douce : à partir de la ECO.pityDouce-ième invocation, la chance monte de façon linéaire
 * jusqu'à 100 % à la ECO.pity-ième (pity dure).
 */
export function chanceSSR(pity, premier = false) {
  const n = pity + 1, base = RARETES.SSR.taux, { douce, dure } = seuilsSSR(premier);
  if (n >= dure) return 1;
  if (n < douce) return base;
  return base + ((1 - base) * (n - douce + 1)) / (dure - douce + 1);
}
/** Début de la hausse et garantie du prochain SSR. premier : le joueur n'a encore aucun SSR. */
export const seuilsSSR = (premier) => (premier ? { douce: ECO.premierDouce, dure: ECO.premierSSR } : { douce: ECO.pityDouce, dure: ECO.pity });
export const sansSSR = (userId) => !db.persos(userId).some((p) => personnage(p.character_id)?.rarete === 'SSR');

/** Chance de SR, sur le même principe. pitySR = invocations déjà faites sans SR (un SSR ne le remet pas à zéro). */
export function chanceSR(pitySR) {
  const n = pitySR + 1, base = RARETES.SR.taux;
  if (n >= ECO.pitySR) return 1;
  if (n < ECO.pityDouceSR) return base;
  return base + ((1 - base) * (n - ECO.pityDouceSR + 1)) / (ECO.pitySR - ECO.pityDouceSR + 1);
}

/** Tire une rareté. pity = invocations déjà faites sans SSR, pitySR = sans SR. Le SSR passe avant le SR garanti. */
export function tirerRarete(rng, pity, pitySR = 0, premier = false) {
  const ssr = chanceSSR(pity, premier);
  if (ssr >= 1) return 'SSR';
  const x = rng();
  if (x < ssr) return 'SSR';
  if (x < ssr + chanceSR(pitySR)) return 'SR';
  return 'R';
}

/** Tire un personnage de la rareté donnée : 75 % classiques, 25 % Lumière / Ombre. */
export function tirerPerso(rng, rarete) {
  const pool = PERSONNAGES.filter((p) => p.rarete === rarete);
  const rares = pool.filter((p) => p.element === 'lumiere' || p.element === 'ombre');
  const classiques = pool.filter((p) => !rares.includes(p));
  const choix = rares.length && (!classiques.length || rng() < ECO.partRares) ? rares : classiques;
  return hasard(rng, choix);
}

/**
 * Fait n invocations pour un joueur (déjà payées ou gratuites). Applique pity, doublons et historique.
 * Le compteur de SR est gardé d'une invocation à l'autre : dix x1 valent une x10.
 * Renvoie la liste des résultats : { perso, nouveau, etoiles, cristaux }.
 * Option de test : rarete force la rareté de chaque tirage, sans toucher à la pity.
 * imposes : liste de n { rarete, perso } déjà tirés (jeu web : invocation de départ, bannière) ; la pity suit leurs raretés.
 */
export function invoquer(userId, n, rng = Math.random, { rarete: forcee, imposes = null } = {}) {
  return db.transaction(() => {
    const j = db.joueur(userId);
    let pity = j.pity_counter, pitySR = j.pity_sr, premier = sansSSR(userId), cristaux = 0;
    const tirages = [];
    for (let i = 0; i < n; i++) {
      const rarete = imposes?.[i].rarete ?? forcee ?? tirerRarete(rng, pity, pitySR, premier);
      if (rarete === 'SSR') premier = false;
      if (!forcee) {
        pity = rarete === 'SSR' ? 0 : pity + 1;
        // Un SSR tombé à la place du SR garanti : le compteur reste au maximum, le SR vient juste après
        pitySR = rarete === 'SR' ? 0 : Math.min(pitySR + 1, ECO.pitySR - 1);
      }
      tirages.push({ rarete, perso: imposes?.[i].perso ?? tirerPerso(rng, rarete) });
    }
    const res = tirages.map(({ perso }) => {
      const ex = db.perso(userId, perso.id);
      if (!ex) { db.ajouterPerso(userId, perso.id); db.noterInvocation(userId, perso.id, perso.rarete); return { perso, nouveau: true, etoiles: 1, cristaux: 0 }; }
      db.noterInvocation(userId, perso.id, perso.rarete);
      if (ex.stars < ECO.etoilesMax) { db.eveiller(ex.id); return { perso, nouveau: false, etoiles: ex.stars + 1, cristaux: 0 }; }
      const gain = RARETES[perso.rarete].doublon;
      cristaux += gain;
      return { perso, nouveau: false, etoiles: ex.stars, cristaux: gain };
    });
    db.majJoueur(userId, { pity_counter: pity, pity_sr: pitySR, total_summons: j.total_summons + n, crystals: j.crystals + cristaux });
    return res;
  });
}

/** Retire le prix d'une invocation. Renvoie false si le joueur n'a pas assez de Cristaux. */
export function payer(userId, prix) {
  return db.transaction(() => {
    const j = db.joueur(userId);
    if (j.crystals < prix) return false;
    db.majJoueur(userId, { crystals: j.crystals - prix });
    return true;
  });
}
