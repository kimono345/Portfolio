// Machine à sous : 3 rouleaux indépendants, 7 symboles dont un joker ⭐.
//
// Règles :
//  - Trois identiques → gros gain. Le joker ⭐ complète un triple (🍒 ⭐ 🍒 = trois cerises).
//  - Deux identiques (n'importe où, sans joker) → petit gain ; 🍒🍒 et 🍋🍋 remboursent la mise.
//  - Trois vrais 7️⃣ (sans joker) → en plus, la cagnotte commune du serveur (voir banque.js).
//
// Calcul exact (toutes les combinaisons) : 95,8 % des mises rendues + 1 % versé à la cagnotte.
// 24 % des tours gagnent (×2,15 en moyenne), 20 % remboursent, triple 1 tour sur 16.

export const SYMBOLES = [
  { id: 'cerise', s: '🍒', nom: 'cerises', poids: 22, triple: 3, paire: 1 },
  { id: 'citron', s: '🍋', nom: 'citrons', poids: 20, triple: 3, paire: 1 },
  { id: 'raisin', s: '🍇', nom: 'raisins', poids: 18, triple: 4, paire: 2 },
  { id: 'cloche', s: '🔔', nom: 'cloches', poids: 15, triple: 7, paire: 2 },
  { id: 'diamant', s: '💎', nom: 'diamants', poids: 11, triple: 12, paire: 3 },
  { id: 'sept', s: '7️⃣', nom: 'sept', poids: 9, triple: 25, paire: 4 },
  { id: 'joker', s: '⭐', nom: 'jokers', poids: 5, triple: 60, paire: 0 },
];
const JOKER = SYMBOLES.at(-1);
const TOTAL = SYMBOLES.reduce((s, x) => s + x.poids, 0);

export function symbole() {
  let r = Math.random() * TOTAL;
  for (const x of SYMBOLES) if ((r -= x.poids) < 0) return x;
  return SYMBOLES[0];
}

export const tirer = () => [symbole(), symbole(), symbole()];

/** Ce que rapporte un tour (mise comprise). */
export const gain = (mise, res) => Math.floor(mise * res.multi);

/**
 * Résultat d'un tour : multiplicateur de la mise (0 = perdu, 1 = remboursé),
 * texte, rouleaux qui comptent, et jackpot = trois vrais 7️⃣.
 */
export function resultat(rouleaux) {
  const autres = rouleaux.filter((x) => x !== JOKER);
  const positions = (sym) => rouleaux.flatMap((x, i) => (x === sym || x === JOKER ? [i] : []));

  if (!autres.length) return { multi: JOKER.triple, texte: 'Trois jokers !', gagnants: [0, 1, 2] };

  if (autres.every((x) => x === autres[0])) {
    const sym = autres[0];
    const avecJoker = autres.length < 3;
    return {
      multi: sym.triple,
      texte: `Trois ${sym.nom}${avecJoker ? ' (avec ⭐)' : ''} !`,
      jackpot: sym.id === 'sept' && !avecJoker,
      gagnants: positions(sym),
    };
  }

  // Le joker ne fait pas de paire : seules deux vraies figures identiques comptent
  const paire = autres.find((x, i) => autres.indexOf(x) !== i);
  if (paire) {
    return {
      multi: paire.paire,
      texte: paire.paire === 1 ? `Deux ${paire.nom} · mise rendue` : `Deux ${paire.nom} !`,
      gagnants: rouleaux.flatMap((x, i) => (x === paire ? [i] : [])),
    };
  }
  return { multi: 0, texte: 'Pas de combinaison', gagnants: [] };
}
