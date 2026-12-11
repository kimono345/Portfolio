// Blackjack : sabot de 6 jeux, le croupier tire jusqu'à 17 (il s'arrête sur tous les 17),
// un blackjack naturel paie 3 contre 2, doubler possible sur les deux premières cartes.

const RANGS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const COULEURS = ['♠', '♥', '♦', '♣'];
export const COTE_BLACKJACK = 2.5;

/** 6 jeux de 52 cartes mélangés (Fisher-Yates). */
export function sabot(jeux = 6) {
  const cartes = [];
  for (let i = 0; i < jeux; i++) for (const c of COULEURS) for (const r of RANGS) cartes.push({ r, c });
  for (let i = cartes.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1));
    [cartes[i], cartes[k]] = [cartes[k], cartes[i]];
  }
  return cartes;
}

/** Total d'une main ; les as valent 11 tant qu'on ne dépasse pas 21 (main « souple »). */
export function total(main) {
  let t = 0, as = 0;
  for (const { r } of main) {
    if (r === 'A') { t += 11; as++; } else t += ['J', 'Q', 'K'].includes(r) ? 10 : Number(r);
  }
  while (t > 21 && as) { t -= 10; as--; }
  return { t, souple: as > 0 };
}

export const blackjack = (main) => main.length === 2 && total(main).t === 21;
const FIGURE = { J: 'V', Q: 'D', K: 'R' }; // Valet, Dame, Roi
export const carteTexte = ({ r, c }) => `\`${FIGURE[r] ?? r}${c}\``;
export const mainTexte = (main, cachee = false) => main.map((x, i) => (cachee && i === 1 ? '`??`' : carteTexte(x))).join(' ');

/** Le croupier tire tant qu'il a moins de 17. Renvoie les cartes tirées (pour l'animation). */
export function jeuCroupier(partie) {
  const tirees = [];
  while (total(partie.croupier).t < 17) {
    const c = partie.sabot.pop();
    partie.croupier.push(c);
    tirees.push(c);
  }
  return tirees;
}

/**
 * Résultat final : combien la banque rend au joueur (mise totale comprise).
 * issue : blackjack | gagne | egalite | perdu | depasse
 */
export function issue(partie) {
  const mise = partie.miseTotale;
  const j = total(partie.joueur).t, d = total(partie.croupier).t;
  const bjJ = blackjack(partie.joueur), bjD = blackjack(partie.croupier);
  if (j > 21) return { type: 'depasse', retour: 0, texte: 'Tu dépasses 21…' };
  if (bjJ && bjD) return { type: 'egalite', retour: mise, texte: 'Deux blackjacks · égalité' };
  if (bjJ) return { type: 'blackjack', retour: Math.floor(mise * COTE_BLACKJACK), texte: '**BLACKJACK !** ×2,5' };
  if (bjD) return { type: 'perdu', retour: 0, texte: 'Le croupier a un blackjack…' };
  if (d > 21) return { type: 'gagne', retour: mise * 2, texte: '**Le croupier saute !**' };
  if (j > d) return { type: 'gagne', retour: mise * 2, texte: `**Gagné !** ${j} contre ${d}` };
  if (j === d) return { type: 'egalite', retour: mise, texte: `Égalité à ${j} · mise rendue` };
  return { type: 'perdu', retour: 0, texte: `Perdu… ${j} contre ${d}` };
}
