// Copie de src/jeu/armes.js du bot, faite par « npm run web » : ne pas modifier ici.
// Catalogue des armes (données fixes) : une par personnage. Seuls les exemplaires possédés vont dans la sauvegarde.
// Les effets en combat sont dans battle.js, les façons de les gagner dans le jeu web (moteur/web.js).

/**
 * stats : pourcentages au niveau 1, doublés au niveau 10 (crit : points de taux critique).
 * roles : classes à qui elle va le mieux (conseil, et choix des ennemis). N'importe qui peut la porter.
 */
const A = (id, nom, rarete, stats, roles, effet = null) => ({ id, nom, rarete, stats, roles, effet });

export const ARMES = [
  A('epee', 'Épée de fer', 'R', { atk: 6 }, ['dps', 'debuffer']),
  A('bouclier', 'Bouclier de bois', 'R', { pv: 7 }, ['controller', 'dps']),
  A('marteau', 'Marteau de garde', 'R', { def: 10 }, ['controller']),
  A('dague', 'Dague légère', 'R', { vit: 4 }, ['support', 'debuffer']),
  A('arc', 'Arc du chasseur', 'SR', { crit: 6 }, ['dps'], '+10 % de dégâts sur une cible au-dessus de 70 % PV'),
  A('grimoire', 'Grimoire maudit', 'SR', { atk: 7 }, ['debuffer', 'dps'], 'Ses attaques ont 35 % de chances de poser -10 % DEF pendant 1 tour'),
  A('sceptre', 'Sceptre de source', 'SR', { pv: 6 }, ['healer'], 'Ses soins sont augmentés de 20 %'),
  A('egide', 'Égide', 'SR', { pv: 7 }, ['controller', 'dps'], 'Commence le combat avec un bouclier de 8 % de ses PV max'),
  A('crepuscule', 'Lame du Crépuscule', 'SSR', { atk: 10 }, ['dps'], 'Quand il met un ennemi K.O., sa jauge de tour avance de 30 % (une fois par action)'),
  A('sablier', 'Sablier d\'Éon', 'SSR', { vit: 5 }, ['support'], 'Après sa capacité, la jauge de tour la plus basse parmi les autres alliés avance de 20 %'),
  A('calice', 'Calice de l\'Aurore', 'SSR', { pv: 8 }, ['healer'], 'Ses soins sont 60 % plus forts sur un allié sous 50 % PV'),
  A('chaines', 'Chaînes du Néant', 'SSR', { atk: 5, pv: 5 }, ['debuffer', 'controller'], 'Après sa capacité, la jauge de tour la plus haute parmi les ennemis recule de 20 %'),
];
export const arme = (id) => ARMES.find((a) => a.id === id);

export const ARME_MAX = 10;
/** Bonus d'une arme à ce niveau : { atk: 12 }, en % (en points pour le crit). */
export const bonusArme = ({ id, niveau }) => Object.fromEntries(Object.entries(arme(id).stats).map(([k, v]) => [k, Math.round(v * (1 + (niveau - 1) / (ARME_MAX - 1)) * 10) / 10]));
const NOMS = { pv: 'PV', atk: 'ATK', def: 'DEF', vit: 'VIT', crit: 'de taux critique' };
/** « +12 % ATK et +12 % PV » */
export const texteBonus = (a) => Object.entries(bonusArme(a)).map(([k, v]) => `+${String(v).replace('.', ',')} % ${NOMS[k]}`).join(' et ');

const COUT = { R: 100, SR: 150, SSR: 200 }, REPRISE = { R: 200, SR: 600, SSR: 2000 };
/** Or pour passer une arme du niveau n au niveau n+1. */
export const coutArme = (id, n) => COUT[arme(id).rarete] * n;
/** Or rendu en la vendant : un prix selon la rareté, plus la moitié de l'Or dépensé. */
export function prixArme({ id, niveau }) { let t = 0; for (let n = 1; n < niveau; n++) t += coutArme(id, n); return REPRISE[arme(id).rarete] + t / 2; }
