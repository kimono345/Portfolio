import { SlashCommandBuilder, ButtonStyle } from 'discord.js';
import { randomInt } from 'node:crypto';
import * as db from '../db.js';
import { suivre, degatsDe } from '../jeu/quetes.js';
import { PERSONNAGES, SOLITAIRES } from '../jeu/personnages.js';
import { parClasse } from '../jeu/regles.js';
import { pourCombat, puissance } from '../jeu/equipe.js';
import { nouvellePartie, partieDe, finirPartie, jouer, choisirColis, resultat, repere, repereCombat, arene, ecranPartie, ecranAuto, avancerAuto, changerVitesse, preparerAuto, adopter, toutVu } from '../jeu/partie.js';
import { resume } from '../jeu/rapport.js';
import { bouton as btn, info, sub, carte, rangee, nb, COULEURS } from '../jeu/ui.js';

// Combat amical contre une équipe générée, joué à la main (Auto : le bot joue à ta place sous tes yeux ; Fin : résultat direct) : aucune récompense, aucune limite.

// Ennemis fixes : ils ne s'adaptent pas au joueur, pour qu'une équipe plus forte se sente plus forte.
const NIVEAUX = {
  facile: { nom: 'Facile', emoji: '🟢', level: 1, raretes: ['R', 'R', 'R', 'R'] },
  normal: { nom: 'Normal', emoji: '🟡', level: 10, raretes: ['R', 'R', 'R', 'SR'] },
  difficile: { nom: 'Difficile', emoji: '🔴', level: 20, raretes: ['R', 'SR', 'SR', 'SSR'] },
};

export const data = new SlashCommandBuilder()
  .setName('entrainement')
  .setDescription('Combat amical que tu joues à la main, sans récompense')
  .addStringOption((o) => o.setName('difficulte').setDescription('Force de l\'équipe adverse (Normal par défaut)')
    .addChoices(...Object.entries(NIVEAUX).map(([v, x]) => ({ name: `${x.emoji} ${x.nom} (ennemis niveau ${x.level})`, value: v }))));

/** Équipe adverse de la difficulté : raretés et niveau fixes, personnages au hasard. */
function equipeAdverse({ raretes, level }) {
  const choix = [];
  for (const r of raretes) { const pool = PERSONNAGES.filter((p) => p.rarete === r && !choix.includes(p) && !SOLITAIRES.has(p.id)); choix.push(pool[randomInt(pool.length)]); }
  choix.sort(parClasse);
  return choix.map((p) => ({ id: p.id, level, stars: 1 }));
}

const puissanceDe = (equipe) => equipe.reduce((a, m) => a + puissance({ character_id: m.id, level: m.level, stars: m.stars }) * (m.force ?? 1), 0);

const titreDe = (N) => `🎯 Entraînement ${N.nom} (niv. ${N.level})`;

/** Écran suivant : le prochain choix à faire, ou le résultat si le combat est terminé. */
async function suite(interaction, p, repondre, message = null) {
  const { niveau } = p.infos, N = NIVEAUX[niveau], res = resultat(p);
  if (!res) {
    const options = { commande: 'entrainement', titre: titreDe(N), message }, ecran = ecranPartie(p, options);
    await repondre(ecran.message);
    if (!ecran.duree) return;
    // Discord rejoue les GIF en boucle : une fois l'animation vue, image fixe (sauf si le joueur a déjà continué).
    const la = repere(p);
    await attendre(ecran.duree + PAUSE);
    if (repere(p) !== la || p.auto || partieDe(p.userId) !== p) return;
    return interaction.editReply(ecranPartie(p, { ...options, fixe: true }).message).catch((err) => console.error('Image fixe :', err.message));
  }
  const id = p.userId, image = arene(p, { fixe: true });
  finirPartie(id);
  const idCombat = db.noterCombat({ attaquant: id, defenseur: null, mode: 'amical', seed: p.seed, gagnant: res.gagnant, equipes: [...p.equipes, p.choix, p.regles] });
  await repondre(resume(res, {
    titre: `${titreDe(N)} : ${interaction.user.displayName} contre l'équipe d'entraînement`,
    noms: [interaction.user.displayName, `Équipe d'entraînement ${N.emoji}`],
    recompense: sub(`Combat amical : pas de récompense. Ta puissance : ${nb(puissanceDe(p.equipes[0]))} · ennemis : ${nb(puissanceDe(p.equipes[1]))}.`),
    boutons: [btn(`defi:journal:${idCombat}:0`, 'Voir le détail', ButtonStyle.Secondary, '📜'), ...rejouer(id, niveau)],
    image,
  }));
  return suivre(interaction, id, [['entrainement', res.gagnant === 'A' ? 1 : 0], ['degats', degatsDe(res)]]);
}

const attendre = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms)));
const MARGE = 350; // combat automatique : temps laissé sur la dernière image avant la suite
const AVANCE_MAX = 3000; // avance maximale de l'envoi du morceau suivant
const poids = (message) => Math.max(1, message.files?.[0]?.attachment?.length ?? 1);
const PAUSE = 900; // temps de chargement de l'image chez le joueur, ajouté à la durée de l'animation

/**
 * Combat automatique : montre le combat morceau par morceau, puis le résultat.
 * auto = false : seulement l'animation de la dernière action du joueur, quand elle termine le combat.
 * avancer = false : montre d'abord la fin du morceau en cours (changement de vitesse).
 * S'arrête dès que p.auto change (Fin, Reprendre la main, /entrainement relancé).
 */
async function derouler(interaction, p, { auto = true, avancer = auto, envoyer = (m) => interaction.update(m) } = {}) {
  const jeton = p.auto = Symbol('auto'), titre = titreDe(NIVEAUX[p.infos.niveau]), arrete = () => p.auto !== jeton;
  const ecranDe = (x) => ecranAuto(x, { commande: 'entrainement', titre, auto });
  try {
    if (avancer) avancerAuto(p);
    let ecran = ecranDe(p), suivant = null;
    for (;;) {
      const debut = Date.now();
      p.envoi = envoyer(ecran.message);
      await p.envoi;
      p.envoi = null;
      if (arrete()) return;
      if (suivant) adopter(p, suivant); // la partie n'avance qu'une fois la suite à l'écran
      const recu = Date.now(), parOctet = (recu - debut) / poids(ecran.message);
      envoyer = (m) => interaction.editReply(m);
      if (p.morceau) p.morceau.envoi = recu;
      const fin = recu + ecran.duree + MARGE;
      if (resultat(p)) { await attendre(fin - Date.now()); break; }
      // La suite est créée pendant que ce morceau se joue, et son envoi part en avance (selon la durée du dernier envoi).
      suivant = preparerAuto(p);
      ecran = ecranDe(suivant);
      await attendre(fin - Date.now() - Math.min(AVANCE_MAX, parOctet * poids(ecran.message) * 0.8));
      if (arrete()) return;
    }
    if (arrete()) return;
    p.auto = null;
    await suite(interaction, p, envoyer);
  } catch (err) {
    // Message supprimé, par exemple : le combat reste en pause, /entrainement le reprend.
    if (!arrete()) { p.auto = null; p.envoi = null; }
    console.error('Combat automatique interrompu :', err.message);
  }
}

const rejouer = (id, niveau) => Object.entries(NIVEAUX).map(([v, x]) => btn(`entrainement:rejouer:${id}:${v}`, x.nom, v === niveau ? ButtonStyle.Primary : ButtonStyle.Secondary, x.emoji));

async function lancer(interaction, niveau, repondre) {
  const id = interaction.user.id;
  if (!db.joueur(id)) return interaction.reply(info('Crée d\'abord ton compte avec `/start`.'));
  const enCours = partieDe(id);
  if (enCours?.auto) { enCours.auto = null; toutVu(enCours); }
  if (enCours) return suite(interaction, enCours, repondre, sub('Tu avais un combat en cours : le voici. Abandonne-le pour en commencer un autre.'));
  const moi = pourCombat(id);
  if (!moi.length) return interaction.reply(info('Ton équipe est vide : `/equipe`.'));
  const N = NIVEAUX[niveau] ?? NIVEAUX.normal;
  const p = nouvellePartie(id, { equipes: [moi, equipeAdverse(N)], seed: randomInt(2 ** 31), infos: { niveau: NIVEAUX[niveau] ? niveau : 'normal' } });
  return suite(interaction, p, repondre);
}

export async function execute(interaction) {
  const niveau = interaction.options.getString('difficulte') ?? 'normal';
  return lancer(interaction, niveau, (m) => interaction.reply(m));
}

export async function bouton(interaction, [action, proprio, ...args]) {
  if (interaction.user.id !== proprio) return interaction.reply(info('Lance ton propre `/entrainement`.'));
  if (action === 'rejouer') return lancer(interaction, args[0], (m) => interaction.reply(m));
  const p = partieDe(proprio);
  if (!p) return interaction.reply(info('Ce combat est terminé : relance `/entrainement`.'));
  if (['fin', 'main', 'vitesse'].includes(action)) {
    if (args[0] !== repereCombat(p)) return interaction.reply(info('Ce combat est terminé : relance `/entrainement`.'));
    const enAuto = !!p.auto;
    p.auto = null;
    let repondre = (m) => interaction.update(m);
    if (p.envoi) { // un morceau est en train de partir : répondre après lui, sinon il écraserait cet écran
      const envoi = p.envoi; p.envoi = null;
      await interaction.deferUpdate();
      await envoi.catch(() => {});
      repondre = (m) => interaction.editReply(m);
    }
    if (action === 'vitesse') { changerVitesse(p, Number(args[1])); return derouler(interaction, p, { avancer: !enAuto, envoyer: repondre }); }
    if (action === 'fin' && !resultat(p)) jouer(p, 'auto');
    if (action === 'main' && enAuto) toutVu(p);
    return suite(interaction, p, repondre);
  }
  // Double clic, ou ancien message
  if (args[0] !== repere(p)) return interaction.reply(info('Ce tour est déjà joué. Si l\'écran est bloqué, relance `/entrainement` pour reprendre le combat.'));
  if (action === 'auto') return derouler(interaction, p);
  if (action === 'abandon') {
    const { niveau } = p.infos;
    finirPartie(proprio);
    return interaction.update(carte(COULEURS.neutre, [`### 🏳️ ${titreDe(NIVEAUX[niveau])} abandonné`, sub('Aucune récompense en jeu, rien n\'est perdu.'), rangee(rejouer(proprio, niveau))]));
  }
  if (action === 'jouer' && choisirColis(p, args.slice(1).join(':'))) return interaction.update(ecranPartie(p, { commande: 'entrainement', titre: titreDe(NIVEAUX[p.infos.niveau]), fixe: true }).message);
  if (action !== 'jouer' || !jouer(p, args.slice(1).join(':'))) return interaction.reply(info('Cette action n\'est pas possible.'));
  if (resultat(p)) return derouler(interaction, p, { auto: false });
  return suite(interaction, p, (m) => interaction.update(m));
}
