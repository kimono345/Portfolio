import { PIECE } from '../jeu/icones.js';
import { SlashCommandBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { charger, barre } from '../jeu/moteur.js';
import { verrou } from '../jeu/deblocage.js';
import { talentsDe } from '../jeu/stats.js';
import { choisirVoie, monterTalent, changerVoie, pointsLibres, pointsTotal } from '../jeu/talismans.js';
import { VOIES, NIVEAU_VOIE, RANG_MAX, prixChangementVoie } from '../jeu/equipement.js';
import { niveau, COUCHES } from '../jeu/donnees.js';
import { carte, section, rangee, menuNav, entete, note as encadre, ephemere, SEP, sub, abr, info } from '../jeu/ui.js';

export const data = new SlashCommandBuilder()
  .setName('talents')
  .setDescription('Choisis ta voie (Colosse, Éclair, Magnat) et place tes points de talent');

export function vue(user, { note, confirmer } = {}) {
  const j = charger(user);
  const niv = niveau(j.xp);
  const couleur = COUCHES[j.couche].couleur;

  // ── Pas encore de voie : présentation des 3 voies
  if (!j.voie) {
    const ouvert = niv >= NIVEAU_VOIE;
    const blocs = [entete(user.id, '🌳 Choisis ta voie', ouvert ? '1 point de talent par niveau · tu pourras changer plus tard (payant)'
      : `🔒 Se débloque au niveau ${NIVEAU_VOIE} · tu es niveau ${niv}`), encadre(note)];
    for (const [id, v] of Object.entries(VOIES)) {
      const texte = `${v.emoji} **${v.nom}** · ${v.base}\n${sub(v.desc)}\n${sub(`Talents : ${v.talents.map((t) => `${t.emoji} ${t.nom}`).join(' · ')} · Ultime : ${v.ultime.emoji} ${v.ultime.nom}`)}`;
      blocs.push(SEP, section(texte, ouvert && new ButtonBuilder().setCustomId(`talents:choisir:${user.id}:${id}`).setLabel('Choisir').setStyle(ButtonStyle.Primary)));
    }
    blocs.push(SEP, menuNav(user.id, 'talents'));
    return carte(couleur, blocs);
  }

  // ── Voie choisie : talents
  const v = VOIES[j.voie];
  const rangs = talentsDe(j);
  const libres = pointsLibres(j);
  const ultime = v.talents.every((t) => (rangs[t.id] ?? 0) >= RANG_MAX);
  const prix = prixChangementVoie(niv);

  const blocs = [entete(user.id, `${v.emoji} Voie du ${v.nom}`, v.base), encadre(note), SEP,
    libres ? `✨ **${libres} point${libres > 1 ? 's' : ''} à placer**` : sub(`Tous tes points sont placés (${pointsTotal(j)}) · 1 de plus à chaque niveau`)];
  for (const t of v.talents) {
    const r = rangs[t.id] ?? 0;
    const detail = r >= RANG_MAX ? t.effet(r) : r ? `${t.effet(r)} → ${t.effet(r + 1)}` : `Rang 1 : ${t.effet(1)}`;
    blocs.push(section(`${t.emoji} **${t.nom}** · ${barre(r / RANG_MAX, RANG_MAX)} ${r}/${RANG_MAX}\n${sub(detail)}`,
      new ButtonBuilder().setCustomId(`talents:monter:${user.id}:${t.id}`).setLabel(r >= RANG_MAX ? 'Max' : '+1')
        .setStyle(r >= RANG_MAX ? ButtonStyle.Secondary : ButtonStyle.Success).setDisabled(r >= RANG_MAX || libres < 1)));
  }
  blocs.push(`${v.ultime.emoji} **Ultime : ${v.ultime.nom}** ${ultime ? '· ✅ actif' : '· 🔒'}`,
    sub(ultime ? v.ultime.effet : `${v.ultime.effet} · se débloque quand les 3 talents sont au maximum`), SEP);

  if (confirmer) {
    blocs.push(`⚠️ **Changer de voie pour ${abr(prix)} ${PIECE} ?**`, sub('Tes points seront remis à zéro et tu choisiras une nouvelle voie.'),
      rangee(
        new ButtonBuilder().setCustomId(`talents:confirmer:${user.id}`).setLabel(`Confirmer · ${abr(prix)} 🪙`).setStyle(ButtonStyle.Danger).setDisabled(j.argent < prix),
        new ButtonBuilder().setCustomId(`talents:annuler:${user.id}`).setLabel('Annuler').setStyle(ButtonStyle.Secondary),
      ));
  } else {
    blocs.push(section(sub(`Changer de voie coûte ${abr(prix)} ${PIECE}`),
      new ButtonBuilder().setCustomId(`talents:changer:${user.id}`).setLabel('Changer de voie').setEmoji('🔄').setStyle(ButtonStyle.Secondary)));
  }
  blocs.push(menuNav(user.id, 'talents'));
  return carte(couleur, blocs);
}

export async function execute(interaction) {
  const ferme = verrou(charger(interaction.user), 'talents');
  if (ferme) return interaction.reply(info(ferme));
  await interaction.reply(ephemere(vue(interaction.user)));
}

export async function bouton(interaction, [action, proprietaire, arg]) {
  const user = interaction.user;
  if (user.id !== proprietaire) return interaction.reply(info('Ouvre tes propres `/talents` !'));

  switch (action) {
    case 'ouvrir': return interaction.update(vue(user));
    case 'changer': return interaction.update(vue(user, { confirmer: true }));
    case 'annuler': return interaction.update(vue(user));
    case 'choisir': {
      const r = choisirVoie(user, arg);
      if (r.erreur) return interaction.reply(info(r.erreur));
      await interaction.update(vue(user, { note: `${r.voie.emoji} Tu suis désormais la **voie du ${r.voie.nom}** !` }));
      return interaction.followUp(`${r.voie.emoji} **${user.username}** suit désormais la **voie du ${r.voie.nom}** !`);
    }
    case 'monter': {
      const r = monterTalent(user, arg);
      if (r.erreur) return interaction.reply(info(r.erreur));
      let note = `${r.talent.emoji} **${r.talent.nom}** passe au rang ${r.rang}`;
      if (r.ultime) note += `\n${r.ultime.emoji} **Ultime débloqué : ${r.ultime.nom} !**`;
      return interaction.update(vue(user, { note }));
    }
    case 'confirmer': {
      const r = changerVoie(user);
      if (r.erreur) return interaction.reply(info(r.erreur));
      return interaction.update(vue(user, { note: `🔄 Voie abandonnée · −${abr(r.prix)} ${PIECE}. Choisis-en une nouvelle !` }));
    }
  }
}
