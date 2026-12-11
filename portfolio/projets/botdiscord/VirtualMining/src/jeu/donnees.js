import { ic } from './icones.js';

// Toutes les valeurs d'équilibrage du jeu sont ici : modifie librement.

export const COOLDOWN_MS = 3000;

export const RARETES = [
  { nom: 'Commun',     emoji: '⚪', poids: 60,  prix: 2,   xp: 1,   couleur: 0x9e9e9e },
  { nom: 'Peu commun', emoji: '🟢', poids: 25,  prix: 5,   xp: 2,   couleur: 0x4caf50 },
  { nom: 'Rare',       emoji: '🔵', poids: 10,  prix: 12,  xp: 5,   couleur: 0x2196f3 },
  { nom: 'Épique',     emoji: '🟣', poids: 4,   prix: 35,  xp: 15,  couleur: 0x9c27b0 },
  { nom: 'Légendaire', emoji: '🟠', poids: 0.9, prix: 100, xp: 50,  couleur: 0xff9800 },
  { nom: 'Mythique',   emoji: '🔴', poids: 0.1, prix: 300, xp: 200, couleur: 0xf44336 },
];
// Rareté à partir de laquelle une trouvaille est annoncée publiquement
export const RARETE_ANNONCE = 4;

// Chaque couche : durée de la remontée pour vendre (secondes) + 6 minerais, un par rareté (même ordre que RARETES)
export const COUCHES = [
  { nom: 'Surface', emoji: '🌱', couleur: 0x7cb342, profondeur: '0 m', mult: 1, remontee: 10, minerais: [
    ['pierre', 'Pierre', '🪨'], ['charbon', 'Charbon', '⚫'], ['cuivre', 'Cuivre', '🟤'],
    ['quartz', 'Quartz', '🤍'], ['ammonite', "Fossile d'ammonite", '🐚'], ['pepite_or', "Pépite d'or", '✨'],
  ]},
  { nom: 'Grottes', emoji: '🦇', couleur: 0x8e24aa, profondeur: '-200 m', mult: 5, remontee: 30, minerais: [
    ['granit', 'Granit', '🧱'], ['argent', 'Argent', '🥈'], ['amethyste', 'Améthyste', '💜'],
    ['raptor', 'Fossile de raptor', '🦖'], ['geode', 'Géode géante', '🔮'], ['oeuf_fossile', 'Œuf fossilisé', '🥚'],
  ]},
  { nom: 'Mine profonde', emoji: '⚒️', couleur: 0x546e7a, profondeur: '-1 km', mult: 25, remontee: 60, minerais: [
    ['ardoise', 'Ardoise', '⬛'], ['or', 'Or', '🥇'], ['saphir', 'Saphir', '💙'],
    ['rubis', 'Rubis', '❤️'], ['emeraude', 'Émeraude parfaite', '💚'], ['diamant_etoile', 'Diamant étoilé', '💎'],
  ]},
  { nom: 'Magma', emoji: '🌋', couleur: 0xf4511e, profondeur: '-5 km', mult: 120, remontee: 120, minerais: [
    ['basalte', 'Basalte', '🌑'], ['obsidienne', 'Obsidienne', '🖤'], ['topaze_feu', 'Topaze de feu', '🧡'],
    ['cristal_magma', 'Cristal de magma', '🔶'], ['larme_volcan', 'Larme de volcan', '💧'], ['coeur_dragon', 'Cœur de dragon', '❤️‍🔥'],
  ]},
  { nom: 'Noyau', emoji: '🔥', couleur: 0xc62828, profondeur: '-3 000 km', mult: 600, remontee: 180, minerais: [
    ['fer_fusion', 'Fer en fusion', '🔩'], ['iridium', 'Iridium', '⚙️'], ['meteorite', 'Météorite enfouie', '☄️'],
    ['cristal_noyau', 'Cristal du noyau', '💠'], ['orichalque', 'Orichalque', '👑'], ['fragment_originel', 'Fragment originel', '🌌'],
  ]},
];

export const PIOCHES = [
  { nom: 'Pioche en bois',   emoji: '⛏️', prix: 0,       coucheMax: 0, qte: [1, 1], chance: 0 },
  { nom: 'Pioche en pierre', emoji: '⛏️', prix: 400,     coucheMax: 0, qte: [1, 2], chance: 0.10 },
  { nom: 'Pioche en fer',    emoji: '⛏️', prix: 3000,    coucheMax: 1, qte: [1, 3], chance: 0.20 },
  { nom: 'Pioche en acier',  emoji: '⛏️', prix: 25000,   coucheMax: 2, qte: [2, 3], chance: 0.35 },
  { nom: 'Pioche en titane', emoji: '⛏️', prix: 180000,  coucheMax: 3, qte: [2, 4], chance: 0.50 },
  { nom: 'Foreuse plasma',   emoji: '⛏️', prix: 1500000, coucheMax: 4, qte: [3, 5], chance: 0.75 },
];

// Capacité du sac (nombre de minerais transportés)
export const SACS = [
  { nom: 'Sac en toile',    emoji: '🎒', prix: 0,      capacite: 20 },
  { nom: 'Sac en cuir',     emoji: '🎒', prix: 250,    capacite: 40 },
  { nom: 'Sac renforcé',    emoji: '🎒', prix: 2000,   capacite: 75 },
  { nom: 'Wagonnet',        emoji: '🎒', prix: 15000,  capacite: 130 },
  { nom: 'Grand wagonnet',  emoji: '🎒', prix: 120000, capacite: 220 },
  { nom: 'Monte-charge',    emoji: '🎒', prix: 900000, capacite: 400 },
];

// Vendre sur place au marchand des profondeurs : il garde une commission
export const COMMISSION_MARCHAND = 0.4;

// Ouvriers : ils rapportent de l'argent en continu, même hors ligne
export const OUVRIERS = {
  prixBase: 1000,      // prix du 1er ouvrier
  facteur: 1.5,        // chaque ouvrier coûte 50 % de plus que le précédent
  revenuHeure: 100,    // 🪙 par heure et par ouvrier, × multiplicateur de la couche la plus profonde débloquée
  maxHeures: 8,        // la caisse se remplit au maximum pendant 8 h
};
export const prixOuvrier = (n) => Math.round(OUVRIERS.prixBase * OUVRIERS.facteur ** n);

// Établi : objets fabriqués avec des minerais, qui donnent un bonus pendant X coups de pioche
export const RECETTES = [
  { id: 'cafe', nom: 'Café du mineur', emoji: '☕', effet: 'Recharge ×0,5', charges: 40,
    vitesse: 0.5, ingredients: { pierre: 12, charbon: 6 } },
  { id: 'dynamite', nom: 'Dynamite', emoji: '🧨', effet: 'Quantité ×3', charges: 5,
    qte: 3, ingredients: { charbon: 10, cuivre: 4 } },
  { id: 'lampe', nom: 'Lampe frontale', emoji: '🔦', effet: 'Chance +50 %', charges: 50,
    chance: 0.5, ingredients: { argent: 12, amethyste: 2 } },
  { id: 'detecteur', nom: 'Détecteur de gemmes', emoji: '📡', effet: 'Chance +150 %', charges: 30,
    chance: 1.5, ingredients: { saphir: 4, rubis: 1 } },
  { id: 'foret', nom: 'Foret explosif', emoji: '🌀', effet: 'Quantité ×5', charges: 10,
    qte: 5, ingredients: { obsidienne: 15, topaze_feu: 2 } },
];

// Événements aléatoires pendant le minage
export const EVENEMENT_PROBA = 0.04; // 1 coup sur 25
export const EBOULEMENT_MS = 5000;   // temps pour esquiver
export const EVENEMENTS = {
  filon: { poids: 35, titre: '💎 Filon caché !', couleur: 0x00bcd4,
    texte: 'Une veine scintillante apparaît dans la roche… Tu tentes de la creuser ? (3 chances sur 4 de réussir)',
    choix: [['creuser', 'Creuser', '⛏️', 'Primary'], ['ignorer', 'Passer', '🚶', 'Secondary']] },
  eboulement: { poids: 25, titre: '🪨 Éboulement !', couleur: 0xe53935,
    texte: 'La galerie s\'effondre ! Esquive vite ou tu perds une partie de ton sac !',
    choix: [['esquiver', 'Esquiver !', '🏃', 'Danger']] },
  coffre: { poids: 25, titre: '📦 Coffre enfoui', couleur: 0xffb300,
    texte: 'Ta pioche heurte quelque chose de dur… un vieux coffre !',
    choix: [['ouvrir', 'Ouvrir', '🗝️', 'Success']] },
  gaz: { poids: 15, titre: '☠️ Poche de gaz', couleur: 0x7cb342,
    texte: 'Une odeur étrange envahit la galerie, mais des reflets brillent plus loin… Tu continues ? (1 chance sur 2)',
    choix: [['continuer', 'Continuer', '💪', 'Danger'], ['remonter', 'Remonter', '🛗', 'Secondary']] },
};

// Prestige : recommencer à zéro contre un bonus permanent
export const PRESTIGE = {
  piocheRequise: 5,   // il faut la Foreuse plasma
  bonus: 0.25,        // +25 % sur les ventes et les ouvriers par niveau de prestige
};
export const bonusPrestige = (p) => 1 + PRESTIGE.bonus * p;

// Icônes en pixel art (emojis de l'application). `uni` garde l'emoji normal pour les textes simples (choix des commandes).
['rar_commun', 'rar_peu_commun', 'rar_rare', 'rar_epique', 'rar_legendaire', 'rar_mythique'].forEach((id, i) => { RARETES[i].emoji = ic(id, RARETES[i].emoji); });
const ID_COUCHES = ['c_surface', 'c_grottes', 'c_mine', 'c_magma', 'c_noyau'];
COUCHES.forEach((c, i) => {
  c.uni = c.emoji; c.emoji = ic(ID_COUCHES[i], c.emoji);
  for (const m of c.minerais) m[2] = ic(m[0], m[2]);
});
['p_bois', 'p_pierre', 'p_fer', 'p_acier', 'p_titane', 'p_plasma'].forEach((id, i) => { PIOCHES[i].emoji = ic(id, PIOCHES[i].emoji); });
['s_toile', 's_cuir', 's_renforce', 's_wagonnet', 's_grand_wagonnet', 's_monte_charge'].forEach((id, i) => { SACS[i].emoji = ic(id, SACS[i].emoji); });
for (const r of RECETTES) r.emoji = ic(r.id, r.emoji);

// Index de tous les minerais par identifiant
export const MINERAIS = new Map();
COUCHES.forEach((couche, c) => couche.minerais.forEach(([id, nom, emoji], r) => {
  MINERAIS.set(id, { id, nom, emoji, couche: c, rarete: r, prix: RARETES[r].prix * couche.mult });
}));

// Niveau : il faut 25 × n² XP pour atteindre le niveau n + 1
export const niveau = (xp) => Math.floor(Math.sqrt(xp / 25)) + 1;
export const xpPourNiveau = (n) => 25 * (n - 1) ** 2;
