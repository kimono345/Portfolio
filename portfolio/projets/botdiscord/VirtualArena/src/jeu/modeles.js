// Personnages tout faits pour démarrer vite (/build → « Partir d'un modèle »). Testés en simulation.
const S = (o) => ({ for: 0, int: 0, vit: 0, agi: 0, esp: 0, rob: 0, ...o });

export const MODELES = [
  { id: 'guerrier', nom: 'Guerrier', emoji: '⚔️', texte: 'Frappe fort et monte en puissance', stats: S({ for: 10, vit: 6, agi: 4 }), attaque: 'taillade', comps: ['cri', 'guillotine'], talent: 'conquerant', ultime: 'jugement' },
  { id: 'berserker', nom: 'Berserker', emoji: '😤', texte: 'Paie de sa vie pour des coups énormes', stats: S({ for: 10, vit: 8, rob: 2 }), attaque: 'taillade', comps: ['sacrifice', 'tonnerre'], talent: 'berserker', ultime: 'rage_indomptable' },
  { id: 'assassin', nom: 'Assassin', emoji: '🗡️', texte: 'Marque sa cible et frappe en coups critiques', stats: S({ for: 10, agi: 6, vit: 4 }), attaque: 'double', comps: ['entaille', 'marque'], talent: 'critique', ultime: 'mille_lames' },
  { id: 'vampire', nom: 'Vampire', emoji: '🐺', texte: 'Se soigne à chaque attaque', stats: S({ for: 8, vit: 8, agi: 4 }), attaque: 'double', comps: ['cri', 'marque'], talent: 'soif', ultime: 'couperet' },
  { id: 'mage_feu', nom: 'Mage de feu', emoji: '🔥', texte: 'Brûle, se protège et électrocute', stats: S({ int: 10, esp: 4, vit: 6 }), attaque: 'trait', comps: ['boule_feu', 'barriere'], talent: 'electrocution', ultime: 'rayon' },
  { id: 'mage_controle', nom: 'Mage de contrôle', emoji: '⚡', texte: 'Étourdit et réduit au silence', stats: S({ int: 9, esp: 5, vit: 4, agi: 2 }), attaque: 'trait', comps: ['eclair', 'sceau'], talent: 'electrocution', ultime: 'emprise' },
  { id: 'tank', nom: 'Tank', emoji: '🛡️', texte: 'Encaisse et renvoie les coups', stats: S({ vit: 8, rob: 10, for: 2 }), attaque: 'charge', comps: ['mur_fer', 'belier'], talent: 'epines', ultime: 'volonte_colosse' },
  { id: 'colosse', nom: 'Colosse', emoji: '🦣', texte: 'Énorme réserve de PV qui devient des dégâts et des boucliers', stats: S({ vit: 10, rob: 5, esp: 5 }), attaque: 'masse', comps: ['ecrasement', 'armure_sombre'], talent: 'titan', ultime: 'festin' },
  { id: 'forteresse', nom: 'Forteresse', emoji: '🏰', texte: 'Son armure frappe et renvoie les coups', stats: S({ rob: 10, vit: 8, for: 2 }), attaque: 'charge', comps: ['belier', 'peau_pierre'], talent: 'epines', ultime: 'force_nature' },
  { id: 'duelliste', nom: 'Duelliste', emoji: '🌑', texte: 'Insaisissable, coups critiques', stats: S({ agi: 10, vit: 6, for: 4 }), attaque: 'dagues', comps: ['danse', 'voile'], talent: 'critique', ultime: 'mortelle' },
  { id: 'archimage', nom: 'Archimage', emoji: '🌊', texte: 'Le Mana comme arme et comme armure', stats: S({ esp: 10, int: 6, vit: 4 }), attaque: 'etheree', comps: ['deferlante', 'barriere'], talent: 'bouclier_mana', ultime: 'raz' },
  { id: 'soigneur', nom: 'Soigneur', emoji: '💚', texte: 'Tient la distance, finit au Météore', stats: S({ int: 10, vit: 8, esp: 2 }), attaque: 'trait', comps: ['soin', 'meteore'], talent: 'flux', ultime: 'priere' },
  { id: 'pyromane', nom: 'Pyromane', emoji: '🌋', texte: 'Tout brûle : les brûlures empêchent de se soigner', stats: S({ int: 10, esp: 4, vit: 6 }), attaque: 'trait', comps: ['boule_feu', 'embrasement'], talent: 'predateur', ultime: 'rayon' },
  { id: 'empoisonneur', nom: 'Empoisonneur', emoji: '🦂', texte: 'Poison et malédiction : gagne à l\'usure', stats: S({ int: 9, vit: 7, esp: 4 }), attaque: 'dard', comps: ['malediction', 'drain'], talent: 'predateur', ultime: 'hemorragie' },
  { id: 'bretteur', nom: 'Bretteur', emoji: '🤺', texte: 'Lit l\'adversaire : contres et ripostes', stats: S({ for: 8, agi: 8, vit: 4 }), attaque: 'double', comps: ['contre', 'entaille'], talent: 'conquerant', ultime: 'tir_precision' },
  { id: 'moine', nom: 'Moine', emoji: '🧘', texte: 'Se concentre puis explose d\'un coup', stats: S({ int: 10, esp: 6, vit: 4 }), attaque: 'trait', comps: ['concentration', 'meteore'], talent: 'surcharge', ultime: 'requiem' },
  { id: 'chasseur', nom: 'Chasseur', emoji: '🎯', texte: 'Marque sa proie et l\'achève', stats: S({ for: 10, vit: 8, agi: 2 }), attaque: 'taillade', comps: ['marque', 'guillotine'], talent: 'conquerant', ultime: 'couperet' },
  { id: 'necromancien', nom: 'Nécromancien', emoji: '💀', texte: 'Draine la vie, puis vole les forces de sa cible', stats: S({ int: 10, vit: 8, esp: 2 }), attaque: 'trait', comps: ['drain', 'boule_feu'], talent: 'electrocution', ultime: 'royaume' },
  { id: 'gardien', nom: 'Gardien arcanique', emoji: '💠', texte: 'Boucliers en continu grâce au Mana en trop', stats: S({ esp: 10, int: 4, vit: 6 }), attaque: 'etheree', comps: ['barriere', 'siphon'], talent: 'reservoir', ultime: 'intervention' },
  { id: 'juggernaut', nom: 'Juggernaut', emoji: '🐂', texte: 'Ses PV deviennent de la force', stats: S({ vit: 10, for: 6, rob: 4 }), attaque: 'taillade', comps: ['sacrifice', 'cri'], talent: 'sang_chaud', ultime: 'jugement' },
  { id: 'herisson', nom: 'Hérisson', emoji: '🦔', texte: 'Chaque coup reçu lui revient', stats: S({ rob: 8, vit: 10, esp: 2 }), attaque: 'posture', comps: ['contre', 'peau_pierre'], talent: 'epines', ultime: 'mortelle' },
  { id: 'paladin', nom: 'Paladin', emoji: '🕊️', texte: 'Frappe fort et se soigne à chaque morsure', stats: S({ for: 10, vit: 8, rob: 2 }), attaque: 'morsure', comps: ['cri', 'guillotine'], talent: 'conquerant', ultime: 'jugement' },
  { id: 'danseur', nom: 'Danseur de lames', emoji: '🌪️', texte: 'Rafales de coups qui chargent une compétence dévastatrice', stats: S({ agi: 10, for: 8, vit: 2 }), attaque: 'double', comps: ['voile', 'entaille'], talent: 'elan_esquive', ultime: 'mille_lames' },
  { id: 'sage', nom: 'Sage', emoji: '📜', texte: 'Son Esprit nourrit son Intelligence', stats: S({ esp: 10, int: 4, vit: 6 }), attaque: 'trait', comps: ['boule_feu', 'barriere'], talent: 'sagesse', ultime: 'retour' },
  { id: 'briseur', nom: 'Briseur', emoji: '🔨', texte: 'Anti-tank : brise armures et boucliers', stats: S({ for: 9, vit: 7, agi: 4 }), attaque: 'taillade', comps: ['brise_armure', 'dissipation'], talent: 'poigne', ultime: 'royaume' },
];

export const modele = (id) => MODELES.find((m) => m.id === id);
