// Roulette européenne : 37 cases (0 à 36). Le 0 est vert et fait perdre tous les paris simples.
// Taux de redistribution : 97,3 % pour tous les paris.

const ROUGES = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

export const couleur = (n) => (n === 0 ? 'vert' : ROUGES.has(n) ? 'rouge' : 'noir');
export const pastille = (n) => ({ vert: '🟢', rouge: '🔴', noir: '⚫' })[couleur(n)];
export const affiche = (n) => `${pastille(n)} ${n}`;

/** cote = ce que rapporte la mise en cas de victoire (mise comprise). */
export const PARIS = {
  rouge: { nom: '🔴 Rouge', cote: 2, gagne: (n) => couleur(n) === 'rouge' },
  noir: { nom: '⚫ Noir', cote: 2, gagne: (n) => couleur(n) === 'noir' },
  pair: { nom: 'Pair', cote: 2, gagne: (n) => n !== 0 && n % 2 === 0 },
  impair: { nom: 'Impair', cote: 2, gagne: (n) => n % 2 === 1 },
  manque: { nom: '1 à 18', cote: 2, gagne: (n) => n >= 1 && n <= 18 },
  passe: { nom: '19 à 36', cote: 2, gagne: (n) => n >= 19 },
  d1: { nom: '1re douzaine (1-12)', cote: 3, gagne: (n) => n >= 1 && n <= 12 },
  d2: { nom: '2e douzaine (13-24)', cote: 3, gagne: (n) => n >= 13 && n <= 24 },
  d3: { nom: '3e douzaine (25-36)', cote: 3, gagne: (n) => n >= 25 },
  numero: { nom: 'Numéro', cote: 36, gagne: (n, numero) => n === numero },
};

export const tirer = () => Math.floor(Math.random() * 37);

export const nomPari = (pari, numero) => (pari === 'numero' ? `Numéro ${affiche(numero)}` : PARIS[pari].nom);
