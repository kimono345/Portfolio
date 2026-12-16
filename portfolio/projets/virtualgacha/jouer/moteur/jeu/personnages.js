// Copie de src/jeu/personnages.js du bot, faite par « npm run web » : ne pas modifier ici.
// Catalogue des personnages (données fixes). Seuls les exemplaires possédés vont en base.
// Stats de base au niveau 1 et 1 étoile, avant le multiplicateur de rareté.
import { RARETES } from './regles.js';

// Profil de stats par classe (R, niveau 1). crit et critDmg en %.
const BASE = {
  dps: { pv: 950, atk: 112, def: 35, vit: 100, crit: 12, critDmg: 150 },
  controller: { pv: 1150, atk: 80, def: 55, vit: 106, crit: 5, critDmg: 150 },
  debuffer: { pv: 1000, atk: 95, def: 45, vit: 104, crit: 8, critDmg: 150 },
  support: { pv: 1000, atk: 88, def: 50, vit: 112, crit: 5, critDmg: 150 },
  healer: { pv: 1050, atk: 85, def: 50, vit: 102, crit: 5, critDmg: 150 },
};

/** classes : « dps+healer » = DPS avec une touche de healer (la première est la vraie classe, les autres ne servent qu'à l'affichage). */
const P = (id, nom, rarete, element, classes, active, passive, ajust = {}) => {
  const [role, ...touches] = classes.split('+');
  return { id, nom, rarete, element, role, touches, active, passive, ajust };
};

export const PERSONNAGES = [
  // ── R
  P('brannoc', 'Brannoc', 'R', 'feu', 'dps+debuffer',
    { nom: 'Coup brûlant', texte: '150 % ATK à une cible + brûlure 2 tours' },
    { nom: 'Ardeur', texte: '+10 % ATK tant qu\'il a plus de 50 % PV' }),
  P('pique', 'Pique', 'R', 'eau', 'dps',
    { nom: 'Double estoc', texte: '2 coups de 90 % ATK' },
    { nom: 'Précision', texte: '+10 % de taux de crit' }, { vit: 105 }),
  P('gorm', 'Gorm', 'R', 'nature', 'controller',
    { nom: 'Écorce', texte: 'Provoque pendant 2 tours, -20 % de dégâts subis et vole 10 énergie à chaque ennemi' },
    { nom: 'Bois dur', texte: '+10 % DEF' }),
  P('fenna', 'Fenna', 'R', 'nature', 'debuffer+dps',
    { nom: 'Ronces', texte: '80 % ATK à tous les ennemis, -15 % DEF et -10 VIT pendant 2 tours' },
    { nom: 'Épines', texte: '+10 % de dégâts contre les ennemis ralentis' }),
  P('lysa', 'Lysa', 'R', 'eau', 'healer',
    { nom: 'Pluie apaisante', texte: 'Soigne toute l\'équipe (110 % ATK)' },
    { nom: 'Rosée', texte: 'Soigne l\'allié le plus blessé (40 % ATK) au début de chaque tour' }),
  P('alba', 'Sœur Alba', 'R', 'lumiere', 'support',
    { nom: 'Bénédiction', texte: '+40 % ATK aux alliés pendant 2 tours' },
    { nom: 'Aura sereine', texte: '+5 % DEF aux alliés' }),
  P('ombrelin', 'Ombrelin', 'R', 'ombre', 'dps',
    { nom: 'Trait d\'ombre', texte: '200 % ATK sur l\'ennemi le plus faible' },
    { nom: 'Curée', texte: '+15 % de dégâts contre une cible sous 50 % PV' }),
  // ── SR
  P('ignara', 'Ignara', 'SR', 'feu', 'dps+debuffer+support',
    { nom: 'Pluie de cendres', texte: '80 % ATK à tous les ennemis + brûlure' },
    { nom: 'Foyer', texte: 'Alliés Feu : +10 % ATK' }),
  P('varn', 'Varn', 'SR', 'eau', 'healer+controller',
    { nom: 'Bouclier de marée', texte: 'Bouclier à toute l\'équipe (6 % de ses PV max, 3 tours)' },
    { nom: 'Rempart', texte: 'Provoque pendant les 2 premiers tours' }),
  P('sylve', 'Sylve', 'SR', 'nature', 'healer',
    { nom: 'Floraison', texte: 'Soigne toute l\'équipe (90 % ATK) + régénération de 40 % ATK pendant 2 tours' },
    { nom: 'Sève vitale', texte: 'Un allié qui passe sous 30 % PV est soigné de 15 % (une fois par allié)' }),
  P('kesh', 'Kesh', 'SR', 'eau', 'debuffer+support',
    { nom: 'Brume', texte: '-18 % ATK aux ennemis pendant 2 tours' },
    { nom: 'Courant', texte: '+10 VIT aux alliés' }),
  P('aurel', 'Aurel', 'SR', 'lumiere', 'dps+healer',
    { nom: 'Lame d\'aube', texte: '220 % ATK, soigne de 30 % des dégâts infligés' },
    { nom: 'Éclat', texte: '+20 % de dégâts critiques' }, { critDmg: 170 }),
  // ── SSR
  P('valka', 'Valka l\'Embrasée', 'SSR', 'feu', 'dps',
    { nom: 'Fureur solaire', texte: '3 coups de 160 % ATK sur des ennemis au hasard' },
    { nom: 'Brasier', texte: 'Chaque critique donne +5 % ATK (5 fois maximum). Frapper un ennemi au-dessus de 70 % PV lui donne +15 % de taux de crit pendant 2 tours' }, { crit: 20 }),
  P('ondine', 'Ondine, Reine des Marées', 'SSR', 'eau', 'controller+dps',
    { nom: 'Raz', texte: '130 % ATK à tous les ennemis, -20 énergie aux ennemis' },
    { nom: 'Marée montante', texte: 'Début du combat : +12 énergie aux alliés' }),
  P('vaelor', 'Vaëlor l\'Éternel', 'SSR', 'ombre', 'controller',
    { nom: 'Voile de nuit', texte: 'Provoque et renvoie 40 % des dégâts subis pendant 2 tours, 80 % de chances d\'étourdir un ennemi' },
    { nom: 'Immortel', texte: 'Survit une fois à un coup fatal avec 1 PV' }),

  // ── v1.0 : 20 personnages de plus (8 R, 7 SR, 5 SSR)
  P('cendrine', 'Cendrine', 'R', 'feu', 'dps+debuffer',
    { nom: 'Étincelles', texte: '90 % ATK à 2 ennemis au hasard + brûlure 2 tours' },
    { nom: 'Attisée', texte: '+10 % de taux de crit contre les cibles brûlées' }, { crit: 12 }),
  P('torrek', 'Torrek', 'R', 'feu', 'controller+debuffer',
    { nom: 'Bouclier ardent', texte: 'Provoque pendant 2 tours ; ceux qui le frappent brûlent' },
    { nom: 'Carrure', texte: '+10 % PV max' }),
  P('neree', 'Nérée', 'R', 'eau', 'controller+debuffer',
    { nom: 'Vague glacée', texte: '60 % ATK à tous les ennemis, -15 énergie et -20 VIT pendant 2 tours' },
    { nom: 'Ressac', texte: 'Début du combat : +15 énergie aux alliés Eau' }, { vit: 118 }),
  P('bruyere', 'Bruyère', 'R', 'nature', 'debuffer+dps',
    { nom: 'Taille', texte: '130 % ATK, -20 % DEF de la cible pendant 2 tours' },
    { nom: 'Élan', texte: '+5 % ATK par ennemi K.O.' }),
  P('lucan', 'Lucan', 'R', 'lumiere', 'dps+healer',
    { nom: 'Frappe sacrée', texte: '140 % ATK, soigne l\'allié le plus blessé de 30 % des dégâts' },
    { nom: 'Foi', texte: '+10 % DEF' }),
  P('aube', 'Aube', 'R', 'lumiere', 'healer',
    { nom: 'Lumière douce', texte: 'Soigne l\'allié le plus blessé (250 % ATK) et retire ses malus' },
    { nom: 'Tendresse', texte: 'Ses soins sont augmentés de 15 %' }, { atk: 92 }),
  P('nox', 'Nox', 'R', 'ombre', 'dps+healer',
    { nom: 'Lame vampirique', texte: '130 % ATK, se soigne de 50 % des dégâts' },
    { nom: 'Fil du rasoir', texte: '+10 % de taux de crit' }, { crit: 12 }),
  P('morgue', 'Morgue', 'R', 'ombre', 'debuffer',
    { nom: 'Malédiction', texte: '50 % ATK à tous les ennemis, -25 % DEF pendant 2 tours' },
    { nom: 'Glas', texte: 'Les ennemis sous 40 % PV subissent +15 % de dégâts de l\'équipe' }),
  P('pyra', 'Pyra', 'SR', 'feu', 'support',
    { nom: 'Danse des flammes', texte: '+25 % de taux de crit et +25 % ATK aux alliés pendant 2 tours' },
    { nom: 'Ferveur', texte: 'Alliés : +15 % de dégâts critiques' }),
  P('garrak', 'Garrak', 'SR', 'feu', 'dps',
    { nom: 'Fendoir', texte: '180 % ATK, +50 % si la cible est sous 50 % PV' },
    { nom: 'Rage', texte: '+3 % ATK par tranche de 10 % de PV perdus' }, { crit: 12 }),
  P('maelis', 'Maëlis', 'SR', 'eau', 'healer+support',
    { nom: 'Source', texte: 'Soigne toute l\'équipe (140 % ATK) et donne +12 énergie aux alliés' },
    { nom: 'Eaux claires', texte: 'Soins de toute l\'équipe +10 %' }),
  P('ronce', 'Ronce', 'SR', 'nature', 'controller+healer',
    { nom: 'Enracinement', texte: 'Provoque pendant 2 tours, régénère 5 % de ses PV max par tour, 20 % de chances d\'étourdir chaque ennemi' },
    { nom: 'Écorce noueuse', texte: '+15 % DEF sous 50 % PV' }),
  P('seraphin', 'Séraphin', 'SR', 'lumiere', 'support+healer',
    { nom: 'Sanctuaire', texte: 'Bouclier de 9 % de leurs PV max aux alliés (3 tours) et retire leurs malus' },
    { nom: 'Grâce', texte: '+5 % ATK aux alliés' }),
  P('vespera', 'Vespera', 'SR', 'ombre', 'debuffer+dps',
    { nom: 'Nuée', texte: '90 % ATK à tous les ennemis, soins reçus -40 % pendant 2 tours' },
    { nom: 'Cruauté', texte: '+15 % de dégâts contre les cibles affaiblies (un malus actif)' }),
  P('kael', 'Kael', 'SR', 'ombre', 'dps',
    { nom: 'Exécution', texte: '150 % ATK sur l\'ennemi le plus faible ; s\'il tombe, +50 énergie' },
    { nom: 'Traque', texte: 'Ignore la provocation : vise toujours l\'ennemi le plus faible' }, { crit: 15, vit: 112 }),
  P('pyros', 'Pyros, le Phénix', 'SSR', 'feu', 'healer',
    { nom: 'Renaissance', texte: 'Ressuscite un allié K.O. à 30 % PV (sinon soigne toute l\'équipe de 100 % ATK)' },
    { nom: 'Cendres vives', texte: 'Revient une fois avec 35 % PV' }, { atk: 100 }),
  P('mareon', 'Maréon, Lame des Abysses', 'SSR', 'eau', 'dps+debuffer',
    { nom: 'Trident', texte: '3 coups de 80 % ATK sur la même cible, -10 % DEF par coup' },
    { nom: 'Pression', texte: '+5 énergie de plus par coup reçu' }, { crit: 15 }),
  P('sylvaris', 'Sylvaris', 'SSR', 'nature', 'support',
    { nom: 'Éveil de la forêt', texte: '+30 % ATK et +30 % DEF à tous les alliés pendant 2 tours' },
    { nom: 'Sève ancienne', texte: 'Début du combat : +12 % PV max aux alliés' }),
  P('grondhal', 'Grondhal, Cœur de Pierre', 'SSR', 'nature', 'controller',
    { nom: 'Séisme', texte: '100 % ATK à tous les ennemis, 25 % de chances d\'étourdir chacun (perd son action)' },
    { nom: 'Rempart de pierre', texte: 'Alliés : -6 % de dégâts subis' }),
  P('solenne', 'Solenne, l\'Aube Éternelle', 'SSR', 'lumiere', 'dps',
    { nom: 'Jugement', texte: '140 % ATK à tous les ennemis, +50 % sur ceux au-dessus de 70 % PV' },
    { nom: 'Halo', texte: 'Quand un allié tombe, +20 énergie aux autres' }),

  // ── Vague 1 de SSR
  P('kaira', 'Kaïra, Lame du Zénith', 'SSR', 'lumiere', 'dps',
    { nom: 'Zénith', texte: '270 % ATK sur une cible en ignorant 40 % de sa DEF. Toujours critique si elle a plus de 70 % PV' },
    { nom: 'Aube tranchante', texte: '+25 % de dégâts critiques contre une cible au-dessus de 70 % PV' }, { crit: 18 }),
  P('morvaine', 'Morvaine, Reine des Corbeaux', 'SSR', 'ombre', 'debuffer+controller',
    { nom: 'Nuée', texte: '-25 % ATK à tous les ennemis (2 tours) et leur vole 15 énergie chacun, partagée entre les alliés' },
    { nom: 'Présage', texte: 'Les ennemis affaiblis (un malus actif) subissent +10 % de dégâts de l\'équipe' }, { vit: 116 }),
  P('elwyn', 'Elwyn, Cœur du Bosquet', 'SSR', 'nature', 'healer',
    { nom: 'Sève', texte: 'Soigne toute l\'équipe (200 % ATK) et retire un malus à chacun' },
    { nom: 'Surabondance', texte: 'Ses attaques soignent l\'allié le plus blessé (35 % ATK). Ses soins au-delà des PV max deviennent un bouclier (jusqu\'à 20 % des PV max, 2 tours)' }, { atk: 100, def: 55 }),
  P('ashkar', 'Ashkar, Dragon des Cendres', 'SSR', 'feu', 'dps+debuffer',
    { nom: 'Souffle', texte: '130 % ATK à tous les ennemis + brûlure, +40 % sur ceux qui brûlent déjà' },
    { nom: 'Cœur de braise', texte: '+5 énergie chaque fois qu\'un ennemi subit des dégâts de brûlure' }),

  // ── Vague 2 de SSR
  P('mirabelle', 'Mirabelle, Magicienne des Reflets', 'SSR', 'eau', 'support+dps',
    { nom: 'Grand Final', texte: '+30 % de taux de crit à l\'équipe pendant 2 tours, +25 énergie à toute l\'équipe et +75 à son Double' },
    { nom: 'Double', texte: 'L\'allié avec la plus grosse ATK est son Double : +15 énergie chaque fois qu\'elle agit, et il frappe aussi à 50 % ATK quand elle attaque' }),
  P('isaure', 'Isaure, Lame de Grâce', 'SSR', 'lumiere', 'healer+dps',
    { nom: 'Moisson sacrée', texte: '120 % ATK à tous les ennemis, 50 % des dégâts rendus en PV et partagés entre les alliés' },
    { nom: 'Grâce vengeresse', texte: '30 % des PV qu\'elle rend sont infligés à l\'ennemi le plus faible' }),
  P('malrik', 'Malrik, Seigneur des Ombres', 'SSR', 'ombre', 'dps',
    { nom: 'Assaut des ombres', texte: '180 % ATK à une cible, puis chaque ombre frappe un ennemi au hasard à 50 % ATK' },
    { nom: 'Armée d\'ombres', texte: 'Commence avec 1 ombre, +1 par capacité lancée et par ennemi K.O. (4 maximum). Quand il attaque, chaque ombre frappe la même cible à 20 % ATK' }),

  // ── Vague 3 de SSR
  P('orphea', 'Orphéa, Voix de l\'Aurore', 'SSR', 'lumiere', 'support+healer',
    { nom: 'Grand Chœur', texte: 'Joue ses trois mélodies en même temps, deux fois plus fort' },
    { nom: 'Partition', texte: 'À chaque autre action, joue la mélodie suivante pour l\'équipe : +10 % ATK (2 tours), puis +10 énergie, puis un soin de 40 % ATK' }),
  P('naia', 'Naïa, Source Éternelle', 'SSR', 'eau', 'healer',
    { nom: 'Eaux éternelles', texte: 'Met tous les alliés au même pourcentage de PV, puis soigne toute l\'équipe (120 % ATK) ; jusqu\'à la fin du tour suivant, aucun allié ne peut tomber sous 1 PV' },
    { nom: 'Vases communicants', texte: 'Ses attaques soignent toute l\'équipe (20 % ATK). Quand un allié est frappé, 15 % des dégâts sont répartis entre les autres alliés, sans pouvoir les mettre K.O.' }),
  P('hestia', 'Hestia, Flamme Gardienne', 'SSR', 'feu', 'controller+support',
    { nom: 'Cercle de feu', texte: 'Provoque pendant 2 tours ; pendant ce temps, l\'équipe est immunisée aux malus et à l\'étourdissement' },
    { nom: 'Foyer sacré', texte: 'Alliés : 30 % de chances de résister à chaque malus ou étourdissement, et +10 énergie pour celui qui résiste' }),
  P('dragan', 'Dragan, Comte Écarlate', 'SSR', 'ombre', 'dps+healer',
    { nom: 'Festin de sang', texte: '220 % ATK à une cible, récupère 60 % des dégâts en PV' },
    { nom: 'Soif', texte: 'Ses attaques lui rendent 20 % des dégâts en PV ; +20 % ATK tant qu\'il a plus de 50 % PV' }),
  P('belladone', 'Belladone, Dame des Ronces', 'SSR', 'nature', 'debuffer+dps',
    { nom: 'Étreinte d\'épines', texte: '90 % ATK à tous les ennemis, -30 % DEF et soins reçus -30 % pendant 2 tours' },
    { nom: 'Épine fatale', texte: '+15 % de dégâts contre les cibles affaiblies (un malus actif)' }),
];

// Bonus d'étoiles : à 3★ le passif est renforcé, à 5★ la capacité active (valeurs dans battle.js).
const ETOILES = {
  brannoc: ['+15 % ATK au lieu de +10 %', '190 % ATK au lieu de 150 %'],
  pique: ['+15 % de taux de crit au lieu de +10 %', '3 coups au lieu de 2'],
  gorm: ['+15 % DEF au lieu de +10 %', '-35 % de dégâts subis au lieu de -20 %'],
  fenna: ['+15 % de dégâts au lieu de +10 %', '100 % ATK et -15 VIT'],
  lysa: ['Soin de 60 % ATK au lieu de 40 %', 'Soin de 140 % ATK au lieu de 110 %'],
  alba: ['+8 % DEF aux alliés au lieu de +5 %', '+50 % ATK au lieu de +40 %'],
  ombrelin: ['+22 % de dégâts au lieu de +15 %', '260 % ATK au lieu de 200 %'],
  ignara: ['Alliés Feu : +15 % ATK au lieu de +10 %', '100 % ATK au lieu de 80 %'],
  varn: ['Provoque pendant les 3 premiers tours', 'Bouclier de 9 % au lieu de 6 %'],
  sylve: ['Soigne de 22 % au lieu de 15 %', 'Soin de 115 % ATK, régénération 3 tours'],
  kesh: ['+15 VIT aux alliés au lieu de +10', '-25 % ATK au lieu de -18 %'],
  aurel: ['+30 % de dégâts critiques au lieu de +20 %', '270 % ATK, soigne de 40 %'],
  valka: ['ATK cumulable 8 fois au lieu de 5', '4 coups au lieu de 3'],
  ondine: ['+18 énergie aux alliés au lieu de +12', '160 % ATK, -30 énergie aux ennemis'],
  vaelor: ['Survit avec 15 % de ses PV au lieu de 1', 'Renvoie 55 % des dégâts, pendant 3 tours'],
  cendrine: ['+15 % de crit au lieu de +10 %', '3 ennemis au lieu de 2'],
  torrek: ['+15 % PV max au lieu de +10 %', 'Provoque pendant 3 tours'],
  neree: ['+22 énergie au lieu de +15', '-30 VIT au lieu de -20'],
  bruyere: ['+8 % ATK par ennemi K.O. au lieu de +5 %', '160 % ATK, -30 % DEF'],
  lucan: ['+15 % DEF au lieu de +10 %', '180 % ATK, soin de 40 %'],
  aube: ['Soins +22 % au lieu de +15 %', 'Soin de 320 % ATK'],
  nox: ['+15 % de crit au lieu de +10 %', '160 % ATK, se soigne de 60 %'],
  morgue: ['+22 % de dégâts au lieu de +15 %', '-35 % DEF au lieu de -25 %'],
  pyra: ['+20 % de dégâts critiques au lieu de +15 %', '+35 % de crit au lieu de +25 %'],
  garrak: ['+4 % ATK par tranche au lieu de +3 %', '220 % ATK au lieu de 180 %'],
  maelis: ['Soins +15 % au lieu de +10 %', 'Soin de 175 % ATK, +18 énergie'],
  ronce: ['+22 % DEF au lieu de +15 %', 'Régénère 8 % au lieu de 5 %'],
  seraphin: ['+8 % ATK aux alliés au lieu de +5 %', 'Bouclier de 12 % au lieu de 9 %'],
  vespera: ['+22 % de dégâts au lieu de +15 %', '120 % ATK, soins reçus -60 %'],
  kael: ['+10 % de crit en plus', '200 % ATK au lieu de 150 %'],
  pyros: ['Revient avec 50 % PV au lieu de 35 %', 'Ressuscite à 45 % PV au lieu de 30 %'],
  mareon: ['+8 énergie au lieu de +5', '4 coups au lieu de 3'],
  sylvaris: ['+18 % PV max au lieu de +12 %', '+40 % ATK et DEF au lieu de +30 %'],
  grondhal: ['-10 % de dégâts au lieu de -6 %', '35 % de chances d\'étourdir au lieu de 25 %'],
  solenne: ['+30 énergie au lieu de +20', '170 % ATK au lieu de 140 %'],
  kaira: ['+35 % de dégâts critiques au lieu de +25 %', 'Ignore 60 % de la DEF au lieu de 40 %'],
  morvaine: ['+15 % de dégâts au lieu de +10 %', '-35 % ATK et 25 énergie volée par ennemi'],
  elwyn: ['Attaques : soin de 50 % ATK au lieu de 35 % ; bouclier jusqu\'à 28 % des PV max au lieu de 20 %', 'Soin de 240 % ATK au lieu de 200 %'],
  ashkar: ['+8 énergie au lieu de +5', '+60 % sur les ennemis qui brûlent au lieu de +40 %'],
  mirabelle: ['+22 énergie au Double au lieu de +15', '+40 % de taux de crit, +35 énergie à l\'équipe (toujours +75 au Double)'],
  isaure: ['45 % des PV rendus au lieu de 30 %', '150 % ATK au lieu de 120 %'],
  orphea: ['Mélodies 20 % plus fortes', 'Retire aussi un malus à chaque allié'],
  naia: ['Attaques : soin de 30 % ATK au lieu de 20 % ; 20 % des dégâts répartis au lieu de 15 %', 'Soin de 160 % ATK au lieu de 120 %'],
  hestia: ['45 % de chances au lieu de 30 %', 'Retire aussi les malus déjà présents'],
  dragan: ['30 % des dégâts au lieu de 20 %', '270 % ATK au lieu de 220 %'],
  belladone: ['+22 % de dégâts au lieu de +15 %', '120 % ATK au lieu de 90 %'],
  malrik: ['Commence avec 2 ombres au lieu de 1', 'Les ombres frappent à 70 % ATK au lieu de 50 %'],
};

// Attaques de base particulières (effets dans battle.js). Les autres personnages : BASIQUE.
const BASIQUE = '100 % ATK à un ennemi';
const BASIQUES = {
  ...Object.fromEntries(['elwyn', 'naia', 'dragan', 'malrik', 'mirabelle', 'orphea'].map((id) => [id, `${BASIQUE} + effet de son passif`])),
  valka: '2 coups de 55 % ATK',
  solenne: '85 % ATK à un ennemi et 30 % ATK à un autre au hasard',
  kaira: '100 % ATK à un ennemi en ignorant 20 % de sa DEF',
  ashkar: '80 % ATK à un ennemi + brûlure 1 tour',
  mareon: '100 % ATK à un ennemi, -5 % DEF pendant 2 tours',
  ondine: '90 % ATK à un ennemi, -8 énergie',
  grondhal: '75 % ATK à un ennemi et à un autre au hasard',
  vaelor: '90 % ATK à un ennemi, 10 % de chances d\'étourdir',
  hestia: '80 % ATK à un ennemi, bouclier de 3 % de ses PV max à l\'allié le plus blessé (2 tours)',
  sylvaris: '80 % ATK à un ennemi, +10 % ATK à l\'allié qui a le plus d\'ATK jusqu\'à la fin du tour',
  morvaine: '90 % ATK à un ennemi, -8 % ATK pendant 2 tours',
  belladone: '90 % ATK à un ennemi, dégâts reçus +15 % pendant 2 tours',
  pyros: '100 % ATK à un ennemi, soigne l\'allié le plus blessé de 40 % des dégâts',
  isaure: '90 % ATK à un ennemi, 40 % des dégâts rendus en PV et partagés entre les alliés',
  varn: '100 % ATK à un ennemi, soigne l\'allié le plus blessé de 30 % ATK',
  sylve: '100 % ATK à un ennemi, soigne l\'allié le plus blessé de 30 % ATK',
  maelis: '100 % ATK à un ennemi, soigne l\'allié le plus blessé de 30 % ATK',
  lysa: '100 % ATK à un ennemi, soigne l\'allié le plus blessé de 20 % ATK',
  aube: '100 % ATK à un ennemi, soigne l\'allié le plus blessé de 20 % ATK',
};

/**
 * Réglage fin : multiplicateur de PV et d'ATK de chaque personnage, trouvé en simulant des milliers de combats à rareté égale.
 * But : Lumière et Ombre un peu au-dessus des autres (environ 55 % de victoires contre 47 %), Kael en tête des SR.
 */
const REGLAGE = {
  // SSR
  valka: 1.07, ondine: 0.89, vaelor: 1.22, pyros: 1.00, mareon: 1.18, sylvaris: 0.98, grondhal: 1.28, solenne: 1.17, kaira: 1.07, morvaine: 1.05, elwyn: 0.93, ashkar: 1.03, mirabelle: 1.30, isaure: 1.18, malrik: 1.14,
  orphea: 0.83, naia: 0.87, hestia: 1.20, dragan: 1.13, belladone: 1.30,
  // SR
  ignara: 0.99, varn: 0.93, sylve: 0.80, kesh: 0.84, aurel: 1.06, pyra: 1.16, garrak: 1.05, maelis: 0.91, ronce: 1.02, seraphin: 1.09, vespera: 1.07, kael: 1.16,
  // R
  brannoc: 0.88, pique: 0.79, gorm: 0.89, fenna: 0.91, lysa: 1.07, alba: 1.12, ombrelin: 1.01, cendrine: 1.01, torrek: 0.99, neree: 1.09, bruyere: 1.05, lucan: 1.02, aube: 1.12, nox: 1.02, morgue: 1.05,
};

for (const p of PERSONNAGES) {
  [p.passive.texte3, p.active.texte5] = ETOILES[p.id];
  p.basique = BASIQUES[p.id] ?? BASIQUE;
  const b = { ...BASE[p.role], ...p.ajust };
  const m = RARETES[p.rarete].mult, k = REGLAGE[p.id] ?? 1;
  // La rareté multiplie PV, ATK et DEF ; VIT et crit restent propres au personnage.
  p.stats = { pv: Math.round(b.pv * m * k), atk: Math.round(b.atk * m * k), def: Math.round(b.def * m), vit: b.vit, crit: b.crit, critDmg: b.critDmg };
}

export const personnage = (id) => PERSONNAGES.find((p) => p.id === id);
