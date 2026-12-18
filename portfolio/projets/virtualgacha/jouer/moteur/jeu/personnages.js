// Copie de src/jeu/personnages.js du bot, faite par « npm run web » : ne pas modifier ici.
// Catalogue des personnages (données fixes). Seuls les exemplaires possédés vont en base.
// Stats de base au niveau 1 et 1 étoile, avant le multiplicateur de rareté.
import { RARETES } from './regles.js';

// Profil de stats par classe (R, niveau 1). crit et critDmg en %.
const BASE = {
  dps: { pv: 950, atk: 112, def: 35, crit: 12, critDmg: 150 },
  controller: { pv: 1150, atk: 80, def: 55, crit: 5, critDmg: 150 },
  debuffer: { pv: 1000, atk: 95, def: 45, crit: 8, critDmg: 150 },
  support: { pv: 1000, atk: 88, def: 50, crit: 5, critDmg: 150 },
  healer: { pv: 1050, atk: 85, def: 50, crit: 5, critDmg: 150 },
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
    { nom: 'Précision', texte: '+10 % de taux de crit' }),
  P('gorm', 'Gorm', 'R', 'nature', 'controller',
    { nom: 'Écorce', texte: 'Provoque pendant 2 tours, -20 % de dégâts subis et vole 10 énergie à chaque ennemi' },
    { nom: 'Bois dur', texte: '+10 % DEF' }),
  P('fenna', 'Fenna', 'R', 'nature', 'debuffer+dps',
    { nom: 'Ronces', texte: '80 % ATK à tous les ennemis, -15 % DEF et -10 % VIT pendant 2 tours' },
    { nom: 'Épines', texte: '+10 % de dégâts contre les ennemis ralentis' }),
  P('lysa', 'Lysa', 'R', 'eau', 'healer',
    { nom: 'Pluie apaisante', texte: 'Rend à chaque allié 40 % de ses PV manquants' },
    { nom: 'Rosée', texte: 'Au début de son tour, rend à l\'allié le plus blessé 15 % de ses PV manquants' }),
  P('alba', 'Sœur Alba', 'R', 'lumiere', 'support',
    { nom: 'Bénédiction', texte: '+40 % ATK aux alliés pendant 2 tours et avance leur jauge de tour de 15 %' },
    { nom: 'Aura sereine', texte: '+5 % DEF aux alliés' }),
  P('ombrelin', 'Ombrelin', 'R', 'ombre', 'dps',
    { nom: 'Trait d\'ombre', texte: '200 % ATK sur l\'ennemi le plus faible' },
    { nom: 'Curée', texte: '+15 % de dégâts contre une cible sous 50 % PV' }),
  // ── SR
  P('ignara', 'Ignara', 'SR', 'feu', 'dps+debuffer+support',
    { nom: 'Pluie de cendres', texte: '80 % ATK à tous les ennemis + brûlure' },
    { nom: 'Foyer', texte: 'Alliés Feu : +10 % ATK' }),
  P('varn', 'Varn', 'SR', 'eau', 'healer+controller',
    { nom: 'Bouclier de marée', texte: 'Bouclier à toute l\'équipe (10 % des PV max de Varn, 3 tours)' },
    { nom: 'Rempart', texte: 'Provoque pendant les 2 premiers tours' }),
  P('sylve', 'Sylve', 'SR', 'nature', 'healer',
    { nom: 'Floraison', texte: 'Rend à chaque allié 10 % de ses PV max, puis 4 % à chacun de ses 2 prochains tours' },
    { nom: 'Sève vitale', texte: 'Un allié qui passe sous 30 % PV récupère 25 % de ses PV max (une fois par allié)' }),
  P('kesh', 'Kesh', 'SR', 'eau', 'debuffer+support',
    { nom: 'Brume', texte: '-18 % ATK aux ennemis pendant 2 tours' },
    { nom: 'Courant', texte: '+10 % VIT aux alliés' }),
  P('aurel', 'Aurel', 'SR', 'lumiere', 'dps+healer',
    { nom: 'Lame d\'aube', texte: '220 % ATK, soigne de 30 % des dégâts infligés' },
    { nom: 'Éclat', texte: '+20 % de dégâts critiques' }, { critDmg: 170 }),
  // ── SSR
  P('valka', 'Valka l\'Embrasée', 'SSR', 'feu', 'dps',
    { nom: 'Fureur solaire', texte: '3 coups de 160 % ATK sur des ennemis au hasard' },
    { nom: 'Brasier', texte: 'Chaque critique donne +5 % ATK (5 fois maximum). Frapper un ennemi au-dessus de 70 % PV lui donne +15 % de taux de crit pendant 2 tours' }, { crit: 20 }),
  P('ondine', 'Ondine, Reine des Marées', 'SSR', 'eau', 'support+dps',
    { nom: 'Raz', texte: '100 % ATK à tous les ennemis et avance la jauge de tour des alliés de 25 %' },
    { nom: 'Marée montante', texte: 'Chaque fois qu\'elle joue, la marée monte : +4 % VIT à tous les alliés (5 fois maximum). Si elle tombe, la marée retombe' }),
  P('vaelor', 'Vaëlor l\'Éternel', 'SSR', 'ombre', 'controller',
    { nom: 'Voile de nuit', texte: 'Provoque et renvoie 50 % des dégâts subis pendant 2 tours, 80 % de chances d\'étourdir un ennemi' },
    { nom: 'Immortel', texte: 'Survit une fois à un coup fatal avec 1 PV' }),

  // ── v1.0 : 20 personnages de plus (8 R, 7 SR, 5 SSR)
  P('cendrine', 'Cendrine', 'R', 'feu', 'dps+debuffer',
    { nom: 'Étincelles', texte: '90 % ATK à 2 ennemis au hasard + brûlure 2 tours' },
    { nom: 'Attisée', texte: '+10 % de taux de crit contre les cibles brûlées' }, { crit: 12 }),
  P('torrek', 'Torrek', 'R', 'feu', 'controller+debuffer',
    { nom: 'Bouclier ardent', texte: 'Provoque pendant 2 tours ; ceux qui le frappent brûlent et reculent leur jauge de tour de 10 %' },
    { nom: 'Carrure', texte: '+10 % PV max' }),
  P('neree', 'Nérée', 'R', 'eau', 'controller+debuffer',
    { nom: 'Vague glacée', texte: '60 % ATK à tous les ennemis, -15 énergie et -15 % VIT pendant 2 tours' },
    { nom: 'Ressac', texte: 'Début du combat : +15 énergie aux alliés Eau' }),
  P('bruyere', 'Bruyère', 'R', 'nature', 'debuffer+dps',
    { nom: 'Taille', texte: '130 % ATK, -20 % DEF de la cible pendant 2 tours' },
    { nom: 'Élan', texte: '+5 % ATK par ennemi K.O.' }),
  P('lucan', 'Lucan', 'R', 'lumiere', 'dps+healer',
    { nom: 'Frappe sacrée', texte: '140 % ATK, soigne l\'allié le plus blessé de 30 % des dégâts' },
    { nom: 'Foi', texte: '+10 % DEF' }),
  P('aube', 'Aube', 'R', 'lumiere', 'healer',
    { nom: 'Lumière douce', texte: 'Rend à l\'allié le plus blessé 70 % de ses PV manquants et retire ses malus' },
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
    { nom: 'Rage', texte: '+3 % ATK par tranche de 10 % de PV perdus. Quand il met un ennemi K.O., sa jauge de tour avance de 50 %' }, { crit: 12 }),
  P('maelis', 'Maëlis', 'SR', 'eau', 'healer+support',
    { nom: 'Source', texte: 'Soigne toute l\'équipe (20 % des PV max de Maëlis) et donne +12 énergie aux alliés' },
    { nom: 'Eaux claires', texte: 'Soins de toute l\'équipe +10 %' }),
  P('ronce', 'Ronce', 'SR', 'nature', 'controller+healer',
    { nom: 'Enracinement', texte: 'Provoque pendant 2 tours, régénère 8 % de ses PV max par tour, 20 % de chances d\'étourdir chaque ennemi' },
    { nom: 'Écorce noueuse', texte: '+15 % DEF sous 50 % PV' }),
  P('seraphin', 'Séraphin', 'SR', 'lumiere', 'support+healer',
    { nom: 'Sanctuaire', texte: 'Bouclier de 9 % de leurs PV max aux alliés (3 tours) et retire leurs malus' },
    { nom: 'Grâce', texte: '+5 % ATK aux alliés' }),
  P('vespera', 'Vespera', 'SR', 'ombre', 'debuffer+dps',
    { nom: 'Nuée', texte: '90 % ATK à tous les ennemis, soins reçus -40 % pendant 2 tours' },
    { nom: 'Cruauté', texte: '+15 % de dégâts contre les cibles affaiblies (un malus actif)' }),
  P('kael', 'Kael', 'SR', 'ombre', 'dps',
    { nom: 'Exécution', texte: '150 % ATK sur l\'ennemi le plus faible ; s\'il tombe, +50 énergie' },
    { nom: 'Traque', texte: 'Ignore la provocation : vise toujours l\'ennemi le plus faible' }, { crit: 15 }),
  P('pyros', 'Pyros, le Phénix', 'SSR', 'feu', 'healer+dps',
    { nom: 'Renaissance', texte: 'Ressuscite un allié K.O. à 30 % PV (sinon soigne toute l\'équipe de 175 % ATK)' },
    { nom: 'Cendres vives', texte: 'Revient une fois avec 35 % PV' }, { atk: 100 }),
  P('mareon', 'Maréon, Lame des Abysses', 'SSR', 'eau', 'dps+debuffer',
    { nom: 'Trident', texte: '3 coups de 95 % ATK sur la même cible, -10 % DEF par coup' },
    { nom: 'Pression', texte: '+20 % de dégâts contre une cible dont la DEF est réduite, et +5 énergie de plus par coup reçu' }, { crit: 15 }),
  P('sylvaris', 'Sylvaris', 'SSR', 'nature', 'support',
    { nom: 'Éveil de la forêt', texte: '+25 % ATK, +25 % DEF et +10 % VIT à tous les alliés pendant 2 tours' },
    { nom: 'Sève ancienne', texte: 'Début du combat : +12 % PV max aux alliés' }),
  P('grondhal', 'Grondhal, Cœur de Pierre', 'SSR', 'nature', 'controller',
    { nom: 'Séisme', texte: '120 % ATK à tous les ennemis, recule leur jauge de tour de 20 % et 25 % de chances d\'étourdir chacun (perd son action)' },
    { nom: 'Rempart de pierre', texte: 'Alliés : -8 % de dégâts subis' }),
  P('solenne', 'Solenne, l\'Aube Éternelle', 'SSR', 'lumiere', 'dps',
    { nom: 'Jugement', texte: '140 % ATK à tous les ennemis, +50 % sur ceux au-dessus de 70 % PV' },
    { nom: 'Halo', texte: 'Quand un allié tombe, +20 énergie aux autres' }),

  // ── Vague 1 de SSR
  P('kaira', 'Kaïra, Lame du Zénith', 'SSR', 'lumiere', 'dps',
    { nom: 'Zénith', texte: '270 % ATK sur une cible en ignorant 40 % de sa DEF. Toujours critique si elle a plus de 70 % PV' },
    { nom: 'Aube tranchante', texte: '+25 % de dégâts critiques contre une cible au-dessus de 70 % PV' }, { crit: 18 }),
  P('morvaine', 'Morvaine, Reine des Corbeaux', 'SSR', 'ombre', 'debuffer+controller',
    { nom: 'Nuée', texte: '-25 % ATK à tous les ennemis (2 tours) et leur vole 15 énergie chacun, partagée entre les alliés' },
    { nom: 'Présage', texte: 'Les ennemis affaiblis (un malus actif) subissent +10 % de dégâts de l\'équipe' }),
  P('elwyn', 'Elwyn, Cœur du Bosquet', 'SSR', 'nature', 'healer',
    { nom: 'Sève', texte: 'Rend à chaque allié 30 % de ses PV max et retire un malus à chacun' },
    { nom: 'Surabondance', texte: 'Ses attaques rendent à l\'allié le plus blessé 5 % de ses PV max. Ses soins au-delà des PV max deviennent un bouclier (jusqu\'à 20 % des PV max, 2 tours)' }, { atk: 100, def: 55 }),
  P('ashkar', 'Ashkar, Dragon des Cendres', 'SSR', 'feu', 'dps+debuffer',
    { nom: 'Souffle', texte: '130 % ATK à tous les ennemis + brûlure, +40 % sur ceux qui brûlent déjà' },
    { nom: 'Cœur de braise', texte: '+5 énergie chaque fois qu\'un ennemi subit des dégâts de brûlure' }),

  // ── Vague 2 de SSR
  P('mirabelle', 'Mirabelle, Magicienne des Reflets', 'SSR', 'eau', 'support+dps',
    { nom: 'Grand Final', texte: '+30 % de taux de crit à l\'équipe pendant 2 tours, +25 énergie à toute l\'équipe et +75 à son Double' },
    { nom: 'Double', texte: 'L\'allié avec la plus grosse ATK est son Double : +15 énergie chaque fois qu\'elle agit, et il frappe aussi à 60 % ATK quand elle attaque' }),
  P('isaure', 'Isaure, Lame de Grâce', 'SSR', 'lumiere', 'healer+dps',
    { nom: 'Moisson sacrée', texte: '120 % ATK à tous les ennemis, 50 % des dégâts rendus en PV et partagés entre les alliés' },
    { nom: 'Grâce vengeresse', texte: '30 % des PV qu\'elle rend sont infligés à l\'ennemi le plus faible' }),
  P('malrik', 'Malrik, Seigneur des Ombres', 'SSR', 'ombre', 'dps',
    { nom: 'Assaut des ombres', texte: '220 % ATK à une cible, puis chaque ombre frappe un ennemi au hasard à 50 % ATK' },
    { nom: 'Armée d\'ombres', texte: 'Commence avec 1 ombre, +1 par capacité lancée et par ennemi K.O. (4 maximum). Quand il attaque, chaque ombre frappe la même cible à 20 % ATK' }),

  // ── Vague 3 de SSR
  P('orphea', 'Orphéa, Voix de l\'Aurore', 'SSR', 'lumiere', 'support+healer',
    { nom: 'Grand Chœur', texte: 'Joue ses trois mélodies en même temps, deux fois plus fort' },
    { nom: 'Partition', texte: 'À chaque autre action, joue la mélodie suivante pour l\'équipe : +10 % ATK (2 tours), puis +10 énergie, puis un soin de 70 % ATK' }),
  P('naia', 'Naïa, Source Éternelle', 'SSR', 'eau', 'healer',
    { nom: 'Eaux éternelles', texte: 'Met tous les alliés au même pourcentage de PV, retire tous leurs malus et soigne toute l\'équipe (9 % des PV max de Naïa). Pendant 2 tours, les alliés sont immunisés aux malus et à l\'étourdissement, et aucun ne peut tomber sous 1 PV' },
    { nom: 'Vases communicants', texte: 'Ses attaques soignent toute l\'équipe (4 % de ses PV max). Quand un allié est frappé, 15 % des dégâts sont répartis entre les autres alliés, sans pouvoir les mettre K.O.' }),
  P('hestia', 'Hestia, Flamme Gardienne', 'SSR', 'feu', 'controller+support',
    { nom: 'Cercle de feu', texte: 'Provoque pendant 2 tours ; pendant ce temps, l\'équipe est immunisée aux malus et à l\'étourdissement' },
    { nom: 'Foyer sacré', texte: 'Alliés : 30 % de chances de résister à chaque malus ou étourdissement, et +10 énergie pour celui qui résiste' }),
  P('dragan', 'Dragan, Comte Écarlate', 'SSR', 'ombre', 'dps+healer',
    { nom: 'Festin de sang', texte: '220 % ATK à une cible, récupère 60 % des dégâts en PV' },
    { nom: 'Soif', texte: 'Ses attaques lui rendent 25 % des dégâts en PV ; +30 % ATK tant qu\'il a plus de 50 % PV' }),
  P('belladone', 'Belladone, Dame des Ronces', 'SSR', 'nature', 'debuffer+dps',
    { nom: 'Étreinte d\'épines', texte: '130 % ATK à tous les ennemis, -30 % DEF et soins reçus -30 % pendant 2 tours' },
    { nom: 'Épine fatale', texte: '+20 % de dégâts contre les cibles affaiblies (un malus actif)' }),

  // ── Vague 4 de SSR
  P('ysolde', 'Ysolde, Tisseuse de Songes', 'SSR', 'lumiere', 'debuffer+support',
    { nom: 'Rêve du chaos', texte: '+25 % ATK (2 tours) et 1 Songe à toute l\'équipe, puis 3 coups de 40 % ATK à tous les ennemis, avec 40 % de chances de Cauchemar par coup (2 tours)' },
    { nom: 'Trame du destin', texte: 'Chaque bonus reçu par un allié avance sa jauge de tour de 4 %, chaque malus reçu par un ennemi recule la sienne de 4 % (8 % si l\'effet vient d\'Ysolde ; une fois par personnage et par action)' }),
  P('zahra', 'Zahra, Reine des Scorpions', 'SSR', 'ombre', 'debuffer+support',
    { nom: 'Tempête de dards', texte: '3 vagues de 40 % ATK à tous les ennemis, avec 50 % de chances par vague de retirer un bonus, puis -20 % DEF et -15 % ATK pendant 2 tours' },
    { nom: 'La nuée', texte: 'Quand un allié attaque un ennemi ou lui pose un malus, il lui ajoute 1 Venin (une fois par ennemi et par action). Après l\'action d\'un ennemi empoisonné, la jauge de tour des alliés avance de 3 %' }),
  P('skadi', 'Skadi, Gardienne des Glaces', 'SSR', 'eau', 'controller+debuffer',
    { nom: 'Banquise', texte: '40 % ATK à tous les ennemis et 2 Givres à chacun. Skadi provoque pendant 1 tour et gagne un bouclier de 10 % de ses PV max' },
    { nom: 'Peau de glace', texte: 'Un ennemi qui frappe Skadi reçoit 1 Givre (une fois par action)' }),
  P('rielle', 'Rielle, Renarde aux Neuf Queues', 'SSR', 'nature', 'dps+debuffer',
    { nom: 'Grand Larcin', texte: 'Vole 1 bonus à chaque ennemi, puis frappe une cible à 240 % ATK, +10 % de dégâts par queue' },
    { nom: 'Neuf Queues', texte: 'Un bonus volé garde sa durée restante. Chaque vol lui donne 1 queue (9 maximum) : +4 % ATK par queue jusqu\'à la fin du combat. Si l\'ennemi n\'a aucun bonus, elle lui vole 10 énergie et gagne quand même 1 queue' }, { crit: 15 }),
  P('liora', 'Liora, Gardienne de l\'Âtre', 'SSR', 'feu', 'support',
    { nom: 'Flamme du foyer', texte: 'Tous les alliés reçoivent un bouclier de 15 % des PV max de Liora et +20 % ATK pendant 2 tours, puis l\'allié qui a la plus grosse ATK joue juste après elle' },
    { nom: 'Braises protectrices', texte: 'Un allié qui a un bouclier inflige +10 % de dégâts. Quand un bouclier de Liora est cassé, l\'allié qui le portait gagne 10 énergie (une fois par action)' }),
  P('sybil', 'Sybil, Archiviste des Runes', 'SSR', 'ombre', 'support',
    { nom: 'Réécriture', texte: 'Donne 10 énergie 5 fois, à chaque fois à l\'allié qui en a le moins, puis avance de 12 % la jauge de tour de l\'allié le plus en retard, 4 fois. Chaque allié aidé reçoit 1 Flux. Sybil gagne 3 Sauvegardes' },
    { nom: 'Archives', texte: 'Sauvegarde (6 maximum) : avant qu\'un allié affaibli joue, Sybil en consomme une pour lui retirer 2 malus et lui donner 1 Flux. Flux (8 maximum par allié) : +2 % de dégâts et +1,5 % VIT par Flux jusqu\'à la fin du combat, même si Sybil tombe. Les Flux ne peuvent être ni retirés ni volés' }),
  P('severine', 'Séverine, Bourreau du Glas', 'SSR', 'ombre', 'dps',
    { nom: 'Glas funèbre', texte: '150 % ATK à tous les ennemis et Fragile pendant 2 tours (+20 % de dégâts reçus). Sur un coup critique, vole 15 % de jauge de tour à la cible' },
    { nom: 'Tourment', texte: '+1 Tourment chaque fois qu\'un personnage perd 4 % de ses PV max (allié ou ennemi), +30 quand quelqu\'un tombe K.O. À 100, elle lance Glas funèbre gratuitement, puis le Tourment repart à 0. Il ne peut être ni retiré ni volé' }),
  P('celestia', 'Célestia, Gardienne du Sablier', 'SSR', 'lumiere', 'controller',
    { nom: 'Arrêt du temps', texte: '120 % ATK à tous les ennemis, recule leur jauge de tour de 20 % et les met en Silence pendant 1 tour : ils ne peuvent pas lancer leur capacité, mais gardent leur énergie' },
    { nom: 'Grains de sable', texte: 'Quand un ennemi en Silence aurait dû lancer sa capacité, il attaque à la place et Célestia gagne 15 énergie' }),
  P('jin', 'Jin, Rōnin des Brumes', 'SSR', 'eau', 'dps',
    { nom: 'Lame unique', texte: '260 % ATK sur un ennemi, puis Camouflage pendant 1 tour. Chaque allié tombé ajoute un effet (cumulés) : 1 tombé, ignore 30 % de la DEF ; 2 tombés, s\'il met la cible K.O., frappe un autre ennemi à 150 % ; seul, toujours critique et récupère 25 % des dégâts en PV' },
    { nom: 'Voie solitaire', texte: 'Commence avec Camouflage pendant 2 tours : il ne peut pas être visé par les coups sur une seule cible (les zones le touchent). +15 % ATK, +10 % de taux de crit et +10 % VIT par allié tombé. Dernier debout : ne peut plus être étourdi, et sa jauge de tour avance de 30 % après chaque action' }),
  P('themis', 'Thémis, Juge Implacable', 'SSR', 'lumiere', 'dps+debuffer',
    { nom: 'Grand Procès', texte: '3 coups de 4 % de ses PV max à tous les ennemis, 1 Faute par coup. 1 coup de plus à chaque utilisation (5 maximum)' },
    { nom: 'Serment', texte: 'L\'allié qui a le plus de PV prête serment. Quand il attaque, il perd 8 % de ses PV actuels, la jauge de tour de Thémis avance de 15 % et elle frappe la même cible (5 % de ses PV max, 1 Faute). S\'il tombe, elle lance Grand Procès gratuitement (une fois par combat) et un autre allié prête serment' }, { pv: 1150, atk: 70 }),
];

// Bonus d'étoiles : à 3★ le passif est renforcé, à 5★ la capacité active (valeurs dans battle.js).
const ETOILES = {
  brannoc: ['+15 % ATK au lieu de +10 %', '190 % ATK au lieu de 150 %'],
  pique: ['+15 % de taux de crit au lieu de +10 %', '3 coups au lieu de 2'],
  gorm: ['+15 % DEF au lieu de +10 %', '-35 % de dégâts subis au lieu de -20 %'],
  fenna: ['+15 % de dégâts au lieu de +10 %', '100 % ATK et -15 % VIT'],
  lysa: ['22 % des PV manquants au lieu de 15 %', '50 % des PV manquants au lieu de 40 %'],
  alba: ['+8 % DEF aux alliés au lieu de +5 %', '+50 % ATK au lieu de +40 %'],
  ombrelin: ['+22 % de dégâts au lieu de +15 %', '260 % ATK au lieu de 200 %'],
  ignara: ['Alliés Feu : +15 % ATK au lieu de +10 %', '100 % ATK au lieu de 80 %'],
  varn: ['Provoque pendant les 3 premiers tours', 'Bouclier de 14 % au lieu de 10 %'],
  sylve: ['Soigne de 35 % au lieu de 25 %', 'Soin de 13 % des PV max, puis 4 % pendant 3 tours'],
  kesh: ['+15 % VIT aux alliés au lieu de +10 %', '-25 % ATK au lieu de -18 %'],
  aurel: ['+30 % de dégâts critiques au lieu de +20 %', '270 % ATK, soigne de 40 %'],
  valka: ['ATK cumulable 8 fois au lieu de 5', '4 coups au lieu de 3'],
  ondine: ['La marée monte jusqu\'à 7 fois au lieu de 5', '130 % ATK, jauge des alliés +35 %'],
  vaelor: ['Survit avec 15 % de ses PV au lieu de 1', 'Renvoie 65 % des dégâts, pendant 3 tours'],
  cendrine: ['+15 % de crit au lieu de +10 %', '3 ennemis au lieu de 2'],
  torrek: ['+15 % PV max au lieu de +10 %', 'Provoque pendant 3 tours'],
  neree: ['+22 énergie au lieu de +15', '-22 % VIT au lieu de -15 %'],
  bruyere: ['+8 % ATK par ennemi K.O. au lieu de +5 %', '160 % ATK, -30 % DEF'],
  lucan: ['+15 % DEF au lieu de +10 %', '180 % ATK, soin de 40 %'],
  aube: ['Soins +22 % au lieu de +15 %', '90 % des PV manquants au lieu de 70 %'],
  nox: ['+15 % de crit au lieu de +10 %', '160 % ATK, se soigne de 60 %'],
  morgue: ['+22 % de dégâts au lieu de +15 %', '-35 % DEF au lieu de -25 %'],
  pyra: ['+20 % de dégâts critiques au lieu de +15 %', '+35 % de crit au lieu de +25 %'],
  garrak: ['+4 % ATK par tranche au lieu de +3 %', '220 % ATK au lieu de 180 %'],
  maelis: ['Soins +15 % au lieu de +10 %', 'Soin de 25 % de ses PV max, +18 énergie'],
  ronce: ['+22 % DEF au lieu de +15 %', 'Régénère 12 % au lieu de 8 %'],
  seraphin: ['+8 % ATK aux alliés au lieu de +5 %', 'Bouclier de 12 % au lieu de 9 %'],
  vespera: ['+22 % de dégâts au lieu de +15 %', '120 % ATK, soins reçus -60 %'],
  kael: ['+10 % de crit en plus', '200 % ATK au lieu de 150 %'],
  pyros: ['Revient avec 50 % PV au lieu de 35 %', 'Ressuscite à 45 % PV au lieu de 30 %'],
  mareon: ['+30 % de dégâts au lieu de +20 %, +8 énergie au lieu de +5', '4 coups au lieu de 3'],
  sylvaris: ['+18 % PV max au lieu de +12 %', '+35 % ATK et DEF au lieu de +25 %'],
  grondhal: ['-12 % de dégâts au lieu de -8 %', '35 % de chances d\'étourdir au lieu de 25 %'],
  solenne: ['+30 énergie au lieu de +20', '170 % ATK au lieu de 140 %'],
  kaira: ['+35 % de dégâts critiques au lieu de +25 %', 'Ignore 60 % de la DEF au lieu de 40 %'],
  morvaine: ['+15 % de dégâts au lieu de +10 %', '-35 % ATK et 25 énergie volée par ennemi'],
  elwyn: ['Attaques : soin de 8 % des PV max au lieu de 5 % ; bouclier jusqu\'à 28 % des PV max au lieu de 20 %', 'Soin de 35 % des PV max au lieu de 30 %'],
  ashkar: ['+8 énergie au lieu de +5', '+60 % sur les ennemis qui brûlent au lieu de +40 %'],
  mirabelle: ['+22 énergie au Double au lieu de +15', '+40 % de taux de crit, +35 énergie à l\'équipe (toujours +75 au Double)'],
  isaure: ['45 % des PV rendus au lieu de 30 %', '150 % ATK au lieu de 120 %'],
  orphea: ['Mélodies 20 % plus fortes', 'Retire aussi un malus à chaque allié'],
  naia: ['Attaques : soin de 6 % de ses PV max au lieu de 4 % ; 20 % des dégâts répartis au lieu de 15 %', 'Soin de 13 % de ses PV max au lieu de 9 %'],
  hestia: ['45 % de chances au lieu de 30 %', 'Retire aussi les malus déjà présents'],
  dragan: ['35 % des dégâts au lieu de 25 %', '270 % ATK au lieu de 220 %'],
  belladone: ['+35 % de dégâts au lieu de +20 %', '170 % ATK au lieu de 130 %'],
  ysolde: ['6 % au lieu de 4 % (12 % pour ses propres effets)', '+35 % ATK au lieu de +25 %, 50 % de chances de Cauchemar par coup au lieu de 40 %'],
  zahra: ['Jauge des alliés +4 % au lieu de +3 %', '-30 % DEF au lieu de -20 %'],
  jin: ['+20 % ATK, +12 % de taux de crit et +12 % VIT par allié tombé', 'Lame unique : 300 % ATK au lieu de 260 %'],
  severine: ['L\'exécution est définitive : la survie de Vaëlor, le retour de Pyros, l\'immortalité de Naïa et les résurrections ne marchent plus', '190 % ATK au lieu de 150 %'],
  celestia: ['Recule la jauge de tour de 30 % au lieu de 20 %', 'Silence pendant 2 tours au lieu de 1'],
  liora: ['Bouclier de la capacité : 20 % de ses PV max au lieu de 15 %', 'Braises protectrices : +15 % de dégâts au lieu de +10 %'],
  sybil: ['Commence le combat avec 2 Sauvegardes', 'Chaque Sauvegarde retire 3 malus au lieu de 2'],
  rielle: ['Commence le combat avec 2 queues', 'Vole jusqu\'à 2 bonus par ennemi au lieu de 1'],
  themis: ['L\'allié ne perd que 5 % de ses PV, jauge de Thémis +20 % au lieu de +15 %', 'Commence à 4 coups au lieu de 3'],
  skadi: ['La glace brisée par Skadi rend 80 % des dégâts retenus au lieu de 60 %', 'Provoque pendant 2 tours au lieu de 1, bouclier de 15 % de ses PV max au lieu de 10 %'],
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
  ondine: '90 % ATK à un ennemi',
  grondhal: '75 % ATK à un ennemi et à un autre au hasard',
  vaelor: '90 % ATK à un ennemi, 10 % de chances d\'étourdir',
  hestia: '80 % ATK à un ennemi, bouclier de 3 % de ses PV max à l\'allié le plus blessé (2 tours)',
  sylvaris: '80 % ATK à un ennemi, +10 % ATK à l\'allié qui a le plus d\'ATK pendant son prochain tour',
  morvaine: '90 % ATK à un ennemi, -8 % ATK pendant 2 tours',
  belladone: '90 % ATK à un ennemi, dégâts reçus +20 % pendant 2 tours',
  ysolde: '2 coups de 50 % ATK : le premier donne un Songe à un allié au hasard (annule le prochain malus ou étourdissement, 2 charges maximum), le second a 60 % de chances de poser Cauchemar pendant 2 tours (dégâts reçus +15 %, ceux qui frappent la cible récupèrent 10 % des dégâts en PV)',
  zahra: '45 % ATK à tous les ennemis et 1 Venin à chacun (8 doses maximum ; par dose : dégâts reçus +3 % et -2 % VIT ; une dose part à la fin de chaque tour de l\'ennemi)',
  skadi: '80 % ATK à un ennemi et 1 Givre (-5 % VIT). Au 3e Givre, il est gelé : il perd sa prochaine action, et la glace retient les dégâts qu\'il reçoit. Elle en rend 30 % en fondant à ce tour perdu. Si Skadi l\'attaque avant, elle la brise et en rend 60 %, mais il garde son action. Ensuite, il ne reçoit plus de Givre pendant 2 tours',
  jin: '120 % ATK à un ennemi',
  severine: '110 % ATK à un ennemi et +10 Tourment. Si la cible finit sous 15 % de ses PV, elle est exécutée (sa survie, son retour ou son immortalité la sauvent encore, sauf à l\'éveil +2)',
  celestia: '100 % ATK à un ennemi et recule sa jauge de tour de 10 %',
  liora: '100 % ATK à un ennemi, puis l\'allié qui a le moins de PV reçoit un bouclier de 5 % des PV max de Liora pendant 2 tours',
  sybil: '100 % ATK à un ennemi, Sybil gagne 1 Sauvegarde',
  rielle: '100 % ATK à un ennemi, 50 % de chances de le voler (voir son passif)',
  themis: '9 % de ses PV max à un ennemi et 1 Faute (8 maximum, une part à la fin de chaque tour de l\'ennemi). Par Faute : +6 % de dégâts de Thémis. À 3 Fautes : soins et boucliers reçus -50 %. À 5 : sa jauge de tour ne peut plus être avancée. À 7 : il ne reçoit plus aucun bonus',
  pyros: '100 % ATK à un ennemi, soigne l\'allié le plus blessé de 50 % des dégâts',
  isaure: '90 % ATK à un ennemi, 40 % des dégâts rendus en PV et partagés entre les alliés',
  varn: '100 % ATK à un ennemi, soigne l\'allié le plus blessé (5 % des PV max de Varn)',
  sylve: '100 % ATK à un ennemi, rend à l\'allié le plus blessé 3 % de ses PV max',
  maelis: '100 % ATK à un ennemi, soigne l\'allié le plus blessé (4 % des PV max de Maëlis)',
  lysa: '100 % ATK à un ennemi, rend à l\'allié le plus blessé 8 % de ses PV manquants',
  aube: '100 % ATK à un ennemi, rend à l\'allié le plus blessé 10 % de ses PV manquants',
};

/**
 * Réglage fin : multiplicateur de PV et d'ATK de chaque personnage, trouvé en simulant des milliers de combats à rareté égale.
 * But : Lumière et Ombre un peu au-dessus des autres (51,5 % de victoires contre 48,5 %), Kael en tête des SR.
 */
const REGLAGE = {
  // SSR
  jin: 1.19, severine: 0.93, celestia: 1.0, liora: 0.74, sybil: 1.06, rielle: 0.93, skadi: 0.89, themis: 1.14, zahra: 1.20, ysolde: 0.85, valka: 1.23, ondine: 1.05, vaelor: 1.34, pyros: 1.30, mareon: 1.36, sylvaris: 0.79, grondhal: 1.27, solenne: 1.41, kaira: 1.16, morvaine: 0.88, elwyn: 0.85, ashkar: 1.42, mirabelle: 0.92, isaure: 1.32, malrik: 1.35,
  orphea: 0.85, naia: 0.65, hestia: 1.15, dragan: 1.37, belladone: 1.29,
  // SR
  ignara: 0.99, varn: 0.94, sylve: 0.72, kesh: 0.76, aurel: 0.97, pyra: 1.08, garrak: 1.11, maelis: 0.71, ronce: 1.19, seraphin: 1.20, vespera: 1.02, kael: 0.92,
  // R
  brannoc: 1.02, pique: 0.80, gorm: 1.13, fenna: 1.09, lysa: 0.68, alba: 1.24, ombrelin: 0.89, cendrine: 1.05, torrek: 1.16, neree: 1.15, bruyere: 1.41, lucan: 1.03, aube: 1.01, nox: 0.91, morgue: 1.30,
};

/** Vitesse de chacun au niveau 1 : de 80 (joue 8 fois) à 130 (joue 13 fois pendant ce temps). Elle monte un peu avec le niveau et l'éveil (statsDe). */
const VITESSE = {
  // SSR
  valka: 112, ondine: 116, vaelor: 94, pyros: 94, mareon: 98, sylvaris: 104, grondhal: 88, solenne: 90, kaira: 118, morvaine: 124, elwyn: 102, ashkar: 86, mirabelle: 128, isaure: 106, malrik: 104,
  orphea: 116, naia: 108, hestia: 102, dragan: 100, belladone: 108, ysolde: 114, zahra: 106, themis: 102, skadi: 98, rielle: 122, liora: 108, sybil: 112, severine: 110, celestia: 100, jin: 116,
  // SR
  ignara: 96, varn: 86, sylve: 104, kesh: 118, aurel: 106, pyra: 120, garrak: 88, maelis: 98, ronce: 80, seraphin: 100, vespera: 112, kael: 130,
  // R
  brannoc: 95, pique: 125, gorm: 82, fenna: 110, lysa: 100, alba: 108, ombrelin: 115, cendrine: 108, torrek: 84, neree: 122, bruyere: 102, lucan: 100, aube: 112, nox: 120, morgue: 96,
};

for (const p of PERSONNAGES) {
  [p.passive.texte3, p.active.texte5] = ETOILES[p.id];
  p.basique = BASIQUES[p.id] ?? BASIQUE;
  const b = { ...BASE[p.role], ...p.ajust };
  const m = RARETES[p.rarete].mult, k = REGLAGE[p.id] ?? 1;
  // La rareté multiplie PV, ATK et DEF ; la VIT (VITESSE) et le crit restent propres au personnage.
  p.stats = { pv: Math.round(b.pv * m * k), atk: Math.round(b.atk * m * k), def: Math.round(b.def * m), vit: VITESSE[p.id], crit: b.crit, critDmg: b.critDmg };
}

export const personnage = (id) => PERSONNAGES.find((p) => p.id === id);
