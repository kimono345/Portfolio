// Copie de src/jeu/progression.js du bot, faite par « npm run web » : ne pas modifier ici.
// Progression des personnages : niveaux achetés avec de l'Or, plafonnés par l'éveil (par l'ascension dans le jeu web).
import * as db from '../db.js';
import { personnage } from './personnages.js';
import { niveauMax, coutNiveau } from './regles.js';

/** Niveau maximum d'un personnage : selon son éveil, ou selon son ascension dans le jeu web (0 à 5, absente sur Discord). */
export const plafondDe = (row) => niveauMax(row.ascension === undefined ? row.stars : row.ascension + 1);

/** Or pour passer du niveau `de` au niveau `a`. */
export function coutTotal(rarete, de, a) {
  let t = 0;
  for (let n = de; n < a; n++) t += coutNiveau(rarete, n);
  return t;
}

/**
 * Niveau atteignable : +n niveaux (ou 'max'), dans la limite du plafond et de l'Or disponible.
 * → { niveau, cout, plafond, voulu }
 */
export function calculer(row, or, n) {
  const { rarete } = personnage(row.character_id);
  const plafond = plafondDe(row);
  const voulu = n === 'max' ? plafond : Math.min(plafond, row.level + n);
  let niveau = row.level, cout = 0;
  while (niveau < voulu && cout + coutNiveau(rarete, niveau) <= or) { cout += coutNiveau(rarete, niveau); niveau++; }
  return { niveau, cout, plafond, voulu };
}

/**
 * Monte un personnage de n niveaux (ou 'max'). Si l'Or ne suffit pas pour tout, monte autant que possible.
 * → { ok: true, avant, apres, cout } ou { ok: false, raison: 'introuvable' | 'plafond' | 'or', manque }
 */
export function ameliorer(userId, rowId, n) {
  return db.transaction(() => {
    const row = db.persoParId(rowId);
    const j = db.joueur(userId);
    if (!row || !j || row.user_id !== userId) return { ok: false, raison: 'introuvable' };
    const c = calculer(row, j.gold, n);
    if (row.level >= c.plafond) return { ok: false, raison: 'plafond' };
    if (c.niveau === row.level) return { ok: false, raison: 'or', manque: coutNiveau(personnage(row.character_id).rarete, row.level) - j.gold };
    db.majJoueur(userId, { gold: j.gold - c.cout });
    db.majNiveau(row.id, c.niveau);
    return { ok: true, avant: row.level, apres: c.niveau, cout: c.cout };
  });
}
