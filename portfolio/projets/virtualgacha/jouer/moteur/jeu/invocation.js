// Copie de src/jeu/invocation.js du bot, faite par « npm run web » : ne pas modifier ici.
// Invocation : tirage des personnages, pity, doublons (éveils ou Cristaux).
import { PERSONNAGES } from './personnages.js';
import { RARETES, ECO } from './regles.js';
import * as db from '../db.js';

const hasard = (rng, liste) => liste[Math.floor(rng() * liste.length)];

/**
 * Chance de SSR de la prochaine invocation. pity = invocations déjà faites sans SSR.
 * Pity douce : à partir de la ECO.pityDouce-ième invocation, la chance monte de façon linéaire
 * jusqu'à 100 % à la ECO.pity-ième (pity dure).
 */
export function chanceSSR(pity) {
  const n = pity + 1, base = RARETES.SSR.taux;
  if (n >= ECO.pity) return 1;
  if (n < ECO.pityDouce) return base;
  return base + ((1 - base) * (n - ECO.pityDouce + 1)) / (ECO.pity - ECO.pityDouce + 1);
}

/** Tire une rareté. pity = invocations déjà faites sans SSR. */
export function tirerRarete(rng, pity, minSR = false) {
  const ssr = chanceSSR(pity);
  if (ssr >= 1) return 'SSR';
  const x = rng();
  if (x < ssr) return 'SSR';
  if (minSR || x < ssr + RARETES.SR.taux) return 'SR';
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
 * Une invocation x10 garantit au moins un SR (sur la dernière si besoin).
 * Renvoie la liste des résultats : { perso, nouveau, etoiles, cristaux }.
 * Option de test : rarete force la rareté de chaque tirage, sans toucher à la pity.
 */
export function invoquer(userId, n, rng = Math.random, { rarete: forcee } = {}) {
  return db.transaction(() => {
    const j = db.joueur(userId);
    let pity = j.pity_counter, cristaux = 0;
    const tirages = [];
    for (let i = 0; i < n; i++) {
      const dernierX10 = n >= 10 && i === n - 1 && !tirages.some((t) => t.rarete !== 'R');
      const rarete = forcee ?? tirerRarete(rng, pity, dernierX10);
      if (!forcee) pity = rarete === 'SSR' ? 0 : pity + 1;
      tirages.push({ rarete, perso: tirerPerso(rng, rarete) });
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
    db.majJoueur(userId, { pity_counter: pity, total_summons: j.total_summons + n, crystals: j.crystals + cristaux });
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
