import {
  SlashCommandBuilder, ButtonStyle, StringSelectMenuBuilder, ModalBuilder, TextInputBuilder, TextInputStyle,
  ActionRowBuilder, LabelBuilder,
} from 'discord.js';
import { perso, sauverPerso, changerBuild, nomBuild, NB_BUILDS } from '../db.js';
import { STATS, REGLES, verifierBuild, apercu } from '../jeu/moteur.js';
import { ATTAQUES, COMPETENCES, TALENTS, attaque, competence, talent } from '../jeu/catalogue.js';
import { MODELES, modele } from '../jeu/modeles.js';
import { ULTIMES, ultime, ultimeParDefaut, VITESSES } from '../jeu/ultimes.js';
import { carte, rangee, bouton as btn, info, sub, SEP, COULEURS, barre, coutTexte, derivees, fr } from '../jeu/ui.js';

export const data = new SlashCommandBuilder()
  .setName('build')
  .setDescription('Crée ou modifie ton personnage : stats, attaque, compétences, talent');

const GROUPES = [
  { id: 'deg', court: 'Voir les compétences de dégâts', emoji: '⚔️', liste: COMPETENCES.filter((c) => c.offensive && !c.soutien) },
  { id: 'sout', court: 'Voir les compétences de soutien', emoji: '🛡️', liste: COMPETENCES.filter((c) => !c.offensive || c.soutien) },
];
const court = (t, n = 100) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);
const total = (stats) => STATS.reduce((s, st) => s + stats[st.id], 0);

function etat(p) {
  const err = verifierBuild(p);
  return err.length ? `⚠️ Il manque : ${err.join(' · ')}` : '✅ **Prêt au combat** · défie quelqu\'un avec `/duel`';
}

function onglets(p, actif) {
  const id = (a) => `build:${a}:${p.id}`;
  return rangee(
    btn(id('stats'), 'Stats', actif === 'stats' ? ButtonStyle.Primary : ButtonStyle.Secondary, '📊'),
    btn(id('kit'), 'Kit', actif === 'kit' ? ButtonStyle.Primary : ButtonStyle.Secondary, '🧰'),
    btn(id('renommer'), 'Nom', ButtonStyle.Secondary, '✏️'),
    actif === 'stats' && btn(id('zero'), 'Tout à 0', ButtonStyle.Danger, '🔄', total(p.stats) === 0),
  );
}

/** Résumé court d'un build sauvegardé (talent, stats principales). */
function resumeBuild(e) {
  if (!e || !e.talent && !Object.values(e.stats ?? {}).some(Boolean)) return 'vide · à créer';
  const t = e.talent ? talent(e.talent) : null;
  const top = STATS.filter((st) => e.stats[st.id]).sort((a, b) => e.stats[b.id] - e.stats[a.id]).slice(0, 3)
    .map((st) => `${st.abr} ${e.stats[st.id]}`).join(' · ');
  return [t && `${t.nom}`, top].filter(Boolean).join(' · ');
}

/** Menu des 3 builds sauvegardés (customId au choix : /build ou invitation de duel). */
export function menuBuilds(p, customId) {
  return rangee(new StringSelectMenuBuilder().setCustomId(customId).addOptions(
    Array.from({ length: NB_BUILDS }, (_, i) => {
      const e = p.emplacements[i];
      return {
        label: `${i + 1}. ${e?.nom ?? `Build ${i + 1}`}${i === p.actif ? ' (actif)' : ''}`,
        value: String(i), emoji: i === p.actif ? '⭐' : e ? '📁' : '➕', default: i === p.actif,
        description: court(resumeBuild(e)),
      };
    })));
}

function menuModeles(p) {
  return rangee(new StringSelectMenuBuilder()
    .setCustomId(`build:modele:${p.id}`)
    .setPlaceholder('📦 Partir d\'un modèle tout fait…')
    .addOptions(MODELES.map((m) => ({ label: m.nom, value: m.id, emoji: m.emoji, description: court(m.texte) }))));
}

/** Ce que donne une valeur de stat (affiché sous chaque choix du menu). */
function effetStat(id, n) {
  switch (id) {
    case 'for': return n ? `+${n} FOR : dégâts physiques` : 'aucun bonus de dégâts physiques';
    case 'int': return n ? `+${n} INT : dégâts magiques, soins, boucliers` : 'aucun bonus magique';
    case 'vit': return `${REGLES.pvBase + REGLES.pvParVit * n} PV`;
    case 'agi': return `${fr(REGLES.vaParAgi * n * 100)} % de vitesse d'attaque · joue en premier`;
    case 'esp': return `${REGLES.manaBase + REGLES.manaParEsp * n} Mana · -${fr(Math.min(REGLES.reducMax, REGLES.reducParEsp * n) * 100)} % de dégâts magiques subis`;
    case 'rob': return `-${fr(Math.min(REGLES.reducMax, REGLES.reducParRob * n) * 100)} % de dégâts physiques subis · ${Math.round(Math.min(REGLES.tenaMax, REGLES.tenaParRob * n) * 100)} % de Ténacité`;
    default: return '';
  }
}

function ecranStats(p, note) {
  const reste = REGLES.points - total(p.stats);
  const id = (a, s) => `build:${a}:${p.id}:${s}`;
  return [
    `### 🛠️ ${p.nom} · ${nomBuild(p)} · Stats`,
    reste > 0 ? `**${reste}** point${reste > 1 ? 's' : ''} à placer sur ${REGLES.points} · max ${REGLES.maxStat} par stat`
      : `Les ${REGLES.points} points sont placés · max ${REGLES.maxStat} par stat`,
    sub(derivees(p.stats)),
    sub(etat(p)),
    note && `> ${note}`,
    onglets(p, 'stats'),
    menuBuilds(p, `build:emplacement:${p.id}`),
    menuModeles(p),
    // Un menu par stat : on choisit directement la valeur (0 à 10), en un clic.
    ...STATS.map((s) => {
      const v = p.stats[s.id];
      const possible = v + reste;
      return rangee(new StringSelectMenuBuilder().setCustomId(id('valeur', s.id)).addOptions(
        Array.from({ length: REGLES.maxStat + 1 }, (_, n) => ({
          label: `${s.abr} ${n}  ${barre(n, REGLES.maxStat)}`,
          value: String(n), emoji: s.emoji, default: n === v,
          description: court(`${effetStat(s.id, n)}${n > possible ? ` · il te manque ${n - possible} point${n - possible > 1 ? 's' : ''}` : ''}`),
        }))));
    }),
    sub(STATS.map((s) => `${s.emoji} ${s.abr} : ${s.texte}`).join('\n')),
  ];
}

function ecranKit(p, note, groupe) {
  const a = attaque(p.attaque), t = talent(p.talent), comps = p.comps.map(competence);
  const u = ultime(p.ultime) ?? ultime(ultimeParDefaut(p.stats));
  // Liste affichée dans les deux menus de compétences (Discord limite un menu à 25 choix).
  const g = GROUPES.find((x) => x.id === groupe) ?? GROUPES.find((x) => x.liste.includes(comps[0])) ?? GROUPES[0];
  // Description + ce que ça fait avec les stats du build (talents passifs : description seule).
  const desc = (item) => {
    if (!item) return sub('à choisir');
    if (!item.effet) return sub(item.texte);
    let r = null;
    try { r = apercu({ ...p, ultime: u.id }, item); } catch { /* build incomplet */ }
    const bouts = r ? [r.degats && `**${r.degats}** dégâts`, r.soin && `**${r.soin}** PV soignés`, r.bouclier && `bouclier de **${r.bouclier}**`].filter(Boolean) : [];
    return sub(item.texte) + (bouts.length ? `\n-# ➜ avec tes stats : ${bouts.join(' · ')}` : '');
  };
  const menu = (id, placeholder, options) => rangee(new StringSelectMenuBuilder().setCustomId(id).setPlaceholder(court(placeholder, 150)).addOptions(options));
  const menuComp = (slot) => {
    const actuelle = comps[slot], autre = comps[1 - slot];
    const liste = g.liste.filter((x) => x !== autre);
    return menu(`build:comp:${p.id}:${slot}-${g.id}`,
      actuelle ? `${actuelle.nom} · ${coutTexte(actuelle)} (dans l'autre liste)` : `Choisir la compétence ${slot + 1}`,
      liste.map((x) => ({ label: court(`${x.nom} · ${coutTexte(x)}`), value: x.id, emoji: x.emoji, description: court(`${x.type} · ${x.texte}`), default: x === actuelle })));
  };
  return [
    `### 🛠️ ${p.nom} · ${nomBuild(p)} · Kit`,
    sub(etat(p)),
    note && `> ${note}`,
    onglets(p, 'kit'),
    menuBuilds(p, `build:emplacement:${p.id}`),
    SEP,
    '**🗡️ Attaque de base** · gratuite',
    menu(`build:attaque:${p.id}`, 'Choisir l\'attaque de base',
      ATTAQUES.map((x) => ({ label: `${x.nom} · ${x.type}`, value: x.id, emoji: x.emoji, description: court(x.texte), default: x.id === p.attaque }))),
    desc(a),
    SEP,
    sub(`Les deux menus ci-dessous affichent les compétences ${g.id === 'deg' ? '⚔️ **de dégâts**' : '🛡️ **de soutien et de défense**'}. Change de liste avec les boutons :`),
    rangee(GROUPES.map((x) => btn(`build:kit:${p.id}:${x.id}`, `${x.court} (${x.liste.length})`, x === g ? ButtonStyle.Primary : ButtonStyle.Secondary, x.emoji))),
    `**✨ Compétence 1**${comps[0] ? ` · ${coutTexte(comps[0])}` : ''}`,
    menuComp(0),
    desc(comps[0]),
    `**✨ Compétence 2**${comps[1] ? ` · ${coutTexte(comps[1])}` : ''}`,
    menuComp(1),
    desc(comps[1]),
    SEP,
    '**🌟 Talent passif**',
    menu(`build:talent:${p.id}`, 'Choisir le talent',
      TALENTS.map((x) => ({ label: x.nom, value: x.id, emoji: x.emoji, description: court(x.texte), default: x.id === p.talent }))),
    desc(t),
    SEP,
    `**⚡ Ultime** · 1 fois par duel, quand la jauge est pleine${p.ultime ? '' : ' · *choisi d\'office*'}`,
    menu(`build:ultime:${p.id}`, `${u.nom} (choisi d'office selon ta stat principale)`,
      ULTIMES.map((x) => ({ label: `${x.nom}${x.pour ? ` · ${x.pour.toUpperCase()}` : ''} · ${VITESSES[x.vitesse].emoji} ${x.vitesse}`, value: x.id, emoji: x.emoji, description: court(x.texte), default: x.id === p.ultime }))),
    desc(u),
  ];
}

/** L'écran de création (visible du joueur seul). */
export function ecranBuild(p, onglet = 'stats', note) {
  return carte(COULEURS.build, onglet.startsWith('kit') ? ecranKit(p, note, onglet.split(':')[1]) : ecranStats(p, note), { ephemere: true });
}

/** Onglet de départ : Kit si les stats sont faites mais pas le kit. */
const ongletDepart = (p) => (total(p.stats) === REGLES.points && verifierBuild(p).length ? 'kit' : 'stats');

export async function execute(interaction) {
  const p = perso(interaction.user, interaction.member);
  await interaction.reply(ecranBuild(p, ongletDepart(p)));
}

export async function bouton(interaction, [action, userId, arg]) {
  if (interaction.user.id !== userId) return interaction.reply(info('Ce n\'est pas ton personnage : lance `/build` pour créer le tien.'));
  const p = perso(interaction.user, interaction.member);
  const majStats = (note) => { sauverPerso(p); return interaction.update(ecranBuild(p, 'stats', note)); };
  const majKit = (note) => { sauverPerso(p); return interaction.update(ecranBuild(p, 'kit', note)); };
  const reste = REGLES.points - total(p.stats);

  switch (action) {
    case 'stats': return interaction.update(ecranBuild(p, 'stats'));
    case 'kit': return interaction.update(ecranBuild(p, `kit:${arg ?? ''}`));
    case 'plus': if (reste > 0 && p.stats[arg] < REGLES.maxStat) p.stats[arg]++; return majStats();
    case 'max': p.stats[arg] = Math.min(REGLES.maxStat, p.stats[arg] + reste); return majStats();
    case 'moins': if (p.stats[arg] > 0) p.stats[arg]--; return majStats();
    case 'zero': for (const st of STATS) p.stats[st.id] = 0; return majStats(`🔄 Stats remises à 0 : tu as ${REGLES.points} points à placer.`);
    case 'valeur': {
      const s = STATS.find((x) => x.id === arg);
      const voulu = Number(interaction.values[0]);
      const possible = p.stats[arg] + reste;
      p.stats[arg] = Math.min(voulu, possible);
      return majStats(voulu <= possible ? null : reste ? `Il ne restait que ${reste} point${reste > 1 ? 's' : ''} : ${s.emoji} ${s.abr} mis à **${p.stats[arg]}** au lieu de ${voulu}.` : `Plus aucun point libre : baisse d'abord une autre stat (ou 🔄 Tout à 0).`);
    }
    case 'modele': {
      const m = modele(interaction.values[0]);
      Object.assign(p, { stats: { ...m.stats }, attaque: m.attaque, comps: [...m.comps], talent: m.talent, ultime: m.ultime ?? null });
      // Un build qui porte encore son nom par défaut prend le nom du modèle.
      if (/^Build \d$/.test(nomBuild(p))) p.emplacements[p.actif].nom = m.nom;
      return majStats(`${m.emoji} Modèle **${m.nom}** appliqué. Modifie ce que tu veux !`);
    }
    case 'emplacement': {
      const i = Number(interaction.values[0]);
      const vide = !p.emplacements[i];
      changerBuild(p, i);
      return interaction.update(ecranBuild(p, vide ? 'stats' : ongletDepart(p),
        vide ? `➕ Nouveau build **${nomBuild(p)}** : place tes stats ou pars d'un modèle.` : `⭐ Build **${nomBuild(p)}** chargé : c'est lui qui combat maintenant.`));
    }
    case 'attaque': p.attaque = interaction.values[0]; return majKit();
    case 'comp': {
      // Un menu par emplacement ; la compétence de l'autre emplacement n'y est pas proposée (pas de doublon).
      const [slot, groupe] = arg.split('-');
      p.comps = [p.comps[0] ?? null, p.comps[1] ?? null];
      p.comps[Number(slot)] = interaction.values[0];
      sauverPerso(p);
      return interaction.update(ecranBuild(p, `kit:${groupe}`));
    }
    case 'talent': p.talent = interaction.values[0]; return majKit();
    case 'ultime': p.ultime = interaction.values[0]; return majKit();
    case 'renommer': {
      const champ = new TextInputBuilder().setCustomId('nom').setStyle(TextInputStyle.Short)
        .setMinLength(2).setMaxLength(24).setValue(p.nom).setRequired(true);
      const champBuild = new TextInputBuilder().setCustomId('build').setStyle(TextInputStyle.Short)
        .setMinLength(1).setMaxLength(20).setValue(nomBuild(p)).setRequired(true);
      const modal = new ModalBuilder().setCustomId(`build:nom:${p.id}`).setTitle('Noms');
      if (LabelBuilder) {
        modal.addLabelComponents(
          new LabelBuilder().setLabel('Nom du personnage (2 à 24 caractères)').setTextInputComponent(champ),
          new LabelBuilder().setLabel('Nom de ce build (ex. Tank, Mage…)').setTextInputComponent(champBuild),
        );
      } else {
        modal.addComponents(
          new ActionRowBuilder().addComponents(champ.setLabel('Nom du personnage (2 à 24 caractères)')),
          new ActionRowBuilder().addComponents(champBuild.setLabel('Nom de ce build')),
        );
      }
      return interaction.showModal(modal);
    }
    case 'nom': {
      const propre = (t, n) => t.replace(/[*_`~|>#@]/g, '').trim().slice(0, n);
      p.nom = propre(interaction.fields.getTextInputValue('nom'), 24) || p.nom;
      p.emplacements[p.actif].nom = propre(interaction.fields.getTextInputValue('build'), 20) || nomBuild(p);
      sauverPerso(p);
      return interaction.update(ecranBuild(p, ongletDepart(p), `✏️ **${p.nom}** · build **${nomBuild(p)}**`));
    }
  }
}
