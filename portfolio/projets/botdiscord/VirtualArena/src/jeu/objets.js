// Objets choisis pendant le duel, dans une liste (pas au hasard) :
//   tour 1 : objet de départ · tour 5 : gros objet · tour 7 : bottes · tour 10 : 2e gros objet.
// apply(f) modifie le combattant ; les effets « pendant le combat » sont lus par le moteur dans f.mods.

import { REGLES } from './moteur.js';

const pv = (f, n) => { f.pvMax += n; f.pv += n; };
const mana = (f, n) => { f.manaMax += n; f.mana += n; };
/** +n dans une stat ; la VIT donne aussi ses PV (REGLES.pvParVit par point) et l'ESP son Mana (100 par point). */
const st = (f, stat, n) => {
  f.bonus[stat] += n;
  if (stat === 'vit') pv(f, REGLES.pvParVit * n);
  if (stat === 'esp') mana(f, 100 * n);
};

export const CATEGORIES = {
  depart: { nom: 'Objet de départ', emoji: '🎒' },
  gros: { nom: 'Gros objet', emoji: '⚔️' },
  bottes: { nom: 'Bottes', emoji: '🥾' },
};

export const OBJETS = [
  // ── Départ
  { id: 'lame_apprenti', cat: 'depart', nom: 'Lame d\'apprenti', emoji: '🗡️', pour: 'for', texte: '+2 FOR · chaque attaque qui touche te soigne de 30 PV',
    apply: (f) => { f.bonus.for += 2; f.mods.soinParCoup += 30; } },
  { id: 'anneau', cat: 'depart', nom: 'Anneau de novice', emoji: '💍', pour: 'int', texte: '+3 INT · +150 Mana max',
    apply: (f) => { f.bonus.int += 3; mana(f, 150); } },
  { id: 'bouclier_rond', cat: 'depart', nom: 'Bouclier rond', emoji: '🛡️', pour: 'vit', texte: '+200 PV max · récupère 25 PV par tour',
    apply: (f) => { pv(f, 200); f.mods.regenPvFixe += 25; } },
  { id: 'cristal', cat: 'depart', nom: 'Cristal de mana', emoji: '🔷', pour: 'esp', texte: '+2 INT · +2 ESP (+200 Mana) · +60 Mana max par compétence lancée (jusqu\'à +400)',
    apply: (f) => { st(f, 'int', 2); st(f, 'esp', 2); f.mods.cristal = true; } },
  { id: 'plume', cat: 'depart', nom: 'Plume du chasseur', emoji: '🪶', pour: 'agi', texte: '+2 AGI · +10 % de dégâts contre une cible au-dessus de 70 % PV',
    apply: (f) => { f.bonus.agi += 2; f.mods.plume = true; } },
  { id: 'fiole', cat: 'depart', nom: 'Fiole de secours', emoji: '🧪', pour: 'rob', texte: 'La 1re fois que tu passes sous 50 % PV, soigne 25 % de tes PV max',
    apply: (f) => { f.mods.fiole = true; } },
  { id: 'dague', cat: 'depart', nom: 'Dague ébréchée', emoji: '🔪', pour: null, texte: '+2 FOR · +2 INT · tes coups infligent Blessures graves légères : -25 % de soins et de boucliers reçus (2 tours)',
    apply: (f) => { f.bonus.for += 2; f.bonus.int += 2; f.mods.dague = true; } },

  // ── Gros objets spécialistes : beaucoup d'une seule stat + un effet fort
  { id: 'fendoir', cat: 'gros', nom: 'Fendoir brutal', emoji: '🪓', pour: 'for', famille: 'spe', texte: '+5 FOR · chaque coup retire 1 ROB à la cible (jusqu\'à -5)',
    apply: (f) => { st(f, 'for', 5); f.mods.fendoir = true; } },
  { id: 'assoiffee', cat: 'gros', nom: 'Lame assoiffée', emoji: '🩸', pour: 'for', famille: 'spe', texte: '+5 FOR · tes attaques de base te soignent de 20 % des dégâts',
    apply: (f) => { st(f, 'for', 5); f.mods.volBase += 0.2; } },
  { id: 'faux', cat: 'gros', nom: 'Faux du bourreau', emoji: '💀', pour: 'for', famille: 'spe', texte: '+5 FOR · tes coups infligent Blessures graves : -50 % de soins et de boucliers reçus (3 tours)',
    apply: (f) => { st(f, 'for', 5); f.mods.faux = true; } },
  { id: 'couronne', cat: 'gros', nom: 'Couronne de l\'érudit', emoji: '🎩', pour: 'int', famille: 'spe', texte: '+3 INT, puis +30 % d\'INT',
    apply: (f) => { st(f, 'int', 3); f.mods.couronne = true; } },
  { id: 'neant', cat: 'gros', nom: 'Bâton du néant', emoji: '🕳️', pour: 'int', famille: 'spe', texte: '+5 INT · tes dégâts magiques ignorent 40 % de la résistance magique (ESP)',
    apply: (f) => { st(f, 'int', 5); f.mods.penMag = 0.4; } },
  { id: 'torche', cat: 'gros', nom: 'Torche maudite', emoji: '🔥', pour: 'int', famille: 'spe', texte: '+5 INT · tes compétences brûlent la cible (60 par tour, 2 tours)',
    apply: (f) => { st(f, 'int', 5); f.mods.torche = true; } },
  { id: 'coeur', cat: 'gros', nom: 'Cœur de géant', emoji: '❤️', pour: 'vit', famille: 'spe', texte: '+2 VIT (+400 PV) · +20 PV max à chaque tour',
    apply: (f) => { st(f, 'vit', 2); f.mods.coeur = true; } },
  { id: 'masque', cat: 'gros', nom: 'Masque de l\'esprit', emoji: '😇', pour: 'vit', famille: 'spe', texte: '+3 VIT (+600 PV) · soins et boucliers reçus +25 %',
    apply: (f) => { st(f, 'vit', 3); f.mods.soinsRecus += 0.25; } },
  { id: 'cotte', cat: 'gros', nom: 'Cotte d\'épines', emoji: '🌵', pour: 'rob', famille: 'spe', texte: '+5 ROB · renvoie 20 % des dégâts physiques subis et inflige Blessures graves à l\'attaquant (-50 % de soins et boucliers, 3 tours)',
    apply: (f) => { st(f, 'rob', 5); f.mods.epines += 0.2; } },
  { id: 'grimoire_maudit', cat: 'gros', nom: 'Grimoire maudit', emoji: '📕', pour: 'int', famille: 'spe', texte: '+5 INT · tes compétences infligent Blessures graves : -50 % de soins et de boucliers reçus (3 tours)',
    apply: (f) => { st(f, 'int', 5); f.mods.grimoireMaudit = true; } },
  { id: 'croc', cat: 'gros', nom: 'Croc du serpent', emoji: '🐍', pour: 'agi', famille: 'spe', texte: '+5 AGI · tes coups font +60 % de dégâts aux boucliers',
    apply: (f) => { st(f, 'agi', 5); f.mods.croc = true; } },
  { id: 'sablier', cat: 'gros', nom: 'Sablier de pierre', emoji: '⏳', pour: 'rob', famille: 'spe', texte: '+4 ROB · une fois sous 25 % PV, tu ne subis plus aucun dégât jusqu\'à la fin du tour suivant',
    apply: (f) => { st(f, 'rob', 4); f.mods.sablier = true; } },
  { id: 'arc', cat: 'gros', nom: 'Arc tempête', emoji: '🏹', pour: 'agi', famille: 'spe', texte: '+4 AGI · +50 % de vitesse d\'attaque',
    apply: (f) => { st(f, 'agi', 4); f.mods.va += 0.5; } },
  { id: 'danse_lame', cat: 'gros', nom: 'Danse-lame', emoji: '🌪️', pour: 'agi', famille: 'spe', texte: '+5 AGI · +20 % de chance de coup critique (+60 % de dégâts)',
    apply: (f) => { st(f, 'agi', 5); f.mods.crit += 0.2; } },
  { id: 'baton_flot', cat: 'gros', nom: 'Bâton du flot', emoji: '🌊', pour: 'esp', famille: 'spe', texte: '+5 ESP (+500 Mana, résistance magique) · +2 INT · +20 % de régénération de Mana',
    apply: (f) => { st(f, 'esp', 5); st(f, 'int', 2); f.mods.regen += 0.2; } },
  { id: 'orbe', cat: 'gros', nom: 'Orbe de surcharge', emoji: '🌌', pour: 'esp', famille: 'spe', texte: '+4 ESP (+400 Mana) · +1 INT · compétences +25 % de dégâts au-dessus de 50 % de Mana',
    apply: (f) => { st(f, 'esp', 4); st(f, 'int', 1); f.mods.orbe = true; } },

  // ── Gros objets polyvalents : 2 ou 3 stats + un effet plus léger
  { id: 'brise_crane', cat: 'gros', nom: 'Brise-crâne', emoji: '🔨', pour: 'for', famille: 'poly', texte: '+3 FOR · +1 VIT · sous 40 % PV, +10 % de dégâts',
    apply: (f) => { st(f, 'for', 3); st(f, 'vit', 1); f.mods.briseCrane = true; } },
  { id: 'lame_vent', cat: 'gros', nom: 'Lame du vent', emoji: '🗡️', pour: 'agi', famille: 'poly', texte: '+3 FOR · +2 AGI · un coup sur 4 est un coup critique (+60 %)',
    apply: (f) => { st(f, 'for', 3); st(f, 'agi', 2); f.mods.lameVent = true; } },
  { id: 'masse_gardien', cat: 'gros', nom: 'Masse du gardien', emoji: '🛡️', pour: 'rob', famille: 'poly', texte: '+2 FOR · +3 ROB · Coup de bouclier, Charge blindée et Bélier font +45 % de dégâts',
    apply: (f) => { st(f, 'for', 2); st(f, 'rob', 3); f.mods.masseGardien = true; } },
  { id: 'grimoire', cat: 'gros', nom: 'Grimoire vivant', emoji: '📖', pour: 'int', famille: 'poly', texte: '+3 INT · +2 ESP · chaque compétence te rend 80 Mana',
    apply: (f) => { st(f, 'int', 3); st(f, 'esp', 2); f.mods.grimoire = true; } },
  { id: 'sceptre', cat: 'gros', nom: 'Sceptre écarlate', emoji: '🩸', pour: 'int', famille: 'poly', texte: '+3 INT · +2 VIT · tes dégâts magiques te soignent de 10 %',
    apply: (f) => { st(f, 'int', 3); st(f, 'vit', 2); f.mods.volMag = 0.1; } },
  { id: 'voile', cat: 'gros', nom: 'Voile spectral', emoji: '👻', pour: 'agi', famille: 'poly', texte: '+3 AGI · +2 ESP · -10 % de dégâts magiques subis',
    apply: (f) => { st(f, 'agi', 3); st(f, 'esp', 2); f.mods.reducMag += 0.1; } },
  { id: 'rempart_vivant', cat: 'gros', nom: 'Rempart vivant', emoji: '🧱', pour: 'vit', famille: 'poly', texte: '+2 VIT · +2 ROB · +1 ESP · chaque tour où tu ne frappes pas, +2 % de PV max (5 fois max)',
    apply: (f) => { st(f, 'vit', 2); st(f, 'rob', 2); st(f, 'esp', 1); f.mods.rempartVivant = true; } },
  { id: 'armure_runique', cat: 'gros', nom: 'Armure runique', emoji: '⚖️', pour: 'rob', famille: 'poly', texte: '+2 ROB · +2 ESP · +1 VIT · chaque coup reçu donne +4 % de résistance à ce type de dégâts (jusqu\'à 3 fois)',
    apply: (f) => { st(f, 'rob', 2); st(f, 'esp', 2); st(f, 'vit', 1); f.mods.runique = true; } },
  { id: 'brise_rempart', cat: 'gros', nom: 'Brise-rempart', emoji: '💥', pour: 'for', famille: 'poly', texte: '+3 FOR · +2 ROB · +15 % de dégâts contre une cible qui a un bouclier, +20 % contre une cible qui s\'est soignée depuis le tour dernier',
    apply: (f) => { st(f, 'for', 3); st(f, 'rob', 2); f.mods.briseRempart = true; } },

  // ── Bottes
  { id: 'bottes_course', cat: 'bottes', nom: 'Bottes de course', emoji: '🥾', pour: 'agi', texte: '+3 AGI',
    apply: (f) => { f.bonus.agi += 3; } },
  { id: 'bottes_ferrees', cat: 'bottes', nom: 'Bottes ferrées', emoji: '🦶', pour: 'vit', texte: '-12 % de dégâts subis par les attaques de base',
    apply: (f) => { f.mods.reducBase = 0.12; } },
  { id: 'bottes_sorcier', cat: 'bottes', nom: 'Bottes du sorcier', emoji: '🔮', pour: 'int', texte: 'Tes dégâts magiques ignorent 3 ESP de la cible',
    apply: (f) => { f.mods.penMagFixe = 3; } },
  { id: 'bottes_constance', cat: 'bottes', nom: 'Bottes de constance', emoji: '🧭', pour: 'rob', texte: '+25 % de Ténacité',
    apply: (f) => { f.mods.tena += 0.25; } },
  { id: 'bottes_lucidite', cat: 'bottes', nom: 'Bottes de lucidité', emoji: '🌙', pour: 'esp', texte: 'Compétences -20 % de Mana',
    apply: (f) => { f.mods.eco = 1 - (1 - f.mods.eco) * 0.8; } },
  { id: 'bottes_vent', cat: 'bottes', nom: 'Bottes du vent', emoji: '🌀', pour: 'for', texte: '+25 % de vitesse d\'attaque',
    apply: (f) => { f.mods.va += 0.25; } },
];

export const objet = (id) => OBJETS.find((o) => o.id === id);
export const objetsDe = (cat) => OBJETS.filter((o) => o.cat === cat);
