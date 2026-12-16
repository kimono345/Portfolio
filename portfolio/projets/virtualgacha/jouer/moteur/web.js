// Règles propres au jeu web : départ, x10 offerte, coffre, achat d'une invocation et entraînement. Le reste vient du bot (dossier jeu/).
import * as db from './db.js';
import { ECO, parClasse } from './jeu/regles.js';
import { PERSONNAGES } from './jeu/personnages.js';
import { pourCombat, versMoteur, slotsDe } from './jeu/equipe.js';
import { jourDe } from './jeu/compte.js';
import { derouler, choixValide, EQUILIBRAGE, REGLES_RAPIDES } from './jeu/battle.js';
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

// ── Débuts : objectifs payés une seule fois, et calendrier de 7 jours
const niveauHaut = () => Math.max(0, ...db.persos(MOI).map((p) => p.level));
const gagne = (niveau) => Number(db.joueur()[`gain_${niveau}`] !== null); // date de la dernière victoire payée : vide tant qu'on n'a jamais gagné
/** etat() → avancement ; cible : valeur à atteindre. Tout se lit dans la sauvegarde, une ancienne partie est donc payée aussi. */
export const PARCOURS = [
  { id: 'invoquer10', nom: 'Faire 10 invocations', cible: 10, cristaux: 100, or: 0, ou: 'invocation', etat: () => db.joueur().total_summons },
  { id: 'equipe4', nom: 'Remplir les 4 places de ton équipe', cible: 4, cristaux: 100, or: 0, ou: 'equipe', etat: () => slotsDe(MOI).filter(Boolean).length },
  { id: 'facile', nom: 'Gagner l’entraînement Facile', cible: 1, cristaux: 200, or: 500, ou: 'equipe', etat: () => gagne('facile') },
  { id: 'niveau5', nom: 'Monter un héros au niveau 5', cible: 5, cristaux: 150, or: 500, ou: 'collection', etat: niveauHaut },
  { id: 'eveil1', nom: 'Éveiller un héros grâce à un doublon', cible: 1, cristaux: 100, or: 0, ou: 'invocation', etat: () => Number(db.persos(MOI).some((p) => p.stars > 1)) },
  { id: 'normal', nom: 'Gagner l’entraînement Normal', cible: 1, cristaux: 300, or: 1000, ou: 'equipe', etat: () => gagne('normal') },
  { id: 'niveau10', nom: 'Monter un héros au niveau 10', cible: 10, cristaux: 250, or: 1000, ou: 'collection', etat: niveauHaut },
  { id: 'heros15', nom: 'Avoir 15 héros différents', cible: 15, cristaux: 300, or: 0, ou: 'invocation', etat: () => db.persos(MOI).length },
  { id: 'difficile', nom: 'Gagner l’entraînement Difficile', cible: 1, cristaux: 500, or: 2000, ou: 'equipe', etat: () => gagne('difficile') },
];
/** Une case par jour de jeu : un jour manqué ne fait rien perdre. */
export const CALENDRIER = [{ cristaux: 200 }, { or: 2000 }, { cristaux: 300 }, { or: 3000 }, { cristaux: 300 }, { or: 5000 }, { cristaux: 1000 }];

/** Objectifs avec leur avancement : { ...objectif, n, fait, pris }. */
export function parcours() {
  const pris = db.joueur().parcours;
  return PARCOURS.map((o) => { const n = Math.min(o.cible, o.etat()); return { ...o, n, fait: n >= o.cible, pris: pris.includes(o.id) }; });
}
export const casePrete = () => { const j = db.joueur(); return j.calendrier < CALENDRIER.length && j.calendrier_jour !== jourDe(); };
/** Récompenses de début à prendre tout de suite. */
export const aPrendre = () => parcours().filter((o) => o.fait && !o.pris).length + Number(casePrete());
export const debutsFinis = () => db.joueur().calendrier >= CALENDRIER.length && parcours().every((o) => o.pris);

const verser = ({ cristaux = 0, or = 0 }, champs) => { const j = db.joueur(); db.majJoueur(MOI, { ...champs, crystals: j.crystals + cristaux, gold: j.gold + or }); return { cristaux, or }; };
/** Verse un objectif atteint. Renvoie { cristaux, or }, ou null s'il n'est pas atteint ou déjà payé. */
export function prendreObjectif(id) {
  return db.transaction(() => { const o = parcours().find((x) => x.id === id); return o?.fait && !o.pris ? verser(o, { parcours: [...db.joueur().parcours, id] }) : null; });
}
export function prendreCase() {
  return db.transaction(() => { if (!casePrete()) return null; const n = db.joueur().calendrier; return verser(CALENDRIER[n], { calendrier: n + 1, calendrier_jour: jourDe() }); });
}

// ── Entraînement
/** Mêmes ennemis que /entrainement sur Discord (src/commands/entrainement.js). Récompense : première victoire du jour, propre au jeu web. */
export const NIVEAUX = {
  facile: { nom: 'Facile', level: 1, raretes: ['R', 'R', 'R', 'R'], ennemis: '4 R de niveau 1', cristaux: 20, or: 300 },
  normal: { nom: 'Normal', level: 10, raretes: ['R', 'R', 'R', 'SR'], ennemis: '3 R et 1 SR de niveau 10', cristaux: 40, or: 600 },
  difficile: { nom: 'Difficile', level: 20, raretes: ['R', 'SR', 'SR', 'SSR'], ennemis: '1 R, 2 SR et 1 SSR de niveau 20', cristaux: 60, or: 1000 },
};
export const gainPret = (niveau) => db.joueur()[`gain_${niveau}`] !== jourDe();

function equipeAdverse({ raretes, level }, rng) {
  const choix = [];
  for (const r of raretes) { const pool = PERSONNAGES.filter((p) => p.rarete === r && !choix.includes(p)); choix.push(pool[Math.floor(rng() * pool.length)]); }
  return choix.sort(parClasse).map((p) => ({ id: p.id, level, stars: 1 }));
}

/** Combat rejoué depuis la sauvegarde jusqu'au dernier choix : { ...données, jeu, etat }. null s'il n'y en a pas, ou s'il date d'anciennes règles. */
export function reprendre() {
  const p = db.partie();
  if (!p) return null;
  if (p.equilibrage === EQUILIBRAGE) {
    p.jeu = derouler(versMoteur(p.equipes[0]), versMoteur(p.equipes[1]), p.seed, true, REGLES_RAPIDES);
    p.etat = p.jeu.next();
    if (p.choix.every((c) => { if (p.etat.done || !choixValide(p.etat.value, c)) return false; p.etat = p.jeu.next(c); return true; }) && !p.etat.done) return p;
  }
  db.transaction(() => db.supprimerPartie());
  return null;
}

/** Nouveau combat contre une équipe au hasard. Renvoie false si l'équipe du joueur est vide. */
export function commencer(niveau, rng = Math.random) {
  return db.transaction(() => {
    const moi = pourCombat(MOI);
    if (!moi.length) return false;
    db.majPartie(MOI, { equipes: [moi, equipeAdverse(NIVEAUX[niveau], rng)], seed: Math.floor(rng() * 2 ** 31), niveau, equilibrage: EQUILIBRAGE, choix: [] });
    return true;
  });
}
export const abandonner = () => db.transaction(() => db.supprimerPartie());

/**
 * Joue un choix ('a:B0', 'c', 'c:A1', 'ia', ou 'auto' pour finir) et l'enregistre. Si le combat se termine, il est effacé et la récompense donnée.
 * Renvoie { gain } (gain : { cristaux, or } ou null), ou null si le combat a changé dans un autre onglet ou si le choix est impossible.
 */
export function jouer(p, choix) {
  return db.transaction(() => {
    const s = db.partie();
    if (!s || s.seed !== p.seed || s.choix.length !== p.choix.length || p.etat.done || !choixValide(p.etat.value, choix)) return null;
    p.etat = p.jeu.next(choix);
    p.choix.push(choix);
    if (!p.etat.done) { db.majPartie(MOI, { ...s, choix: p.choix }); return { gain: null }; }
    db.supprimerPartie();
    if (p.etat.value.gagnant !== 'A' || !gainPret(p.niveau)) return { gain: null };
    const j = db.joueur(), { cristaux, or } = NIVEAUX[p.niveau];
    db.majJoueur(MOI, { crystals: j.crystals + cristaux, gold: j.gold + or, [`gain_${p.niveau}`]: jourDe() });
    return { gain: { cristaux, or } };
  });
}
