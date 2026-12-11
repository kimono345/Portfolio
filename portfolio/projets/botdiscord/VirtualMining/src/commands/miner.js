import { PIECE } from '../jeu/icones.js';
import { SlashCommandBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import {
  miner, resoudreEvenement, evenementEnCours, sac, capacite, prixVente, vendreTout, collecter,
  caisse, caissePleine, boostsActifs, offres, peutPrestige, barre, assomme,
  remonter, enVoyage, dureeRemontee, revenuHeure, aVendre, charger as joueur,
} from '../jeu/moteur.js';
import { RARETES, COUCHES, PIOCHES, EVENEMENTS, RARETE_ANNONCE, niveau, xpPourNiveau } from '../jeu/donnees.js';
import { VOIES } from '../jeu/equipement.js';
import { nouveautes } from '../jeu/deblocage.js';
import { carte, section, rangee, menuNav, SEP, sub, abr, info } from '../jeu/ui.js';
import { vue as vueInventaire } from './inventaire.js';
import { vue as vueBoutique } from './boutique.js';
import { vueObjets as vueEtabli } from './etabli.js';
import { vue as vueTalismans } from './talismans.js';
import { vue as vueTalents } from './talents.js';
import { vue as vueProfil } from './profil.js';
import { vue as vueCollection } from './collection.js';

export const data = new SlashCommandBuilder()
  .setName('miner')
  .setDescription('Ouvre ta mine et donne un coup de pioche');

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Tableau de bord du mineur.
 * titre/lignes : ce qui vient de se passer (trouvaille, vente, événement…)
 * couleur : par défaut celle de la couche (remplacée pour les trouvailles légendaires et mythiques)
 */
export function tableau(user, j, { titre = '⛏️ Prêt à miner', lignes = [], couleur } = {}) {
  const couche = COUCHES[j.couche];
  const items = sac(user.id);
  const nbSac = items.reduce((s, m) => s + m.qte, 0);
  const cap = capacite(j);
  // Seuls les minerais non gardés 🔒 partent à la vente
  const vendables = aVendre(j);
  const nbGardes = nbSac - vendables.reduce((s, m) => s + m.qte, 0);
  const valeurSac = vendables.reduce((s, m) => s + m.prix * m.qte, 0);
  const plein = nbSac >= cap;
  const voyage = enVoyage(j);
  const enCaisse = Math.floor(caisse(j));
  const aCaisse = revenuHeure(j) > 0 || enCaisse >= 1;
  const debloques = nouveautes(j);
  const id = user.id;

  // Niveau et objectif
  const n = niveau(j.xp);
  const debut = xpPourNiveau(n), fin = xpPourNiveau(n + 1);
  const suivante = offres(j).pioche;
  const total = j.argent + valeurSac + enCaisse + j.voyage_gain;
  let objectif;
  if (!suivante) objectif = peutPrestige(j) ? '🌟 **Prestige disponible !** · `/prestige`' : '🏆 Meilleure pioche atteinte';
  else if (j.argent >= suivante.prix) objectif = `🎯 **${suivante.nom}** · ✅ disponible à la boutique !`;
  else objectif = `🎯 **${suivante.nom}** · ${barre(total / suivante.prix)} ${abr(total)} / ${abr(suivante.prix)} ${PIECE}`;

  const boosts = boostsActifs(id);
  const voie = VOIES[j.voie];

  return carte(couleur ?? couche.couleur, [
    [`### ${titre}`, ...lignes, ...debloques.map((d) => `🔓 **Nouveau : ${d.nom}** · dans le menu en bas`)].join('\n'),
    SEP,
    `### ${PIECE} ${abr(j.argent)}`,
    boosts.length && sub(`🧪 ${boosts.map((b) => `${b.emoji} ${b.effet} (${b.charges})`).join(' · ')}`),
    voyage
      ? `🛗 **Remontée en cours…** arrivée <t:${Math.ceil(j.voyage_fin / 1000)}:R> · **+${abr(j.voyage_gain)} ${PIECE}**`
      : section(
        `🎒 **Sac** ${barre(nbSac / cap)} **${nbSac} / ${cap}**${plein ? ' · **plein !**' : ''}\n${sub(plein && !valeurSac
          ? 'Rempli de minerais gardés 🔒 · libère de la place dans 🎒 Inventaire'
          : [`Valeur : ${abr(valeurSac)} ${PIECE}`, nbGardes && `🔒 ${nbGardes} gardé${nbGardes > 1 ? 's' : ''}`, `remontée ${dureeRemontee(j)} s`].filter(Boolean).join(' · '))}`,
        // Bouton seulement s'il y a quelque chose à vendre ; sac plein : il passe en bas à la place de « Miner »
        !plein && valeurSac > 0 && new ButtonBuilder().setCustomId(`miner:remonter:${id}`).setLabel('Remonter vendre').setEmoji('🛗')
          .setStyle(ButtonStyle.Secondary),
      ),
    aCaisse && section(
      `👷 **Caisse** ${abr(enCaisse)} ${PIECE}${caissePleine(j) ? ' · **pleine !**' : ''}\n${sub(`${j.ouvriers} ouvrier(s) · ${abr(revenuHeure(j))} ${PIECE}/h`)}`,
      enCaisse >= 1 && new ButtonBuilder().setCustomId(`miner:collecter:${id}`).setLabel('Collecter').setEmoji('👷')
        .setStyle(caissePleine(j) ? ButtonStyle.Success : ButtonStyle.Secondary),
    ),
    SEP,
    objectif,
    sub(`⭐ Niveau ${n} · ${barre((j.xp - debut) / (fin - debut))} ${abr(j.xp - debut)} / ${abr(fin - debut)} XP`),
    sub([`${couche.emoji} ${couche.nom} (${couche.profondeur})`, `${PIOCHES[j.pioche].emoji} ${PIOCHES[j.pioche].nom}`, voie && `${voie.emoji} ${voie.nom}`,
      j.prestige && `🌟 Prestige ${j.prestige}`].filter(Boolean).join(' · ')),
    rangee(
      // Le gros bouton reste au même endroit et fait toujours « la chose logique » à faire
      plein && !voyage && valeurSac
        ? new ButtonBuilder().setCustomId(`miner:remonter:${id}`).setLabel(`Remonter vendre · ${dureeRemontee(j)} s`).setEmoji('🛗').setStyle(ButtonStyle.Success)
        : new ButtonBuilder().setCustomId(`miner:encore:${id}`).setLabel(voyage ? 'En route…' : plein ? 'Sac plein' : 'Miner').setEmoji(voyage ? '🛗' : '⛏️')
          .setStyle(ButtonStyle.Primary).setDisabled(!!voyage || plein),
    ),
    menuNav(id, 'mine'),
  ]);
}

/** Écran d'un événement : texte + boutons de choix. */
function vueEvenement(user, evt) {
  const e = EVENEMENTS[evt.type];
  return carte(e.couleur, [
    `### ${e.titre}\n${e.texte}`,
    evt.type === 'eboulement' && sub(`⏱️ Fin <t:${Math.ceil(evt.expire / 1000)}:R>`),
    rangee(e.choix.map(([choix, label, emoji, style]) =>
      new ButtonBuilder().setCustomId(`miner:evt:${user.id}:${evt.id}:${choix}`).setLabel(label).setEmoji(emoji).setStyle(ButtonStyle[style]))),
  ]);
}

function annonce(user, minerai) {
  if (!minerai || minerai.rarete < RARETE_ANNONCE) return null;
  const r = RARETES[minerai.rarete];
  return `${r.emoji} **${user.username}** vient de trouver **${minerai.emoji} ${minerai.nom}** (${r.nom}) !`;
}

/** Couleur spéciale seulement pour les trouvailles légendaires et mythiques. */
const couleurTrouvaille = (minerai) => (minerai && minerai.rarete >= RARETE_ANNONCE ? RARETES[minerai.rarete].couleur : undefined);

/** Transforme le résultat d'un coup de pioche en écran. */
function vueCoup(user, res) {
  if (res.evenement) return vueEvenement(user, res.evenement);
  if (res.voyage) return tableau(user, res.joueur, { titre: '🛗 En pleine remontée…' });
  if (res.plein) return tableau(user, res.joueur, { titre: '🎒 Sac plein !', lignes: [sub('Remonte vendre au prix fort, ou vends au marchand.')] });
  const { joueur: j, minerai, qte, perdu, xp, prime, nouveau, niveauUp, bonus } = res;
  const rarete = RARETES[minerai.rarete];
  const lignes = [
    sub(`${rarete.emoji} ${rarete.nom} · ${abr(prixVente(j, minerai))} ${PIECE}/u · +${xp} XP${prime ? ` · prime +${abr(prime)} ${PIECE}` : ''}`),
    ...bonus,
    nouveau && '🆕 **Nouvelle découverte !**',
    niveauUp && `🎉 **Niveau ${niveauUp} atteint !**`,
    perdu && `⚠️ Sac plein : ${perdu} minerai(s) laissé(s) sur place.`,
  ].filter(Boolean);
  return tableau(user, j, { titre: `+${qte} ${minerai.emoji} ${minerai.nom}`, lignes, couleur: couleurTrouvaille(minerai) });
}

/** Le message affiche-t-il encore le tableau de bord de la mine ? */
function surLaMine(composant) {
  if (!composant) return false;
  const estMine = (c) => /^miner:encore:/.test(c?.customId ?? '');
  if (estMine(composant) || estMine(composant.accessory)) return true;
  return (composant.components ?? []).some(surLaMine);
}

/** Éboulement : si le joueur ne clique pas à temps, on applique la perte et on met à jour le message. */
function surveillerEboulement(interaction, res) {
  if (res.evenement?.type !== 'eboulement') return;
  const evt = res.evenement;
  setTimeout(async () => {
    if (evenementEnCours(interaction.user.id)?.id !== evt.id) return;
    const r = resoudreEvenement(interaction.user, evt.id, 'trop_tard');
    if (r.erreur) return;
    await interaction.editReply(tableau(interaction.user, r.joueur, { titre: r.titre, lignes: r.lignes })).catch(() => {});
  }, evt.expire - Date.now() + 300);
}

export async function execute(interaction) {
  const res = miner(interaction.user);
  // Pioche pas prête : on ouvre quand même la mine, sans miner
  if (res.attente) return interaction.reply(tableau(interaction.user, joueur(interaction.user)));
  await interaction.reply(vueCoup(interaction.user, res));
  surveillerEboulement(interaction, res);
  const a = annonce(interaction.user, res.minerai);
  if (a) await interaction.followUp(a);
}

const ECRANS = {
  mine: (u) => tableau(u, joueur(u)),
  inventaire: (u) => vueInventaire(u),
  boutique: (u) => vueBoutique(u),
  etabli: (u) => vueEtabli(u),
  talismans: (u) => vueTalismans(u),
  talents: (u) => vueTalents(u),
  profil: (u) => vueProfil(u, u),
  collection: (u) => vueCollection(u, u),
};

export async function bouton(interaction, [action, proprietaire, evtId, choix]) {
  const user = interaction.user;
  if (user.id !== proprietaire) return interaction.reply(info('Ce n\'est pas ta mine ! Lance `/miner` pour creuser.'));

  switch (action) {
    case 'nav': return interaction.update((ECRANS[interaction.values[0]] ?? ECRANS.mine)(user));
    case 'retour': return interaction.update(ECRANS.mine(user));

    case 'vendre': {
      const { gain, nb, joueur: j } = vendreTout(user);
      const titre = nb ? `🤝 Vendu au marchand · +${abr(gain)} ${PIECE}` : 'Rien à vendre (sac vide ou tout est gardé 🔒)';
      return interaction.update(tableau(user, j, { titre, lignes: nb ? [sub(`${nb} minerais`)] : [] }));
    }

    case 'collecter': {
      const { gain, joueur: j } = collecter(user);
      return interaction.update(tableau(user, j, { titre: `👷 Caisse collectée · +${abr(gain)} ${PIECE}` }));
    }

    case 'remonter': {
      const r = remonter(user);
      if (r.erreur) return interaction.reply(info(r.erreur));
      await interaction.update(tableau(user, r.joueur, { titre: '🛗 En route vers la surface…', lignes: [sub(`${r.nb} minerais à vendre`)] }));
      // À l'arrivée : on encaisse, et on met à jour si le tableau de bord est toujours affiché
      setTimeout(async () => {
        const j = joueur(user);
        const msg = await interaction.fetchReply().catch(() => null);
        if (!msg?.components?.some(surLaMine)) return;
        await interaction.editReply(tableau(user, j, { titre: `💰 Arrivé à la surface · +${abr(r.gain)} ${PIECE}` })).catch(() => {});
      }, r.fin - Date.now() + 300);
      return;
    }

    case 'evt': {
      const r = resoudreEvenement(user, evtId, choix);
      if (r.erreur) return interaction.update(tableau(user, joueur(user), { titre: `⌛ ${r.erreur}` }));
      await interaction.update(tableau(user, r.joueur, { titre: r.titre, lignes: r.lignes, couleur: couleurTrouvaille(r.minerai) }));
      const a = annonce(user, r.minerai);
      if (a) await interaction.followUp(a);
      return;
    }

    case 'encore': {
      let res = miner(user);
      if (res.attente && assomme(user.id)) return interaction.reply(info(`😵 Tu reprends tes esprits… encore **${Math.ceil(assomme(user.id) / 1000)} s**.`));
      if (res.attente) {
        // La pioche refroidit : on attend en silence puis on mine
        await interaction.deferUpdate();
        await pause(res.attente + 50);
        res = miner(user);
        if (res.attente) return; // un autre clic a déjà miné entre-temps
        await interaction.editReply(vueCoup(user, res));
      } else {
        await interaction.update(vueCoup(user, res));
      }
      surveillerEboulement(interaction, res);
      const a = annonce(user, res.minerai);
      if (a) await interaction.followUp(a);
    }
  }
}
