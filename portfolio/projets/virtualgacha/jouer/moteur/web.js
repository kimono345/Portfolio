// Règles propres au jeu web : départ, x10 offerte, coffre, achat d'une invocation et entraînement. Le reste vient du bot (dossier jeu/).
import * as db from './db.js';
import { ECO, RARETES, parClasse } from './jeu/regles.js';
import { PERSONNAGES, personnage } from './jeu/personnages.js';
import { pourCombat, versMoteur, slotsDe } from './jeu/equipe.js';
import { jourDe } from './jeu/compte.js';
import { derouler, combat, choixValide, EQUILIBRAGE, REGLES_RAPIDES } from './jeu/battle.js';
import { invoquer, payer, tirerRarete, tirerPerso, sansSSR } from './jeu/invocation.js';
import { ARMES, arme, coutArme, plafondArme, ARME_EVEIL_MAX, DOUBLON_ARME } from './jeu/armes.js';

export const DEPART = { crystals: 3000, gold: 5000 };
export const COFFRE = { cristaux: 100, or: 500, delai: 4 * 3600 * 1000 };
const MOI = 'moi';

/** Crée la partie si ce navigateur n'en a pas encore. */
export function demarrer() {
  db.relire();
  if (!db.joueur()) db.creerJoueur(DEPART);
  // Horloge de l'appareil reculée : le coffre ne doit jamais attendre plus de 4 h
  if (db.joueur().coffre > Date.now() + COFFRE.delai) db.majJoueur(MOI, { coffre: Date.now() + COFFRE.delai });
}

/** Temps (ms) avant le prochain coffre, 0 s'il est prêt. */
export const attenteCoffre = (t = Date.now()) => Math.max(0, db.joueur().coffre - t);

/** Ouvre le coffre. Renvoie false s'il n'est pas prêt. */
export function ouvrirCoffre(t = Date.now()) {
  return db.transaction(() => {
    const j = db.joueur();
    if (attenteCoffre(t) > 0) return false;
    db.majJoueur(MOI, { crystals: j.crystals + COFFRE.cristaux, gold: j.gold + COFFRE.or, coffre: t + COFFRE.delai });
    return true;
  });
}

/** Paye et tire n personnages (1 ou 10), d'un seul coup : impossible de payer sans recevoir. Renvoie null s'il manque des Cristaux, ou tant que l'invocation de départ n'est pas gardée. */
export function acheter(n, rng = Math.random) {
  return db.transaction(() => {
    if (db.joueur().offerte || !payer(MOI, n === 10 ? ECO.prixX10 : ECO.prixInvocation)) return null;
    return invoquer(MOI, n, rng);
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
    const ids = tirerListe(10, rng).map((t) => t.perso.id);
    db.majJoueur(MOI, { depart: ids });
    return apercu(ids);
  });
}
/** Garde le tirage de départ : les personnages rejoignent la collection. Renvoie les résultats d'invoquer, ou null. */
export function garderDepart() {
  return db.transaction(() => {
    const j = db.joueur();
    if (!j.offerte || !j.depart) return null;
    const res = invoquer(MOI, 10, Math.random, { imposes: j.depart.map((id) => ({ rarete: personnage(id).rarete, perso: personnage(id) })) });
    db.majJoueur(MOI, { offerte: 0, depart: null });
    return res;
  });
}

// ── Bannière débutant : 20 invocations à moitié prix, un SSR vedette (ni Lumière ni Ombre) garanti au plus tard à la 20e
export const BANNIERE = { n: 20, prix: ECO.prixInvocation / 2 };
export const VEDETTES = PERSONNAGES.filter((p) => p.rarete === 'SSR' && p.element !== 'lumiere' && p.element !== 'ombre');
/** Invocations qui restent sur la bannière (0 : finie). */
export const banniereReste = () => BANNIERE.n - db.joueur().banniere;
/** Choisit le SSR vedette ; possible tant qu'on ne l'a pas obtenu. */
export function choisirVedette(id) {
  return db.transaction(() => {
    if (!VEDETTES.some((p) => p.id === id) || db.joueur().vedette_eue || !banniereReste()) return false;
    db.majJoueur(MOI, { vedette: id });
    return true;
  });
}
/** n invocations de la bannière. Tant que le vedette n'est pas sorti, tout SSR est lui, et la 20e en est un. Renvoie null si c'est impossible. */
export function acheterBanniere(n, rng = Math.random) {
  return db.transaction(() => {
    const j = db.joueur();
    if (j.offerte || !j.vedette || !Number.isInteger(n) || n < 1 || n > banniereReste() || !payer(MOI, n * BANNIERE.prix)) return null;
    let eue = j.vedette_eue;
    const imposes = tirerListe(n, rng, (i, rarete) => {
      if (eue || (rarete !== 'SSR' && j.banniere + i + 1 < BANNIERE.n)) return null;
      eue = 1;
      return { rarete: 'SSR', perso: personnage(j.vedette) };
    });
    const res = invoquer(MOI, n, rng, { imposes });
    db.majJoueur(MOI, { banniere: j.banniere + n, vedette_eue: eue });
    return res;
  });
}

// ── Débuts : objectifs payés une seule fois, et calendrier de 7 jours
const niveauHaut = () => Math.max(0, ...db.persos(MOI).map((p) => p.level));
const gagne = (niveau) => Number(db.joueur()[`gain_${niveau}`] !== null); // date de la dernière victoire payée : vide tant qu'on n'a jamais gagné
/** etat() → avancement ; cible : valeur à atteindre. Tout se lit dans la sauvegarde, une ancienne partie est donc payée aussi. */
export const PARCOURS = [
  { id: 'invoquer10', nom: 'Faire 10 invocations', cible: 10, cristaux: 200, or: 0, ou: 'invocation', etat: () => db.joueur().total_summons },
  { id: 'equipe4', nom: 'Remplir les 4 places de ton équipe', cible: 4, cristaux: 200, or: 0, ou: 'equipe', etat: () => slotsDe(MOI).filter(Boolean).length },
  { id: 'facile', nom: 'Gagner l’entraînement Facile', cible: 1, cristaux: 400, or: 1000, ou: 'equipe', etat: () => gagne('facile') },
  { id: 'arme', nom: 'Équiper une arme', cible: 1, cristaux: 200, or: 2000, ou: 'armes', etat: () => Number(db.armes().some((a) => a.perso)) },
  { id: 'niveau5', nom: 'Monter un héros au niveau 5', cible: 5, cristaux: 300, or: 1000, ou: 'collection', etat: niveauHaut },
  { id: 'eveil1', nom: 'Éveiller un héros grâce à un doublon', cible: 1, cristaux: 200, or: 0, ou: 'invocation', etat: () => Number(db.persos(MOI).some((p) => p.stars > 1)) },
  { id: 'normal', nom: 'Gagner l’entraînement Normal', cible: 1, cristaux: 600, or: 2000, ou: 'equipe', etat: () => gagne('normal') },
  { id: 'niveau10', nom: 'Monter un héros au niveau 10', cible: 10, cristaux: 500, or: 2000, ou: 'collection', etat: niveauHaut },
  { id: 'heros15', nom: 'Avoir 15 héros différents', cible: 15, cristaux: 600, or: 0, ou: 'invocation', etat: () => db.persos(MOI).length },
  { id: 'armes4', nom: 'Équiper 4 armes', cible: 4, cristaux: 200, or: 1000, ou: 'armes', etat: () => db.armes().filter((a) => a.perso).length },
  { id: 'eveilarme', nom: 'Éveiller une arme en la regagnant', cible: 1, cristaux: 200, or: 0, ou: 'equipe', etat: () => Number(db.armes().some((a) => a.stars > 1)) },
  { id: 'armeniv10', nom: 'Monter une arme au niveau 10', cible: 10, cristaux: 300, or: 1000, ou: 'armes', etat: () => Math.max(0, ...db.armes().map((a) => a.niveau)) },
  { id: 'heros25', nom: 'Avoir 25 héros différents', cible: 25, cristaux: 600, or: 0, ou: 'invocation', etat: () => db.persos(MOI).length },
  { id: 'difficile', nom: 'Gagner l’entraînement Difficile', cible: 1, cristaux: 1000, or: 4000, ou: 'equipe', etat: () => gagne('difficile') },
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
export const aPrendre = () => parcours().filter((o) => o.fait && !o.pris).length + Number(casePrete()) + Number(choixArme());
export const debutsFinis = () => db.joueur().calendrier >= CALENDRIER.length && !choixArme() && parcours().every((o) => o.pris);

const verser = ({ cristaux = 0, or = 0 }, champs) => { const j = db.joueur(); db.majJoueur(MOI, { ...champs, crystals: j.crystals + cristaux, gold: j.gold + or }); return { cristaux, or }; };
/** Verse un objectif atteint. Renvoie { cristaux, or }, ou null s'il n'est pas atteint ou déjà payé. */
export function prendreObjectif(id) {
  return db.transaction(() => { const o = parcours().find((x) => x.id === id); return o?.fait && !o.pris ? verser(o, { parcours: [...db.joueur().parcours, id] }) : null; });
}
export function prendreCase() {
  return db.transaction(() => { if (!casePrete()) return null; const n = db.joueur().calendrier; return verser(CALENDRIER[n], { calendrier: n + 1, calendrier_jour: jourDe() }); });
}

// ── Entraînement
/**
 * Mêmes ennemis que /entrainement sur Discord (src/commands/entrainement.js), sauf Extrême. Récompense : première victoire du jour, propre au jeu web.
 * armes : chances de l'arme gagnée (SSR, SR, sinon R) ; victoire : Or et chance d'avoir une arme aux victoires suivantes, contre une Flamme ; stars et niveauArme : éveil et armes des ennemis.
 */
export const NIVEAUX = {
  facile: { nom: 'Facile', level: 1, raretes: ['R', 'R', 'R', 'R'], ennemis: '4 R de niveau 1', cristaux: 20, or: 300, armes: { SSR: 0, SR: 0.1 }, victoire: { or: 50, arme: 0.1 } },
  normal: { nom: 'Normal', level: 10, raretes: ['R', 'R', 'R', 'SR'], ennemis: '3 R et 1 SR de niveau 10', cristaux: 40, or: 600, armes: { SSR: 0.03, SR: 0.37 }, victoire: { or: 100, arme: 0.15 } },
  difficile: { nom: 'Difficile', level: 20, raretes: ['R', 'SR', 'SR', 'SSR'], ennemis: '1 R, 2 SR et 1 SSR de niveau 20', cristaux: 60, or: 1000, armes: { SSR: 0.12, SR: 0.58 }, pity: true, victoire: { or: 200, arme: 0.2 } },
  extreme: { nom: 'Extrême', level: 30, stars: 2, niveauArme: 5, raretes: ['SR', 'SR', 'SSR', 'SSR'], ennemis: '2 SR et 2 SSR de niveau 30, avec des armes', cristaux: 80, or: 1500, armes: { SSR: 0.15, SR: 0.75 }, pity: true, victoire: { or: 300, arme: 0.25 } },
};
export const gainPret = (niveau) => db.joueur()[`gain_${niveau}`] !== jourDe();

function equipeAdverse({ raretes, level, stars = 1, niveauArme = 0 }, rng) {
  const choix = [];
  for (const r of raretes) { const pool = PERSONNAGES.filter((p) => p.rarete === r && !choix.includes(p)); choix.push(pool[Math.floor(rng() * pool.length)]); }
  return choix.sort(parClasse).map((p) => {
    const l = niveauArme ? ARMES.filter((a) => a.rarete !== 'SSR' && a.roles.includes(p.role)) : [];
    return { id: p.id, level, stars, ...(l.length && { arme: { id: l[Math.floor(rng() * l.length)].id, niveau: niveauArme, stars: 1 } }) };
  });
}

// ── Flammes : une par victoire récompensée, après la première du jour. Une revient toutes les 30 minutes.
export const DELAI_FLAMME = 30 * 60 * 1000;
/** { n, attente } : Flammes disponibles et temps (ms) avant la suivante (0 si c'est plein). */
export function flammes(t = Date.now()) {
  const j = db.joueur(), passe = Math.max(0, t - j.flammes_t), n = Math.min(db.FLAMMES_MAX, j.flammes + Math.floor(passe / DELAI_FLAMME));
  return { n, attente: n >= db.FLAMMES_MAX ? 0 : DELAI_FLAMME - (passe % DELAI_FLAMME) };
}
function brulerFlamme(t = Date.now()) {
  const { n, attente } = flammes(t);
  // Plein : le temps commence maintenant ; sinon, on garde l'avance prise sur la suivante
  db.majJoueur(MOI, { flammes: n - 1, flammes_t: attente ? t - (DELAI_FLAMME - attente) : t });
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
    return c;
  });
}
/**
 * Récompense d'une victoire : la première du jour (Cristaux, Or et une arme), puis de l'Or et une chance d'arme contre une Flamme.
 * → { premiere, cristaux, or, arme (recevoirArme, ou null) }, ou null s'il n'y a plus de Flamme.
 */
function recompenser(niveau, rng) {
  const N = NIVEAUX[niveau], premiere = gainPret(niveau);
  if (!premiere && !flammes().n) return null;
  const cristaux = premiere ? N.cristaux : 0, or = premiere ? N.or : N.victoire.or;
  if (!premiere) brulerFlamme();
  const j = db.joueur(), chance = premiere || j.sans_arme >= db.PITY_ARME - 1 || rng() < N.victoire.arme;
  db.majJoueur(MOI, { crystals: j.crystals + cristaux, gold: j.gold + or, sans_arme: chance ? 0 : j.sans_arme + 1, ...(premiere && { [`gain_${niveau}`]: jourDe() }) });
  return { premiere, cristaux, or, arme: chance ? gagnerArme(N, rng) : null };
}

// ── Combats en série
export const SERIE = 5;
/** Combats que la série peut jouer : jamais plus que de victoires récompensées. 0 tant qu'on n'a pas gagné cet entraînement une fois. */
export const serieMax = (niveau) => (db.joueur()[`gain_${niveau}`] === null ? 0 : Math.min(SERIE, flammes().n + Number(gainPret(niveau))));
/** Joue la série en automatique, sans l'afficher. Renvoie un { gagne, tours, gain } par combat, ou null si elle est impossible. */
export function enchainer(niveau, rng = Math.random) {
  return db.transaction(() => {
    const moi = pourCombat(MOI), n = serieMax(niveau);
    if (!moi.length || !n || db.partie()) return null;
    return Array.from({ length: n }, () => {
      const r = combat(versMoteur(moi), versMoteur(equipeAdverse(NIVEAUX[niveau], rng)), Math.floor(rng() * 2 ** 31), null, REGLES_RAPIDES), gagne = r.gagnant === 'A';
      return { gagne, tours: r.tours, gain: gagne ? recompenser(niveau, rng) : null };
    });
  });
}

/** Combat rejoué depuis la sauvegarde jusqu'au dernier choix : { ...données, jeu, etat }. null s'il n'y en a pas, ou s'il date d'anciennes règles. */
export function reprendre() {
  const p = db.partie();
  if (!p) return null;
  if (p.equilibrage === EQUILIBRAGE) {
    p.jeu = derouler(versMoteur(p.equipes[0]), versMoteur(p.equipes[1]), p.seed, true, REGLES_RAPIDES);
    p.etat = p.jeu.next();
    if (p.choix.every((c) => { if (p.etat.done || !choixValide(p.etat.value, c)) return false; p.etat = p.jeu.next(c); return true; }) && !p.etat.done) return p;
  }
  db.transaction(() => db.supprimerPartie());
  return null;
}

/** Nouveau combat contre une équipe au hasard. Renvoie false si l'équipe du joueur est vide. */
export function commencer(niveau, rng = Math.random) {
  return db.transaction(() => {
    const moi = pourCombat(MOI);
    if (!moi.length) return false;
    db.majPartie(MOI, { equipes: [moi, equipeAdverse(NIVEAUX[niveau], rng)], seed: Math.floor(rng() * 2 ** 31), niveau, equilibrage: EQUILIBRAGE, choix: [] });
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
    db.supprimerPartie();
    return { gain: p.etat.value.gagnant === 'A' ? recompenser(p.niveau, rng) : null };
  });
}
