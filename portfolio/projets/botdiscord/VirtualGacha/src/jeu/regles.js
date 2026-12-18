// Règles fixes du jeu : raretés, éléments, rôles, économie.
import { readFileSync } from 'node:fs';

export const RARETES = {
  R: { nom: 'R', etoiles: 3, emoji: '🔹', couleur: 0x5dade2, mult: 1.0, taux: 0.90, doublon: 10 },
  SR: { nom: 'SR', etoiles: 4, emoji: '🔸', couleur: 0xa569bd, mult: 1.3, taux: 0.09, doublon: 40 },
  SSR: { nom: 'SSR', etoiles: 5, emoji: '🌟', couleur: 0xf5b041, mult: 1.9, taux: 0.01, doublon: 200 },
};
export const ORDRE_RARETES = ['SSR', 'SR', 'R'];

// Emojis de l'application (icônes pixel art, voir scripts/elements.mjs) : nom → id. Secours : emoji Unicode.
const EMOJIS = (() => { try { return JSON.parse(readFileSync(new URL('./emojis.json', import.meta.url), 'utf8')); } catch { return {}; } })();
/** Icône pixel art : emoji (texte) et emojiMenu (objet pour les menus déroulants), Unicode en secours. */
function icone(nom, unicode) {
  const id = EMOJIS[nom];
  return { unicode, emoji: id ? `<:${nom}:${id}>` : unicode, emojiMenu: id ? { id, name: nom } : { name: unicode } };
}
const element = (cle, nom, unicode, rare) => ({ nom, rare, ...icone(`el_${cle}`, unicode) });

export const ELEMENTS = {
  feu: element('feu', 'Feu', '🔥', false),
  eau: element('eau', 'Eau', '💧', false),
  nature: element('nature', 'Nature', '🌿', false),
  lumiere: element('lumiere', 'Lumière', '☀️', true),
  ombre: element('ombre', 'Ombre', '🌑', true),
};

/** Les 5 classes, dans l'ordre d'affichage d'une équipe. */
export const ROLES = {
  dps: { nom: 'DPS', ...icone('ro_dps', '⚔️') },
  debuffer: { nom: 'Debuffer', ...icone('ro_debuffer', '☠️') },
  controller: { nom: 'Controller', ...icone('ro_controller', '⛓️') },
  support: { nom: 'Support', ...icone('ro_support', '✨') },
  healer: { nom: 'Healer', ...icone('ro_healer', '💚') },
};
const ORDRE_ROLES = Object.keys(ROLES);
/** Trie des personnages par classe. */
export const parClasse = (a, b) => ORDRE_ROLES.indexOf(a.role) - ORDRE_ROLES.indexOf(b.role);

export const ECO = {
  prixInvocation: 100,
  prixX10: 1000,
  pityDouce: 50,        // dès la 50e invocation sans SSR, la chance de SSR monte à chaque essai…
  pity: 80,             // …jusqu'à 100 % : SSR garanti à la 80e au plus
  premierDouce: 30,     // tant qu'un joueur n'a aucun SSR : la chance monte dès la 30e invocation…
  premierSSR: 40,       // …et le premier SSR est garanti à la 40e
  pityDouceSR: 8,       // même principe pour les SR, compteur caché : la chance monte dès la 8e invocation sans SR…
  pitySR: 10,           // …SR garanti à la 10e
  partRares: 0.25,      // dans chaque rareté : 25 % pour Lumière / Ombre
  etoilesMax: 6,          // colonne stars : 6 = éveil +5
  daily: 400,
  dailySerie: 20,       // +20 par jour de série
  dailySerieMax: 100,
  dailyOr: 1000,
  joursBonus: 7,        // les 7 premiers jours, le /daily est doublé
  duelsRecompenses: 3,  // duels récompensés par jour
  duelGagne: { cristaux: 80, or: 300 },
  duelPerdu: { cristaux: 30, or: 100 },
  // Niveaux : passer du niveau n à n+1 coûte orNiveau × n × multiplicateur de rareté.
  orNiveau: 50,
  coutRarete: { R: 1, SR: 1.5, SSR: 2 },
  // Tour : 10 victoires récompensées par jour (les défaites ne comptent pas).
  tourVictoiresJour: 10,
  tourOrBase: 200,
  tourOrParEtage: 20,
  tourPalier: 5,          // Cristaux tous les 5 étages, la première fois
  tourCristauxPalier: 150,
  tourCristauxBoss: 400,  // boss : tous les 10 étages
  // Quêtes journalières : 3 par jour, Cristaux pour chacune, Or quand les 3 sont faites.
  quetesParJour: 3,
  queteCristaux: 150,
  quetesBonusOr: 500,
};

/** Niveau maximum selon l'éveil (colonne stars) : +0 → 10, +1 → 15, +2 → 20, +3 → 25, +4 → 30, +5 → 35. */
export const niveauMax = (stars) => 5 + 5 * stars;
/** Or pour passer du niveau n au niveau n+1. */
export const coutNiveau = (rarete, n) => Math.round(ECO.orNiveau * n * ECO.coutRarete[rarete]);

export const CRISTAL = '💎';
export const OR = '🪙';
// Affichage : les étoiles montrent la RARETÉ (R ★★★, SR ★★★★, SSR ★★★★★) ; l'éveil (colonne stars, 1 à 6,
// +1 par doublon) s'affiche « éveil +0 » à « éveil +5 ».
/** Étoiles de rareté : ★★★★★ pour une SSR. */
export const etoilesRarete = (rarete) => '★'.repeat(RARETES[rarete].etoiles);
/** Niveau d'éveil affiché (0 à 5) à partir de la colonne stars (1 à 6). */
export const eveil = (stars) => stars - 1;
/** « éveil +2 » */
export const txtEveil = (stars) => `éveil +${eveil(stars)}`;
