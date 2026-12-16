// Règles propres au jeu web : départ, x10 offerte, coffre et achat d'une invocation. Le reste vient du bot (dossier jeu/).
import * as db from './db.js';
import { ECO } from './jeu/regles.js';
import { invoquer, payer } from './jeu/invocation.js';

export const DEPART = { crystals: 2000, gold: 5000 };
export const COFFRE = { cristaux: 100, or: 500, delai: 4 * 3600 * 1000 };
const MOI = 'moi';

/** Crée la partie si ce navigateur n'en a pas encore. */
export function demarrer() {
  db.relire();
  if (!db.joueur()) db.creerJoueur(DEPART);
  // Horloge de l'appareil reculée : le coffre ne doit jamais attendre plus de 4 h
  if (db.joueur().coffre > Date.now() + COFFRE.delai) db.majJoueur(MOI, { coffre: Date.now() + COFFRE.delai });
}

/** Temps (ms) avant le prochain coffre, 0 s'il est prêt. */
export const attenteCoffre = (t = Date.now()) => Math.max(0, db.joueur().coffre - t);

/** Ouvre le coffre. Renvoie false s'il n'est pas prêt. */
export function ouvrirCoffre(t = Date.now()) {
  return db.transaction(() => {
    const j = db.joueur();
    if (attenteCoffre(t) > 0) return false;
    db.majJoueur(MOI, { crystals: j.crystals + COFFRE.cristaux, gold: j.gold + COFFRE.or, coffre: t + COFFRE.delai });
    return true;
  });
}

/** Paye et tire n personnages (1 ou 10), d'un seul coup : impossible de payer sans recevoir. Renvoie null s'il manque des Cristaux. */
export function acheter(n, rng = Math.random) {
  return db.transaction(() => {
    if (n === 10 && db.joueur().offerte) db.majJoueur(MOI, { offerte: 0 });
    else if (!payer(MOI, n === 10 ? ECO.prixX10 : ECO.prixInvocation)) return null;
    return invoquer(MOI, n, rng);
  });
}
