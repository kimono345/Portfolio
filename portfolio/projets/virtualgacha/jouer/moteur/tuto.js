// Tuto des nouveaux joueurs (jeu web) : 9 quêtes, une à la fois, puis un gros cadeau. Les invocations payantes, le Signal du jour,
// le coffre, les missions, les cadeaux de début, le combat auto et la vitesse x5 s'ouvrent à la fin. Une partie commencée avant le tuto (joueur.libre) garde tout ouvert.
import * as db from './db.js';

const MOI = 'moi';
/** 400 invocations, et de quoi monter les nouveaux héros. Donné avec la dernière quête. */
export const CADEAU = { cristaux: 40000, or: 30000 };
const palier = (n) => db.joueur().palier_max >= n; // rang dans PALIERS : Facile 1 à 3 = 0 à 2, Normal 1 = 3
/** ou : écran où aller ('heros' : la fiche du héros affiché). fait() se lit dans la sauvegarde : ce qui est déjà fait compte. */
export const TUTO = [
  { id: 'depart', nom: 'Garder ton invocation de départ', aide: '10 héros offerts. Relance autant que tu veux, puis garde le tirage qui te plaît.', ou: 'invocation', fait: () => !db.joueur().offerte },
  { id: 'facile1', nom: 'Gagner Facile 1', aide: 'Ton équipe est déjà prête. Lance le combat, puis choisis tes attaques.', ou: 'entrainement', fait: () => palier(0) },
  { id: 'arme', nom: 'Équiper l’arme gagnée', aide: 'Touche ton arme, puis « Équiper », et choisis un héros.', ou: 'armes', fait: () => db.armes().some((a) => a.perso) },
  { id: 'niveau3', nom: 'Monter un héros au niveau 3', aide: 'Avec de l’Or, sur sa fiche. Chaque niveau augmente ses stats.', ou: 'heros', fait: () => db.persos(MOI).some((p) => p.level >= 3) },
  { id: 'facile2', nom: 'Gagner Facile 2', aide: 'Un peu plus dur : monte aussi le reste de ton équipe.', ou: 'entrainement', fait: () => palier(1) },
  { id: 'facile3', nom: 'Gagner Facile 3', aide: 'L’équipe d’en face a un héros SR.', ou: 'entrainement', fait: () => palier(2) },
  { id: 'normal1', nom: 'Gagner Normal 1', aide: 'Si tu perds, monte tes héros et réessaie : une défaite ne coûte rien.', ou: 'entrainement', fait: () => palier(3) },
  { id: 'golgoth', nom: 'Battre Golgoth en Normal', aide: 'Un boss de la Zone Exclusive, avec ses propres règles. Il donne un module.', ou: 'zone', fait: () => (db.joueur().zone['golgoth:0'] ?? 0) > 0 },
  { id: 'module', nom: 'Équiper le module gagné', aide: 'Touche ton module, puis « Équiper ». Chaque héros peut en porter 4.', ou: 'modules', fait: () => db.modules().some((m) => m.perso) },
].map((q) => ({ ...q, or: 500 }));

export const tutoFini = () => db.joueur().tuto >= TUTO.length;
/** Vrai si tout le jeu est ouvert. */
export const ouvert = () => !!db.joueur().libre || tutoFini();
/** Quête en cours : { ...quête, n (1 à 9), pret }, ou null quand le tuto est fini. */
export function quete() {
  const n = db.joueur().tuto, q = TUTO[n];
  return q ? { ...q, n: n + 1, pret: q.fait() } : null;
}
/** Prend la quête en cours et les suivantes déjà remplies. → { cristaux, or, fini }, ou null si elle n'est pas remplie. */
export function prendreQuete() {
  return db.transaction(() => {
    const j = db.joueur();
    let n = j.tuto, or = 0;
    while (TUTO[n]?.fait()) or += TUTO[n++].or;
    if (n === j.tuto) return null;
    const fini = n >= TUTO.length, g = { cristaux: fini ? CADEAU.cristaux : 0, or: or + (fini ? CADEAU.or : 0) };
    db.majJoueur(MOI, { tuto: n, crystals: j.crystals + g.cristaux, gold: j.gold + g.or });
    return { ...g, fini };
  });
}
