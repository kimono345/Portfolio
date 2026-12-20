// Copie de src/jeu/boss.js du bot, faite par « npm run web » : ne pas modifier ici.
// Boss de la Zone Exclusive (et leurs sbires) : données fixes. Leurs mécaniques sont dans battle.js (cherche « golgoth », « nyxara », « familier »).
// Ce ne sont pas des personnages : on ne les invoque pas, ils ne sont jamais dans la collection ni dans la tier list.
// stats : valeurs au niveau 1, éveil +0, comme les stats des personnages (déjà multipliées par la rareté).

const B = (id, nom, element, role, stats, basique, active, passive, plus = {}) => ({ id, nom, rarete: 'BOSS', element, role, touches: [], ajust: {}, stats, basique, active, passive, boss: true, ...plus });

export const BOSS = [
  B('golgoth', 'Golgoth, Colosse de Basalte', 'feu', 'dps',
    { pv: 15000, atk: 210, def: 110, vit: 100, crit: 5, critDmg: 150 },
    '100 % ATK à un ennemi + brûlure 1 tour',
    { nom: 'Séisme', texte: '120 % ATK à tous les ennemis' },
    { nom: 'Carapace de lave', texte: 'Tous les 3 tours, se couvre d\'une carapace (12 % de ses PV max). Si elle tient jusqu\'à son tour suivant : Éruption, 180 % ATK à tous les ennemis + brûlure 2 tours. Brisée : il est étourdi et subit +30 % de dégâts pendant 2 tours. Insensible à l\'étourdissement, au gel et à l\'exécution' },
    { conseil: 'Gardez vos capacités pour briser la carapace avant son tour suivant : brisée, elle l\'étourdit et le rend fragile ; intacte, elle explose sur toute l\'équipe.', cac: true }),
  B('nyxara', 'Nyxara, Sorcière du Voile', 'ombre', 'debuffer',
    { pv: 11000, atk: 190, def: 85, vit: 112, crit: 8, critDmg: 150 },
    '80 % ATK à un ennemi + un malus au hasard (−15 % ATK, −15 % DEF ou −15 % VIT, 2 tours)',
    { nom: 'Malédiction', texte: '70 % ATK à tous les ennemis, −15 % ATK et −15 % DEF à chacun pendant 2 tours' },
    { nom: 'Voile maudit', texte: '+8 % d\'ATK par malus sur l\'équipe adverse (jusqu\'à +80 %). Tant qu\'un Familier est debout, elle subit 60 % de dégâts en moins. Insensible à l\'étourdissement, au gel et à l\'exécution' },
    { conseil: 'Abattez d\'abord ses deux Familiers, qui la protègent, et retirez les malus de votre équipe : chacun la rend plus forte.', cac: false }),
  B('familier', 'Familier du Voile', 'ombre', 'support',
    { pv: 2600, atk: 105, def: 60, vit: 100, crit: 5, critDmg: 150 },
    '100 % ATK à un ennemi',
    { nom: 'Offrande', texte: 'Rend à Nyxara 6 % de ses PV max' },
    { nom: 'Lien du Voile', texte: 'Tant qu\'il est debout, Nyxara subit 60 % de dégâts en moins' },
    { conseil: 'Il protège Nyxara : abattez-le en premier.', cac: true, sbire: true }),
];
export const boss = (id) => BOSS.find((b) => b.id === id);
