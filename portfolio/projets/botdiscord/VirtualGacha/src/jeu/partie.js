// Combat manuel en cours : le joueur choisit chaque action de son équipe (attaque ou capacité) et la cible.
// Une partie = { equipes, seed, infos, regles, choix }. Enregistrée en base à chaque choix : après un redémarrage du bot,
// elle est rejouée jusqu'au dernier choix (le moteur est déterministe).
import { AttachmentBuilder, ButtonStyle, MediaGalleryBuilder, MediaGalleryItemBuilder } from 'discord.js';
import * as db from '../db.js';
import { OBJETS, texteObjet, derouler, choixValide, multElement, prochains, capaciteDe, basiqueDe, rejouable, REGLES, REGLES_RAPIDES } from './battle.js';
import { versMoteur } from './equipe.js';
import { imageArene } from './arene.js';
import { animationArene } from './animation.js';
import { ELEMENTS, ROLES } from './regles.js';
import { carte, sub, SEP, rangee, bouton, nb, COULEURS } from './ui.js';

const parties = new Map(); // userId → partie ouverte

/** Le joueur a vu le combat jusqu'ici : la prochaine image ne montre que la suite. */
function noterVu(p) { const e = p.etat.value; p.vuEvts = e.evts.length; p.vuJournal = e.journal.length; p.vuFilm = e.film.length; }

/** Partie reconstruite depuis ses données : le combat est rejoué jusqu'au dernier choix. */
function construire(userId, data) {
  if (!rejouable(data.regles)) throw new Error('combat d\'une ancienne version du jeu');
  const p = { ...data, userId, jeu: derouler(versMoteur(data.equipes[0]), versMoteur(data.equipes[1]), data.seed, true, data.regles), vuEvts: 0, vuJournal: 0, vuFilm: 1 };
  p.etat = p.jeu.next();
  for (const c of data.choix) {
    if (p.etat.done || !choixValide(p.etat.value, c)) throw new Error(`Partie impossible à rejouer (choix ${c})`);
    noterVu(p);
    p.etat = p.jeu.next(c);
  }
  return p;
}
function ouvrir(userId, data) { const p = construire(userId, data); parties.set(userId, p); return p; }

const enregistrer = (p) => p.brouillon || db.majPartie(p.userId, { equipes: p.equipes, seed: p.seed, infos: p.infos, regles: p.regles, choix: p.choix });

/** Nouvelle partie. infos : données de la commande (difficulté, noms…), gardées telles quelles. */
export function nouvellePartie(userId, { equipes, seed, infos }) {
  const p = ouvrir(userId, { equipes, seed, infos, regles: REGLES_RAPIDES, choix: [] });
  enregistrer(p);
  return p;
}

/** Partie en cours du joueur (reprise depuis la base après un redémarrage), ou null. */
export function partieDe(userId) {
  if (parties.has(userId)) return parties.get(userId);
  const data = db.partie(userId);
  if (!data) return null;
  try { return ouvrir(userId, data); } catch (e) {
    // Les règles ou les personnages ont changé depuis : la partie n'est plus rejouable.
    console.error(`Partie de ${userId} abandonnée :`, e.message);
    finirPartie(userId);
    return null;
  }
}

export function finirPartie(userId) { parties.delete(userId); db.supprimerPartie(userId); }

/** Joue un choix. Renvoie false s'il n'est pas (ou plus) possible. */
export function jouer(p, choix) {
  if (p.etat.done || !choixValide(p.etat.value, choix)) return false;
  noterVu(p);
  p.colis = null;
  p.etat = p.jeu.next(choix);
  p.choix.push(choix);
  if (!p.etat.done) enregistrer(p);
  return true;
}

/** Bramgar : le joueur vient de choisir l'allié, il lui reste à choisir l'objet (« c: » : revenir au choix de l'allié). Renvoie false si le choix ne correspond pas. */
export function choisirColis(p, choix) {
  const e = p.etat.value, [action, uid, objet] = choix.split(':');
  if (p.etat.done || !e.objets || !e.prete || action !== 'c' || objet || (uid && !e.allies.includes(uid))) return false;
  p.colis = uid || null;
  return true;
}

/** Repère d'un tour : ce combat + le nombre de choix déjà faits. Écarte les doubles clics et les vieux messages. */
export const repere = (p) => `${p.seed.toString(36)}-${p.choix.length}`;

/** Combat automatique : le moteur joue les actions du joueur jusqu'à avoir de quoi remplir un morceau d'animation (ou la fin). */
export function avancerAuto(p) {
  if (p.etat.done) return;
  noterVu(p);
  // L'ultime d'un SSR (cinématique plus longue) compte pour 3 scènes.
  const poids = () => p.etat.value.film.slice(p.vuFilm).reduce((a, s) => a + (s.type === 'capacite' && s.etat.find((u) => u.uid === s.uid).def.rarete === 'SSR' ? 3 : 1), 0);
  while (!p.etat.done && poids() < SCENES_AUTO[vitesseDe(p)]) {
    enregistrer(p);
    p.etat = p.jeu.next('ia');
    p.choix.push('ia');
  }
  if (!p.etat.done) enregistrer(p);
}

/**
 * Prépare la suite du combat automatique pendant que le morceau en cours est à l'écran : une copie avancée d'un morceau.
 * La vraie partie ne bouge pas tant que la suite n'est pas montrée (le joueur peut reprendre la main entre-temps).
 */
export function preparerAuto(p) {
  const q = construire(p.userId, { equipes: p.equipes, seed: p.seed, infos: p.infos, regles: p.regles, choix: [...p.choix] });
  q.brouillon = true;
  avancerAuto(q);
  return q;
}
/** La suite préparée devient la vraie partie. */
export function adopter(p, q) {
  for (const k of ['jeu', 'etat', 'choix', 'vuEvts', 'vuJournal', 'vuFilm', 'morceau']) p[k] = q[k];
  if (!p.etat.done) enregistrer(p);
}

/** Change la vitesse au milieu d'un morceau : la suite repart de la scène en cours. */
export function changerVitesse(p, vitesse) {
  vitesses.set(p.userId, vitesse === 2 ? 2 : 1);
  if (!p.morceau) return;
  const ecoule = Date.now() - p.morceau.envoi - 400; // moins le temps de chargement chez le joueur
  p.vuFilm = p.morceau.de + Math.max(0, p.morceau.debuts.findLastIndex((t) => t <= ecoule));
}

/** Tout a été montré : la prochaine image sera fixe. */
export const toutVu = (p) => noterVu(p);

/** Résultat du combat terminé (même forme que combat()), ou null. */
export const resultat = (p) => (p.etat.done ? p.etat.value : null);

const image = (donnees, name) => ({ bloc: new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(`attachment://${name}`)), fichier: new AttachmentBuilder(donnees, { name }) });
// Scènes montrées : au plus après un clic (les dernières), et par morceau du combat automatique.
const SCENES = 8, SCENES_AUTO = { 1: 8, 2: 10 }; // auto : selon la vitesse
const vitesses = new Map(); // userId → vitesse du combat automatique (1 ou 2), gardée d'un combat à l'autre
const vitesseDe = (p) => vitesses.get(p.userId) ?? 1;

/**
 * Arène prête à joindre : { bloc, fichier, duree (ms) }. auto : morceau d'un combat automatique, montré en entier.
 * GIF de ce qui s'est passé depuis le dernier choix ; image fixe (sans duree)
 * si fixe, s'il n'y a rien à rejouer ou en secours ; vides si aucune des deux n'a pu être faite.
 */
export function arene(p, { auto = false, fixe = false } = {}) {
  const e = p.etat.value, actif = auto ? null : e.u?.uid ?? null;
  const de = auto ? p.vuFilm : Math.max(p.vuFilm, e.film.length - SCENES);
  if (!fixe && de < e.film.length) try {
    const { gif, duree, debuts } = animationArene({
      vitesse: auto ? vitesseDe(p) : 1,
      avant: e.film[de - 1], scenes: e.film.slice(de), fin: { unites: e.unites, actif } });
    if (auto) p.morceau = { de, debuts, envoi: Date.now() };
    return { ...image(gif, 'arene.gif'), duree };
  } catch (err) { console.error('Animation de l\'arène :', err); }
  try {
    return image(imageArene({ unites: e.unites, actif, evts: [] }), 'arene.png');
  } catch (err) { console.error('Image de l\'arène :', err); return { bloc: null, fichier: null }; }
}

/** Repère du combat seul : ces boutons restent valables pendant que le combat automatique avance. */
export const repereCombat = (p) => p.seed.toString(36);
const boutonFin = (p, commande) => bouton(`${commande}:fin:${p.userId}:${repereCombat(p)}`, 'Fin', ButtonStyle.Secondary, '⏭️');

/** Écran d'animation (combat automatique, ou dernière action) : le morceau en cours, sans texte qui dévoilerait la suite. */
export function ecranAuto(p, { commande, titre, auto = true }) {
  const { bloc, fichier, duree = 4000 } = arene(p, { auto: true }), autre = vitesseDe(p) === 2 ? 1 : 2;
  return {
    duree,
    message: carte(COULEURS.info, [
      `### ${titre}${auto ? ' · Combat automatique' : ''}`,
      bloc,
      // Combat déjà terminé (dernier morceau) : plus rien à jouer à la main.
      rangee([
        p.etat.done ? null : bouton(`${commande}:main:${p.userId}:${repereCombat(p)}`, 'Reprendre la main', ButtonStyle.Primary, '✋'),
        auto ? bouton(`${commande}:vitesse:${p.userId}:${repereCombat(p)}:${autre}`, `Vitesse x${autre}`, ButtonStyle.Secondary, autre === 2 ? '⏩' : '▶️') : null,
        boutonFin(p, commande),
      ].filter(Boolean)),
      sub('⏭️ Fin : saute directement au résultat.'),
    ], { fichiers: [fichier] }),
  };
}

const court = (u) => u.nom.split(/,| l'/)[0];
const LIGNES = 10;

/**
 * Écran d'une partie en cours. commande : préfixe des boutons (« entrainement ») ; titre ; message : ligne d'information.
 * fixe : image fixe au lieu de l'animation. Renvoie { message, duree de l'animation ou undefined }.
 * Boutons : commande:jouer:<joueur>:<repère du tour>:<choix>.
 */
export function ecranPartie(p, { commande, titre, message = null, fixe = false }) {
  const e = p.etat.value, { u } = e, { bloc, fichier, duree } = arene(p, { fixe });
  const id = (choix) => `${commande}:jouer:${p.userId}:${repere(p)}:${choix}`;
  const rang = (camp) => e.unites.filter((x) => x.camp === camp).sort((a, b) => a.pos - b.pos);
  const ennemis = rang('B'), allies = rang('A');
  const fleche = (x) => { const m = multElement(u.element, x.element); return m > 1 ? ' ⬆️' : m < 1 ? ' ⬇️' : ''; };
  const viser = (action, style) => rangee(ennemis.map((x) => bouton(id(`${action}:${x.uid}`),
    `${court(x)}${x.pv > 0 ? fleche(x) : ''}`.slice(0, 80), style, null, !e.cibles.includes(x.uid))));
  const soigner = (action, style, l = e.allies) => rangee(allies.map((x) => bouton(id(`${action}:${x.uid}`),
    x.pv > 0 ? `${court(x)} ${Math.round((x.pv / x.pvMax) * 100)} %` : court(x), style, null, !l.includes(x.uid))));

  const objets = () => rangee([...e.objets.map((t) => bouton(id(`c:${p.colis}:${t}`), OBJETS[t][0], ButtonStyle.Primary, { arme: '⚔️', trousse: '🩹', jetpack: '🚀' }[t])), bouton(id('c:'), 'Changer d\'allié', ButtonStyle.Secondary, '↩️')]);

  const journal = e.journal.slice(p.vuJournal).map((l) => l.t);
  const recit = journal.length > LIGNES ? [`*… ${journal.length - LIGNES} actions avant*`, ...journal.slice(-LIGNES)] : journal;
  const provoque = !e.attaqueAllie && e.cibles.length < ennemis.filter((x) => x.pv > 0).length && e.unites.some((x) => e.cibles.includes(x.uid) && e.actif(x, 'provoc'));
  const pastille = `${ELEMENTS[u.element].emoji}${ROLES[u.role].emoji}`;
  const actif = capaciteDe(u);

  return { duree, message: carte(COULEURS.info, [
    `### ${titre} · Tour ${e.tour}`,
    message,
    recit.length ? recit : null,
    bloc,
    // Secours sans image : l'état des équipes en texte
    bloc ? null : [...ennemis, ...allies].map((x) => `${x.camp === 'A' ? '🔵' : '🔴'} ${x.nom} · ${x.pv > 0 ? `❤️ ${nb(x.pv)}/${nb(x.pvMax)} · ⚡ ${Math.round(x.energie)}` : '💀'}`),
    `**À toi : ${pastille} ${u.nom}** · ❤️ ${nb(u.pv)}/${nb(u.pvMax)} · ⚡ ${Math.round(u.energie)}/${REGLES.energieMax}`,
    sub(`⏳ Ensuite : ${prochains(e.unites, 6).slice(1).map((uid) => e.unites.find((x) => x.uid === uid)).map((x) => `${x.camp === 'A' ? '🔵' : '🔴'} ${court(x)}`).join(' · ')}`),
    provoque ? sub('Un ennemi provoque : tu ne peux viser que lui.') : null,
    p.colis ? `🧰 **Quel objet pour ${court(allies.find((x) => x.uid === p.colis))} ?**\n${e.objets.map((t) => `**${OBJETS[t][0]}** : ${texteObjet(t)}`).join('\n')}` : null,
    SEP,
    `⚔️ **Attaquer** : ${basiqueDe(u)}`,
    e.force ? sub(`Bramgar commence par ${actif.nom}`) : e.attaqueAllie ? soigner('a', ButtonStyle.Success, e.cibles) : viser('a', ButtonStyle.Danger),
    `⚡ **${actif.nom}** : ${actif.texte}`,
    !e.prete ? sub(`Prête à ${REGLES.energieMax} d'énergie`)
      : e.vise === 'ennemi' ? viser('c', ButtonStyle.Primary)
        : p.colis ? objets()
        : e.vise === 'allie' ? soigner('c', ButtonStyle.Primary)
          : rangee(bouton(id('c'), `Lancer ${actif.nom}`.slice(0, 80), ButtonStyle.Primary, '⚡')),
    SEP,
    rangee(
      bouton(`${commande}:auto:${p.userId}:${repere(p)}`, 'Auto', ButtonStyle.Secondary, '▶️'),
      boutonFin(p, commande),
      bouton(`${commande}:abandon:${p.userId}:${repere(p)}`, 'Abandonner', ButtonStyle.Secondary, '🏳️'),
    ),
    sub(`⬆️ avantage d'élément · ⬇️ désavantage`),
  ], { fichiers: [fichier] }) };
}
