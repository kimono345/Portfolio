// Catalogue : attaques de base, compétences actives et talents passifs.
//
// Chaque attaque / compétence a :
//   id, nom, emoji, type, tags, cout (Mana) ou coutPV (fraction des PV max),
//   texte (description avec ses ratios), effet(ctx) (ce qu'elle fait en combat),
//   prioritaire (joue avant l'ordre d'Agilité), offensive (compte comme une attaque pour les talents).
//
// ctx (fourni par le moteur) :
//   l, c                 lanceur et cible
//   s(f, 'for')          stat effective d'un combattant
//   frapper({ base, type: 'phys'|'mag', ignoreRob })  → { touche, degats }
//   mana(f, n), chance(p), coutPaye (Mana payé pour cette action)
//   soigner(f, montant), bouclier(f, montant, duree), voler(montant)
//   appliquer(f, effet, duree, { valeur, resistible })  → true si appliqué
//   purifier(f), log(texte), puissance (1, ou 0,5 pour l'écho)
//
// Les valeurs ont été réglées par simulation (scripts/simuler.js).

const PHYS = 'phys', MAG = 'mag';

// ─── Attaques de base (0 Mana) ──────────────────────────────────────────────

export const ATTAQUES = [
  {
    id: 'taillade', nom: 'Taillade', emoji: '🗡️', type: 'FOR', tags: ['dégâts'], offensive: true,
    texte: '24 + 6,5×FOR dégâts physiques ; une Taillade sur 3 fait +30 % de dégâts',
    effet: (x) => {
      x.l.c.taillade = (x.l.c.taillade ?? 0) + 1;
      x.frapper({ base: (24 + 6.5 * x.s(x.l, 'for')) * (x.l.c.taillade % 3 === 0 ? 1.3 : 1), type: PHYS });
    },
  },
  {
    id: 'trait', nom: 'Trait arcanique', emoji: '✨', type: 'INT', tags: ['dégâts', 'mana'], offensive: true,
    texte: '23 + 6×INT dégâts magiques ; chaque Trait donne +15 % de dégâts à ta prochaine compétence (3 cumuls max)',
    effet: (x) => {
      x.frapper({ base: 23 + 6 * x.s(x.l, 'int'), type: MAG });
      x.l.c.canal = Math.min(3, (x.l.c.canal ?? 0) + 1);
      x.log(`🔮 canalise ${x.l.c.canal}/3`);
    },
  },
  {
    id: 'double', nom: 'Double frappe', emoji: '⚔️', type: 'FOR/AGI', tags: ['dégâts', 'multi'], offensive: true,
    texte: '2 coups de 17 + 5×FOR dégâts physiques',
    effet: (x) => { for (let i = 0; i < 2; i++) x.frapper({ base: 17 + 5 * x.s(x.l, 'for'), type: PHYS }); },
  },
  {
    id: 'drainante', nom: 'Frappe drainante', emoji: '🌀', type: 'FOR+INT', tags: ['dégâts', 'mana'], offensive: true,
    texte: '23 + 5×(FOR + INT) dégâts physiques ; récupère 5 % du Mana max',
    effet: (x) => {
      x.frapper({ base: 23 + 5 * (x.s(x.l, 'for') + x.s(x.l, 'int')), type: PHYS });
      x.mana(x.l, Math.round(x.l.manaMax * 0.05));
    },
  },
  {
    id: 'bouclier', nom: 'Coup de bouclier', emoji: '🛡️', type: 'ROB', tags: ['dégâts', 'contrôle'], offensive: true,
    texte: '20 + 7×ROB dégâts physiques ; 12 % de chance d\'étourdir',
    effet: (x) => {
      const r = x.frapper({ base: 20 + 7 * x.s(x.l, 'rob'), type: PHYS });
      if (r.touche && x.chance(0.12)) x.appliquer(x.c, 'etourdi', 1, { resistible: true });
    },
  },
  {
    id: 'dard', nom: 'Dard empoisonné', emoji: '🦂', type: 'FOR+INT', tags: ['dégâts', 'dot'], offensive: true,
    texte: '12 + 4×(FOR + INT) dégâts physiques + Poison 2 tours (1,2 % des PV max de la cible par tour)',
    effet: (x) => {
      const r = x.frapper({ base: 12 + 4 * (x.s(x.l, 'for') + x.s(x.l, 'int')), type: PHYS });
      if (r.touche) x.appliquer(x.c, 'poison', 2, { valeur: Math.round(x.c.pvMax * 0.012), resistible: true });
    },
  },
  {
    id: 'posture', nom: 'Posture d\'attente', emoji: '🧘', type: 'Défense', tags: ['défense', 'renvoi'], prioritaire: true,
    texte: 'Joue en premier. Aucun dégât ; le prochain coup reçu (jusqu\'à la fin du tour suivant) est réduit de 30 % et 40 % de ses dégâts sont renvoyés',
    effet: (x) => { x.appliquer(x.l, 'posture', 1); x.log('en garde 🧘'); },
  },
  {
    id: 'masse', nom: 'Coup de masse', emoji: '🔨', type: 'VIT', tags: ['dégâts', 'pv'], offensive: true,
    texte: '20 + 1,35 % de tes PV max en dégâts physiques',
    effet: (x) => x.frapper({ base: 20 + 0.0135 * x.l.pvMax, type: PHYS }),
  },
  {
    id: 'charge', nom: 'Charge blindée', emoji: '🐗', type: 'ROB', tags: ['dégâts'], offensive: true,
    texte: '21 + 8×ROB dégâts physiques',
    effet: (x) => x.frapper({ base: 21 + 8 * x.s(x.l, 'rob'), type: PHYS }),
  },
  {
    id: 'dagues', nom: 'Lancer de dagues', emoji: '🔪', type: 'AGI', tags: ['dégâts', 'multi'], offensive: true,
    texte: '3 coups de 4 + 2,1×AGI dégâts physiques',
    effet: (x) => { for (let i = 0; i < 3; i++) x.frapper({ base: 4 + 2.1 * x.s(x.l, 'agi'), type: PHYS }); },
  },
  {
    id: 'etheree', nom: 'Frappe éthérée', emoji: '🌫️', type: 'ESP', tags: ['dégâts', 'mana'], offensive: true,
    texte: '25 + 5,5 % de ton Mana max en dégâts magiques',
    effet: (x) => x.frapper({ base: 25 + 0.055 * x.l.manaMax, type: MAG }),
  },
  {
    id: 'morsure', nom: 'Morsure', emoji: '🦇', type: 'FOR', tags: ['dégâts', 'soin'], offensive: true,
    texte: '21 + 5,5×FOR dégâts physiques ; te soigne de 15 % des dégâts infligés',
    effet: (x) => {
      const r = x.frapper({ base: 21 + 5.5 * x.s(x.l, 'for'), type: PHYS });
      if (r.touche && r.degats > 0) x.soigner(x.l, 0.15 * r.degats);
    },
  },
  {
    id: 'toucher_vital', nom: 'Toucher vital', emoji: '💚', type: 'INT', tags: ['dégâts', 'soin'], offensive: true,
    texte: '13 + 3,5×INT dégâts magiques ; te soigne de 12 + 1,2×INT PV',
    effet: (x) => {
      x.frapper({ base: 13 + 3.5 * x.s(x.l, 'int'), type: MAG });
      x.soigner(x.l, 12 + 1.2 * x.s(x.l, 'int'));
    },
  },
  {
    id: 'seve', nom: 'Sève', emoji: '🌱', type: 'VIT', tags: ['dégâts', 'soin', 'pv'], offensive: true,
    texte: '15 + 1 % de tes PV max en dégâts physiques ; te soigne de 0,7 % de tes PV max',
    effet: (x) => {
      x.frapper({ base: 15 + 0.01 * x.l.pvMax, type: PHYS });
      x.soigner(x.l, 0.007 * x.l.pvMax);
    },
  },
  {
    id: 'protectrice', nom: 'Frappe protectrice', emoji: '🔰', type: 'ROB', tags: ['dégâts', 'bouclier'], offensive: true,
    texte: '19 + 5,5×ROB dégâts physiques ; te donne un bouclier égal à 50 % des dégâts infligés jusqu\'au tour suivant',
    effet: (x) => {
      const r = x.frapper({ base: 19 + 5.5 * x.s(x.l, 'rob'), type: PHYS });
      if (r.touche && r.degats > 0) x.bouclier(x.l, 0.5 * r.degats, 1);
    },
  },
  {
    id: 'etincelle', nom: 'Étincelle', emoji: '🎇', type: 'INT', tags: ['dégâts', 'dot'], offensive: true,
    texte: '17 + 4×INT dégâts magiques + Brûlure 2 tours (9 + 0,9×INT par tour)',
    effet: (x) => {
      const r = x.frapper({ base: 17 + 4 * x.s(x.l, 'int'), type: MAG });
      if (r.touche) x.appliquer(x.c, 'brulure', 2, { valeur: Math.round(9 + 0.9 * x.s(x.l, 'int')), resistible: true });
    },
  },
  {
    id: 'sapeuse', nom: 'Frappe sapeuse', emoji: '🧲', type: 'INT', tags: ['dégâts', 'mana'], offensive: true,
    texte: '19 + 5×INT dégâts magiques ; vole 35 Mana à la cible',
    effet: (x) => { if (x.frapper({ base: 19 + 5 * x.s(x.l, 'int'), type: MAG }).touche) x.voler(35); },
  },
  {
    id: 'feinte', nom: 'Feinte', emoji: '🎭', type: 'AGI', tags: ['dégâts', 'vitesse'], offensive: true,
    texte: '22 + 6×AGI dégâts physiques ; +30 % de vitesse d\'attaque au tour suivant',
    effet: (x) => {
      x.frapper({ base: 22 + 6 * x.s(x.l, 'agi'), type: PHYS });
      x.appliquer(x.l, 'danse', 1, { valeur: 0.3 });
    },
  },
  {
    id: 'coup_bas', nom: 'Coup bas', emoji: '🥷', type: 'FOR', tags: ['dégâts'], offensive: true,
    texte: '19 + 5,5×FOR dégâts physiques ; +30 % si la cible a une altération (poison, brûlure, marque…)',
    effet: (x) => x.frapper({ base: (19 + 5.5 * x.s(x.l, 'for')) * (x.altere(x.c) ? 1.3 : 1), type: PHYS }),
  },
];

// ─── Compétences actives ────────────────────────────────────────────────────

export const COMPETENCES = [
  {
    id: 'boule_feu', nom: 'Boule de feu', emoji: '🔥', cout: 300, type: 'INT', tags: ['dégâts', 'dot'], offensive: true,
    texte: '56 + 12×INT dégâts magiques + Brûlure 2 tours (25 + 2,5×INT par tour)',
    effet: (x) => {
      const r = x.frapper({ base: 56 + 12 * x.s(x.l, 'int'), type: MAG });
      if (r.touche) x.appliquer(x.c, 'brulure', 2, { valeur: Math.round((25 + 2.5 * x.s(x.l, 'int')) * x.puissance), resistible: true });
    },
  },
  {
    id: 'embrasement', nom: 'Embrasement', emoji: '🌋', cout: 200, type: 'FOR+INT', tags: ['dot', 'anti-soin'], offensive: true,
    texte: 'Brûlure 3 tours (100 dégâts par tour, ignore les résistances) + Blessures graves : -40 % de soins et de boucliers reçus pendant 3 tours',
    effet: (x) => {
      x.appliquer(x.c, 'brulure', 3, { valeur: Math.round(100 * x.puissance), resistible: true });
      x.appliquer(x.c, 'antisoin', 3, { valeur: 0.4 });
    },
  },
  {
    id: 'brise_armure', nom: 'Brise-armure', emoji: '🔨', cout: 250, type: 'FOR', tags: ['dégâts', 'débuff'], offensive: true,
    texte: '110 + 17×FOR dégâts physiques + -3 ROB pendant 3 tours',
    effet: (x) => {
      const r = x.frapper({ base: 110 + 17 * x.s(x.l, 'for'), type: PHYS });
      if (r.touche) x.appliquer(x.c, 'brise', 3, { valeur: 3, resistible: true });
    },
  },
  {
    id: 'guillotine', nom: 'Guillotine', emoji: '🪓', cout: 400, type: 'FOR', tags: ['dégâts', 'exécution'], offensive: true,
    texte: '95 + 13×FOR dégâts physiques + 12 % des PV manquants de la cible',
    effet: (x) => x.frapper({ base: 95 + 13 * x.s(x.l, 'for') + 0.12 * (x.c.pvMax - x.c.pv), type: PHYS }),
  },
  {
    id: 'eclair', nom: 'Éclair paralysant', emoji: '⚡', cout: 350, type: 'INT', tags: ['dégâts', 'contrôle'], offensive: true,
    texte: '80 + 14×INT dégâts magiques + 35 % de chance d\'étourdir 1 tour',
    effet: (x) => {
      const r = x.frapper({ base: 80 + 14 * x.s(x.l, 'int'), type: MAG });
      if (r.touche && x.chance(0.35)) x.appliquer(x.c, 'etourdi', 1, { resistible: true });
    },
  },
  {
    id: 'entaille', nom: 'Entaille rapide', emoji: '💨', cout: 200, type: 'FOR/AGI', tags: ['dégâts'], offensive: true,
    texte: '100 + 14×FOR dégâts physiques, +25 % si tu es plus rapide (AGI) que la cible',
    effet: (x) => x.frapper({ base: (100 + 14 * x.s(x.l, 'for')) * (x.s(x.l, 'agi') > x.s(x.c, 'agi') ? 1.25 : 1), type: PHYS }),
  },
  {
    id: 'tempete', nom: 'Tempête de lames', emoji: '🌪️', cout: 300, type: 'FOR/AGI', tags: ['dégâts', 'multi'], offensive: true,
    texte: '3 coups de 36 + 7×FOR dégâts physiques',
    effet: (x) => { for (let i = 0; i < 3; i++) x.frapper({ base: 36 + 7 * x.s(x.l, 'for'), type: PHYS }); },
  },
  {
    id: 'barriere', nom: 'Barrière d\'éther', emoji: '🔮', cout: 250, type: 'INT/ESP', tags: ['bouclier'],
    texte: 'Bouclier de 190 + 25×INT pendant 2 tours',
    effet: (x) => x.bouclier(x.l, 190 + 25 * x.s(x.l, 'int'), 2),
  },
  {
    id: 'soin', nom: 'Soin d\'éther', emoji: '💚', cout: 300, type: 'INT', tags: ['soin', 'purification'],
    texte: 'Soigne 150 + 24×INT PV et retire 1 altération',
    effet: (x) => { x.soigner(x.l, 150 + 24 * x.s(x.l, 'int')); x.purifier(x.l); },
  },
  {
    id: 'drain', nom: 'Drain vital', emoji: '🩸', cout: 300, type: 'INT', tags: ['dégâts', 'soin'], offensive: true,
    texte: '58 + 11×INT dégâts magiques, soigne 35 % des dégâts infligés',
    effet: (x) => { const r = x.frapper({ base: 58 + 11 * x.s(x.l, 'int'), type: MAG }); if (r.degats) x.soigner(x.l, r.degats * 0.35); },
  },
  {
    id: 'siphon', nom: 'Siphon de mana', emoji: '💧', cout: 200, type: 'INT/ESP', tags: ['dégâts', 'mana'], offensive: true,
    texte: '90 + 12×INT dégâts magiques + vole 300 Mana à la cible',
    effet: (x) => { if (x.frapper({ base: 90 + 12 * x.s(x.l, 'int'), type: MAG }).touche) x.voler(300); },
  },
  {
    id: 'bond', nom: 'Bond éclair', emoji: '🌟', cout: 100, type: 'AGI', tags: ['défense', 'buff'], prioritaire: true,
    texte: 'Joue en premier. Tu subis -90 % de dégâts ce tour, puis +100 % de dégâts au tour suivant',
    effet: (x) => { x.effet(x.l, 'bond', 0, { valeur: 0.9 }); x.appliquer(x.l, 'elan', 1, { valeur: 1 }); },
  },
  {
    id: 'cri', nom: 'Cri de guerre', emoji: '📯', cout: 100, type: 'Buff', tags: ['buff'],
    texte: 'Frappe (75 + 12×FOR ou INT) puis +40 % de dégâts pendant 2 tours', offensive: true,
    effet: (x) => {
      x.frapper({ base: 75 + 12 * Math.max(x.s(x.l, 'for'), x.s(x.l, 'int')), type: PHYS });
      x.appliquer(x.l, 'cri', 2, { valeur: 0.4 });
    },
  },
  {
    id: 'peau_pierre', nom: 'Peau de pierre', emoji: '🪨', cout: 200, type: 'ROB', tags: ['défense', 'ténacité'],
    texte: '-55 % de dégâts subis et +20 % de Ténacité pendant 3 tours',
    effet: (x) => x.appliquer(x.l, 'pierre', 3, { valeur: 0.55 }),
  },
  {
    id: 'sceau', nom: 'Sceau du silence', emoji: '🤐', cout: 250, type: 'INT', tags: ['dégâts', 'contrôle'], offensive: true,
    texte: '100 + 10×INT dégâts magiques + Silence 1 tour (attaque de base uniquement) ; la Ténacité peut résister',
    effet: (x) => { if (x.frapper({ base: 100 + 10 * x.s(x.l, 'int'), type: MAG }).touche) x.appliquer(x.c, 'silence', 1, { resistible: true }); },
  },
  {
    id: 'malediction', nom: 'Malédiction', emoji: '🕯️', cout: 250, type: 'INT', tags: ['débuff', 'anti-soin'],
    texte: '100 + 14×INT dégâts magiques, puis Blessures graves : -50 % de soins et de boucliers reçus par la cible pendant 3 tours',
    offensive: true,
    effet: (x) => {
      if (!x.frapper({ base: 100 + 14 * x.s(x.l, 'int'), type: MAG }).touche) return;
      x.appliquer(x.c, 'antisoin', 3, { valeur: 0.5 });
    },
  },
  {
    id: 'meteore', nom: 'Météore', emoji: '☄️', cout: 500, type: 'INT', tags: ['dégâts'], offensive: true,
    texte: '112 + 16×INT dégâts magiques, ignore 50 % de la résistance magique (ESP)',
    effet: (x) => x.frapper({ base: 112 + 16 * x.s(x.l, 'int'), type: MAG, ignoreRob: 0.5 }),
  },
  {
    id: 'tonnerre', nom: 'Coup de tonnerre', emoji: '🌩️', cout: 400, type: 'FOR', tags: ['dégâts'], offensive: true,
    texte: '200 + 28×FOR dégâts physiques, mais tu perds ton prochain tour',
    effet: (x) => { x.frapper({ base: 200 + 28 * x.s(x.l, 'for'), type: PHYS }); if (x.puissance === 1) x.appliquer(x.l, 'epuise', 1); },
  },
  {
    id: 'sacrifice', nom: 'Sacrifice sanglant', emoji: '🩸', coutPV: 0.06, type: 'FOR', tags: ['dégâts', 'pv'], offensive: true,
    texte: 'Coûte 6 % de tes PV max. 180 + 24×FOR dégâts physiques',
    effet: (x) => x.frapper({ base: 180 + 24 * x.s(x.l, 'for'), type: PHYS }),
  },
  {
    id: 'marque', nom: 'Marque du chasseur', emoji: '🏹', cout: 200, type: 'Débuff', tags: ['débuff'], offensive: true,
    texte: '60 + 10×(FOR ou INT, la plus haute) dégâts physiques, puis la cible subit +25 % de dégâts de toutes sources pendant 3 tours',
    effet: (x) => {
      x.frapper({ base: 60 + 10 * Math.max(x.s(x.l, 'for'), x.s(x.l, 'int')), type: PHYS });
      x.appliquer(x.c, 'marque', 3, { valeur: 0.25 });
    },
  },
  {
    id: 'ecrasement', nom: 'Écrasement', emoji: '🦣', cout: 300, type: 'VIT', tags: ['dégâts', 'pv'], offensive: true,
    texte: '60 + 4,3 % de tes PV max en dégâts physiques',
    effet: (x) => x.frapper({ base: 60 + 0.043 * x.l.pvMax, type: PHYS }),
  },
  {
    id: 'armure_sombre', nom: 'Armure sombre', emoji: '🌘', cout: 250, type: 'VIT', tags: ['bouclier', 'soin'], prioritaire: true,
    texte: 'Agit en premier · bouclier de 130 + 11 % de tes PV max pour ce tour ; à la fin du tour, 60 % du bouclier restant devient des PV',
    effet: (x) => x.bouclierConverti(x.l, 130 + 0.11 * x.l.pvMax, 0.6),
  },
  {
    id: 'belier', nom: 'Bélier', emoji: '🐏', cout: 250, type: 'ROB', tags: ['dégâts', 'contrôle'], offensive: true,
    texte: '54 + 18×ROB dégâts physiques + 25 % de chance d\'étourdir 1 tour',
    effet: (x) => {
      const r = x.frapper({ base: 54 + 18 * x.s(x.l, 'rob'), type: PHYS });
      if (r.touche && x.chance(0.25)) x.appliquer(x.c, 'etourdi', 1, { resistible: true });
    },
  },
  {
    id: 'danse', nom: 'Danse des ombres', emoji: '🌑', cout: 250, type: 'AGI', tags: ['dégâts', 'vitesse'], offensive: true,
    texte: '70 + 18×AGI dégâts physiques, puis +40 % de vitesse d\'attaque au tour suivant',
    effet: (x) => {
      x.frapper({ base: 70 + 18 * x.s(x.l, 'agi'), type: PHYS });
      x.appliquer(x.l, 'danse', 1, { valeur: 0.4 });
    },
  },
  {
    id: 'deferlante', nom: 'Déferlante de mana', emoji: '🌊', cout: 300, type: 'ESP', tags: ['dégâts', 'mana'], offensive: true,
    texte: 'Vide tout ton Mana (300 minimum) et inflige 28 % du Mana dépensé en dégâts magiques',
    effet: (x) => {
      if (x.puissance === 1) { x.l.c.deferlante = x.coutPaye + x.l.mana; x.l.mana = 0; }
      x.frapper({ base: 0.28 * (x.l.c.deferlante ?? 0), type: MAG });
    },
  },
  {
    id: 'contre', nom: 'Contre parfait', emoji: '🛡️', cout: 200, type: 'Défense', tags: ['défense', 'lecture'], prioritaire: true,
    texte: 'Joue en premier. Si l\'adversaire t\'attaque ce tour, son coup est bloqué et tu ripostes avec autant de dégâts. Sinon, le tour est perdu',
    effet: (x) => { x.contrer(); x.log('en position 🛡️'); },
  },
  {
    id: 'concentration', nom: 'Concentration', emoji: '🧘', cout: 0, type: 'Buff', tags: ['buff', 'lecture'],
    texte: 'Gratuit. Récupère 150 Mana ; ta prochaine compétence de dégâts, de soin ou de bouclier est doublée. Attention au Contre parfait',
    effet: (x) => { x.concentrer(); x.mana(x.l, 150); x.log('se concentre 🧘 · prochaine compétence ×2'); },
  },
  // ── Soutien
  {
    id: 'mur_fer', nom: 'Mur de fer', emoji: '🧱', cout: 250, type: 'ROB', tags: ['bouclier'],
    texte: 'Bouclier de 100 + 18×ROB pendant 2 tours',
    effet: (x) => x.bouclier(x.l, 100 + 18 * x.s(x.l, 'rob'), 2),
  },
  {
    id: 'regeneration', nom: 'Régénération', emoji: '🌿', cout: 250, type: 'VIT', tags: ['soin'],
    texte: 'Soigne tout de suite 4 % de tes PV max, puis 5 % au début de chacun des 3 tours suivants',
    effet: (x) => { x.soigner(x.l, 0.04 * x.l.pvMax); x.effet(x.l, 'regeneration', 3, { valeur: Math.round(0.05 * x.l.pvMax * x.puissance) }); },
  },
  {
    id: 'meditation', nom: 'Méditation', emoji: '🪷', cout: 0, type: 'ESP', tags: ['mana', 'soin', 'défense'], prioritaire: true,
    texte: 'Gratuit, joue en premier. Ce tour, tu subis -60 % de dégâts ; récupère 40 % de ton Mana max et soigne 6 % de tes PV max + 12 % de tes PV manquants',
    effet: (x) => { x.effet(x.l, 'meditation', 0, { valeur: 0.6 }); x.mana(x.l, Math.round(0.4 * x.l.manaMax * x.puissance)); x.soigner(x.l, 0.06 * x.l.pvMax + 0.12 * (x.l.pvMax - x.l.pv)); },
  },
  {
    id: 'voile', nom: 'Frénésie', emoji: '😤', cout: 100, type: 'AGI', tags: ['vitesse', 'buff'],
    texte: '+100 % de vitesse d\'attaque pendant les 3 tours suivants',
    effet: (x) => { x.effet(x.l, 'voile', 3, { valeur: 1 }); },
  },
  {
    id: 'purification', nom: 'Purification', emoji: '✨', cout: 100, type: 'Défense', tags: ['purification', 'ténacité'],
    texte: 'Retire toutes tes altérations, soigne 10 % de tes PV max, puis +30 % de Ténacité pendant 2 tours',
    effet: (x) => { for (let i = 0; i < 8; i++) x.purifier(x.l); x.soigner(x.l, 0.1 * x.l.pvMax); x.effet(x.l, 'purif', 2, { valeur: 0.3 }); },
  },
  {
    id: 'miroir', nom: 'Miroir arcanique', emoji: '🪞', cout: 200, type: 'INT/ESP', tags: ['renvoi'],
    texte: 'Pendant 3 tours, renvoie 70 % des dégâts magiques et 35 % des dégâts physiques subis',
    effet: (x) => { x.effet(x.l, 'miroir', 3, { valeur: 0.7 }); },
  },
  {
    id: 'epuisement', nom: 'Épuisement', emoji: '🥀', cout: 200, type: 'Débuff', tags: ['débuff'], offensive: true, soutien: true,
    texte: '60 + 10×(FOR ou INT, la plus haute) dégâts magiques, puis la cible fait -30 % de dégâts pendant 3 tours (la Ténacité peut résister)',
    effet: (x) => {
      x.frapper({ base: 60 + 10 * Math.max(x.s(x.l, 'for'), x.s(x.l, 'int')), type: MAG });
      x.appliquer(x.c, 'epuisement', 3, { valeur: 0.3, resistible: true });
    },
  },
  {
    id: 'entrave', nom: 'Entrave', emoji: '⛓️', cout: 150, type: 'Débuff', tags: ['débuff', 'contrôle'], offensive: true, soutien: true,
    texte: '60 + 10×(FOR ou INT, la plus haute) dégâts physiques, puis la cible perd 4 AGI et joue en dernier pendant 3 tours (la Ténacité peut résister)',
    effet: (x) => {
      x.frapper({ base: 60 + 10 * Math.max(x.s(x.l, 'for'), x.s(x.l, 'int')), type: PHYS });
      x.appliquer(x.c, 'entrave', 3, { valeur: 4, resistible: true });
    },
  },
  {
    id: 'dissipation', nom: 'Dissipation', emoji: '🌀', cout: 250, type: 'Débuff', tags: ['dégâts', 'anti-bouclier'], offensive: true,
    texte: 'Retire les boucliers et les bonus de la cible, puis 80 + 10×(FOR ou INT) dégâts magiques, +15 % par élément retiré',
    effet: (x) => {
      const n = x.dissiper(x.c);
      x.frapper({ base: (80 + 10 * Math.max(x.s(x.l, 'for'), x.s(x.l, 'int'))) * (1 + 0.15 * n), type: MAG });
    },
  },
];

// Temps de recharge (en tours pendant lesquels la compétence est indisponible après usage), en plus du Mana.
const RECHARGES = {
  boule_feu: 1, embrasement: 2, brise_armure: 1, guillotine: 2, eclair: 2, entaille: 0, tempete: 1, barriere: 2,
  soin: 2, drain: 1, siphon: 1, bond: 2, cri: 3, peau_pierre: 3, sceau: 3, malediction: 2, meteore: 2, tonnerre: 2,
  sacrifice: 1, marque: 2, armure_sombre: 2, ecrasement: 1, belier: 2, danse: 1, deferlante: 2, contre: 2, concentration: 2, dissipation: 2,
  mur_fer: 2, regeneration: 3, meditation: 3, voile: 3, purification: 3, miroir: 3, epuisement: 3, entrave: 2,
};
for (const c of COMPETENCES) c.recharge = RECHARGES[c.id] ?? 0;

// ─── Talents passifs ────────────────────────────────────────────────────────
// Les effets des talents sont dans le moteur (ils s'accrochent à différents moments du combat).

export const TALENTS = [
  { id: 'tempo', nom: 'Tempo mortel', emoji: '⏱️', texte: 'Chaque attaque de base d\'affilée donne +25 % de vitesse d\'attaque et +5 % de dégâts sur tes attaques de base (4 cumuls max) ; lancer une compétence en retire 1' },
  { id: 'maitre_armes', nom: 'Maître d\'armes', emoji: '⚔️', texte: 'Tes attaques de base font +60 % de dégâts, mais tes compétences coûtent 20 % de Mana en plus' },
  { id: 'executeur', nom: 'Exécuteur', emoji: '💀', texte: '+20 % de dégâts contre une cible sous 40 % PV' },
  { id: 'conquerant', nom: 'Conquérant', emoji: '🏴', texte: '+3,8 % de dégâts cumulés à chaque attaque réussie (max 5) ; à 5 cumuls, soigne 10 % des dégâts infligés' },
  { id: 'electrocution', nom: 'Électrocution', emoji: '⚡', texte: 'Toucher 3 tours d\'affilée déclenche une explosion de 80 + 16×(FOR ou INT, la plus haute)' },
  { id: 'poigne', nom: 'Poigne de l\'immortel', emoji: '✊', texte: 'Une attaque réussie sur 2 inflige +2,1 % des PV max de la cible et te soigne de 1,2 % de tes PV max' },
  { id: 'flux', nom: 'Flux arcanique', emoji: '🌊', texte: 'Régénération de Mana portée de 15 % à 50 % par tour ; tes compétences coûtent 15 % de Mana en moins et font +15 % de dégâts, de soins et de boucliers' },
  { id: 'granit', nom: 'Carapace de granit', emoji: '🪨', texte: 'Tous les 4 tours (tours 1, 5, 9…), un bouclier de 3 % de tes PV max (+0,15 % par point de ROB) se reforme. Il ne se cumule pas' },
  { id: 'sangsue', nom: 'Sangsue', emoji: '🧛', texte: 'Soigne 15 % des dégâts infligés par tes compétences' },
  { id: 'berserker', nom: 'Berserker', emoji: '😤', texte: '+1 % de dégâts par tranche de 3 % de PV manquants' },
  { id: 'epines', nom: 'Épines', emoji: '🌵', texte: 'Renvoie 20 % des dégâts physiques subis' },
  { id: 'predateur', nom: 'Prédateur', emoji: '🦅', texte: '+20 % de dégâts contre une cible qui subit une altération (brûlure, poison, marque, silence…)' },
  { id: 'volonte', nom: 'Volonté de fer', emoji: '🗿', texte: 'Immunité à l\'étourdissement, +15 % de Ténacité, +10 % de dégâts tant que tu n\'as aucune altération' },
  { id: 'rempart', nom: 'Dernier rempart', emoji: '🧱', texte: 'Sous 30 % PV, gagne un bouclier de 20 % de tes PV max (une fois par duel)' },
  { id: 'surcharge', nom: 'Surcharge', emoji: '🔋', texte: 'Au-dessus de 80 % de Mana, tes compétences font +20 % de dégâts' },
  { id: 'titan', nom: 'Titan', emoji: '🗻', texte: 'Chaque attaque qui touche inflige en plus 1,2 % de tes PV max' },
  { id: 'armure_vivante', nom: 'Armure vivante', emoji: '🛡️', texte: 'Tu gagnes de la FOR égale à 50 % de ta ROB' },
  { id: 'critique', nom: 'Coup critique', emoji: '💥', texte: '3 % de chance par point d\'AGI qu\'un coup fasse +60 % de dégâts (50 % de chance max)' },
  { id: 'bouclier_mana', nom: 'Bouclier de mana', emoji: '🔷', texte: '13 % des dégâts que tu subis sont retirés de ton Mana au lieu de tes PV, tant qu\'il en reste' },
  { id: 'sagesse', nom: 'Sagesse', emoji: '📜', texte: '+1 INT pour 2 ESP' },
  { id: 'sang_chaud', nom: 'Sang chaud', emoji: '❤️‍🔥', texte: '+1 FOR par tranche de 320 PV max au-dessus de 1 450' },
  { id: 'reservoir', nom: 'Réservoir', emoji: '💠', texte: 'Quand ton Mana est plein, 38 % de la régénération en trop devient un bouclier jusqu\'au tour suivant' },
  { id: 'digestion', nom: 'Peau d\'ogre', emoji: '🐸', texte: 'À la fin de chaque tour, tu récupères 15 % des PV perdus pendant ce tour (brûlure et poison compris)' },
  { id: 'elan_esquive', nom: 'Élan', emoji: '🪽', texte: 'Chaque attaque rejouée par la vitesse d\'attaque qui touche donne +20 % de dégâts à ta prochaine compétence de dégâts (5 cumuls max ; les compétences de soutien ne les consomment pas)' },
  { id: 'soif', nom: 'Soif de sang', emoji: '🐺', texte: 'Chaque coup d\'attaque de base qui touche inflige +1,1 % des PV max de la cible. Sous 50 % de tes PV, ces dégâts bonus te soignent de 50 % (150 % sous 25 % PV). Par coup : 0,9 % pour Double frappe, 0,7 % pour Lancer de dagues ; les coups bonus de la vitesse d\'attaque comptent aussi' },
];

export const PAR_ID = new Map([...ATTAQUES, ...COMPETENCES, ...TALENTS].map((x) => [x.id, x]));
export const attaque = (id) => ATTAQUES.find((a) => a.id === id);
export const competence = (id) => COMPETENCES.find((c) => c.id === id);
export const talent = (id) => TALENTS.find((t) => t.id === id);
