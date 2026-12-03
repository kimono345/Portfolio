// ====================================================
// DONNÉES DES PROJETS (les planètes)
// Utilisées par le système solaire ET la grille « Projets Récents ».
// Ajoute tes liens dans demo / github / download (vide = bouton masqué).
// filters : clés de PROJECT_FILTERS · icon : nom d'icône Lucide · image : capture affichée sur la carte (optionnelle)
// ====================================================
const PROJECTS = [
    {
        id: 'gamecards', name: 'GameCards', category: 'Jeu web · Projet personnel',
        icon: 'layers', filters: ['jeu', 'web'],
        short: 'Jeu de cartes à collectionner où chaque carte est un vrai jeu vidéo Steam.',
        desc: "Jeu de cartes à collectionner dans le navigateur : 115 000 jeux Steam deviennent des cartes, avec leurs statistiques (Qualité, Popularité, Ancienneté) calculées à partir des vrais avis et de la date de sortie. Chaque jeu reçoit une rareté, de Commune à Mythique, selon un score de prestige, avec des classements faits à la main pour les classiques et les Jeux de l'année. On ouvre des boosters (dont une version Prestige) qui se rechargent avec le temps, avec des variantes holo, Full Art et EX, des god packs et un compteur de malchance. Il y a aussi un catalogue avec un marché du jour, des duels et des duels de decks, un draft, des quêtes journalières, des succès, des codes cadeaux et une récompense de connexion. Le jeu est en JavaScript natif, sans framework, traduit en français et en anglais, avec des sons synthétisés en Web Audio. La partie est sauvegardée dans le navigateur et peut être exportée dans un fichier.",
        tags: ['JavaScript', 'HTML / CSS', 'JSON', 'Web Audio', 'Données Steam'],
        image: 'assets/img/projects/gamecards.jpg',
        preview: 'projets/gameCards/index.html',
        demo: 'projets/gameCards/index.html', github: '',
        color: 0x8b5cf6, glow: 0xf0abfc, type: 'gas', size: 2.1, orbit: 15, speed: 0.11
    },
    {
        id: 'ocr', name: 'Archivage OCR', category: 'Alternance · Burographic',
        icon: 'scan-text', filters: ['parcours'],
        short: "Module d'archivage de documents avec OCR et complément Outlook.",
        desc: "Module interne d'archivage de documents avec reconnaissance de texte (OCR), développé en alternance chez Burographic. Base MySQL de 8 tables et complément Microsoft Outlook pour importer les pièces jointes directement, avec recherche de clients en temps réel et création à la volée.",
        tags: ['MySQL', 'OCR', 'Complément Outlook', 'JavaScript'],
        demo: '', github: '',
        color: 0x5a7bd6, glow: 0x9db4ff, type: 'rock', size: 1.7, orbit: 22, speed: 0.085
    },
    {
        id: 'devis', name: 'devisArtisan', category: 'SaaS · Projet personnel',
        icon: 'file-text', filters: ['web'],
        short: 'Générateur de devis et factures pour les artisans français.',
        desc: "SaaS de création de devis et de factures pour les artisans français, avec calcul de la TVA, logo de l'entreprise et envoi par email. Backend PHP / MySQL avec PDO, authentification JWT et rotation des refresh tokens, frontend en JavaScript natif. Plan gratuit limité à 5 documents et plan Pro (logo, envoi par email, documents illimités), tableau de bord, fichier clients, numérotation automatique et export PDF. La démo ci-dessus simule l'API dans votre navigateur : un compte d'exemple est déjà rempli, tout est sauvegardé localement, et le passage Pro comme l'envoi d'emails sont simulés.",
        tags: ['PHP', 'MySQL', 'PDO', 'JWT', 'JavaScript'],
        image: 'assets/img/projects/devis.webp',
        preview: 'projets/devisartisan/index.html?v=202610191556',
        demo: 'projets/devisartisan/index.html?v=202610191556', github: '',
        color: 0xd99a3a, glow: 0xffd28a, type: 'gas', size: 2.6, orbit: 30, speed: 0.065, ring: true
    },
    {
        id: 'grind', name: 'Grind Arena', category: 'Jeu vidéo · FPS 3D',
        icon: 'swords', filters: ['jeu'],
        short: 'FPS de survie par vagues en Three.js, jouable dans le navigateur et sur PC.',
        desc: "FPS d'arène où l'on survit à des vagues d'ennemis de plus en plus coriaces, boss compris. 8 classes jouables (Le Rempart, Le Guetteur, Le Spectre…) avec chacune ses armes, son ultime et son arbre de compétences, des événements de vague aléatoires, une progression sauvegardée et une interface en français et en anglais. Aucun asset externe : toute la géométrie est procédurale et les sons sont synthétisés en direct (Web Audio). Environ 18 000 lignes de JavaScript en modules, bundlé avec Vite et packagé en application Windows avec Electron. La démo ci-dessus est la version web : cliquez dans le jeu pour capturer la souris, Échap pour la relâcher.",
        tags: ['Three.js', 'JavaScript', 'Vite', 'Electron', 'Web Audio'],
        image: 'assets/img/projects/grind.webp',
        preview: 'projets/grindarena/index.html',
        demo: 'projets/grindarena/index.html', github: '',
        download: '', // lien vers le zip Windows (ex. Release GitHub, itch.io, Drive) : vide = bouton masqué
        color: 0xd8483a, glow: 0xff8a6a, type: 'lava', size: 1.9, orbit: 38, speed: 0.052
    },
    {
        id: 'pokedb', name: 'PokéDB', category: 'Application web',
        icon: 'book-open', filters: ['web'],
        short: 'Encyclopédie Pokémon en français basée sur PokéAPI.',
        desc: "Encyclopédie Pokémon en français construite sur PokéAPI v2 : défilement infini, statistiques, calculateur de faiblesses, chaînes d'évolution, formes régionales (Alola, Galar, Hisui, Paldea), Méga-évolutions et Gigamax, capacités, talents et objets. Les noms français sont servis depuis un cache JSON statique pour éviter un appel API par carte.",
        tags: ['JavaScript', 'PokéAPI', 'GraphQL', 'JSON', 'HTML / CSS'],
        image: 'assets/img/projects/pokedb.webp',
        preview: 'projets/pokedb/index.html',
        demo: 'projets/pokedb/index.html', github: '',
        color: 0xe25c6a, glow: 0xffb3bd, type: 'gas', size: 1.6, orbit: 45, speed: 0.044
    },
    {
        id: 'orage', name: 'Atelier Orage', category: '3D · Configurateur & conduite',
        icon: 'car', filters: ['web', 'jeu'],
        short: 'Configurateur 3D d’une voiture de sport, avec un mode essai routier jouable.',
        desc: "Configurateur automobile 3D de neuf voitures : l'Orage GT-1 et le SUV Volt, deux modèles fictifs entièrement modélisés en code, et sept modèles importés de Sketchfab, de la Porsche 911 Turbo de 1975 aux Ferrari 288 GTO, F40, LaFerrari, 812 Superfast, Roma et Purosangue (fichiers glTF chargés seulement quand on les choisit, pièces fusionnées pour rester fluide, roues et volant animés, peinture personnalisable). La définition du rendu s'adapte toute seule pour rester fluide. Peinture en 11 teintes ou couleur libre, 5 finitions (métallisée, mate, nacrée, chrome, carbone) rendue avec un vernis réaliste et des reflets d'environnement, jantes, étriers, aileron, vitrage, plaque d'immatriculation et inscription personnalisées sur les portières, lieux et éclairages de présentation, vues caméra. Le mode « Essai routier » est un jeu de conduite détente : une route de campagne infinie, générée au fil de la conduite, au milieu de la circulation. Le but : aller le plus loin possible sans accident ni plus de 3 secondes hors de la route, avec une difficulté qui monte doucement. Conduite arcade (direction progressive comme un vrai volant, frein à main pour drifter, traces de pneus et fumée), terrain à textures mélangées, forêt (modèles 3D proches, imposteurs au loin), herbe animée par le vent, nuages, quatre saisons, jour / coucher de soleil / nuit, post-traitement, et trois niveaux de qualité qui s'adaptent à la machine. Son moteur synthétisé. La configuration est sauvegardée dans le navigateur et se partage par un simple lien. Three.js (r170) en modules ES.",
        tags: ['Three.js', 'JavaScript', 'WebGL', 'GLSL', 'Web Audio'],
        image: 'assets/img/projects/orange.webp?v=202610201003',
        preview: 'projets/voiture/index.html?v=202612012300',
        demo: 'projets/voiture/index.html?v=202612012300', github: '',
        color: 0x1f5fff, glow: 0x8fd0ff, type: 'ice', size: 1.5, orbit: 52, speed: 0.037
    },
    {
        id: 'echeance', name: 'Échéance', category: 'Application web · Productivité',
        icon: 'calendar-check', filters: ['web'],
        short: 'Tableau de tâches à colonnes pour suivre ses projets, ses échéances et ses rappels.',
        desc: "Tableau de tâches (kanban) pensé pour suivre ses projets au quotidien. À la première ouverture, on choisit un profil (développeur, freelance, créateur) qui prépare les bonnes colonnes, ou on compose son propre tableau de 2 à 8 colonnes ; on peut en avoir plusieurs. Chaque tâche a un client, une priorité, une date d'échéance, un rappel, un poids en points, des étapes à cocher et des notes. L'avancement est calculé en pourcentage pondéré, les tâches en retard ou proches de l'échéance ressortent, et un panneau regroupe les rappels du moment. Glisser-déposer à la souris, appui long avec vibration sur mobile, une colonne à la fois sur petit écran. Pas de compte : tout est sauvegardé dans le navigateur. Un seul fichier HTML, en JavaScript natif.",
        tags: ['JavaScript', 'HTML / CSS', 'Drag & drop', 'localStorage', 'Responsive'],
        image: 'assets/img/projects/echeance.webp',
        preview: 'projets/echeance/index.html?v=202610201046',
        demo: 'projets/echeance/index.html?v=202610201046', github: '',
        color: 0x5b3c9e, glow: 0xc3a6ff, type: 'ink', size: 1.8, orbit: 60, speed: 0.031, ring: true
    },
    {
        id: 'alien', name: 'Flotte Alien', category: '3D · Scène Three.js (BUT)',
        icon: 'rocket', filters: ['parcours'],
        short: 'Scène spatiale en Three.js : secoupes, vaisseaux mères et station de combat animés.',
        desc: "Scène 3D réalisée en TD de Three.js (BUT Informatique) : une flotte alien entièrement construite à partir de formes de base (sphères, cylindres, tores) et de groupes d'objets. Une escadrille de secoupes avance en projetant des rayons tracteurs, un méga-vaisseau transporte des secoupes qu'il peut larguer, et quatre vaisseaux mères à gyroscope tournent autour d'une immense station de combat. Commandes au clavier : Espace pour charger et tirer les canons, flèches pour déplacer le vaisseau mère, & pour larguer une secoupe, R pour revenir au départ. Caméra libre à la souris et réglages de la caméra (champ de vision, plans proche et lointain) dans un panneau lil-gui.",
        tags: ['Three.js', 'JavaScript', 'WebGL', 'Modules ES'],
        image: 'assets/img/projects/alien.webp',
        preview: 'projets/threejsAlien/index.html?v=202610211737',
        demo: 'projets/threejsAlien/index.html?v=202610211737', github: '',
        color: 0x2f9e57, glow: 0x6dffb0, type: 'rock', size: 1.6, orbit: 67, speed: 0.027
    }
];

// ====================================================
// VERSION ANGLAISE (appliquée si le site est en anglais, voir i18n.js)
// Seuls les champs listés remplacent ceux du projet français.
// ====================================================
const PROJECTS_EN = {
    gamecards: {
        category: 'Web game · Personal project',
        short: 'Collectible card game where every card is a real Steam video game.',
        desc: "A collectible card game in the browser: 115,000 Steam games become cards, with stats (Quality, Popularity, Age) computed from real reviews and release dates. Each game gets a rarity, from Common to Mythic, based on a prestige score, with hand-picked placements for classics and Games of the Year. You open boosters (including a Prestige version) that recharge over time, with holo, Full Art and EX variants, god packs and a pity counter. There is also a catalogue with a daily market, duels and deck duels, a draft, daily quests, achievements, gift codes and a login reward. The game is written in vanilla JavaScript with no framework, translated into French and English, with sounds synthesized in Web Audio. Progress is saved in the browser and can be exported to a file.",
        tags: ['JavaScript', 'HTML / CSS', 'JSON', 'Web Audio', 'Steam data']
    },
    ocr: {
        name: 'OCR Archiving', category: 'Work-study · Burographic',
        short: 'Document archiving module with OCR and an Outlook add-in.',
        desc: "Internal document archiving module with text recognition (OCR), built during my work-study at Burographic. An 8-table MySQL database and a Microsoft Outlook add-in to import attachments directly, with real-time client search and on-the-fly client creation.",
        tags: ['MySQL', 'OCR', 'Outlook add-in', 'JavaScript']
    },
    devis: {
        category: 'SaaS · Personal project',
        short: 'Quote and invoice generator for French tradespeople.',
        desc: "SaaS for creating quotes and invoices for French tradespeople, with VAT calculation, company logo and email delivery. PHP / MySQL backend with PDO, JWT authentication with refresh token rotation, vanilla JavaScript frontend. A free plan limited to 5 documents and a Pro plan (logo, email delivery, unlimited documents), dashboard, client list, automatic numbering and PDF export. The demo above simulates the API in your browser: a sample account is already filled in, everything is saved locally, and upgrading to Pro and sending emails are simulated. The app itself is in French."
    },
    grind: {
        category: 'Video game · 3D FPS',
        short: 'Wave-survival FPS built with Three.js, playable in the browser and on PC.',
        desc: "Arena FPS where you survive waves of increasingly tough enemies, bosses included. 8 playable classes (The Bulwark, The Lookout, The Specter…), each with its own weapons, ultimate and skill tree, random wave events, saved progression and an interface in French and English. No external assets: all geometry is procedural and sounds are synthesized live (Web Audio). Around 18,000 lines of modular JavaScript, bundled with Vite and packaged as a Windows app with Electron. The demo above is the web version: click inside the game to capture the mouse, Esc to release it."
    },
    pokedb: {
        category: 'Web application',
        short: 'French-language Pokémon encyclopedia built on PokéAPI.',
        desc: "A French-language Pokémon encyclopedia built on PokéAPI v2: infinite scrolling, stats, weakness calculator, evolution chains, regional forms (Alola, Galar, Hisui, Paldea), Mega Evolutions and Gigantamax, moves, abilities and items. French names are served from a static JSON cache to avoid one API call per card."
    },
    orage: {
        name: 'Atelier Orage', category: '3D · Configurator & driving',
        short: 'A 3D configurator for a sports car, with a drivable test-drive mode.',
        desc: "3D car configurator for nine cars: the Orage GT-1 and the Volt SUV, two fictional models built entirely in code, and seven models imported from Sketchfab, from the 1975 Porsche 911 Turbo to the Ferrari 288 GTO, F40, LaFerrari, 812 Superfast, Roma and Purosangue (glTF files loaded only when you pick them, parts merged to stay smooth, animated wheels and steering wheel, customizable paint). The render resolution adapts automatically to stay smooth. Paint in 11 colors or any custom color, 5 finishes (metallic, matte, pearl, chrome, carbon) rendered with a realistic clear coat and environment reflections, wheels, brake calipers, spoiler, windows, license plate and custom lettering on the doors, showroom locations and lighting, camera views. The “Test drive” mode is a laid-back driving game: an endless country road, generated as you drive, full of traffic. The goal: go as far as possible without crashing or spending more than 3 seconds off the road, with gently rising difficulty. Arcade handling (progressive steering like a real wheel, handbrake drifts, skid marks and smoke), blended terrain textures, a forest (3D trees up close, impostors in the distance), wind-blown grass, clouds, four seasons, day / sunset / night, post-processing, and three quality levels that adapt to the device. Synthesized engine sound. The configuration is saved in the browser and can be shared with a simple link. Three.js (r170) as ES modules, in French and English."
    },
    echeance: {
        category: 'Web application · Productivity',
        short: 'Column-based task board to track projects, deadlines and reminders.',
        desc: "A task board (kanban) designed to track your projects day to day. On first launch, you pick a profile (developer, freelancer, creator) that sets up the right columns, or build your own board with 2 to 8 columns; you can have several boards. Each task has a client, a priority, a due date, a reminder, a point weight, checklist steps and notes. Progress is computed as a weighted percentage, overdue and upcoming tasks stand out, and a panel gathers current reminders. Mouse drag and drop, long press with vibration on mobile, one column at a time on small screens. No account: everything is saved in the browser. A single HTML file, in vanilla JavaScript. The interface is in French."
    },
    alien: {
        name: 'Alien Fleet', category: '3D · Three.js scene (BUT)',
        short: 'Three.js space scene: animated saucers, motherships and a battle station.',
        desc: "3D scene made in a Three.js class (Computer Science degree): an alien fleet built entirely from basic shapes (spheres, cylinders, tori) and object groups. A squadron of saucers moves forward projecting tractor beams, a mega-ship carries saucers it can drop, and four gyroscope motherships orbit a huge battle station. Keyboard controls: Space to charge and fire the cannons, arrows to move the mothership, & (the 1 key on a French keyboard) to drop a saucer, R to reset. Free mouse camera and camera settings (field of view, near and far planes) in a lil-gui panel."
    }
};
if (typeof LANG !== 'undefined' && LANG === 'en') {
    PROJECTS.forEach(p => { if (PROJECTS_EN[p.id]) Object.assign(p, PROJECTS_EN[p.id]); });
}

// Filtres de la grille « Projets Récents »
const PROJECT_FILTERS = [
    { key: 'all', label: tr('Tous', 'All') },
    { key: 'web', label: tr('Applications web', 'Web apps') },
    { key: 'jeu', label: tr('Jeux', 'Games') },
    { key: 'parcours', label: tr('Études & alternance', 'Studies & work-study') }
];
