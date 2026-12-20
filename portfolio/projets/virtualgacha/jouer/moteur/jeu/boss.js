// Copie de src/jeu/boss.js du bot, faite par « npm run web » : ne pas modifier ici.
// Boss de la Zone Exclusive (et leurs sbires) : données fixes. Leurs mécaniques sont dans battle.js (cherche leur id, et mecaniqueBoss).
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
  B('thalassa', 'Thalassa, Reine des Abysses', 'eau', 'controller',
    { pv: 14000, atk: 195, def: 95, vit: 106, crit: 5, critDmg: 150 },
    '90 % ATK à un ennemi, recule sa jauge de tour de 15 %',
    { nom: 'Raz-de-marée', texte: '110 % ATK à tous les ennemis, −20 énergie à chacun' },
    { nom: 'Marée des abysses', texte: 'À chacun de ses tours, gagne une Vague (5 au plus) puis récupère 2 % de ses PV max par Vague. Chaque coup critique reçu brise une Vague. Insensible à l\'étourdissement, au gel et à l\'exécution' },
    { conseil: 'Misez sur les coups critiques : chacun brise une Vague. Laissées en place, elles la soignent de plus en plus à chaque tour.', cac: false }),
  B('sylvaran', 'Sylvaran, Cœur de la Forêt', 'nature', 'support',
    { pv: 16000, atk: 185, def: 105, vit: 96, crit: 5, critDmg: 150 },
    '90 % ATK à un ennemi + Lenteur 1 tour',
    { nom: 'Étreinte des racines', texte: '100 % ATK à tous les ennemis, puis récupère 6 % de ses PV max' },
    { nom: 'Écorce d\'épines', texte: 'Tant qu\'il ne brûle pas : subit 30 % de dégâts en moins et renvoie 15 % des dégâts directs reçus. En brûlure : ni réduction ni renvoi, et +25 % de dégâts subis. Insensible à l\'étourdissement, au gel et à l\'exécution' },
    { conseil: 'Brûlez-le : en brûlure, il perd son écorce et ses épines et prend plus de dégâts. Sans brûlure, chaque coup vous revient en partie.', cac: true }),
  B('aurea', 'Auréa, Sentinelle Solaire', 'lumiere', 'dps',
    { pv: 12500, atk: 220, def: 90, vit: 110, crit: 8, critDmg: 150 },
    '100 % ATK à un ennemi',
    { nom: 'Lumière aveuglante', texte: '120 % ATK à tous les ennemis + Silence 1 tour au plus fort' },
    { nom: 'Sceau du jugement', texte: 'À chacun de ses tours, scelle le héros à la plus grosse ATK. À son tour suivant, Sentence : 200 % ATK sur lui. Le Sceau se brise si ce héros lui inflige 5 % de ses PV max avant. Insensible à l\'étourdissement, au gel et à l\'exécution' },
    { conseil: 'Le héros scellé doit frapper fort avant son prochain tour pour briser le Sceau ; sinon, protégez-le ou soignez-le.', cac: true }),
];
export const boss = (id) => BOSS.find((b) => b.id === id);
