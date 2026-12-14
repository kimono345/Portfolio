// Règles fixes du jeu : raretés, éléments, rôles, économie.
import { readFileSync } from 'node:fs';

export const RARETES = {
  R: { nom: 'R', emoji: '🔹', couleur: 0x5dade2, mult: 1.0, taux: 0.90, doublon: 10 },
  SR: { nom: 'SR', emoji: '🔸', couleur: 0xa569bd, mult: 1.3, taux: 0.09, doublon: 40 },
  SSR: { nom: 'SSR', emoji: '🌟', couleur: 0xf5b041, mult: 1.7, taux: 0.01, doublon: 200 },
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

export const ROLES = {
  guerrier: { nom: 'Guerrier', ...icone('ro_guerrier', '⚔️') },
  mage: { nom: 'Mage', ...icone('ro_mage', '🔮') },
  tank: { nom: 'Tank', ...icone('ro_tank', '🛡️') },
  soigneur: { nom: 'Soigneur', ...icone('ro_soigneur', '💚') },
  support: { nom: 'Support', ...icone('ro_support', '✨') },
};

export const ECO = {
  prixInvocation: 100,
  prixX10: 1000,
  pityDouce: 50,        // dès la 50e invocation sans SSR, la chance de SSR monte à chaque essai…
  pity: 80,             // …jusqu'à 100 % : SSR garanti à la 80e au plus
  partRares: 0.25,      // dans chaque rareté : 25 % pour Lumière / Ombre
  etoilesMax: 5,
  daily: 150,
  dailySerie: 10,       // +10 par jour de série
  dailySerieMax: 50,
  dailyOr: 1000,
  joursBonus: 7,        // les 7 premiers jours, le /daily est doublé
  duelsRecompenses: 3,  // duels récompensés par jour
  duelGagne: { cristaux: 30, or: 300 },
  duelPerdu: { cristaux: 10, or: 100 },
  // Niveaux : passer du niveau n à n+1 coûte orNiveau × n × multiplicateur de rareté.
  orNiveau: 50,
  coutRarete: { R: 1, SR: 1.5, SSR: 2 },
  // Tour : 10 victoires récompensées par jour (les défaites ne comptent pas).
  tourVictoiresJour: 10,
  tourOrBase: 200,
  tourOrParEtage: 20,
  tourPalier: 5,          // Cristaux tous les 5 étages, la première fois
  tourCristauxPalier: 50,
  tourCristauxBoss: 150,  // boss : tous les 10 étages
  // Quêtes journalières : 3 par jour, Cristaux pour chacune, Or quand les 3 sont faites.
  quetesParJour: 3,
  queteCristaux: 50,
  quetesBonusOr: 500,
};

/** Niveau maximum selon les étoiles : 1★ 10, 2★ 15, 3★ 20, 4★ 25, 5★ 30. */
export const niveauMax = (stars) => 5 + 5 * stars;
/** Or pour passer du niveau n au niveau n+1. */
export const coutNiveau = (rarete, n) => Math.round(ECO.orNiveau * n * ECO.coutRarete[rarete]);

export const CRISTAL = '💎';
export const OR = '🪙';
export const etoiles = (n) => '★'.repeat(n) + '☆'.repeat(ECO.etoilesMax - n);
