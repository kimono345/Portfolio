// Ultimes : 1 par build, lançable à chaque fois que la jauge est pleine (elle repart alors de zéro).
// La jauge se remplit de 17 par tour (pas avec les dégâts). Sa taille dépend de l'ultime :
// rapide 70 (tous les 5 tours), normal 100 (6 tours), lent 130 (8 tours).
//
// Même format que les compétences (effet(x) reçoit les outils du moteur), avec en plus :
//   x.programmer(n, fn)          lance fn(y) au début du tour dans n tours (y = nouveaux outils)
//   x.effet(g, nom, duree, o)    pose un effet sans test de Ténacité
//   x.etourdir(g)                étourdit sans test de Ténacité (sauf Volonté de fer)
//   x.executer(g)                retire tous les PV restants (les sauvetages s'appliquent)
//   x.histPV(n)                  PV qu'avait le lanceur il y a n tours

const PHYS = 'phys', MAG = 'mag';
const max = (x) => Math.max(x.s(x.l, 'for'), x.s(x.l, 'int'));

export const ULTIMES = [
  // ── Force
  {
    id: 'jugement', nom: 'Jugement', emoji: '⚔️', pour: 'for', offensive: true,
    texte: '130 + 16×FOR dégâts physiques + 10 % des PV manquants de la cible',
    effet: (x) => x.frapper({ base: 130 + 16 * x.s(x.l, 'for') + 0.1 * (x.c.pvMax - x.c.pv), type: PHYS }),
  },
  {
    id: 'rage_indomptable', nom: 'Rage indomptable', emoji: '😡', pour: 'for',
    texte: 'Pendant 3 tours, tes PV ne peuvent pas descendre sous 1 et tu fais +30 % de dégâts',
    effet: (x) => { x.effet(x.l, 'indomptable', 3, { valeur: 0.3 }); x.log('😡 rien ne peut l\'abattre'); },
  },
  {
    id: 'couperet', nom: 'Couperet final', emoji: '💀', pour: null, offensive: true,
    texte: 'Si la cible est sous 20 % PV : exécution immédiate. Sinon, 200 + 20×(FOR ou INT) dégâts physiques',
    effet: (x) => {
      if (x.c.pv <= x.c.pvMax * 0.2) { x.log('💀 exécution'); x.executer(x.c); return; }
      x.frapper({ base: 200 + 20 * max(x), type: PHYS });
    },
  },
  // ── Intelligence
  {
    id: 'rayon', nom: 'Rayon final', emoji: '🌟', pour: 'int', offensive: true,
    texte: '300 + 35×INT dégâts magiques, ignore 30 % de la résistance magique',
    effet: (x) => x.frapper({ base: 300 + 35 * x.s(x.l, 'int'), type: MAG, ignoreRob: 0.3 }),
  },
  {
    id: 'requiem', nom: 'Requiem', emoji: '🔔', pour: 'int', offensive: true,
    texte: 'Au début du tour suivant : 300 + 30×INT dégâts magiques, impossibles à contrer',
    effet: (x) => {
      x.log('🔔 le glas sonne…');
      const int = x.s(x.l, 'int');
      x.programmer(1, (y) => y.frapper({ base: 300 + 30 * int, type: MAG }));
    },
  },
  {
    id: 'hemorragie', nom: 'Hémorragie', emoji: '🩸', pour: 'int', offensive: true,
    texte: 'La cible subit +12 % de dégâts pendant 2 tours, puis explose : 145 + 22×INT dégâts magiques, qui te soignent d\'autant',
    effet: (x) => {
      x.effet(x.c, 'hemorragie', 2, { valeur: 0.12 });
      const int = x.s(x.l, 'int');
      x.programmer(2, (y) => { const r = y.frapper({ base: 145 + 22 * int, type: MAG }); if (r.degats) y.soigner(y.l, r.degats); });
    },
  },
  {
    id: 'familier', nom: 'Invocation du familier', emoji: '🐻', pour: 'int', offensive: true,
    texte: 'Un familier attaque la cible au début de chacun des 4 prochains tours (80 + 9×INT dégâts magiques)',
    effet: (x) => {
      x.effet(x.l, 'familier', 4);
      const int = x.s(x.l, 'int');
      for (let k = 1; k <= 4; k++) x.programmer(k, (y) => y.frapper({ base: 80 + 9 * int, type: MAG }));
      x.log('🐻 le familier arrive');
    },
  },
  {
    id: 'emprise', nom: 'Emprise du néant', emoji: '⛓️', pour: 'int', offensive: true,
    texte: 'Étourdit la cible (sans test de Ténacité), puis 85 + 12×INT dégâts par tour pendant 2 tours',
    effet: (x) => { x.etourdir(x.c); x.effet(x.c, 'emprise', 2, { valeur: Math.round(85 + 12 * x.s(x.l, 'int')) }); },
  },
  {
    id: 'priere', nom: 'Prière', emoji: '🙏', pour: 'int',
    texte: 'Soigne 25 % de tes PV max + 15×INT et retire toutes tes altérations',
    effet: (x) => { x.soigner(x.l, x.l.pvMax * 0.25 + 15 * x.s(x.l, 'int')); for (let i = 0; i < 6; i++) x.purifier(x.l); },
  },
  {
    id: 'retour', nom: 'Retour temporel', emoji: '⏪', pour: 'int', offensive: true,
    texte: 'Tes PV reviennent à ce qu\'ils étaient il y a 3 tours (s\'ils étaient plus hauts), puis 120 + 20×INT dégâts magiques',
    effet: (x) => {
      const avant = x.histPV(3);
      if (avant > x.l.pv) x.soigner(x.l, avant - x.l.pv);
      x.frapper({ base: 120 + 20 * x.s(x.l, 'int'), type: MAG });
    },
  },
  // ── Agilité
  {
    id: 'mille_lames', nom: 'Mille lames', emoji: '🌑', pour: 'agi', offensive: true,
    texte: '6 coups de 27 + 5,5×AGI dégâts physiques',
    effet: (x) => { for (let i = 0; i < 6; i++) x.frapper({ base: 27 + 5.5 * x.s(x.l, 'agi'), type: PHYS }); },
  },
  {
    id: 'mortelle', nom: 'Marque mortelle', emoji: '🎯', pour: 'agi', offensive: true,
    texte: '150 + 25×AGI dégâts, puis marque la cible 2 tours : à la fin, elle subit 50 % de tous les dégâts reçus entre-temps',
    effet: (x) => {
      x.frapper({ base: 150 + 25 * x.s(x.l, 'agi'), type: PHYS });
      x.c.c.mortelle = 0;
      x.effet(x.c, 'mortelle', 2);
      x.programmer(2, (y) => y.frapper({ base: 0.5 * (y.c.c.mortelle ?? 0), type: PHYS }));
    },
  },
  {
    id: 'tir_precision', nom: 'Tir de précision', emoji: '🔭', pour: 'agi', offensive: true,
    texte: '215 + 22×AGI dégâts physiques, ignore les boucliers',
    effet: (x) => {
      const b = x.c.boucliers; x.c.boucliers = [];
      x.frapper({ base: 215 + 22 * x.s(x.l, 'agi'), type: PHYS });
      x.c.boucliers = b;
    },
  },
  {
    id: 'tenebres', nom: 'Ténèbres', emoji: '🌫️', pour: null, offensive: true,
    texte: '100 + 10×(FOR ou INT) dégâts, puis la cible est aveuglée 2 tours : -40 % de dégâts sur ses attaques de base, et elle ne peut plus les rejouer (vitesse d\'attaque à 0)',
    effet: (x) => { x.frapper({ base: 100 + 10 * max(x), type: PHYS }); x.effet(x.c, 'aveugle', 2); },
  },
  // ── Robustesse / Vitalité
  {
    id: 'force_nature', nom: 'Force de la nature', emoji: '🪨', pour: 'rob', offensive: true,
    texte: '150 + 25×ROB dégâts physiques et étourdit la cible (sans test de Ténacité)',
    effet: (x) => { if (x.frapper({ base: 150 + 25 * x.s(x.l, 'rob'), type: PHYS }).touche) x.etourdir(x.c); },
  },
  {
    id: 'volonte_colosse', nom: 'Volonté du colosse', emoji: '🐂', pour: 'rob',
    texte: 'Retire toutes tes altérations et tes contrôles, soigne 10 % de tes PV max, puis -65 % de dégâts subis pendant 2 tours',
    effet: (x) => { x.l.etourdi = 0; for (let i = 0; i < 6; i++) x.purifier(x.l); x.soigner(x.l, x.l.pvMax * 0.1); x.effet(x.l, 'colosse', 2, { valeur: 0.65 }); },
  },
  {
    id: 'festin', nom: 'Festin', emoji: '🦖', pour: 'vit', offensive: true,
    texte: '140 + 6,5 % de tes PV max en dégâts physiques, qui te soignent de 50 %',
    effet: (x) => { const r = x.frapper({ base: 140 + 0.065 * x.l.pvMax, type: PHYS }); if (r.degats) x.soigner(x.l, r.degats * 0.5); },
  },
  {
    id: 'intervention', nom: 'Intervention divine', emoji: '😇', pour: null, prioritaire: true,
    texte: 'Joue en premier. Tu ne subis plus aucun dégât jusqu\'à la fin du tour suivant',
    effet: (x) => { x.effet(x.l, 'stase', 1); x.log('😇 intouchable'); },
  },
  // ── Esprit / tous
  {
    id: 'raz', nom: 'Raz-de-marée', emoji: '🌊', pour: 'esp', offensive: true,
    texte: 'Remplit tout ton Mana, puis inflige 45 % de ton Mana max en dégâts magiques',
    effet: (x) => { x.mana(x.l, x.l.manaMax); x.frapper({ base: 0.45 * x.l.manaMax, type: MAG }); },
  },
  {
    id: 'royaume', nom: 'Royaume des ombres', emoji: '🕳️', pour: null, offensive: true,
    texte: '120 + 10×(FOR ou INT) dégâts magiques, puis vole 40 % de la FOR, de l\'INT, de la ROB et de l\'ESP de la cible pendant 3 tours',
    effet: (x) => {
      x.frapper({ base: 120 + 10 * max(x), type: MAG });
      const vol = Object.fromEntries(['for', 'int', 'rob', 'esp'].map((st) => [st, Math.floor(0.4 * x.s(x.c, st))]));
      x.effet(x.l, 'royaume', 3, { stats: vol });
      x.effet(x.c, 'vole', 3, { stats: vol });
      x.log(`🕳️ vole ${Object.entries(vol).filter(([, v]) => v).map(([k, v]) => `${v} ${k.toUpperCase()}`).join(', ') || 'rien'}`);
    },
  },
];

export const VITESSES = {
  rapide: { jauge: 70, emoji: '⚡', nom: 'rapide' },
  normal: { jauge: 100, emoji: '🔸', nom: 'normal' },
  lent: { jauge: 130, emoji: '🔶', nom: 'lent' },
};
const VITESSE = {
  tenebres: 'rapide', tir_precision: 'rapide', priere: 'rapide',
  jugement: 'lent', couperet: 'lent', rage_indomptable: 'lent', royaume: 'lent', intervention: 'lent', retour: 'lent',
  raz: 'lent', festin: 'lent', rayon: 'lent', hemorragie: 'lent', force_nature: 'lent',
};
// Ultimes défensifs : leur jauge se remplit moins vite, pour qu'ils ne reviennent pas aussi souvent que les ultimes offensifs.
const DEFENSIFS = new Set(['priere', 'rage_indomptable', 'volonte_colosse']);
export const GAIN_DEFENSIF = 0.65;
for (const u of ULTIMES) {
  u.cout = 0; u.ultime = true; u.type = 'Ultime';
  u.vitesse = VITESSE[u.id] ?? 'normal';
  u.charge = VITESSES[u.vitesse].jauge;
  u.defensif = DEFENSIFS.has(u.id);
}

export const ultime = (id) => ULTIMES.find((u) => u.id === id);

/** Ultime donné d'office à un build qui n'en a pas choisi (selon sa stat principale). */
export function ultimeParDefaut(stats = {}) {
  const top = ['for', 'int', 'vit', 'rob', 'agi', 'esp'].reduce((a, b) => ((stats[b] ?? 0) > (stats[a] ?? 0) ? b : a));
  return { for: 'jugement', int: 'rayon', vit: 'festin', rob: 'force_nature', agi: 'mille_lames', esp: 'raz' }[top];
}
