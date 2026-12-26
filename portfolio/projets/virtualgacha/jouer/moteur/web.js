// Règles propres au jeu web : départ (sans Cristaux, voir tuto.js), x10 offerte, coffre, achat d'une invocation et entraînement. Le reste vient du bot (dossier jeu/).
import * as db from './db.js';
import { ECO, RARETES, parClasse } from './jeu/regles.js';
import { PERSONNAGES, personnage } from './jeu/personnages.js';
import { pourCombat, versMoteur, slotsDe } from './jeu/equipe.js';
import { jourDe } from './jeu/compte.js';
import { derouler, combat, choixValide, EQUILIBRAGE, REGLES_RAPIDES } from './jeu/battle.js';
import { invoquer, payer, tirerRarete, tirerPerso, sansSSR } from './jeu/invocation.js';
import { ARMES, arme, coutArme, plafondArme, ARME_EVEIL_MAX, DOUBLON_ARME } from './jeu/armes.js';
import { boss } from './jeu/boss.js';
import { ameliorer, plafondDe } from './jeu/progression.js';
import { actualiser, noter } from './missions.js';
import { ouvert, tutoFini, quete } from './tuto.js';
import { tirerModule, monterModule, coutModule, valeurRecyclage, setsDuBoss, choisirModules, roleModules, modulesAttendus, texteAttendus, NIVEAU_MODULE_MAX } from './jeu/modules.js';

export const DEPART = { crystals: 0, gold: 1500 };
export const COFFRE = { cristaux: 250, or: 2000, delai: 4 * 3600 * 1000 };
const MOI = 'moi';

/** Crée la partie si ce navigateur n'en a pas encore. */
export function demarrer() {
  db.relire();
  if (!db.joueur()) db.creerJoueur(DEPART);
  // Horloge de l'appareil reculée : le coffre ne doit jamais attendre plus de 4 h
  if (db.joueur().coffre > Date.now() + COFFRE.delai) db.majJoueur(MOI, { coffre: Date.now() + COFFRE.delai });
  if (db.joueur().energie_t > Date.now()) db.majJoueur(MOI, { energie_t: Date.now() });
  actualiser();
}

/** Invocation payée ou offerte, comptée dans les missions. */
function invoquerCompte(n, rng, options) { const res = invoquer(MOI, n, rng, options); noter({ invocations: n }); return res; }
/** Monte un héros (même règle que le bot) et compte les niveaux gagnés dans les missions. */
export function ameliorerHeros(rowId, n) {
  return db.transaction(() => { const r = ameliorer(MOI, rowId, n); if (r.ok) noter({ ameliorations: r.apres - r.avant }); return r; });
}

// ── Ascension : au niveau maximum, des Éclats gagnés à l'entraînement (et là seulement) le montent de 5. L'éveil (doublons) ne donne que des stats et des bonus.
/** Les trois sortes d'Éclats : colonne de la sauvegarde, icône, noms et entraînements qui en donnent. */
export const ECLATS = {
  bleu: { champ: 'eclats_bleus', icone: 'i-eclat-bleu', un: 'Éclat bleu', nom: 'Éclats bleus', ou: 'entraînement Facile ou Normal' },
  violet: { champ: 'eclats_violets', icone: 'i-eclat-violet', un: 'Éclat violet', nom: 'Éclats violets', ou: 'entraînement Difficile, parfois Normal' },
  jaune: { champ: 'eclats_jaunes', icone: 'i-eclat-jaune', un: 'Éclat jaune', nom: 'Éclats jaunes', ou: 'entraînement Enfer, parfois Difficile' },
};
/** « 3 Éclats bleus » */
export const texteEclats = ({ type, n }) => `${n} ${n > 1 ? ECLATS[type].nom : ECLATS[type].un}`;
/** Prix de chaque ascension : niveau maximum 10 → 15, 15 → 20… jusqu'à 35. */
export const ASCENSION = [{ bleu: 4 }, { bleu: 8, violet: 2 }, { violet: 8 }, { violet: 12, jaune: 2 }, { violet: 6, jaune: 6 }];
/** Éclats d'une victoire récompensée, par groupe de paliers : [sorte, nombre, chance]. */
const ECLATS_GROUPE = {
  facile: [['bleu', 1, 1]], normal: [['bleu', 2, 1], ['violet', 1, 0.3]], difficile: [['violet', 2, 1], ['jaune', 1, 0.25]],
  enfer: [['violet', 2, 1], ['jaune', 1, 1]], ultime: [['violet', 2, 1], ['jaune', 2, 1]],
};
/** Éclats que peut donner une victoire dans ce palier : [{ type, n, chance }]. */
export const eclatsDe = (niveau) => ECLATS_GROUPE[NIVEAUX[niveau].groupe].map(([type, n, chance]) => ({ type, n, chance }));
/** Tire et ajoute les Éclats d'une victoire. → [{ type, n }] */
function gagnerEclats(niveau, rng) {
  const l = eclatsDe(niveau).filter((e) => e.chance >= 1 || rng() < e.chance).map(({ type, n }) => ({ type, n })), j = db.joueur();
  db.majJoueur(MOI, Object.fromEntries(l.map(({ type, n }) => [ECLATS[type].champ, j[ECLATS[type].champ] + n])));
  return l;
}
/** Prochaine ascension d'un héros : { prix: [{ type, n, avoir, manque }], plafond, suivant, prete }, ou null s'il les a toutes. */
export function ascension(r) {
  if (r.ascension >= ASCENSION.length) return null;
  const j = db.joueur(), plafond = plafondDe(r), prix = Object.entries(ASCENSION[r.ascension]).map(([type, n]) => { const avoir = j[ECLATS[type].champ]; return { type, n, avoir, manque: Math.max(0, n - avoir) }; });
  return { prix, plafond, suivant: plafond + 5, prete: r.level >= plafond && prix.every((x) => !x.manque) };
}
/** Fait l'ascension d'un héros arrivé à son niveau maximum. → nouveau niveau maximum, ou null si c'est impossible. */
export function ascender(rowId) {
  return db.transaction(() => {
    const r = db.persoParId(rowId), a = r && ascension(r);
    if (!a?.prete) return null;
    db.majJoueur(MOI, Object.fromEntries(a.prix.map((x) => [ECLATS[x.type].champ, x.avoir - x.n])));
    db.majAscension(rowId, r.ascension + 1);
    noter({ ameliorations: 1 });
    return a.suivant;
  });
}

/** Temps (ms) avant le prochain coffre, 0 s'il est prêt. */
export const attenteCoffre = (t = Date.now()) => Math.max(0, db.joueur().coffre - t);

/** Ouvre le coffre. Renvoie false s'il n'est pas prêt. */
export function ouvrirCoffre(t = Date.now()) {
  return db.transaction(() => {
    const j = db.joueur();
    if (!ouvert() || attenteCoffre(t) > 0) return false;
    db.majJoueur(MOI, { crystals: j.crystals + COFFRE.cristaux, gold: j.gold + COFFRE.or, coffre: t + COFFRE.delai });
    return true;
  });
}

/** Paye et tire n personnages (1 ou 10), d'un seul coup : impossible de payer sans recevoir. Renvoie null s'il manque des Cristaux, ou tant que l'invocation de départ n'est pas gardée. */
export function acheter(n, rng = Math.random) {
  return db.transaction(() => {
    if (!ouvert() || db.joueur().offerte || !payer(MOI, n === 10 ? ECO.prixX10 : ECO.prixInvocation)) return null;
    return invoquerCompte(n, rng);
  });
}

/**
 * Tire n personnages avec les compteurs du joueur, sans rien enregistrer (même calcul de pity qu'invoquer).
 * choisir(i, rarete) peut imposer { rarete, perso } à un tirage.
 */
function tirerListe(n, rng, choisir = null) {
  const j = db.joueur();
  let pity = j.pity_counter, pitySR = j.pity_sr, premier = sansSSR(MOI);
  const l = [];
  for (let i = 0; i < n; i++) {
    const r = tirerRarete(rng, pity, pitySR, premier), t = choisir?.(i, r) ?? { rarete: r, perso: tirerPerso(rng, r) };
    if (t.rarete === 'SSR') premier = false;
    pity = t.rarete === 'SSR' ? 0 : pity + 1;
    pitySR = t.rarete === 'SR' ? 0 : Math.min(pitySR + 1, ECO.pitySR - 1);
    l.push(t);
  }
  return l;
}

// ── Invocation de départ : une x10 gratuite, à relancer autant de fois qu'on veut ; elle n'est ajoutée qu'une fois gardée
/** Contenu fixe, pour que relancer ne donne jamais un compte trop fort : 1 SSR DPS pas trop fort au début (liste choisie avec Killian), 2 SR et 7 R. */
export const DEPART_SSR = PERSONNAGES.filter((p) => ['ashkar', 'jin', 'mareon'].includes(p.id));
/** Un tirage de départ : au moins un healer et un soutien ou contrôleur, le même héros 2 fois au plus, dans un ordre au hasard. */
function tirageDepart(rng) {
  for (;;) {
    const l = [DEPART_SSR[Math.floor(rng() * DEPART_SSR.length)], ...['SR', 'SR', 'R', 'R', 'R', 'R', 'R', 'R', 'R'].map((r) => tirerPerso(rng, r))];
    if (!l.some((p) => p.role === 'healer') || !l.some((p) => p.role === 'support' || p.role === 'controller')) continue;
    if (l.some((p) => l.filter((x) => x === p).length > 2)) continue;
    for (let i = l.length - 1; i > 0; i--) { const k = Math.floor(rng() * (i + 1)); [l[i], l[k]] = [l[k], l[i]]; }
    return l.map((p) => p.id);
  }
}
/** Ce que donnerait une liste de personnages : { perso, nouveau, etoiles, cristaux }, comme invoquer. */
function apercu(ids) {
  const etoiles = new Map(db.persos(MOI).map((p) => [p.character_id, p.stars]));
  return ids.map((id) => {
    const perso = personnage(id), s = etoiles.get(id);
    if (s === undefined) { etoiles.set(id, 1); return { perso, nouveau: true, etoiles: 1, cristaux: 0 }; }
    if (s < ECO.etoilesMax) { etoiles.set(id, s + 1); return { perso, nouveau: false, etoiles: s + 1, cristaux: 0 }; }
    return { perso, nouveau: false, etoiles: s, cristaux: RARETES[perso.rarete].doublon };
  });
}
/** Tirage de départ en attente (aperçu), ou null. */
export const departEnCours = () => (db.joueur().depart ? apercu(db.joueur().depart) : null);
/** Tire (ou retire) l'invocation de départ. Renvoie son aperçu, ou null si elle a déjà été gardée. */
export function tirerDepart(rng = Math.random) {
  return db.transaction(() => {
    if (!db.joueur().offerte) return null;
    const ids = tirageDepart(rng);
    db.majJoueur(MOI, { depart: ids });
    return apercu(ids);
  });
}
/** Garde le tirage de départ : les personnages rejoignent la collection. Renvoie les résultats d'invoquer, ou null. */
export function garderDepart() {
  return db.transaction(() => {
    const j = db.joueur();
    if (!j.offerte || !j.depart) return null;
    const res = invoquerCompte(10, Math.random, { imposes: j.depart.map((id) => ({ rarete: personnage(id).rarete, perso: personnage(id) })) });
    db.majJoueur(MOI, { offerte: 0, depart: null });
    return res;
  });
}

// ── Bannière débutant : 20 invocations à moitié prix, un SSR vedette au choix (un bon héros par rôle) garanti au plus tard à la 20e
export const BANNIERE = { n: 20, prix: ECO.prixInvocation / 2 };
/** Les choix de la bannière : { perso, role, texte, quand (facultatif) }. Un ancien choix hors de la liste reste valable tant qu'on n'en change pas. */
export const VEDETTES = [
  ['kaira', 'DPS monocible', 'Un énorme coup sur un seul ennemi, toujours critique s’il a encore beaucoup de PV.'],
  ['severine', 'DPS de zone', 'Frappe tous les ennemis et leur fait subir plus de dégâts.'],
  ['rielle', 'DPS voleur', 'Vole les bonus des ennemis et devient plus forte à chaque vol.'],
  ['roderic', 'Debuffer', 'Affaiblit tous les ennemis, retire leurs bonus et contre-attaque.'],
  ['naia', 'Healer', 'Soigne toute l’équipe et l’empêche de tomber pendant 2 tours.'],
  ['vaelor', 'Tank', 'Attire les coups, en renvoie plus de la moitié et survit à un coup fatal.', 'Fort dès le début'],
  ['orphea', 'Support', 'Donne de l’ATK, de l’énergie et des soins à toute l’équipe.', 'Très forte plus tard'],
  ['celestia', 'Contrôleur', 'Retarde tous les ennemis et bloque leurs capacités.', 'Très forte plus tard'],
].map(([id, role, texte, quand]) => ({ perso: personnage(id), role, texte, quand }));
/** Invocations qui restent sur la bannière (0 : finie). */
export const banniereReste = () => BANNIERE.n - db.joueur().banniere;
/** Choisit le SSR vedette ; possible tant qu'on ne l'a pas obtenu. */
export function choisirVedette(id) {
  return db.transaction(() => {
    if (!VEDETTES.some((v) => v.perso.id === id) || db.joueur().vedette_eue || !banniereReste()) return false;
    db.majJoueur(MOI, { vedette: id });
    return true;
  });
}
/** n invocations de la bannière. Tant que le vedette n'est pas sorti, tout SSR est lui, et la 20e en est un. Renvoie null si c'est impossible. */
export function acheterBanniere(n, rng = Math.random) {
  return db.transaction(() => avecPity('debutant', () => {
    const j = db.joueur();
    if (!ouvert() || j.offerte || !j.vedette || !Number.isInteger(n) || n < 1 || n > banniereReste() || !payer(MOI, n * BANNIERE.prix)) return null;
    let eue = j.vedette_eue;
    const imposes = tirerListe(n, rng, (i, rarete) => {
      if (eue || (rarete !== 'SSR' && j.banniere + i + 1 < BANNIERE.n)) return null;
      eue = 1;
      return { rarete: 'SSR', perso: personnage(j.vedette) };
    });
    const res = invoquerCompte(n, rng, { imposes });
    db.majJoueur(MOI, { banniere: j.banniere + n, vedette_eue: eue });
    return res;
  }));
}

// ── Pity propre à chaque bannière : l'invocation permanente garde pity_counter et pity_sr ; les autres ont leur paire [SSR, SR].
// Le temps d'un achat, on met les compteurs de la bannière à la place de ceux de l'invocation permanente, puis on remet ceux-ci.
export const PITIES = { debutant: 'pity_debutant', vedette: 'pity_vedette', eclipse: 'pity_eclipse' };
function avecPity(banniere, achat) {
  const cle = PITIES[banniere], j = db.joueur(), perm = { pity_counter: j.pity_counter, pity_sr: j.pity_sr };
  db.majJoueur(MOI, { pity_counter: j[cle][0], pity_sr: j[cle][1] });
  const res = achat(), k = db.joueur();
  db.majJoueur(MOI, { [cle]: [k.pity_counter, k.pity_sr], ...perm });
  return res;
}

// ── Bannière Éclipse : chaque SR et SSR tiré est de Lumière ou d'Ombre (les R restent normaux) ; deux fois le prix normal
export const ECLIPSE = { prix: 2 };
const lumiereOmbre = (r) => PERSONNAGES.filter((p) => p.rarete === r && (p.element === 'lumiere' || p.element === 'ombre'));
/** n invocations (1 ou 10) sur la bannière Éclipse, avec la même pity. Renvoie null si c'est impossible. */
export function acheterEclipse(n, rng = Math.random) {
  return db.transaction(() => avecPity('eclipse', () => {
    if (!ouvert() || db.joueur().offerte || (n !== 1 && n !== 10) || !payer(MOI, (n === 10 ? ECO.prixX10 : ECO.prixInvocation) * ECLIPSE.prix)) return null;
    const imposes = tirerListe(n, rng, (i, rarete) => {
      if (rarete === 'R') return null;
      const l = lumiereOmbre(rarete);
      return { rarete, perso: l[Math.floor(rng() * l.length)] };
    });
    return invoquerCompte(n, rng, { imposes });
  }));
}

// ── Bannière vedette : un SSR de n'importe quel élément, qui change toutes les 2 semaines (même vedette pour tout le monde)
// Chaque SSR tiré a 50 % de chances d'être la vedette ; sinon c'est un SSR au hasard, et le SSR suivant est forcément la vedette.
export const ROTATION = { debut: Date.UTC(2026, 11, 21), duree: 14 * 864e5 }; // lundi 21 décembre 2026
const TOUS_SSR = PERSONNAGES.filter((p) => p.rarete === 'SSR');
/** Rotation en cours : le SSR vedette et l'heure de fin. */
export function rotation(t = Date.now()) {
  const k = Math.max(0, Math.floor((t - ROTATION.debut) / ROTATION.duree));
  return { perso: TOUS_SSR[k % TOUS_SSR.length], fin: ROTATION.debut + (k + 1) * ROTATION.duree };
}
/** n invocations (1 ou 10) sur la bannière vedette, au prix normal et avec la même pity. Renvoie null si c'est impossible. */
export function acheterVedette(n, rng = Math.random) {
  return db.transaction(() => avecPity('vedette', () => {
    const j = db.joueur(), v = rotation().perso;
    if (!ouvert() || j.offerte || (n !== 1 && n !== 10) || !payer(MOI, n === 10 ? ECO.prixX10 : ECO.prixInvocation)) return null;
    let perdu = j.vedette_perdu;
    const imposes = tirerListe(n, rng, (i, rarete) => {
      if (rarete !== 'SSR') return null;
      if (perdu || rng() < 0.5) { perdu = 0; return { rarete, perso: v }; }
      let p;
      do p = tirerPerso(rng, 'SSR'); while (p.id === v.id);
      perdu = 1;
      return { rarete, perso: p };
    });
    const res = invoquerCompte(n, rng, { imposes });
    db.majJoueur(MOI, { vedette_perdu: perdu });
    return res;
  }));
}

// ── Débuts : objectifs payés une seule fois, et calendrier de 7 jours
const niveauHaut = () => Math.max(0, ...db.persos(MOI).map((p) => p.level));
const gagne = (k) => Number(palierGagne(k));
/** etat() → avancement ; cible : valeur à atteindre. Tout se lit dans la sauvegarde, une ancienne partie est donc payée aussi. */
export const PARCOURS = [
  { id: 'niveau10', nom: 'Monter un héros au niveau 10', cible: 10, cristaux: 500, or: 1000, ou: 'collection', etat: niveauHaut },
  { id: 'armes4', nom: 'Équiper 4 armes', cible: 4, cristaux: 200, or: 500, ou: 'armes', etat: () => db.armes().filter((a) => a.perso).length },
  { id: 'armeniv10', nom: 'Monter une arme au niveau 5', cible: 5, cristaux: 300, or: 500, ou: 'armes', etat: () => Math.max(0, ...db.armes().map((a) => a.niveau)) },
  { id: 'normal3', nom: 'Gagner l’entraînement Normal 3', cible: 1, cristaux: 600, or: 1500, ou: 'entrainement', etat: () => gagne('n3') },
  { id: 'boss5', nom: 'Battre les 5 boss en Normal', cible: 5, cristaux: 800, or: 2000, ou: 'zone', etat: () => Object.keys(ZONE).filter((id) => etoilesZone(id, 0) > 0).length },
  { id: 'difficile', nom: 'Gagner l’entraînement Difficile 1', cible: 1, cristaux: 1000, or: 2000, ou: 'entrainement', etat: () => gagne('d1') },
];
/** Une case par jour de jeu : un jour manqué ne fait rien perdre. La dernière donne aussi une arme SSR au choix (choixArme). */
export const CALENDRIER = [{ cristaux: 200 }, { or: 2000 }, { cristaux: 300 }, { or: 3000 }, { cristaux: 300 }, { or: 5000 }, { cristaux: 1000 }];

/** Objectifs avec leur avancement : { ...objectif, n, fait, pris }. */
export function parcours() {
  const pris = db.joueur().parcours;
  return PARCOURS.map((o) => { const n = Math.min(o.cible, o.etat()); return { ...o, n, fait: n >= o.cible, pris: pris.includes(o.id) }; });
}
export const casePrete = () => { const j = db.joueur(); return j.calendrier < CALENDRIER.length && j.calendrier_jour !== jourDe(); };
/** Vrai si l'arme SSR du 7e jour reste à choisir. */
export const choixArme = () => { const j = db.joueur(); return j.calendrier >= CALENDRIER.length && !j.arme_choisie; };
/** Récompenses de début à prendre tout de suite. */
export const aPrendre = () => Number(!!quete()?.pret) + parcours().filter((o) => o.fait && !o.pris).length + Number(casePrete()) + Number(choixArme());
export const debutsFinis = () => tutoFini() && db.joueur().calendrier >= CALENDRIER.length && !choixArme() && parcours().every((o) => o.pris);

const verser = ({ cristaux = 0, or = 0 }, champs) => { const j = db.joueur(); db.majJoueur(MOI, { ...champs, crystals: j.crystals + cristaux, gold: j.gold + or }); return { cristaux, or }; };
/** Verse un objectif atteint. Renvoie { cristaux, or }, ou null s'il n'est pas atteint ou déjà payé. */
export function prendreObjectif(id) {
  return db.transaction(() => { const o = parcours().find((x) => x.id === id); return ouvert() && o?.fait && !o.pris ? verser(o, { parcours: [...db.joueur().parcours, id] }) : null; });
}
export function prendreCase() {
  return db.transaction(() => { if (!ouvert() || !casePrete()) return null; const n = db.joueur().calendrier; return verser(CALENDRIER[n], { calendrier: n + 1, calendrier_jour: jourDe() }); });
}

// ── Entraînement
/**
 * Paliers d'entraînement, du plus facile au plus dur : chacun s'ouvre quand le précédent est gagné.
 * groupe : la première victoire du jour se compte par groupe ; premiere : Cristaux de la toute première victoire du palier (une seule fois).
 * armes : chances de l'arme du jour (SSR, SR, sinon R) ; victoire : Or et chance d'arme aux victoires suivantes.
 * Ennemis : raretes (ou 'ultime' : un SSR Lumière ou Ombre par rôle), niveau, éveil (stars), arme { rarete, niveau, stars }, force (stats x force, annoncée au joueur).
 * Réglage : au niveau des ennemis, 4 SSR bien choisis gagnent en automatique presque toujours jusqu'à Normal 3, puis de 80 % (Difficile 1) à 27 % (Ultime).
 */
const P = (nom, groupe, raretes, level, stars, arme, premiere, cristaux, orJour, armes, victoire, ennemis, plus = {}) => ({ nom, groupe, raretes, level, stars, arme, premiere, cristaux, or: orJour, armes, victoire, ennemis: `${ennemis}, +${Math.round((plus.force - 1) * 100)} % de stats`, pity: ['difficile', 'enfer', 'ultime'].includes(groupe), ...plus });
const A = (rarete, niveau, stars = 1) => ({ rarete, niveau, stars });
/** Modules attendus à ce palier (voir modulesAttendus) : les ennemis les portent. */
const M = (rarete, niveau) => ({ mods: { rarete, niveau } });
export const NIVEAUX = {
  f1: P('Facile 1', 'facile', ['R', 'R', 'R', 'R'], 1, 1, null, 50, 60, 600, { SSR: 0, SR: 0.1 }, { or: 150, arme: 0.1 }, '4 R de niveau 1', { force: 1.05 }),
  f2: P('Facile 2', 'facile', ['R', 'R', 'R', 'R'], 5, 1, null, 75, 75, 700, { SSR: 0, SR: 0.15 }, { or: 180, arme: 0.1 }, '4 R de niveau 5', { force: 1.1 }),
  f3: P('Facile 3', 'facile', ['R', 'R', 'R', 'SR'], 8, 1, null, 100, 90, 800, { SSR: 0, SR: 0.2 }, { or: 210, arme: 0.1 }, '3 R et 1 SR de niveau 8', { force: 1.1 }),
  n1: P('Normal 1', 'normal', ['R', 'R', 'SR', 'SR'], 11, 2, null, 150, 120, 1200, { SSR: 0.03, SR: 0.37 }, { or: 300, arme: 0.15 }, '2 R et 2 SR de niveau 11, éveil +1', { force: 1.1 }),
  n2: P('Normal 2', 'normal', ['R', 'SR', 'SR', 'SR'], 14, 2, null, 200, 135, 1400, { SSR: 0.04, SR: 0.4 }, { or: 360, arme: 0.15 }, '1 R et 3 SR de niveau 14, éveil +1', { force: 1.3 }),
  n3: P('Normal 3', 'normal', ['SR', 'SR', 'SR', 'SSR'], 17, 3, null, 250, 150, 1600, { SSR: 0.05, SR: 0.45 }, { or: 420, arme: 0.15 }, '3 SR et 1 SSR de niveau 17, éveil +2, modules R +5', { force: 1.3, ...M('R', 5) }),
  d1: P('Difficile 1', 'difficile', ['SR', 'SR', 'SSR', 'SSR'], 19, 3, A('R', 5), 300, 180, 2000, { SSR: 0.12, SR: 0.58 }, { or: 600, arme: 0.2 }, '2 SR et 2 SSR de niveau 19, éveil +2, armes R, modules R +10', { force: 1.25, ...M('R', 10) }),
  d2: P('Difficile 2', 'difficile', ['SR', 'SR', 'SSR', 'SSR'], 21, 4, A('SR', 5), 350, 195, 2200, { SSR: 0.13, SR: 0.6 }, { or: 660, arme: 0.2 }, '2 SR et 2 SSR de niveau 21, éveil +3, armes SR, modules SR +5', { force: 1.25, ...M('SR', 5) }),
  d3: P('Difficile 3', 'difficile', ['SR', 'SSR', 'SSR', 'SSR'], 23, 4, A('SR', 10), 400, 210, 2400, { SSR: 0.14, SR: 0.62 }, { or: 720, arme: 0.2 }, '1 SR et 3 SSR de niveau 23, éveil +3, armes SR, modules SR +10', { force: 1.15, ...M('SR', 10) }),
  e1: P('Enfer 1', 'enfer', ['SR', 'SSR', 'SSR', 'SSR'], 27, 5, A('SR', 15), 500, 240, 3000, { SSR: 0.15, SR: 0.75 }, { or: 900, arme: 0.25 }, '1 SR et 3 SSR de niveau 27, éveil +4, armes SR, modules SR +15', { force: 1.2, ...M('SR', 15) }),
  e2: P('Enfer 2', 'enfer', ['SSR', 'SSR', 'SSR', 'SSR'], 30, 5, A('SR', 20), 600, 300, 3600, { SSR: 0.18, SR: 0.72 }, { or: 1050, arme: 0.25 }, '4 SSR de niveau 30, éveil +4, armes SR, modules SR +15', { force: 1.1, ...M('SR', 15) }),
  e3: P('Enfer 3', 'enfer', ['SSR', 'SSR', 'SSR', 'SSR'], 32, 5, A('SSR', 25), 700, 450, 4400, { SSR: 0.22, SR: 0.7 }, { or: 1200, arme: 0.3 }, '4 SSR de niveau 32, éveil +4, armes SSR, modules SSR +10', { force: 1.15, ...M('SSR', 10) }),
  e4: P('Enfer 4', 'enfer', ['SSR', 'SSR', 'SSR', 'SSR'], 35, 6, A('SSR', 30), 800, 600, 5200, { SSR: 0.26, SR: 0.68 }, { or: 1350, arme: 0.3 }, '4 SSR de niveau 35, éveil +5, armes SSR, modules SSR +15', { force: 1.15, ...M('SSR', 15) }),
  u: P('Ultime', 'ultime', 'ultime', 35, 6, A('SSR', 35, 6), 1500, 800, 6000, { SSR: 0.35, SR: 0.65 }, { or: 1500, arme: 0.35 }, '4 SSR Lumière et Ombre (contrôle, soin, DPS, soutien) au maximum, armes SSR éveil +5, modules SSR +15', { force: 1.16, ...M('SSR', 15) }),
};
export const PALIERS = Object.keys(NIVEAUX);
export const GROUPES = { facile: 'Facile', normal: 'Normal', difficile: 'Difficile', enfer: 'Enfer', ultime: 'Ultime' };
/** Rang d'un palier (0 à 13), et l'avancée du joueur : rang du plus haut palier déjà gagné (-1 : aucun). */
const rang = (k) => PALIERS.indexOf(k);
export const palierOuvert = (k) => rang(k) >= 0 && rang(k) <= db.joueur().palier_max + 1;
export const palierGagne = (k) => rang(k) >= 0 && rang(k) <= db.joueur().palier_max;
/** Vrai si la première victoire du jour du groupe de ce palier n'est pas encore prise. */
export const gainPret = (k) => db.joueur()[`gain_${NIVEAUX[k].groupe}`] !== jourDe();
/** Groupes ouverts dont la première victoire du jour reste à prendre. */
export const groupesPrets = () => Object.keys(GROUPES).filter((g) => PALIERS.some((k) => NIVEAUX[k].groupe === g && palierOuvert(k)) && db.joueur()[`gain_${g}`] !== jourDe());

const auHasard = (l, rng) => l[Math.floor(rng() * l.length)];
/** Équipe ennemie d'un palier. Ultime : un SSR Lumière ou Ombre par rôle (contrôle, soin, DPS, soutien). */
function equipeAdverse({ raretes, level, stars = 1, arme: a = null, force = 1, mods = null }, rng) {
  const choix = [];
  if (raretes === 'ultime') for (const role of ['controller', 'healer', 'dps', 'support']) choix.push(auHasard(PERSONNAGES.filter((p) => p.rarete === 'SSR' && (p.element === 'lumiere' || p.element === 'ombre') && p.role === role), rng));
  else for (const r of raretes) choix.push(auHasard(PERSONNAGES.filter((p) => p.rarete === r && !choix.includes(p)), rng));
  return choix.sort(parClasse).map((p) => {
    const l = a ? ARMES.filter((x) => x.rarete === a.rarete && x.roles.includes(p.role)) : [], armes = l.length ? l : ARMES.filter((x) => a && x.rarete === a.rarete);
    return { id: p.id, level, stars, ...(force !== 1 && { force }), ...(mods && { modules: modulesAttendus(mods, roleModules(p)) }), ...(a && armes.length && { arme: { id: auHasard(armes, rng).id, niveau: a.niveau, stars: a.stars } }) };
  });
}

// ── Énergie : chaque victoire récompensée en consomme, à l'entraînement comme dans la Zone Exclusive. Elle revient avec le temps, ou contre des Cristaux.
export const COUT_ENERGIE = 10;
export const DELAI_ENERGIE = 3 * 60 * 1000;
/** Prix d'une recharge : 1 Cristal pour 2 points. */
export const prixEnergie = (points) => Math.ceil(points / 2);
/** { n, attente } : énergie disponible et temps (ms) avant le point suivant (0 si c'est plein). */
export function energie(t = Date.now()) {
  const j = db.joueur(), passe = Math.max(0, t - j.energie_t), n = Math.min(db.ENERGIE_MAX, j.energie + Math.floor(passe / DELAI_ENERGIE));
  return { n, attente: n >= db.ENERGIE_MAX ? 0 : DELAI_ENERGIE - (passe % DELAI_ENERGIE) };
}
function changerEnergie(points, t = Date.now()) {
  const { n, attente } = energie(t);
  // Plein : le temps commence maintenant ; sinon, on garde l'avance prise sur le point suivant
  db.majJoueur(MOI, { energie: n + points, energie_t: attente ? t - (DELAI_ENERGIE - attente) : t });
  if (points < 0) noter({ energie: -points });
}
/** Achète de l'énergie avec des Cristaux, sans dépasser le maximum. → true si c'est fait. */
export function acheterEnergie(points) {
  return db.transaction(() => {
    const j = db.joueur();
    if (!Number.isSafeInteger(points) || points < 1 || energie().n + points > db.ENERGIE_MAX || j.crystals < prixEnergie(points)) return false;
    changerEnergie(points);
    db.majJoueur(MOI, { crystals: j.crystals - prixEnergie(points) });
    return true;
  });
}

// ── Armes
/** Ajoute une arme : nouvelle, +1 éveil si on l'a déjà, ou de l'Or à l'éveil maximum. → { id, arme, nouveau, stars, or } */
function recevoirArme(nom) {
  const a = db.armes().find((x) => x.arme === nom);
  if (!a) return { id: db.ajouterArme(nom).id, arme: nom, nouveau: true, stars: 1, or: 0 };
  if (a.stars < ARME_EVEIL_MAX) { db.majArme(a.id, { stars: a.stars + 1 }); return { id: a.id, arme: nom, nouveau: false, stars: a.stars + 1, or: 0 }; }
  const or = DOUBLON_ARME[arme(nom).rarete];
  db.majJoueur(MOI, { gold: db.joueur().gold + or });
  return { id: a.id, arme: nom, nouveau: false, stars: a.stars, or };
}
/** Arme gagnée en combat. Sans SSR pendant PITY_ARME - 1 armes en Difficile ou en Extrême, la suivante en est une. */
function gagnerArme({ armes, pity }, rng) {
  const j = db.joueur(), r = rng(), rarete = (pity && j.sans_arme_ssr >= db.PITY_ARME - 1) || r < armes.SSR ? 'SSR' : r < armes.SSR + armes.SR ? 'SR' : 'R', l = ARMES.filter((a) => a.rarete === rarete);
  if (rarete === 'SSR') db.majJoueur(MOI, { sans_arme_ssr: 0 }); else if (pity) db.majJoueur(MOI, { sans_arme_ssr: j.sans_arme_ssr + 1 });
  return recevoirArme(l[Math.floor(rng() * l.length)].id);
}
/** Arme SSR du 7e jour. Renvoie l'arme reçue, ou null. */
export function choisirArme(id) {
  return db.transaction(() => {
    if (!choixArme() || ARMES.find((a) => a.id === id)?.rarete !== 'SSR') return null;
    db.majJoueur(MOI, { arme_choisie: 1 });
    return recevoirArme(id);
  });
}
/** Donne l'arme au personnage (elle quitte celui qui la portait, et il rend la sienne) ; persoId null : la retire. */
export function equiperArme(id, persoId) {
  return db.transaction(() => {
    if (!db.armeParId(id) || (persoId !== null && !db.persoParId(persoId))) return false;
    if (persoId !== null) for (const a of db.armes()) if (a.perso === persoId) db.majArme(a.id, { perso: null });
    db.majArme(id, { perso: persoId });
    return true;
  });
}
/** Niveau atteignable avec cet Or : +n niveaux, ou 'max', dans la limite de l'éveil. → { niveau, cout } */
export function calculerArme(a, gold, n) {
  const plafond = plafondArme(a.stars);
  let niveau = a.niveau, cout = 0;
  while (niveau < (n === 'max' ? plafond : Math.min(plafond, a.niveau + n)) && cout + coutArme(a.arme, niveau) <= gold) cout += coutArme(a.arme, niveau++);
  return { niveau, cout };
}
export function ameliorerArme(id, n) {
  return db.transaction(() => {
    const a = db.armeParId(id), j = db.joueur(), c = a && calculerArme(a, j.gold, n);
    if (!a || c.niveau === a.niveau) return null;
    db.majJoueur(MOI, { gold: j.gold - c.cout });
    db.majArme(id, { niveau: c.niveau });
    noter({ ameliorations: c.niveau - a.niveau });
    return c;
  });
}
/**
 * Récompense d'une victoire : la première du jour (Cristaux, Or et une arme), puis de l'Or et une chance d'arme. Chacune consomme COUT_ENERGIE.
 * → { premiere, cristaux, or, arme (recevoirArme, ou null) }, ou null s'il n'y a plus assez d'énergie (la récompense du jour reste à prendre).
 */
function recompenser(niveau, rng) {
  const N = NIVEAUX[niveau];
  // Toute première victoire du palier : il ouvre le suivant et paie sa prime, même sans énergie
  const palier = rang(niveau) > db.joueur().palier_max ? N.premiere : 0;
  if (palier) db.majJoueur(MOI, { palier_max: rang(niveau), crystals: db.joueur().crystals + palier });
  const premiere = gainPret(niveau);
  if (energie().n < COUT_ENERGIE) return palier ? { vide: true, palier, premiere: false, cristaux: 0, or: 0, arme: null } : null;
  const cristaux = premiere ? N.cristaux : 0, or = premiere ? N.or : N.victoire.or;
  changerEnergie(-COUT_ENERGIE);
  const j = db.joueur(), chance = premiere || j.sans_arme >= db.PITY_ARME - 1 || rng() < N.victoire.arme;
  db.majJoueur(MOI, { crystals: j.crystals + cristaux, gold: j.gold + or, sans_arme: chance ? 0 : j.sans_arme + 1, ...(premiere && { [`gain_${N.groupe}`]: jourDe() }) });
  return { premiere, palier, cristaux, or, eclats: gagnerEclats(niveau, rng), arme: chance ? gagnerArme(N, rng) : null };
}

// ── Zone Exclusive : des boss à battre en 5 difficultés, 3 étoiles par difficulté ; même énergie que l'entraînement
/**
 * Difficultés : ennemis au niveau level et à l'éveil stars ; premiere : Cristaux de la toute première victoire ; etoile : Cristaux par étoile
 * obtenue pour la première fois ; or et arme : gain de chaque victoire récompensée (chance d'arme, raretés comme les paliers).
 * garanti : rareté du module offert en plus à la toute première victoire, même sans énergie.
 */
export const DIFFICULTES = [
  { nom: 'Normal', level: 10, stars: 1, premiere: 150, etoile: 50, or: 1000, arme: 0.3, armes: { SSR: 0, SR: 0.25 }, pity: false, modules: { SSR: 0, SR: 0.2 } },
  { nom: 'Difficile', level: 20, stars: 3, mods: { rarete: 'R', niveau: 10 }, premiere: 300, etoile: 80, or: 2000, arme: 0.4, armes: { SSR: 0.06, SR: 0.5 }, pity: false, modules: { SSR: 0.05, SR: 0.5 } },
  { nom: 'Cauchemar', level: 30, stars: 5, mods: { rarete: 'SR', niveau: 15 }, premiere: 500, etoile: 120, or: 3500, arme: 0.5, armes: { SSR: 0.15, SR: 0.65 }, pity: true, modules: { SSR: 0.2, SR: 0.65 } },
  { nom: 'Pandémonium', level: 35, stars: 6, mods: { rarete: 'SSR', niveau: 15 }, premiere: 800, etoile: 200, or: 5000, arme: 0.6, armes: { SSR: 0.3, SR: 0.6 }, pity: true, modules: { SSR: 0.35, SR: 0.65 } },
  { nom: 'Abîme', level: 35, stars: 6, mods: { rarete: 'SSR', niveau: 15 }, premiere: 1200, garanti: 'SSR', etoile: 300, or: 7000, arme: 0.7, armes: { SSR: 0.4, SR: 0.6 }, pity: true, modules: { SSR: 0.5, SR: 0.5 } },
];
/**
 * Boss : équipe ennemie, force par difficulté (réglée par simulation, en automatique, au niveau du boss :
 * 4 SSR au hasard gagnent environ 2 fois sur 3 en Difficile, 1 fois sur 2 en Cauchemar et en Pandémonium, presque jamais en Abîme, où 4 SSR bien choisis gagnent 2 fois sur 3), tours pour la 2e étoile, et défi de la 3e étoile (res : résultat du combat).
 */
export const ZONE = {
  golgoth: { equipe: ['golgoth'], force: [0.52, 1.27, 1.71, 1.86, 2.61], tours: [12, 20, 26, 28, 31], defi: 'Briser 2 carapaces', reussi: (res) => res.unites.find((u) => u.id === 'golgoth').c.brises >= 2 },
  nyxara: { equipe: ['familier', 'nyxara', 'familier'], force: [1.5, 1.82, 2.35, 2.68, 3.45], tours: [19, 23, 27, 30, 31], defi: 'Aucun héros K.O.', reussi: (res) => res.unites.every((u) => u.camp !== 'A' || u.pv > 0) },
  thalassa: { equipe: ['thalassa'], force: [1.08, 1.29, 1.66, 2, 2.61], tours: [18, 22, 27, 28, 31], defi: 'Briser 6 Vagues', reussi: (res) => res.unites.find((u) => u.id === 'thalassa').c.brisees >= 6 },
  sylvaran: { equipe: ['sylvaran'], force: [1.15, 1.33, 1.79, 1.79, 2.42], tours: [20, 25, 29, 30, 34], defi: 'Le faire brûler 2 fois', reussi: (res) => res.unites.find((u) => u.id === 'sylvaran').c.cendres >= 2 },
  aurea: { equipe: ['aurea'], force: [1.1, 1.17, 1.53, 1.76, 2.24], tours: [10, 13, 19, 21, 25], defi: 'Briser 2 Sceaux', reussi: (res) => res.unites.find((u) => u.id === 'aurea').c.sceaux >= 2 },
};
export const combatZone = db.combatZone;
export const cleZone = (id, k) => `${id}:${k}`;
/** Étoiles déjà gagnées : 1 victoire, 2 vite, 4 défi (additionnées). */
export const etoilesZone = (id, k) => db.joueur().zone[cleZone(id, k)] ?? 0;
export const nbEtoiles = (bits) => (bits & 1) + ((bits >> 1) & 1) + ((bits >> 2) & 1);
export const zoneOuverte = (id, k) => k === 0 || etoilesZone(id, k - 1) > 0;
/** Nom du combat, pour l'arène et l'accueil. */
export const nomCombat = (niveau) => { const z = combatZone(niveau); return z ? `${boss(z.id).nom.split(',')[0]}, ${DIFFICULTES[z.k].nom}` : `Entraînement ${NIVEAUX[niveau].nom}`; };
const equipeBoss = (id, k) => ZONE[id].equipe.map((x) => ({ id: x, level: DIFFICULTES[k].level, stars: DIFFICULTES[k].stars, force: ZONE[id].force[k], ...(DIFFICULTES[k].mods && { modules: modulesAttendus(DIFFICULTES[k].mods, 'boss') }) }));
export { texteAttendus };
/** Étoiles d'un combat terminé : 1 gagné, 2 en ZONE.tours tours au plus, 4 défi réussi. */
export function etoilesDe(id, k, res) {
  if (res.gagnant !== 'A') return 0;
  return 1 | (res.tours <= ZONE[id].tours[k] ? 2 : 0) | (ZONE[id].reussi(res) ? 4 : 0);
}
/** Gain d'une victoire, s'il reste assez d'énergie : Or, chance d'arme et un module du set du boss. Consomme COUT_ENERGIE. → { or, arme, module } ou null. */
function gainZone(id, k, rng) {
  if (energie().n < COUT_ENERGIE) return null;
  changerEnergie(-COUT_ENERGIE);
  const j = db.joueur(), N = DIFFICULTES[k], chance = j.sans_arme >= db.PITY_ARME - 1 || rng() < N.arme;
  db.majJoueur(MOI, { gold: j.gold + N.or, sans_arme: chance ? 0 : j.sans_arme + 1 });
  return { or: N.or, arme: chance ? gagnerArme(N, rng) : null, module: gagnerModule(id, k, rng) };
}

// ── Modules
const ORDRE_MODULE = ['R', 'SR', 'SSR'];
/**
 * Module gagné dans la Zone : un des deux sets du boss au hasard, rareté selon la difficulté. Recyclé d'office s'il est sous le seuil de recyclage automatique
 * ou si l'inventaire est plein. → { module, recycle } (recycle : Or reçu, 0 s'il est gardé).
 */
function gagnerModule(id, k, rng, garanti = null) {
  const t = DIFFICULTES[k].modules, x = garanti ? 0 : rng(), rarete = garanti ?? (x < t.SSR ? 'SSR' : x < t.SSR + t.SR ? 'SR' : 'R');
  const sets = setsDuBoss(id), m = tirerModule(sets[Math.floor(rng() * sets.length)], rarete, rng), j = db.joueur();
  if ((j.recyclage && ORDRE_MODULE.indexOf(rarete) <= ORDRE_MODULE.indexOf(j.recyclage)) || db.modules().length >= db.MODULES_MAX) {
    const or = valeurRecyclage(m); db.majJoueur(MOI, { gold: Math.min(1e12, j.gold + or) });
    return { module: m, recycle: or };
  }
  return { module: db.ajouterModule(m), recycle: 0 };
}
/** Un niveau de plus contre de l'Or. → { stat } (stat secondaire renforcée, ou null), ou null si impossible. */
export function ameliorerModule(id, rng = Math.random) {
  return db.transaction(() => {
    const m = db.moduleParId(id), j = db.joueur();
    if (!m || m.niveau >= NIVEAU_MODULE_MAX || j.gold < coutModule(m)) return null;
    db.majJoueur(MOI, { gold: j.gold - coutModule(m) });
    const stat = monterModule(m, rng);
    db.majModule(id, { niveau: m.niveau, secondaires: m.secondaires });
    noter({ ameliorations: 1 });
    return { stat };
  });
}
/** Recycle des modules (ceux portés aussi). → Or reçu. */
export function recyclerModules(ids) {
  return db.transaction(() => {
    let or = 0;
    for (const id of ids) { const m = db.moduleParId(id); if (!m) continue; or += valeurRecyclage(m); db.retirerModule(id); }
    db.majJoueur(MOI, { gold: Math.min(1e12, db.joueur().gold + or) });
    return or;
  });
}
/** Met un module sur un héros (rowId) ; celui qu'il portait à cet emplacement est rangé. rowId null : le module est rangé. */
export function equiperModule(id, rowId) {
  return db.transaction(() => {
    const m = db.moduleParId(id);
    if (!m || (rowId !== null && !db.persoParId(rowId))) return false;
    if (rowId !== null) for (const x of db.modules()) if (x.perso === rowId && x.place === m.place && x.id !== id) db.majModule(x.id, { perso: null });
    db.majModule(id, { perso: rowId });
    return true;
  });
}
/** Équipement automatique d'un héros : les meilleurs modules libres (ou déjà sur lui) pour son rôle. → nombre de modules portés. */
export function equiperAuto(rowId) {
  return db.transaction(() => {
    const r = db.persoParId(rowId);
    if (!r) return 0;
    const choix = choisirModules(db.modules().filter((m) => m.perso === null || m.perso === rowId), roleModules(personnage(r.character_id)));
    for (const m of db.modules()) if (m.perso === rowId && !choix.includes(m.id)) db.majModule(m.id, { perso: null });
    for (const id of choix) if (id !== null) db.majModule(id, { perso: rowId });
    return choix.filter((x) => x !== null).length;
  });
}
/** Recyclage automatique : null (aucun), 'R' ou 'SR' (cette rareté et en dessous). */
export function reglerRecyclage(v) { db.transaction(() => db.majJoueur(MOI, { recyclage: ['R', 'SR'].includes(v) ? v : null })); }
/**
 * Récompense d'un combat de la Zone : étoiles (Cristaux pour chaque nouvelle, plus la prime de la toute première victoire), puis Or et chance d'arme.
 * → { etoiles, nouvelles, premiere, cristaux, or, arme, module, garanti, vide } (garanti : module offert à la première victoire ; vide : pas assez d'énergie), ou null si le combat est perdu.
 */
function recompenserZone(niveau, res, rng) {
  const { id, k } = combatZone(niveau), avant = etoilesZone(id, k), bits = etoilesDe(id, k, res);
  if (!bits) return null;
  const nouvelles = bits & ~avant, premiere = !avant ? DIFFICULTES[k].premiere : 0, cristaux = premiere + nbEtoiles(nouvelles) * DIFFICULTES[k].etoile;
  const j = db.joueur();
  db.majJoueur(MOI, { zone: { ...j.zone, [cleZone(id, k)]: avant | bits }, crystals: j.crystals + cristaux });
  const garanti = premiere && DIFFICULTES[k].garanti ? gagnerModule(id, k, rng, DIFFICULTES[k].garanti) : null, g = gainZone(id, k, rng);
  return { garanti, etoiles: bits, nouvelles, premiere, cristaux, or: g?.or ?? 0, arme: g?.arme ?? null, module: g?.module ?? null, vide: !g };
}
/** Nouveau combat contre un boss. Renvoie false si c'est impossible (équipe vide, difficulté fermée, combat déjà en cours). */
export function commencerZone(id, k, rng = Math.random) {
  return db.transaction(() => {
    const moi = pourCombat(MOI);
    if (!moi.length || !ZONE[id] || !DIFFICULTES[k] || !zoneOuverte(id, k) || db.partie()) return false;
    db.majPartie(MOI, { equipes: [moi, equipeBoss(id, k)], seed: Math.floor(rng() * 2 ** 31), niveau: `z:${id}:${k}`, equilibrage: EQUILIBRAGE, choix: [] });
    return true;
  });
}
/** Balayage : une difficulté déjà faite avec 3 étoiles se refait sans combat. → { or, arme, module } ou null. */
export function balayer(id, k, rng = Math.random) {
  return db.transaction(() => (ZONE[id] && DIFFICULTES[k] && etoilesZone(id, k) === 7 && !db.partie() ? victoire(gainZone(id, k, rng), pourCombat(MOI), id) : null));
}

/** Victoire sans combat affiché (série, balayage), comptée dans les missions. gain : null si elle n'a pas eu lieu. */
function victoire(gain, equipe, idBoss = null) { if (gain) noter({ combats: 1, boss: idBoss, heros: equipe.map((x) => x.id) }); return gain; }

// ── Combats en série
export const SERIE = 5;
/** Combats que la série peut jouer : jamais plus que de victoires récompensées. 0 tant qu'on n'a pas gagné cet entraînement une fois. */
export const serieMax = (niveau) => (palierGagne(niveau) ? Math.min(SERIE, Math.floor(energie().n / COUT_ENERGIE)) : 0);
/** Joue la série en automatique, sans l'afficher. Renvoie un { gagne, tours, gain } par combat, ou null si elle est impossible. */
export function enchainer(niveau, rng = Math.random) {
  return db.transaction(() => {
    const moi = pourCombat(MOI), n = serieMax(niveau);
    if (!moi.length || !n || db.partie()) return null;
    return Array.from({ length: n }, () => {
      const r = combat(versMoteur(moi), versMoteur(equipeAdverse(NIVEAUX[niveau], rng)), Math.floor(rng() * 2 ** 31), null, REGLES_RAPIDES), gagne = r.gagnant === 'A';
      return { gagne, tours: r.tours, gain: gagne ? victoire(recompenser(niveau, rng), moi) : null };
    });
  });
}

/**
 * Combat rejoué depuis la sauvegarde jusqu'au dernier choix : { ...données, jeu, etat }. S'il s'est fini avant le premier choix (ennemis plus rapides),
 * il est rendu terminé (etat.done), déjà effacé de la sauvegarde, avec son gain. null s'il n'y en a pas, ou s'il date d'anciennes règles. */
export function reprendre() {
  const p = db.partie();
  if (!p) return null;
  if (p.equilibrage === EQUILIBRAGE) {
    p.jeu = derouler(versMoteur(p.equipes[0]), versMoteur(p.equipes[1]), p.seed, true, REGLES_RAPIDES);
    p.etat = p.jeu.next();
    if (p.choix.every((c) => { if (p.etat.done || !choixValide(p.etat.value, c)) return false; p.etat = p.jeu.next(c); return true; }) && (!p.etat.done || !p.choix.length)) {
      if (p.etat.done) p.gain = db.transaction(() => conclure(p, Math.random));
      return p;
    }
  }
  db.transaction(() => db.supprimerPartie());
  return null;
}

/** Équipe adverse déjà montrée au joueur, par palier : elle reste la même jusqu'au combat. */
const tirees = {};
export function adversaires(niveau, rng = Math.random) {
  const z = combatZone(niveau);
  return z ? equipeBoss(z.id, z.k) : (tirees[niveau] ??= equipeAdverse(NIVEAUX[niveau], rng));
}
/** Nouveau combat contre l'équipe déjà montrée, ou une équipe au hasard. Renvoie false si l'équipe du joueur est vide. */
export function commencer(niveau, rng = Math.random) {
  return db.transaction(() => {
    const moi = pourCombat(MOI);
    if (!moi.length || !palierOuvert(niveau)) return false;
    db.majPartie(MOI, { equipes: [moi, adversaires(niveau, rng)], seed: Math.floor(rng() * 2 ** 31), niveau, equilibrage: EQUILIBRAGE, choix: [] });
    delete tirees[niveau];
    return true;
  });
}
export const abandonner = () => db.transaction(() => db.supprimerPartie());

/**
 * Joue un choix ('a:B0', 'c', 'c:A1', 'ia', ou 'auto' pour finir) et l'enregistre. Si le combat se termine, il est effacé et la récompense donnée.
 * Renvoie { gain } (voir recompenser), ou null si le combat a changé dans un autre onglet ou si le choix est impossible.
 */
export function jouer(p, choix, rng = Math.random) {
  return db.transaction(() => {
    const s = db.partie();
    if (!s || s.seed !== p.seed || s.choix.length !== p.choix.length || p.etat.done || !choixValide(p.etat.value, choix)) return null;
    p.etat = p.jeu.next(choix);
    p.choix.push(choix);
    if (!p.etat.done) { db.majPartie(MOI, { ...s, choix: p.choix }); return { gain: null }; }
    return { gain: conclure(p, rng) };
  });
}
/** Combat terminé : effacé de la sauvegarde, compté dans les missions et récompensé s'il est gagné. → gain, ou null. */
function conclure(p, rng) {
  db.supprimerPartie();
  if (p.etat.value.gagnant !== 'A') return null;
  const z = combatZone(p.niveau);
  noter({ combats: 1, boss: z?.id, heros: p.equipes[0].map((x) => x.id) });
  return z ? recompenserZone(p.niveau, p.etat.value, rng) : recompenser(p.niveau, rng);
}
