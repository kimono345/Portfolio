import { SlashCommandBuilder, ButtonStyle } from 'discord.js';
import { perso, persoExiste, nomBuild } from '../db.js';
import { verifierBuild } from '../jeu/moteur.js';
import { carte, rangee, bouton as btn, info, sub, SEP, COULEURS, statsTexte, derivees, kitTexte } from '../jeu/ui.js';

export const data = new SlashCommandBuilder()
  .setName('profil')
  .setDescription('Fiche d\'un personnage : stats, kit et victoires')
  .addUserOption((o) => o.setName('joueur').setDescription('Le joueur à regarder (toi par défaut)'));

export function ecranProfil(p, { vuPar } = {}) {
  const parties = p.victoires + p.defaites;
  const ratio = parties ? `${Math.round((p.victoires / parties) * 100)} % de victoires` : 'aucun duel';
  const pret = !verifierBuild(p).length;
  const soi = vuPar === p.id;
  return carte(COULEURS.build, [
    `### 🛡️ ${p.nom} · 📁 ${nomBuild(p)}`,
    sub(`<@${p.id}> · 🏆 ${p.victoires} V · 💀 ${p.defaites} D · ${ratio}`),
    SEP,
    statsTexte(p.stats),
    sub(derivees(p.stats)),
    SEP,
    kitTexte(p),
    !pret && sub('⚠️ Personnage incomplet : pas encore prêt au combat'),
    rangee(
      soi && btn(`profil:build:${p.id}`, 'Modifier', ButtonStyle.Secondary, '🛠️'),
      !soi && pret && btn(`duel:defier:${p.id}`, `Défier ${p.nom}`, ButtonStyle.Danger, '⚔️'),
    ),
  ]);
}

export async function execute(interaction) {
  const cible = interaction.options.getUser('joueur') ?? interaction.user;
  if (cible.bot) return interaction.reply(info('Les bots n\'ont pas de personnage.'));
  const p = cible.id === interaction.user.id ? perso(interaction.user, interaction.member) : persoExiste(cible.id);
  if (!p) return interaction.reply(info(`<@${cible.id}> n'a pas encore créé de personnage (\`/build\`).`));
  await interaction.reply(ecranProfil(p, { vuPar: interaction.user.id }));
}

export async function bouton(interaction, [action, userId]) {
  if (action !== 'build') return;
  if (interaction.user.id !== userId) return interaction.reply(info('Lance `/build` pour modifier ton propre personnage.'));
  const { ecranBuild } = await import('./build.js');
  await interaction.reply(ecranBuild(perso(interaction.user, interaction.member)));
}
