// Talismans, panoplies, gemmes, amélioration et voies (talents).
// Chaque effet modifie l'objet "st" (statistiques du joueur), voir stats.js.

import { ic } from './icones.js';

const pct = (x) => `${Math.round(x * 100)} %`;

// ─── Qualité d'un talisman (tirée au hasard à la forge) ─────────────────────
export const QUALITES = [
  { nom: 'Commun',     emoji: '⚪', mult: 1,   gemmes: 0, poids: 55, couleur: 0x9e9e9e },
  { nom: 'Rare',       emoji: '🔵', mult: 1.5, gemmes: 1, poids: 30, couleur: 0x2196f3 },
  { nom: 'Épique',     emoji: '🟣', mult: 2,   gemmes: 2, poids: 12, couleur: 0x9c27b0 },
  { nom: 'Légendaire', emoji: '🟠', mult: 3,   gemmes: 3, poids: 3,  couleur: 0xff9800 },
];
// Chaque pioche achetée améliore la forge : +30 % de poids pour Rare, Épique et Légendaire
export const BONUS_FORGE_PAR_PIOCHE = 0.3;

export const NB_EMPLACEMENTS = 3;

// ─── Panoplies : bonus quand on porte 2 ou 3 talismans différents de la même panoplie ──
export const PANOPLIES = {
  prospecteur: { nom: 'Prospecteur', emoji: '🍀', theme: 'Trouver des minerais rares',
    bonus2: { texte: '+20 % de chance', appliquer: (st) => { st.chance += 0.2; } },
    bonus3: { texte: 'Légendaires et mythiques toujours en double', appliquer: (st) => { st.doubleLegendaire = true; } } },
  speleologue: { nom: 'Spéléologue', emoji: '🧗', theme: 'Explorer et remonter vite',
    bonus2: { texte: 'Remontée −25 %', appliquer: (st) => { st.remonteeMult *= 0.75; } },
    bonus3: { texte: 'Insensible aux éboulements', appliquer: (st) => { st.immuneEboulement = true; } } },
  negociant: { nom: 'Négociant', emoji: '💼', theme: 'Vendre plus cher',
    bonus2: { texte: 'Commission du marchand −20 points', appliquer: (st) => { st.commission -= 0.2; } },
    bonus3: { texte: '+15 % sur toutes les ventes', appliquer: (st) => { st.venteMult += 0.15; } } },
  contremaitre: { nom: 'Contremaître', emoji: '👷', theme: 'Faire travailler les ouvriers',
    bonus2: { texte: 'Ouvriers +25 %', appliquer: (st) => { st.ouvriersMult += 0.25; } },
    bonus3: { texte: 'Caisse jusqu\'à 16 h', appliquer: (st) => { st.caisseMax = Math.max(st.caisseMax ?? 0, 16); } } },
  magmatique: { nom: 'Magmatique', emoji: '🌋', theme: 'Les profondeurs et le risque',
    bonus2: { texte: 'Événements 2× plus fréquents', appliquer: (st) => { st.evenementMult *= 2; } },
    bonus3: { texte: 'Événements toujours en ta faveur', appliquer: (st) => { st.evenementsPositifs = true; } } },
};

// ─── Talismans (p = puissance : qualité × amélioration) ─────────────────────
export const TALISMANS = [
  // 🍀 Prospecteur
  { id: 'oeil', nom: 'Œil du prospecteur', emoji: '👁️', panoplie: 'prospecteur',
    recette: { prix: 300, ingredients: { cuivre: 8, quartz: 1 } },
    effet: (p) => `+${pct(0.15 * p)} de chance`, appliquer: (st, p) => { st.chance += 0.15 * p; } },
  { id: 'boussole', nom: 'Boussole des filons', emoji: '🧭', panoplie: 'prospecteur',
    recette: { prix: 1500, ingredients: { cuivre: 10, argent: 8 } },
    effet: (p) => `Filons +${pct(0.5 * p)} plus fréquents, +${pct(0.05 * p)} de réussite`,
    appliquer: (st, p) => { st.filonProbaMult += 0.5 * p; st.filonReussite += 0.05 * p; } },
  { id: 'pendule', nom: 'Pendule du sourcier', emoji: '🪬', panoplie: 'prospecteur',
    recette: { prix: 3000, ingredients: { argent: 10, amethyste: 3 } },
    effet: (p) => `${pct(0.05 * p)} de chance de doubler un minerai rare ou mieux`, appliquer: (st, p) => { st.doubleRare += 0.05 * p; } },

  // 🧗 Spéléologue
  { id: 'corde', nom: 'Corde d\'escalade', emoji: '🪢', panoplie: 'speleologue',
    recette: { prix: 400, ingredients: { charbon: 10, cuivre: 4 } },
    effet: (p) => `Remontée −${pct(Math.min(0.6, 0.1 * p))}`, appliquer: (st, p) => { st.remonteeMult *= 1 - Math.min(0.6, 0.1 * p); } },
  { id: 'lanterne', nom: 'Lanterne de mineur', emoji: '🏮', panoplie: 'speleologue',
    recette: { prix: 1200, ingredients: { charbon: 12, argent: 6 } },
    effet: (p) => `+${(2 * p).toFixed(1).replace('.', ',')} s pour esquiver les éboulements`, appliquer: (st, p) => { st.esquiveMs += 2000 * p; } },
  { id: 'croc', nom: 'Croc de chauve-souris', emoji: '🦷', panoplie: 'speleologue',
    recette: { prix: 2500, ingredients: { granit: 25, raptor: 1 } },
    effet: (p) => `+${pct(0.15 * p)} d'XP`, appliquer: (st, p) => { st.xpMult += 0.15 * p; } },

  // 💼 Négociant
  { id: 'piece', nom: 'Pièce porte-bonheur', emoji: '💰', panoplie: 'negociant',
    recette: { prix: 6000, ingredients: { argent: 15, or: 6 } },
    effet: (p) => `Ventes +${pct(0.08 * p)}`, appliquer: (st, p) => { st.venteMult += 0.08 * p; } },
  { id: 'balance', nom: 'Balance truquée', emoji: '⚖️', panoplie: 'negociant',
    recette: { prix: 10000, ingredients: { or: 12, saphir: 2 } },
    effet: (p) => `Commission du marchand −${Math.round(5 * p)} points`, appliquer: (st, p) => { st.commission -= 0.05 * p; } },
  { id: 'contrat', nom: 'Contrat en or', emoji: '📜', panoplie: 'negociant',
    recette: { prix: 15000, ingredients: { or: 15, rubis: 1 } },
    effet: (p) => `Prime de ${pct(0.05 * p)} de la valeur de chaque minerai miné, versée en argent`, appliquer: (st, p) => { st.primeMinage += 0.05 * p; } },

  // 👷 Contremaître
  { id: 'sifflet', nom: 'Sifflet du chef', emoji: '📯', panoplie: 'contremaitre',
    recette: { prix: 400, ingredients: { pierre: 10, charbon: 6 } },
    effet: (p) => `Ouvriers +${pct(0.15 * p)}`, appliquer: (st, p) => { st.ouvriersMult += 0.15 * p; } },
  { id: 'pointeuse', nom: 'Pointeuse', emoji: '⏰', panoplie: 'contremaitre',
    recette: { prix: 2500, ingredients: { granit: 20, argent: 8 } },
    effet: (p) => `Caisse +${Math.round(2 * p)} h`, appliquer: (st, p) => { st.caisseHeures += Math.round(2 * p); } },
  { id: 'gamelle', nom: 'Gamelle partagée', emoji: '🍲', panoplie: 'contremaitre',
    recette: { prix: 8000, ingredients: { ardoise: 30, or: 8 } },
    effet: (p) => `Ouvriers +${pct(0.2 * p)} quand tu as miné dans les 10 dernières minutes`, appliquer: (st, p) => { st.ouvriersActif += 0.2 * p; } },

  // 🌋 Magmatique
  { id: 'braise', nom: 'Braise éternelle', emoji: '🕯️', panoplie: 'magmatique',
    recette: { prix: 50000, ingredients: { basalte: 30, obsidienne: 10 } },
    effet: (p) => `Quantité +${pct(0.25 * p)} dans le Magma et le Noyau`, appliquer: (st, p) => { st.qteProfonde += 0.25 * p; } },
  { id: 'thermometre', nom: 'Thermomètre fondu', emoji: '🌡️', panoplie: 'magmatique',
    recette: { prix: 80000, ingredients: { obsidienne: 15, topaze_feu: 3 } },
    effet: (p) => `Coffres +${pct(0.4 * p)}`, appliquer: (st, p) => { st.coffreMult += 0.4 * p; } },
  { id: 'ecaille', nom: 'Écaille de dragon', emoji: '🐉', panoplie: 'magmatique',
    recette: { prix: 120000, ingredients: { obsidienne: 20, cristal_magma: 2 } },
    effet: (p) => `+${pct(Math.min(0.45, 0.1 * p))} de réussite face au gaz`, appliquer: (st, p) => { st.gazReussite += Math.min(0.45, 0.1 * p); } },
];
export const TALISMAN = Object.fromEntries(TALISMANS.map((t) => [t.id, t]));

/** Puissance d'un talisman : qualité × (1 + 10 % par niveau d'amélioration). */
export const puissance = (t) => QUALITES[t.rarete].mult * (1 + 0.1 * t.niveau);

// ─── Gemmes : minerais qu'on sertit dans un talisman ────────────────────────
export const GEMMES = {
  quartz:            { texte: '+5 % d\'XP',        appliquer: (st) => { st.xpMult += 0.05; } },
  amethyste:         { texte: '+10 % d\'XP',       appliquer: (st) => { st.xpMult += 0.10; } },
  rubis:             { texte: '+5 % de chance',    appliquer: (st) => { st.chance += 0.05; } },
  saphir:            { texte: 'Recharge −5 %',     appliquer: (st) => { st.cooldownMult *= 0.95; } },
  emeraude:          { texte: 'Ventes +8 %',       appliquer: (st) => { st.venteMult += 0.08; } },
  topaze_feu:        { texte: 'Quantité +8 %',     appliquer: (st) => { st.qteMult *= 1.08; } },
  cristal_magma:     { texte: 'Quantité +15 %',    appliquer: (st) => { st.qteMult *= 1.15; } },
  fragment_originel: { texte: 'Tout +5 %',         appliquer: (st) => {
    st.chance += 0.05; st.cooldownMult *= 0.95; st.venteMult += 0.05; st.xpMult += 0.05; st.qteMult *= 1.05; } },
};

// ─── Amélioration +1 → +10 ──────────────────────────────────────────────────
export const NIVEAU_MAX = 10;
const REUSSITE = [1, 1, 1, 1, 1, 0.8, 0.65, 0.5, 0.35, 0.2]; // pour atteindre +1 … +10
export const chanceAmelioration = (niveauCible) => REUSSITE[niveauCible - 1] ?? 0;

/** Coût pour passer au niveau suivant : de l'argent + le 1er minerai de la recette. */
export function coutAmelioration(t) {
  const def = TALISMAN[t.type];
  const cible = t.niveau + 1;
  const [minerai, qte] = Object.entries(def.recette.ingredients)[0];
  return {
    prix: Math.round(def.recette.prix * 0.4 * cible),
    minerai,
    qte: Math.ceil(qte * 0.5) * (1 + Math.floor((cible - 1) / 3)),
    chance: chanceAmelioration(cible),
  };
}

export const prixFonte = (t) => Math.round(TALISMAN[t.type].recette.prix * 0.3 * (1 + t.rarete));

// ─── Voies et talents ───────────────────────────────────────────────────────
export const NIVEAU_VOIE = 5;    // niveau pour choisir une voie
export const RANG_MAX = 5;       // rang max d'un talent
export const prixChangementVoie = (niv) => 2000 * niv;

export const VOIES = {
  colosse: {
    nom: 'Colosse', emoji: '⛰️', desc: 'Le gros mineur : énormément de minerais par coup, mais une pioche lente.',
    base: 'Quantité ×2 · recharge 5 s',
    appliquer: (st) => { st.qteMult *= 2; st.cooldownBase = 5000; },
    talents: [
      { id: 'coup_puissant', nom: 'Coup puissant', emoji: '💥', effet: (r) => `${4 * r} % de chance de miner ×3`, appliquer: (st, r) => { st.critique += 0.04 * r; } },
      { id: 'dos_solide', nom: 'Dos solide', emoji: '🎒', effet: (r) => `Sac +${10 * r} %`, appliquer: (st, r) => { st.sacBonus += 0.1 * r; } },
      { id: 'inebranlable', nom: 'Inébranlable', emoji: '🛡️', effet: (r) => `${15 * r} % de chance d'ignorer un éboulement`, appliquer: (st, r) => { st.resisteEboulement += 0.15 * r; } },
    ],
    ultime: { nom: 'Coup sismique', emoji: '🌍', effet: '3 % de chance de miner ×10', appliquer: (st) => { st.seisme = 0.03; } },
  },
  eclair: {
    nom: 'Éclair', emoji: '⚡', desc: 'Le mineur rapide : il pioche à toute vitesse, mais un seul minerai à la fois.',
    base: 'Recharge 1,5 s · 1 minerai par coup',
    appliquer: (st) => { st.cooldownBase = 1500; st.qteFixe = 1; },
    talents: [
      { id: 'enchainement', nom: 'Enchaînement', emoji: '🔗', effet: (r) => `+${4 * r} % de chance après 10 coups sans pause`, appliquer: (st, r) => { st.enchainement += 0.04 * r; } },
      { id: 'agile', nom: 'Agile', emoji: '🐇', effet: (r) => `Remontée −${8 * r} %`, appliquer: (st, r) => { st.remonteeMult *= 1 - 0.08 * r; } },
      { id: 'flair', nom: 'Flair', emoji: '👃', effet: (r) => `Événements +${15 * r} %`, appliquer: (st, r) => { st.evenementMult *= 1 + 0.15 * r; } },
    ],
    ultime: { nom: 'Second souffle', emoji: '💨', effet: '10 % de chance qu\'un coup ne déclenche pas la recharge', appliquer: (st) => { st.secondSouffle = 0.1; } },
  },
  magnat: {
    nom: 'Magnat', emoji: '🎩', desc: 'L\'entrepreneur : il fait travailler son argent et ses ouvriers.',
    base: 'Ventes +20 % · ouvriers +30 %',
    appliquer: (st) => { st.venteMult += 0.2; st.ouvriersMult += 0.3; },
    talents: [
      { id: 'negociateur', nom: 'Négociateur', emoji: '🤝', effet: (r) => `Commission du marchand −${4 * r} points`, appliquer: (st, r) => { st.commission -= 0.04 * r; } },
      { id: 'gestionnaire', nom: 'Gestionnaire', emoji: '📋', effet: (r) => `Ouvriers −${6 * r} % à l'embauche`, appliquer: (st, r) => { st.prixOuvrierMult *= 1 - 0.06 * r; } },
      { id: 'investisseur', nom: 'Investisseur', emoji: '📈', effet: (r) => `Intérêts : ${(0.2 * r).toFixed(1).replace('.', ',')} %/h de ton argent dans la caisse`, appliquer: (st, r) => { st.interets += 0.002 * r; } },
    ],
    ultime: { nom: 'Empire', emoji: '🏰', effet: 'La caisse se remplit jusqu\'à 48 h', appliquer: (st) => { st.caisseMax = Math.max(st.caisseMax ?? 0, 48); } },
  },
};

// Icônes en pixel art (emojis de l'application), avec l'emoji normal en secours.
['rar_commun', 'rar_rare', 'rar_epique', 'rar_legendaire'].forEach((id, i) => { QUALITES[i].emoji = ic(id, QUALITES[i].emoji); });
for (const [id, p] of Object.entries(PANOPLIES)) p.emoji = ic(`pan_${id}`, p.emoji);
for (const t of TALISMANS) t.emoji = ic(`t_${t.id}`, t.emoji);
const ULTIMES = { colosse: 'coup_sismique', eclair: 'second_souffle', magnat: 'empire' };
for (const [id, v] of Object.entries(VOIES)) {
  v.emoji = ic(`v_${id}`, v.emoji);
  for (const t of v.talents) t.emoji = ic(t.id, t.emoji);
  v.ultime.emoji = ic(ULTIMES[id], v.ultime.emoji);
}
