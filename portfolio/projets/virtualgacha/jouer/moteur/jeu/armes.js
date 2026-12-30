// Copie de src/jeu/armes.js du bot, faite par « npm run web » : ne pas modifier ici.
// Catalogue des armes (données fixes) : une par personnage. Seules les armes possédées vont dans la sauvegarde.
// Elles progressent comme les personnages : un doublon donne +1 éveil (colonne stars), et l'éveil fixe le niveau maximum.
// Les effets en combat sont dans battle.js, les façons de les gagner dans le jeu web (moteur/web.js).
import { niveauMax, coutNiveau, ECO } from './regles.js';

/**
 * stats : pourcentages au niveau 1, doublés au niveau 10 et triplés au niveau 35 (crit : points de taux critique).
 * roles : classes à qui elle va le mieux (conseil, et choix des ennemis). N'importe qui peut la porter.
 * effet : texte selon la valeur ; valeurs : à l'éveil +0, +2 et +4.
 */
const A = (id, nom, rarete, stats, roles, effet = null, valeurs = null) => ({ id, nom, rarete, stats, roles, effet, valeurs });

export const ARMES = [
  A('epee', 'Épée de fer', 'R', { atk: 6 }, ['dps', 'debuffer']),
  A('bouclier', 'Bouclier de bois', 'R', { pv: 7 }, ['controller', 'dps']),
  A('marteau', 'Marteau de garde', 'R', { def: 10 }, ['controller']),
  A('dague', 'Dague légère', 'R', { vit: 4 }, ['support', 'debuffer']),
  A('arc', 'Arc du chasseur', 'SR', { crit: 6 }, ['dps'], (v) => `+${v} % de dégâts sur une cible au-dessus de 70 % PV`, [10, 13, 16]),
  A('grimoire', 'Grimoire maudit', 'SR', { atk: 7 }, ['debuffer', 'dps'], (v) => `Ses attaques ont ${v} % de chances de poser DEF − (-20 %) pendant 1 tour`, [35, 45, 55]),
  A('sceptre', 'Sceptre de source', 'SR', { pv: 6 }, ['healer'], (v) => `Ses soins sont augmentés de ${v} %`, [20, 25, 30]),
  A('egide', 'Égide', 'SR', { pv: 7 }, ['controller', 'dps'], (v) => `Commence le combat avec un bouclier de ${v} % de ses PV max`, [8, 9, 10]),
  A('crepuscule', 'Lame du Crépuscule', 'SSR', { atk: 10 }, ['dps'], (v) => `Quand il met un ennemi K.O., sa jauge de tour avance de ${v} % (une fois par action)`, [30, 40, 50]),
  A('sablier', 'Sablier d\'Éon', 'SSR', { vit: 5 }, ['support'], (v) => `Après sa capacité, la jauge de tour la plus basse parmi les autres alliés avance de ${v} %`, [20, 25, 30]),
  A('calice', 'Calice de l\'Aurore', 'SSR', { pv: 8 }, ['healer'], (v) => `Ses soins sont ${v} % plus forts sur un allié sous 50 % PV`, [60, 80, 100]),
  A('chaines', 'Chaînes du Néant', 'SSR', { atk: 5, pv: 5 }, ['debuffer', 'controller'], (v) => `Après sa capacité, la jauge de tour la plus haute parmi les ennemis recule de ${v} %`, [20, 25, 30]),
  // Deuxième série
  A('fronde', 'Fronde de berger', 'R', { crit: 4 }, ['dps']),
  A('cape', 'Cape de voyage', 'R', { def: 5, pv: 4 }, ['controller', 'healer']),
  A('torche', 'Torche runique', 'SR', { atk: 6 }, ['debuffer', 'dps'], (v) => `Ses attaques ont ${v} % de chances de poser une Brûlure pendant 2 tours`, [30, 40, 50]),
  A('banniere', 'Bannière de ralliement', 'SR', { vit: 4 }, ['support'], (v) => `Après sa capacité, les autres alliés gagnent ${v} d'énergie`, [10, 15, 20]),
  A('miroir', 'Miroir d\'épines', 'SR', { def: 8 }, ['controller'], (v) => `Renvoie ${v} % des dégâts qu'il subit à l'attaquant`, [15, 20, 25]),
  A('encensoir', 'Encensoir', 'SR', { pv: 6 }, ['healer'], (v) => `Ses soins donnent aussi un bouclier de ${v} % du soin (au plus 20 % des PV max de l'allié, 2 tours)`, [20, 25, 30]),
  A('titan', 'Cœur de Titan', 'SSR', { pv: 8 }, ['controller', 'healer'], (v) => `Au début du combat, toute l'équipe gagne +${v} % de PV max`, [6, 8, 10]),
  A('faucon', 'Œil du Faucon Céleste', 'SSR', { crit: 8 }, ['dps'], (v) => `Chaque coup critique lui donne +${v} de taux critique jusqu'à la fin du combat (5 fois au plus)`, [4, 5, 6]),
  A('couronne', 'Couronne d\'Éclipse', 'SSR', { vit: 5 }, ['support'], (v) => `Au début du combat, la jauge de tour de toute l'équipe avance de ${v} %`, [10, 15, 20]),
  A('abime', 'Œil de l\'Abîme', 'SSR', { atk: 5, pv: 5 }, ['debuffer'], (v) => `Après sa capacité, vole ${v} % de l'énergie de l'ennemi le plus chargé`, [15, 20, 25]),
  // Troisième série : passifs inspirés des Shells d'Etheria. Les ennemis gardent les deux premières (ARMES_ENNEMIS).
  A('serpe', 'Serpe', 'R', { atk: 3, vit: 2 }, ['debuffer']),
  A('masse', 'Masse cloutée', 'R', { def: 5, atk: 3 }, ['controller']),
  A('clochette', 'Clochette', 'R', { pv: 4, vit: 2 }, ['support']),
  A('pelerin', 'Bâton de pèlerin', 'R', { pv: 7 }, ['healer']),
  A('sanguine', 'Lame Sanguine', 'SR', { atk: 7 }, ['dps'], (v) => `Se soigne de ${v} % des dégâts qu'il inflige`, [6, 8, 10]),
  A('faux', 'Faux des Moissons', 'SR', { atk: 7 }, ['dps'], (v) => `Quand il touche plusieurs ennemis, +${v} % de dégâts à partir du 2e`, [12, 16, 20]),
  A('fiole', 'Fiole de Givre', 'SR', { vit: 4 }, ['debuffer'], (v) => `Ses attaques ont ${v} % de chances de poser VIT − (-15 %) pendant 1 tour`, [30, 40, 50]),
  A('griffe', 'Griffe du Corbeau', 'SR', { pv: 6 }, ['debuffer'], (v) => `Ses attaques ont ${v} % de chances de poser ATK − (-15 %) pendant 1 tour`, [35, 45, 55]),
  A('tambour', 'Tambour de Guerre', 'SR', { pv: 7 }, ['controller'], (v) => `Toutes les 3 actions ennemies, sa jauge de tour avance de ${v} %`, [18, 22, 26]),
  A('plastron', 'Plastron du Gladiateur', 'SR', { def: 8 }, ['controller'], (v) => `Après sa capacité, +${v} % de PV max (3 fois au plus)`, [5, 7, 9]),
  A('pavillon', 'Pavillon Noir', 'SR', { vit: 4 }, ['support'], (v) => `Après sa capacité, sa jauge de tour avance de ${v} %`, [15, 20, 25]),
  A('boussole', 'Boussole', 'SR', { pv: 6 }, ['support'], (v) => `Son attaque de base donne ${v} d'énergie à l'allié le moins chargé`, [8, 11, 14]),
  A('perle', 'Perle de Sirène', 'SR', { def: 8 }, ['healer'], (v) => `Après sa capacité, retire 1 malus à ${v > 1 ? `${v} alliés` : '1 allié'}`, [1, 2, 3]),
  A('saule', 'Bâton de Saule', 'SR', { pv: 6 }, ['healer'], (v) => `Ses soins sur un allié sous 50 % PV ajoutent une régénération de ${v} % PV par tour, 2 tours`, [5, 6, 7]),
  A('crocs', 'Crocs Jumeaux', 'SSR', { atk: 10 }, ['dps'], (v) => `Chaque coup critique lui donne +${v} de dégâts critiques jusqu'à la fin du combat (8 fois au plus)`, [3, 4, 5]),
  A('criniere', 'Crinière d\'Or', 'SSR', { atk: 10 }, ['dps'], (v) => `Chaque attaque de base lui donne +${v} % de dégâts jusqu'à la fin du combat (5 fois au plus)`, [4, 5, 6]),
  A('lune', 'Dague de Lune Noire', 'SSR', { atk: 5, pv: 5 }, ['debuffer'], (v) => `Les malus de sa capacité ont ${v} % de chances de durer 1 tour de plus`, [50, 75, 100]),
  A('eventail', 'Éventail des Mirages', 'SSR', { vit: 5 }, ['debuffer'], (v) => `Après sa capacité, l'ennemi qui a le plus d'ATK subit ATK − (-15 %) pendant ${v} tours`, [2, 3, 4]),
  A('phare', 'Phare du Gardien', 'SSR', { pv: 8 }, ['controller'], (v) => `Un coup qui lui prend plus de 10 % PV le soigne de ${v} % de ses PV max (une fois par tour)`, [15, 20, 25]),
  A('ages', 'Carapace des Âges', 'SSR', { pv: 5, def: 6 }, ['controller'], (v) => `Après sa capacité, bouclier de ${v} % de ses PV max pour lui et l'allié le plus blessé, 2 tours`, [5, 6, 8]),
  A('codex', 'Codex Infini', 'SSR', { vit: 5 }, ['support'], (v) => `Après sa capacité, il garde ${v} d'énergie`, [25, 30, 35]),
  A('lanterne', 'Lanterne des Lucioles', 'SSR', { pv: 8 }, ['support'], (v) => `Tous les 2 coups reçus, sa jauge de tour et celle de l'allié le plus blessé avancent de ${v} %`, [20, 25, 30]),
  A('harpe', 'Harpe des Marées', 'SSR', { pv: 10 }, ['healer'], (v) => `${v} % de ses soins en trop vont à l'allié le plus blessé`, [60, 80, 100]),
  A('ambre', 'Cœur d\'Ambre', 'SSR', { pv: 8 }, ['healer'], (v) => `Une fois par combat, survit à un coup mortel avec ${v} % de ses PV max`, [25, 35, 45]),
];
/** Armes que les ennemis peuvent porter (et celles de la tier list des boss) : les deux premières séries, pour ne pas changer la difficulté. */
export const ARMES_ENNEMIS = ARMES.slice(0, ARMES.findIndex((a) => a.id === 'serpe'));
export const arme = (id) => ARMES.find((a) => a.id === id);

/** Bonus d'une arme à ce niveau : { atk: 12 }, en % (en points pour le crit). */
export const bonusArme = ({ id, niveau }) => { const k = niveau <= 10 ? 1 + (niveau - 1) / 9 : 2 + (niveau - 10) / 25; return Object.fromEntries(Object.entries(arme(id).stats).map(([s, v]) => [s, Math.round(v * k * 10) / 10])); };
const NOMS = { pv: 'PV', atk: 'ATK', def: 'DEF', vit: 'VIT', crit: 'de taux critique' };
/** « +12 % ATK et +12 % PV » */
export const texteBonus = (a) => Object.entries(bonusArme(a)).map(([k, v]) => `+${String(v).replace('.', ',')} % ${NOMS[k]}`).join(' et ');
/** Valeur de l'effet selon l'éveil (0 si l'arme n'a pas d'effet). */
export const valeurArme = ({ id, stars = 1 }) => arme(id).valeurs?.[stars >= 5 ? 2 : stars >= 3 ? 1 : 0] ?? 0;
/** Valeur de l'effet à cet éveil, avec « % » si l'effet est un pourcentage. */
export const texteValeur = (id, stars) => `${valeurArme({ id, stars })}${arme(id).effet('§').includes('§ %') ? ' %' : ''}`;
/** Effet à son éveil actuel, ou '' pour une arme R. */
export const texteEffet = (a) => arme(a.id).effet?.(valeurArme(a)) ?? '';

/** Or pour passer une arme du niveau n au niveau n+1 : comme un personnage de sa rareté. */
export const coutArme = (id, n) => coutNiveau(arme(id).rarete, n);
/** Or reçu pour un doublon quand l'arme est déjà à l'éveil maximum. */
export const DOUBLON_ARME = { R: 200, SR: 600, SSR: 2000 };
export const plafondArme = niveauMax;
export const ARME_EVEIL_MAX = ECO.etoilesMax;
