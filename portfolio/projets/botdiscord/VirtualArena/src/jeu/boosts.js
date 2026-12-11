// Boosts aléatoires en combat (argent, or, prismatique).
// apply(f, outils) modifie le combattant ; outils = { soigner, competenceAleatoire }.

export const RARETES = {
  argent: { nom: 'Argent', emoji: '🥈' },
  or: { nom: 'Or', emoji: '🥇' },
  prisma: { nom: 'Prismatique', emoji: '💠' },
};

export const BOOSTS = [
  // ── Argent
  { id: 'entrainement', rarete: 'argent', nom: 'Entraînement', emoji: '💪', texte: '+2 FOR', apply: (f) => { f.bonus.for += 2; } },
  { id: 'etude', rarete: 'argent', nom: 'Étude', emoji: '📖', texte: '+2 INT', apply: (f) => { f.bonus.int += 2; } },
  { id: 'reflexes', rarete: 'argent', nom: 'Réflexes', emoji: '🐇', texte: '+2 AGI', apply: (f) => { f.bonus.agi += 2; } },
  { id: 'cuirasse', rarete: 'argent', nom: 'Cuirasse', emoji: '🦺', texte: '+2 ROB', apply: (f) => { f.bonus.rob += 2; } },
  { id: 'endurance', rarete: 'argent', nom: 'Endurance', emoji: '❤️', texte: '+350 PV max', apply: (f) => { f.pvMax += 350; f.pv += 350; } },
  { id: 'reserve', rarete: 'argent', nom: 'Réserve', emoji: '🔷', texte: '+150 Mana max', apply: (f) => { f.manaMax += 150; f.mana += 150; } },
  { id: 'concentration', rarete: 'argent', nom: 'Concentration', emoji: '🧠', texte: '+5 % de régénération de Mana par tour', apply: (f) => { f.mods.regen += 0.05; } },
  { id: 'pas_leger', rarete: 'argent', nom: 'Pas léger', emoji: '🪶', texte: '+15 % de vitesse d\'attaque', apply: (f) => { f.mods.va += 0.15; } },
  { id: 'premiers_soins', rarete: 'argent', nom: 'Premiers soins', emoji: '🩹', texte: 'Soigne immédiatement 13 % des PV max', apply: (f, o) => { o.soigner(f, f.pvMax * 0.13); } },
  { id: 'lame', rarete: 'argent', nom: 'Lame aiguisée', emoji: '🔪', texte: '+8 % de dégâts sur toutes les attaques', apply: (f) => { f.mods.degats += 0.08; } },

  // ── Or
  { id: 'puissance', rarete: 'or', nom: 'Puissance brute', emoji: '🔥', texte: '+3 dans ta plus haute stat entre FOR et INT',
    apply: (f) => { const k = f.base.for + f.bonus.for >= f.base.int + f.bonus.int ? 'for' : 'int'; f.bonus[k] += 3; } },
  { id: 'regeneration', rarete: 'or', nom: 'Régénération', emoji: '🌿', texte: 'Soigne 1,7 % des PV max au début de chaque tour', apply: (f) => { f.mods.regenPv += 0.017; } },
  { id: 'economie', rarete: 'or', nom: 'Économie', emoji: '💰', texte: 'Les compétences coûtent 25 % de Mana en moins', apply: (f) => { f.mods.eco = 0.25; } },
  { id: 'affutee', rarete: 'or', nom: 'Frappe affûtée', emoji: '🗡️', texte: '+25 % de dégâts sur les attaques de base', apply: (f) => { f.mods.degatsBase += 0.25; } },
  { id: 'persistance', rarete: 'or', nom: 'Persistance', emoji: '⏳', texte: 'Les altérations que tu infliges durent 1 tour de plus', apply: (f) => { f.mods.persistance = 1; } },
  { id: 'acier', rarete: 'or', nom: 'Peau d\'acier', emoji: '🛡️', texte: '-10 % de dégâts subis', apply: (f) => { f.mods.reduc = 1 - (1 - f.mods.reduc) * 0.9; } },
  { id: 'traqueur', rarete: 'or', nom: 'Instinct du traqueur', emoji: '🐾', texte: '+3 AGI tant que la cible est sous 50 % PV', apply: (f) => { f.mods.traqueur = true; } },
  { id: 'penetration', rarete: 'or', nom: 'Pénétration', emoji: '📌', texte: 'Ignore 25 % de la résistance de la cible (ROB contre tes dégâts physiques, ESP contre les magiques)', apply: (f) => { f.mods.penetration = 0.25; } },

  // ── Prismatique
  { id: 'echo', rarete: 'prisma', nom: 'Écho', emoji: '🔁', texte: 'Chaque compétence se relance une 2e fois à 50 % de puissance (sans coût, sans contrôle)', apply: (f) => { f.mods.echo = true; } },
  { id: 'colosse', rarete: 'prisma', nom: 'Colosse', emoji: '🗻', texte: '+25 % PV max, -2 AGI',
    apply: (f) => { const gain = Math.round(f.pvMax * 0.25); f.pvMax += gain; f.pv += gain; f.bonus.agi -= 2; } },
  { id: 'vampire', rarete: 'prisma', nom: 'Vampire', emoji: '🦇', texte: 'Soigne 25 % de tous les dégâts infligés', apply: (f) => { f.mods.vampire = 0.25; } },
  { id: 'avant_garde', rarete: 'prisma', nom: 'Avant-garde', emoji: '🚩', texte: 'Joue toujours en premier, quelle que soit l\'Agilité, et +10 % de dégâts', apply: (f) => { f.mods.avantGarde = true; f.mods.degats += 0.1; } },
  { id: 'troisieme', rarete: 'prisma', nom: 'Troisième compétence', emoji: '➕', texte: 'Débloque une 3e compétence offensive qui va avec ta stat principale',
    apply: (f, o) => { const c = o.competenceAleatoire(f); if (c) f.comps.push(c); } },
  { id: 'phenix', rarete: 'prisma', nom: 'Phénix', emoji: '🐦‍🔥', texte: 'La première fois que tes PV tombent à 0, reviens à 25 % des PV max', apply: (f) => { f.mods.phenix = true; } },
];

export const boost = (id) => BOOSTS.find((b) => b.id === id);
