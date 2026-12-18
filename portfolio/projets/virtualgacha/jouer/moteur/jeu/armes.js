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
  A('grimoire', 'Grimoire maudit', 'SR', { atk: 7 }, ['debuffer', 'dps'], (v) => `Ses attaques ont ${v} % de chances de poser -10 % DEF pendant 1 tour`, [35, 45, 55]),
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
];
export const arme = (id) => ARMES.find((a) => a.id === id);

/** Bonus d'une arme à ce niveau : { atk: 12 }, en % (en points pour le crit). */
export const bonusArme = ({ id, niveau }) => { const k = niveau <= 10 ? 1 + (niveau - 1) / 9 : 2 + (niveau - 10) / 25; return Object.fromEntries(Object.entries(arme(id).stats).map(([s, v]) => [s, Math.round(v * k * 10) / 10])); };
const NOMS = { pv: 'PV', atk: 'ATK', def: 'DEF', vit: 'VIT', crit: 'de taux critique' };
/** « +12 % ATK et +12 % PV » */
export const texteBonus = (a) => Object.entries(bonusArme(a)).map(([k, v]) => `+${String(v).replace('.', ',')} % ${NOMS[k]}`).join(' et ');
/** Valeur de l'effet selon l'éveil (0 si l'arme n'a pas d'effet). */
export const valeurArme = ({ id, stars = 1 }) => arme(id).valeurs?.[stars >= 5 ? 2 : stars >= 3 ? 1 : 0] ?? 0;
/** Effet à son éveil actuel, ou '' pour une arme R. */
export const texteEffet = (a) => arme(a.id).effet?.(valeurArme(a)) ?? '';

/** Or pour passer une arme du niveau n au niveau n+1 : comme un personnage de sa rareté. */
export const coutArme = (id, n) => coutNiveau(arme(id).rarete, n);
/** Or reçu pour un doublon quand l'arme est déjà à l'éveil maximum. */
export const DOUBLON_ARME = { R: 200, SR: 600, SSR: 2000 };
export const plafondArme = niveauMax;
export const ARME_EVEIL_MAX = ECO.etoilesMax;
