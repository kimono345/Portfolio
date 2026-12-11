import { PIECE } from '../jeu/icones.js';
import { SlashCommandBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder } from 'discord.js';
import { charger, stats } from '../jeu/moteur.js';
import { verrou } from '../jeu/deblocage.js';
import {
  listeTalismans, equiper, desequiper, fondre, ameliorer, sertir, desertir, gemmesDisponibles,
} from '../jeu/talismans.js';
import {
  QUALITES, PANOPLIES, GEMMES, NB_EMPLACEMENTS, NIVEAU_MAX, puissance, coutAmelioration, prixFonte,
} from '../jeu/equipement.js';
import { MINERAIS, COUCHES } from '../jeu/donnees.js';
import { carte, section, rangee, menuNav, entete, note as encadre, ephemere, SEP, sub, abr, info } from '../jeu/ui.js';

export const data = new SlashCommandBuilder()
  .setName('talismans')
  .setDescription('Équipe, sertis et améliore tes talismans');

const nom = (t) => `${t.def.emoji} ${t.def.nom}${t.niveau ? ` +${t.niveau}` : ''}`;
const gemmes = (t) => {
  const places = QUALITES[t.rarete].gemmes;
  if (!places) return '';
  return [...t.gemmes.map((g) => MINERAIS.get(g).emoji), ...Array(places - t.gemmes.length).fill('◻️')].join('');
};

export function vue(user, { note, selection } = {}) {
  const j = charger(user);
  const tous = listeTalismans(user.id);
  const equipes = tous.filter((t) => t.equipe);
  const st = stats(j);
  const choisi = tous.find((t) => String(t.id) === String(selection));

  const blocs = [entete(user.id, '📿 Talismans', `${equipes.length} / ${NB_EMPLACEMENTS} équipés · ${tous.length} au total`), encadre(note), SEP];
  for (let i = 0; i < NB_EMPLACEMENTS; i++) {
    const t = equipes[i];
    blocs.push(t
      ? section(`${QUALITES[t.rarete].emoji} **${nom(t)}** ${gemmes(t)}\n${sub(t.def.effet(puissance(t)))}`,
        new ButtonBuilder().setCustomId(`talismans:retirer:${user.id}:${t.id}`).setLabel('Retirer').setStyle(ButtonStyle.Secondary))
      : sub('◻️ Emplacement libre'));
  }
  const actives = Object.entries(st.panoplies).filter(([, n]) => n >= 2);
  for (const [id, n] of actives) {
    const p = PANOPLIES[id];
    blocs.push(`${p.emoji} **Panoplie ${p.nom} ${n}/3** · ${p.bonus2.texte}${n >= 3 ? ` · ${p.bonus3.texte}` : ''}`);
  }
  blocs.push(SEP);

  if (!tous.length) blocs.push(sub('Tu n\'as aucun talisman. Forge-en un à l\'🔨 Établi, onglet Forge.'));
  else {
    blocs.push(rangee(new StringSelectMenuBuilder().setCustomId(`talismans:voir:${user.id}`)
      .setPlaceholder(`📦 Tes talismans (${tous.length}) · en choisir un…`)
      .addOptions(tous.slice(0, 25).map((t) => ({
        label: `${t.def.nom}${t.niveau ? ` +${t.niveau}` : ''}${t.equipe ? ' · équipé' : ''}`.slice(0, 100),
        description: `${QUALITES[t.rarete].nom} · ${t.def.effet(puissance(t))}`.slice(0, 100),
        emoji: t.def.emoji, value: String(t.id), default: choisi?.id === t.id,
      })))));
  }

  if (choisi) {
    const q = QUALITES[choisi.rarete];
    const pan = PANOPLIES[choisi.def.panoplie];
    const cout = choisi.niveau < NIVEAU_MAX ? coutAmelioration(choisi) : null;
    const mCout = cout && MINERAIS.get(cout.minerai);
    const id = `${user.id}:${choisi.id}`;
    blocs.push(
      `${q.emoji} **${nom(choisi)}**`,
      `**${choisi.def.effet(puissance(choisi))}**`,
      sub(`${q.nom}${choisi.equipe ? ' · équipé' : ''}`),
      sub(`${pan.emoji} Panoplie ${pan.nom} · 2 : ${pan.bonus2.texte} · 3 : ${pan.bonus3.texte}`),
      q.gemmes
        ? sub(`💎 Gemmes ${choisi.gemmes.length}/${q.gemmes} : ${choisi.gemmes.map((g) => `${MINERAIS.get(g).emoji} ${GEMMES[g].texte}`).join(' · ') || 'aucune'}`)
        : sub('💎 Pas d\'emplacement de gemme (qualité Commun)'),
      sub(cout
        ? `⬆️ Vers +${choisi.niveau + 1} : ${abr(cout.prix)} ${PIECE} + ${cout.qte} ${mCout.emoji} ${mCout.nom} · réussite ${Math.round(cout.chance * 100)} %`
        : '⬆️ Niveau maximum atteint'),
      rangee(
        choisi.equipe
          ? new ButtonBuilder().setCustomId(`talismans:retirer:${id}`).setLabel('Retirer').setStyle(ButtonStyle.Secondary)
          : new ButtonBuilder().setCustomId(`talismans:equiper:${id}`).setLabel('Équiper').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId(`talismans:ameliorer:${id}`).setLabel(cout ? `Améliorer · ${Math.round(cout.chance * 100)} %` : 'Niveau max')
          .setEmoji('⬆️').setStyle(ButtonStyle.Primary).setDisabled(!cout),
        // Fondre seulement un talisman rangé (on ne fond pas par erreur ce qu'on porte)
        !choisi.equipe && new ButtonBuilder().setCustomId(`talismans:fondre:${id}`).setLabel(`Fondre · +${abr(prixFonte(choisi))} 🪙`)
          .setStyle(ButtonStyle.Danger),
      ),
    );
    // Un seul menu pour les gemmes : sertir (s:gemme) ou retirer (r:index)
    const libres = q.gemmes - choisi.gemmes.length;
    const options = [
      ...(libres > 0 ? gemmesDisponibles(user.id) : []).map((g) => ({
        label: `Sertir : ${g.nom} (×${g.qte})`, description: g.texte, emoji: g.emoji, value: `s:${g.id}` })),
      ...choisi.gemmes.map((g, i) => ({
        label: `Retirer : ${MINERAIS.get(g).nom} (détruite)`, description: GEMMES[g].texte, emoji: '🗑️', value: `r:${i}` })),
    ].slice(0, 25);
    if (options.length) {
      blocs.push(rangee(new StringSelectMenuBuilder().setCustomId(`talismans:gemme:${id}`)
        .setPlaceholder(`💎 Gemmes · ${choisi.gemmes.length} / ${q.gemmes} serties…`).addOptions(options)));
    }
  }
  blocs.push(SEP, menuNav(user.id, 'talismans'));
  return carte(choisi ? QUALITES[choisi.rarete].couleur : COUCHES[j.couche].couleur, blocs);
}

export async function execute(interaction) {
  const ferme = verrou(charger(interaction.user), 'talismans');
  if (ferme) return interaction.reply(info(ferme));
  await interaction.reply(ephemere(vue(interaction.user)));
}

export async function bouton(interaction, [action, proprietaire, tid]) {
  const user = interaction.user;
  if (user.id !== proprietaire) return interaction.reply(info('Ouvre tes propres `/talismans` !'));
  if (action === 'ouvrir') return interaction.update(vue(user));
  if (action === 'voir') return interaction.update(vue(user, { selection: interaction.values[0] }));

  let res, note;
  switch (action) {
    case 'equiper': res = equiper(user, tid); note = res.talisman && `✅ **${nom(res.talisman)}** équipé`; break;
    case 'retirer': res = desequiper(user, tid); note = res.talisman && `➖ **${nom(res.talisman)}** retiré`; break;
    case 'ameliorer':
      res = ameliorer(user, tid);
      note = res.talisman && (res.reussi ? `⬆️ **Réussi !** Passage à **+${res.talisman.niveau}**` : '💥 **Échec…** Matériaux perdus, le talisman n\'a rien.');
      break;
    case 'fondre': res = fondre(user, tid); note = res.talisman && `🔥 Fondu · +${abr(res.gain)} ${PIECE}`; break;
    case 'gemme': {
      const [type, valeur] = interaction.values[0].split(':');
      if (type === 's') { res = sertir(user, tid, valeur); note = res.gemme && `💎 ${res.gemme.emoji} ${res.gemme.nom} serti`; }
      else { res = desertir(user, tid, valeur); note = res.gemme && `🗑️ ${res.gemme.emoji} ${res.gemme.nom} retiré et détruit`; }
      break;
    }
    default: return;
  }
  if (res.erreur) return interaction.reply(info(res.erreur));
  await interaction.update(vue(user, { note, selection: action === 'fondre' ? null : tid }));
}
