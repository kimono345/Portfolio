// Mises, gains, /daily, aide de secours et dons : toute la circulation des jetons.
import * as db from '../db.js';

export const MISE_MIN = 10;
export const DAILY = { base: 500, parJour: 100, serieMax: 7, attenteMs: 20 * 3600e3, perteSerieMs: 48 * 3600e3 };
export const SECOURS = { montant: 100, attenteMs: 3600e3 };

/**
 * Retire la mise du compte au début d'une partie (ou de `parties` parties d'un coup, même mise chacune).
 * Renvoie { joueur } ou { erreur, fauche } (fauche = plus assez pour la mise minimum).
 */
export function miser(user, mise, parties = 1) {
  return db.transaction(() => {
    const j = db.joueur(user);
    const total = mise * parties;
    if (!Number.isInteger(mise) || mise < MISE_MIN) return { erreur: `La mise minimum est de **${MISE_MIN}** 🪙.` };
    if (total > j.jetons) {
      const detail = parties > 1 ? ` Il en faut **${total.toLocaleString('fr-FR')}** pour ${parties} tours.` : '';
      return { erreur: `Tu n'as que **${j.jetons.toLocaleString('fr-FR')}** 🪙.${detail}`, fauche: j.jetons < MISE_MIN };
    }
    j.jetons -= total;
    j.parties += parties;
    j.mise_totale += total;
    db.sauver(j);
    return { joueur: j };
  });
}

/** Mise supplémentaire en cours de partie (ex : doubler au blackjack), sans compter une nouvelle partie. */
export function rajouter(user, montant) {
  return db.transaction(() => {
    const j = db.joueur(user);
    if (montant > j.jetons) return { erreur: `Il te faut **${montant.toLocaleString('fr-FR')}** 🪙 de plus.` };
    j.jetons -= montant;
    j.mise_totale += montant;
    db.sauver(j);
    return { joueur: j };
  });
}

/**
 * Fin de partie : verse `retour` (0 si perdu, la mise si égalité, mise × cote si gagné)
 * et met à jour les statistiques avec le résultat net (retour − mise).
 */
export function regler(user, mise, retour, { plusGros } = {}) {
  return db.transaction(() => {
    const j = db.joueur(user);
    const net = retour - mise;
    j.jetons += retour;
    // plusGros : meilleur gain d'un seul tour quand on en règle plusieurs d'un coup
    if (plusGros > 0) j.plus_gros_gain = Math.max(j.plus_gros_gain, plusGros);
    if (net > 0) { j.gagne_total += net; if (plusGros === undefined) j.plus_gros_gain = Math.max(j.plus_gros_gain, net); }
    if (net < 0) j.perdu_total += -net;
    db.sauver(j);
    return { joueur: j, net };
  });
}

// ─── Cagnotte commune (jackpot de la machine à sous) ─────────────────────────

export const CAGNOTTE = { depart: 2000, part: 0.01, miseEntiere: 1000 };

/** Montant actuel de la cagnotte (créée au montant de départ la première fois). */
export function montantCagnotte() {
  const m = db.cagnotte();
  if (m !== null) return Math.floor(m);
  db.fixerCagnotte(CAGNOTTE.depart);
  return CAGNOTTE.depart;
}

/** Verse 1 % des mises dans la cagnotte. */
export const alimenterCagnotte = (mises) => db.fixerCagnotte((db.cagnotte() ?? CAGNOTTE.depart) + mises * CAGNOTTE.part);

/**
 * Trois vrais 7️⃣ : le joueur gagne la cagnotte, entière à partir de 1 000 🪙 de mise,
 * sinon une part proportionnelle (mise 100 → 10 %). Le reste reste dans la cagnotte,
 * qui repart au minimum du montant de départ. Renvoie la somme gagnée (déjà versée).
 */
export function gagnerCagnotte(user, mise) {
  return db.transaction(() => {
    const total = db.cagnotte() ?? CAGNOTTE.depart;
    const part = Math.floor(total * Math.min(1, mise / CAGNOTTE.miseEntiere));
    db.fixerCagnotte(Math.max(CAGNOTTE.depart, total - part));
    const j = db.joueur(user);
    j.jetons += part;
    j.gagne_total += part;
    j.plus_gros_gain = Math.max(j.plus_gros_gain, part);
    db.sauver(j);
    return part;
  });
}

// ─── /daily ─────────────────────────────────────────────────────────────────

/** État du daily : disponible ? dans combien de temps ? quelle série si on le prend maintenant ? */
export function etatDaily(j, maintenant = Date.now()) {
  const ecoule = maintenant - j.daily_dernier;
  const dispo = ecoule >= DAILY.attenteMs;
  const serie = ecoule > DAILY.perteSerieMs ? 1 : j.serie + 1;
  const montant = DAILY.base + DAILY.parJour * (Math.min(serie, DAILY.serieMax) - 1);
  return { dispo, prochain: j.daily_dernier + DAILY.attenteMs, serie, montant, serieCassee: j.serie > 0 && ecoule > DAILY.perteSerieMs };
}

export function daily(user) {
  return db.transaction(() => {
    const j = db.joueur(user);
    const e = etatDaily(j);
    if (!e.dispo) return { erreur: true, prochain: e.prochain, joueur: j };
    j.jetons += e.montant;
    j.serie = e.serie;
    j.daily_dernier = Date.now();
    db.sauver(j);
    return { joueur: j, ...e };
  });
}

// ─── Aide de secours (pour ne jamais rester bloqué à 0) ──────────────────────

export const secoursDispo = (j) => j.jetons < MISE_MIN && Date.now() - j.secours_dernier >= SECOURS.attenteMs;

export function secours(user) {
  return db.transaction(() => {
    const j = db.joueur(user);
    if (j.jetons >= MISE_MIN) return { erreur: 'L\'aide de secours est réservée à ceux qui n\'ont plus de quoi miser.' };
    if (!secoursDispo(j)) return { erreur: `Prochaine aide <t:${Math.ceil((j.secours_dernier + SECOURS.attenteMs) / 1000)}:R>.` };
    j.jetons += SECOURS.montant;
    j.secours_dernier = Date.now();
    db.sauver(j);
    return { joueur: j };
  });
}

// ─── Dons entre joueurs ─────────────────────────────────────────────────────

export function donner(de, a, montant) {
  return db.transaction(() => {
    const j = db.joueur(de);
    if (montant > j.jetons) return { erreur: `Tu n'as que **${j.jetons.toLocaleString('fr-FR')}** 🪙.` };
    const cible = db.joueur(a);
    j.jetons -= montant;
    cible.jetons += montant;
    db.sauver(j);
    db.sauver(cible);
    return { joueur: j, cible };
  });
}
