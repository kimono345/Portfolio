import { SlashCommandBuilder, ButtonStyle, ButtonBuilder } from 'discord.js';
import { randomUUID } from 'node:crypto';
import { perso, persoExiste, enregistrerResultat, changerBuild, nomBuild } from '../db.js';
import {
  creerDuel, debutTour, resoudreTour, actionsDispo, doitChoisir, verifierBuild, abandon, cout,
  rareteTirage, offrirBoosts, choisirBoost, effetActif, choixIA, EFFETS, REGLES,
  etapeDuTour, objetsProposes, choisirObjet, choixObjetIA, rage, jaugeMax, jaugePct, vitesseAttaque, fiche, STATS,
} from '../jeu/moteur.js';
import { objet as objetDe, CATEGORIES } from '../jeu/objets.js';
import { StringSelectMenuBuilder } from 'discord.js';
import { MODELES, modele } from '../jeu/modeles.js';
import { boost, RARETES } from '../jeu/boosts.js';
import { VITESSES } from '../jeu/ultimes.js';
import { talent } from '../jeu/catalogue.js';
import {
  carte, rangee, bouton as btn, section, info, sub, SEP, COULEURS, teinte, TEINTES, blocAnsi, largeur, caler, teintePV, barreTeinte, barreFine, fr,
} from '../jeu/ui.js';

export const data = new SlashCommandBuilder()
  .setName('duel')
  .setDescription('Défie un joueur en duel 1 contre 1 au tour par tour')
  .addUserOption((o) => o.setName('adversaire').setDescription('Qui veux-tu affronter ?').setRequired(true));

const TOUR_MS = 60_000;         // temps pour choisir son action (ou son boost)
const INVITATION_MS = 120_000;  // temps pour accepter un défi
const INACTIF_MAX = 3;          // tours sans jouer d'affilée → abandon

const invitations = new Map(); // id → { id, a, b, message, minuteur }
const duels = new Map();       // id → D (voir demarrer)
const archives = new Map();    // duels terminés, gardés un moment pour le bouton « Détail du tour »
const ARCHIVE_MS = 30 * 60_000;
const enDuel = new Map();      // userId → id du duel en cours

const unix = (ms) => Math.floor(ms / 1000);

// ─── Invitation ─────────────────────────────────────────────────────────────

function verifier(a, b) {
  if (a.id === b.id) return 'Tu ne peux pas te défier toi-même.';
  if (enDuel.has(a.id)) return 'Tu es déjà en plein duel.';
  if (enDuel.has(b.id)) return `**${b.nom}** est déjà en plein duel.`;
  const ea = verifierBuild(a);
  if (ea.length) return `Ton personnage n'est pas prêt (${ea.join(', ')}). Termine-le avec \`/build\`.`;
  const eb = verifierBuild(b);
  if (eb.length) return `Le personnage de **${b.nom}** n'est pas prêt : il doit le terminer avec \`/build\`.`;
  return null;
}

const resume = (p) => `${p.nom} · 📁 ${nomBuild(p)} · ${talent(p.talent)?.emoji ?? '❔'} ${talent(p.talent)?.nom ?? 'sans talent'} · ${p.victoires} V / ${p.defaites} D`;

function ecranInvitation(inv, fin) {
  const { a, b } = inv;
  if (fin) return carte(COULEURS.neutre, [`### ⚔️ Défi ${fin}`, sub(`${a.nom} contre ${b.nom}`)]);
  return carte(COULEURS.arene, [
    `### ⚔️ <@${a.id}> défie <@${b.id}> !`,
    `**${resume(a)}**\ncontre\n**${resume(b)}**`,
    sub(`<@${b.id}> peut accepter · expire <t:${unix(inv.expire)}:R>`),
    rangee(
      btn(`duel:accepter:${inv.id}`, 'Accepter', ButtonStyle.Success, '⚔️'),
      btn(`duel:refuser:${inv.id}`, 'Refuser', ButtonStyle.Secondary),
      btn(`duel:builds:${inv.id}`, 'Changer de build', ButtonStyle.Secondary, '📁'),
    ),
  ]);
}

/** Envoie un défi de a vers b (depuis /duel, /profil ou « Revanche »). */
async function inviter(interaction, cibleUser, cibleMember) {
  if (cibleUser.id === interaction.client.user.id) return entrainer(interaction, {});
  if (cibleUser.bot) return interaction.reply(info('Ce bot ne sait pas se battre. Pour affronter VirtualArena, utilise `/entrainement`.'));
  const a = perso(interaction.user, interaction.member);
  const b = cibleUser.id === a.id ? a : (persoExiste(cibleUser.id) ?? perso(cibleUser, cibleMember));
  const err = verifier(a, b);
  if (err) return interaction.reply(info(`❌ ${err}`));
  for (const inv of invitations.values()) {
    if (inv.a.id === a.id && inv.b.id === b.id) return interaction.reply(info('Tu as déjà envoyé un défi à ce joueur : attends sa réponse.'));
  }
  const inv = { id: randomUUID().slice(0, 8), a, b, expire: Date.now() + INVITATION_MS };
  invitations.set(inv.id, inv);
  const rep = await interaction.reply({ ...ecranInvitation(inv), allowedMentions: { users: [b.id] }, withResponse: true });
  inv.message = rep.resource?.message;
  inv.minuteur = setTimeout(() => {
    if (!invitations.delete(inv.id)) return;
    inv.message?.edit(ecranInvitation(inv, 'expiré')).catch(() => {});
  }, INVITATION_MS);
}

// ─── Affichage du duel ──────────────────────────────────────────────────────

/** Les deux combattants, dans un bloc en couleurs : barres de PV (vert / jaune / rouge), PV perdus ce tour, effets. */
function blocCombattants(D) {
  const d = D.d;
  const lignes = [];
  d.j.forEach((f, i) => {
    const t = talent(f.talent);
    const compteur = f.talent === 'conquerant' ? ` ${f.c.conquerant}/5`
      : f.talent === 'electrocution' && f.c.electroDernier === d.tour - 1 ? ` ${f.c.electro}/3` : '';
    const objets = f.objets.map((id) => objetDe(id).emoji).join('');
    const augments = f.augments.map((id) => boost(id).emoji).join('');
    const boosts = [objets, augments].filter(Boolean).join(' · ');
    lignes.push(`${teinte('nom', f.nom)} ${teinte('info', `· ${t.emoji} ${t.nom}${compteur}${boosts ? ` · ${boosts}` : ''}`)}`);

    const bouclier = f.boucliers.reduce((s, b) => s + b.montant, 0);
    const { perdu, soins, absorbe } = f.flux;
    const pv = `${String(f.pv).padStart(4)}/${f.pvMax}`;
    lignes.push(`❤️ ${barreFine(f.pv, f.pvMax, teintePV(f.pv, f.pvMax), { perdu: D.avant ? perdu : 0, bouclier })} ${caler(pv, 9)}`
      + (bouclier ? ` ${teinte('bouclier', `🔮${bouclier}`)}` : '')
      + (D.avant && (perdu || soins || absorbe)
        ? `  ${[perdu && teinte('deg', `-${perdu}`), soins && teinte('soin', `+${soins}`), absorbe && teinte('bouclier', `🔮-${absorbe}`)].filter(Boolean).join(' ')}`
        : '')
      + (f.pv <= 0 ? `  ${teinte('deg', '💀 K.O.')}` : ''));
    const va = Math.round(100 * vitesseAttaque(d, f));
    lignes.push(`🔷 ${barreFine(f.mana, f.manaMax, TEINTES.mana)} ${String(f.mana).padStart(4)}/${f.manaMax}${va ? `  ${teinte('info', `⏩ VA ${va} %`)}` : ''}`);
    if (f.ultime) {
      lignes.push(`⚡ ${f.ultUtilise ? teinte('info', `${f.ultime.emoji} ${f.ultime.nom} utilisé`)
        : jaugePct(f) >= 100 ? teinte('bonus', `${f.ultime.emoji} ${f.ultime.nom} : ULTIME PRÊT`)
          : `${barreTeinte(f.jauge, jaugeMax(f), '1;33')} ${String(jaugePct(f)).padStart(3)} % ${teinte('info', `${f.ultime.nom} ${VITESSES[f.ultime.vitesse].emoji}`)}`}`);
    }

    const effets = [];
    if (f.etourdi) effets.push(teinte('effet', '💫 étourdi'));
    if (f.passe) effets.push(teinte('effet', '😮‍💨 épuisé'));
    for (const [nom, e] of Object.entries(f.effets)) {
      if (!EFFETS[nom] || !effetActif(d, f, nom)) continue;
      effets.push(teinte(EFFETS[nom].mal ? 'effet' : 'bonus', `${EFFETS[nom].emoji} ${EFFETS[nom].nom} ${e.fin - d.tour + 1}`));
    }
    if (effets.length) lignes.push(`   ${effets.join(teinte('info', ' · '))}`);
    if (i === 0) lignes.push('');
  });
  return blocAnsi(lignes);
}

const instantane = (f) => ({ pv: f.pv, pvMax: f.pvMax, mana: f.mana, manaMax: f.manaMax, bouclier: f.boucliers.reduce((t, b) => t + b.montant, 0) });

/** Range le tour qui vient de se jouer (actions + dégâts du début du tour suivant) dans l'historique. */
function archiver(D) {
  if (!D.tourJournal || D.historique.at(-1)?.tour === D.tourJournal) return;
  D.historique.push({
    tour: D.tourJournal, ordre: D.ordre, lignes: D.journal.slice(),
    j: D.d.j.map((f, i) => ({ nom: f.nom, avant: D.avant?.[i], apres: instantane(f), flux: { ...f.flux } })),
  });
}

const boutonDetail = (D) => {
  const h = D.historique.at(-1);
  return h && btn(`duel:detail:${D.id}:${h.tour}`, `Détail du tour ${h.tour}`, ButtonStyle.Secondary, '📜');
};

const LIBELLES = { deg: 'dégâts', soin: 'soin', bouclier: 'bouclier', mana: '', effet: '', info: '' };

/** Tout ce qui s'est passé pendant un tour, ligne par ligne, avec la source de chaque valeur, puis le bilan. */
function ecranDetail(D, tour) {
  const h = D.historique.find((x) => x.tour === tour) ?? D.historique.at(-1);
  const [A, B] = D.d.j;
  const lignes = [];
  for (const l of h.lignes) {
    if (l.texte) { lignes.push(teinte(l.k, l.texte)); continue; }
    const cout = l.cout && (l.cout.pv ? ` (${l.cout.pv} PV)` : l.cout.mana ? ` (${l.cout.mana} Mana)` : '');
    lignes.push(`${teinte('nom', l.acteur)} · ${l.action}${cout ? teinte('mana', cout) : ''}`);
    if (!l.parts.length) lignes.push(`   ${teinte('info', 'aucun effet')}`);
    for (const p of l.parts) {
      const lib = p.src ?? LIBELLES[p.k] ?? '';
      lignes.push(`   ${teinte(p.k, p.t)}${lib ? `${' '.repeat(Math.max(2, 12 - largeur(p.t)))}${lib}` : ''}`);
    }
  }
  const wNom = Math.max(...h.j.map((x) => largeur(x.nom))) + 2;
  const bilan = h.j.flatMap((x) => {
    const a = x.avant, b = x.apres, f = x.flux;
    const vals = [f.perdu && teinte('deg', `-${f.perdu} PV`), f.soins && teinte('soin', `+${f.soins} PV`), f.absorbe && teinte('bouclier', `🔮 ${f.absorbe} absorbés`)].filter(Boolean);
    return [
      `${teinte('nom', caler(x.nom, wNom))}❤️ ${a ? `${a.pv} → ` : ''}${b.pv}/${b.pvMax}  ${vals.join(' ') || teinte('info', 'aucun changement')}`,
      `${' '.repeat(wNom)}🔷 ${a ? `${a.mana} → ` : ''}${b.mana}/${b.manaMax}${b.bouclier ? `  ${teinte('bouclier', `🔮 ${b.bouclier} restant`)}` : ''}`,
    ];
  });
  const idx = D.historique.indexOf(h);
  const prec = D.historique[idx - 1], suiv = D.historique[idx + 1];
  return carte(COULEURS.arene, [
    `### 📜 Tour ${h.tour} · ${A.nom} vs ${B.nom}`,
    h.ordre ? sub(`⚡ ${h.ordre.premier} agit en premier · ${h.ordre.raison}`) : null,
    blocAnsi(lignes.length ? lignes : [teinte('info', 'Rien ne s\'est passé.')]),
    sub('Bilan du tour (début → fin)'),
    blocAnsi(bilan),
    sub('Les dégâts de brûlure et de poison du début du tour suivant sont comptés ici.'),
    rangee(
      btn(`duel:detail:${D.id}:${prec?.tour ?? 0}:nav`, 'Tour précédent', ButtonStyle.Secondary, '◀️', !prec),
      btn(`duel:detail:${D.id}:${suiv?.tour ?? 0}:nav`, 'Tour suivant', ButtonStyle.Secondary, '▶️', !suiv),
      // Lien vers le message du combat : un clic y ramène directement dans le salon.
      D.message?.url && new ButtonBuilder().setStyle(ButtonStyle.Link).setURL(D.message.url).setLabel('Retour au combat').setEmoji('⚔️'),
    ),
  ].filter(Boolean), { ephemere: true });
}

const pc = (x) => `${Math.round(100 * x)} %`;

/** Fiche « Stats » : ce que valent les deux combattants en ce moment (stats, résistances, objets, boosts, effets). */
function ecranStats(D) {
  const d = D.d;
  const blocs = [`### 📊 Stats actuelles · tour ${d.tour}`];
  for (const f of d.j) {
    const v = fiche(d, f);
    const lignes = [teinte('nom', f.nom)];
    const cases = STATS.map((s) => {
      const diff = v.stats[s.id] - f.base[s.id];
      return `${s.emoji} ${s.abr} ${String(v.stats[s.id]).padStart(2)}${diff ? teinte(diff > 0 ? 'soin' : 'deg', ` ${diff > 0 ? '+' : ''}${diff}`) : ''}`;
    });
    lignes.push(cases.slice(0, 3).join('   '), cases.slice(3).join('   '));
    lignes.push(`❤️ ${f.pv}/${f.pvMax} PV   🔷 ${f.mana}/${f.manaMax} Mana (+${pc(v.regen)}/tour)`);
    lignes.push(`🛡️ Résistance phys. ${pc(v.resPhys)} · mag. ${pc(v.resMag)} · Ténacité ${pc(v.tenacite)}`);
    lignes.push(`⏩ VA ${pc(v.va)}   🗡️ attaques +${pc(v.bonusBase)}   ✨ compétences +${pc(v.bonusComp)}`);
    blocs.push(blocAnsi(lignes));
    const t = talent(f.talent);
    const extras = [
      t && `${t.emoji} **${t.nom}** · ${t.texte}`,
      ...f.objets.map((id) => { const o = objetDe(id); return `${o.emoji} **${o.nom}** · ${o.texte}`; }),
      ...f.augments.map((id) => { const b = boost(id); return `${b.emoji} **${b.nom}** (${RARETES[b.rarete]?.nom ?? b.rarete}) · ${b.texte}`; }),
    ].filter(Boolean);
    const effets = Object.entries(f.effets).filter(([nom]) => EFFETS[nom] && effetActif(d, f, nom))
      .map(([nom, e]) => `${EFFETS[nom].emoji} ${EFFETS[nom].nom} (${e.fin - d.tour + 1} t.)`);
    if (f.etourdi) effets.unshift('💫 étourdi');
    blocs.push((extras.length ? extras : ['Aucun objet ni boost']).map(sub).join('\n'));
    if (effets.length) blocs.push(sub(`Effets : ${effets.join(' · ')}`));
    blocs.push(SEP);
  }
  blocs.pop();
  blocs.push(sub('Résistances et bonus calculés contre l\'adversaire actuel. Le bonus de dégâts compte les talents et effets actifs.'));
  blocs.push(rangee(
    btn(`duel:stats:${D.id}:nav`, 'Actualiser', ButtonStyle.Secondary, '🔄'),
    D.message?.url && new ButtonBuilder().setStyle(ButtonStyle.Link).setURL(D.message.url).setLabel('Retour au combat').setEmoji('⚔️'),
  ));
  return carte(COULEURS.arene, blocs, { ephemere: true });
}

/** Boutons d'action d'un joueur (visibles par tous, cliquables par lui seul ; le choix reste secret). */
function rangeeActions(D, i) {
  const f = D.d.j[i];
  return rangee(actionsDispo(D.d, f).map((a) => {
    if (a.id === 'ult') {
      const pret = a.ok;
      return btn(`duel:act:${D.id}:${i}:ult`, pret ? `${a.item.nom} · ULTIME` : `${a.item.nom} · ⚡ ${jaugePct(f)} %`, pret ? ButtonStyle.Success : ButtonStyle.Secondary, a.item.emoji, !pret);
    }
    const c = cout(f, a.item);
    const prix = a.raison === 'recharge' ? ` · ⏳ ${f.cd[a.item.id]}` : c.pv ? ` · ${c.pv} PV` : c.mana ? ` · ${c.mana}` : '';
    return btn(`duel:act:${D.id}:${i}:${a.id}`, `${a.item.nom}${prix}`, a.id === 'attaque' ? ButtonStyle.Secondary : ButtonStyle.Primary, a.item.emoji, !a.ok);
  }));
}

/** Carte du choix des boosts : elle remplace le combat le temps du choix, puis redevient le combat. */
function ecranBoosts(D) {
  const d = D.d, r = RARETES[D.rarete];
  const blocs = [
    `### 🎁 Boost ${r.emoji} ${r.nom}`,
    sub(`${d.j.map((f) => `${f.nom} ${f.pv}/${f.pvMax} PV`).join(' · ')} · tour ${d.tour}`),
    `Choisis **1 boost** : il reste actif jusqu'à la fin du duel. Fin <t:${unix(D.limite)}:R>`,
  ];
  d.j.forEach((f, i) => {
    blocs.push(SEP);
    if (D.boostPris[i]) { blocs.push(`✅ **${f.nom}** a choisi`); return; }
    blocs.push(`👉 **${f.nom}**`);
    for (const id of D.offres[i]) {
      const b = boost(id);
      const autre = b.rarete !== D.rarete ? ` · ${RARETES[b.rarete].emoji}` : '';
      blocs.push(section(`${b.emoji} **${b.nom}**${autre}\n${sub(b.texte)}`, btn(`duel:pick:${D.id}:${i}:${id}`, 'Choisir', ButtonStyle.Success)));
    }
    blocs.push(rangee(btn(`duel:relancer:${D.id}:${i}`, `Relancer · ${f.relances}`, ButtonStyle.Secondary, '🎲', f.relances <= 0)));
  });
  return carte(COULEURS.victoire, blocs);
}

/** Carte du choix d'objet : chacun choisit dans une liste, en secret. */
function ecranObjets(D) {
  const d = D.d, cat = CATEGORIES[D.etape];
  const blocs = [
    `### ${cat.emoji} ${cat.nom}`,
    sub(`${d.j.map((f) => `${f.nom} ${f.pv}/${f.pvMax} PV`).join(' · ')} · tour ${d.tour}`),
    `Choisis **1 objet** dans la liste : il reste jusqu'à la fin du duel. Fin <t:${unix(D.limite)}:R> (sinon choix automatique)`,
  ];
  d.j.forEach((f, i) => {
    blocs.push(SEP);
    const deja = f.objets.map((id) => { const o = objetDe(id); return `${o.emoji} ${o.nom}`; }).join(' · ');
    if (D.boostPris[i]) { blocs.push(`✅ **${f.nom}** a choisi`); return; }
    blocs.push(`👉 **${f.nom}**${deja ? `\n${sub(`Déjà équipé : ${deja}`)}` : ''}`);
    blocs.push(rangee(new StringSelectMenuBuilder()
      .setCustomId(`duel:objet:${D.id}:${i}`)
      .setPlaceholder(`${cat.emoji} Choisir ${D.etape === 'bottes' ? 'tes bottes' : D.etape === 'gros' ? 'ton gros objet' : 'ton objet de départ'}…`)
      .addOptions(objetsProposes(f, D.etape).map((o) => ({
        label: o.nom, value: o.id, emoji: o.emoji,
        description: o.texte.length > 100 ? `${o.texte.slice(0, 99)}…` : o.texte,
      })))));
  });
  return carte(COULEURS.victoire, blocs);
}

function ecranDuel(D) {
  if (D.phase === 'boost') return D.etape === 'boost' ? ecranBoosts(D) : ecranObjets(D);
  const d = D.d, [A, B] = d.j;
  const blocs = [`### ${D.ia ? '🤖' : '⚔️'} ${A.nom}  vs  ${B.nom}`];
  if (D.ia) blocs.push(sub(`Entraînement · niveau ${NIVEAUX[D.ia.niveau].nom} · ne compte pas dans tes victoires`));

  if (D.phase === 'fin') {
    const g = d.gagnant;
    const raison = { ko: 'K.O.', temps: `limite de ${REGLES.toursMax} tours : plus de PV restants`, abandon: D.inactif ? 'abandon (inactivité)' : 'abandon', double: 'double K.O.' }[d.raison];
    blocs.push(g ? `## 🏆 ${g.nom} gagne !` : '## 🤝 Égalité', sub(`${raison} · tour ${d.tour}`));
  } else {
    const r = rage(d);
    blocs.push(sub(`Tour ${d.tour} · ${REGLES.toursMax} max${r > 1 ? ` · 🔥 Rage de l'arène : dégâts ×${fr(r)}` : d.tour >= REGLES.rageDebut - 5 ? ` · 🔥 Rage de l'arène dans ${REGLES.rageDebut - d.tour} tour(s)` : ''}`));
  }
  blocs.push(blocCombattants(D));

  if (D.phase === 'fin') {
    const r = (f) => `**${f.nom}** · 💥 ${f.recap.degats} dégâts · 💚 ${f.recap.soins} soins · plus gros coup ${f.recap.plusGros}`;
    blocs.push(SEP, sub('Récapitulatif'), r(A), r(B), rangee(
      D.ia ? btn(`duel:ia:${A.id}:${D.ia.modele}:${D.ia.niveau}`, 'Rejouer', ButtonStyle.Primary, '🔁')
        : btn(`duel:revanche:${A.id}:${B.id}`, 'Revanche', ButtonStyle.Primary, '🔁'),
      D.ia && D.ia.niveau !== 'difficile' && D.d.gagnant?.id === A.id
        && btn(`duel:ia:${A.id}:${D.ia.modele}:${D.ia.niveau === 'facile' ? 'normal' : 'difficile'}`, 'Niveau au-dessus', ButtonStyle.Success, '⬆️'),
      btn('duel:build', 'Modifier mon build', ButtonStyle.Secondary, '🛠️'),
      boutonDetail(D),
      btn(`duel:stats:${D.id}`, 'Stats', ButtonStyle.Secondary, '📊'),
    ));
    return carte(d.gagnant ? COULEURS.victoire : COULEURS.neutre, blocs);
  }

  blocs.push(SEP, sub(`Choisissez vos actions en même temps · fin <t:${unix(D.limite)}:R> (sinon attaque de base)`));
  d.j.forEach((f, i) => {
    if (!doitChoisir(f)) blocs.push(`${f.etourdi ? '💫' : '😮‍💨'} **${f.nom}** ${f.etourdi ? 'est étourdi' : 'reprend son souffle'} : passe son tour`);
    else if (D.choix[i]) blocs.push(`✅ **${f.nom}** a choisi`);
    else {
      blocs.push(`👉 **${f.nom}**${effetActif(d, f, 'silence') ? ' · 🤐 réduit au silence' : ''}`);
      blocs.push(rangeeActions(D, i));
    }
  });
  blocs.push(rangee(boutonDetail(D), btn(`duel:stats:${D.id}`, 'Stats', ButtonStyle.Secondary, '📊'), btn(`duel:abandon:${D.id}`, 'Abandonner', ButtonStyle.Secondary, '🏳️')));
  return carte(COULEURS.arene, blocs);
}

/**
 * Met à jour le message du duel. Les modifications passent l'une après l'autre (jamais dans le désordre).
 * Si le bot ne peut pas modifier le message directement (droits du salon), on passe par le dernier clic.
 */
function rafraichir(D) {
  D.file = D.file.then(async () => {
    const ecran = ecranDuel(D);
    if (D.deplacer) {
      D.deplacer = false;
      // Nouveau message en bas du salon (la suite du combat s'y affichera), puis on retire l'ancien.
      const ancien = D.message, clic = D.dernierClic;
      const nouveau = await ancien.channel?.send(ecran).catch(() => null)
        ?? await clic.followUp({ ...ecran, fetchReply: true }).catch(() => null);
      if (nouveau) {
        D.message = nouveau;
        await ancien.delete().catch(() => clic.deleteReply().catch(() => {}));
        return;
      }
    }
    return D.message.edit(ecran).catch(() => D.dernierClic.editReply(ecran));
  }).catch((e) => console.error('Duel', D.id, e.message));
  return D.file;
}

// ─── Déroulement ────────────────────────────────────────────────────────────

function demarrer(a, b, ia = null) {
  const D = {
    id: randomUUID().slice(0, 8),
    d: creerDuel(a, b), ia,
    phase: 'action', choix: [null, null], offres: [null, null], boostPris: [false, false],
    inactifs: [0, 0], journal: [], tourJournal: 0, historique: [], avant: null, file: Promise.resolve(),
  };
  duels.set(D.id, D);
  enDuel.set(a.id, D.id);
  if (!ia) enDuel.set(b.id, D.id);
  if (ia) {
    const bot = D.d.j[1];
    bot.pvMax = bot.pv = Math.round(bot.pvMax * NIVEAUX[ia.niveau].pv);
  }
  nouveauTour(D);
  return D;
}

function armer(D) {
  clearTimeout(D.minuteur);
  D.limite = Date.now() + TOUR_MS;
  D.minuteur = setTimeout(() => tempsEcoule(D), TOUR_MS);
}

function nouveauTour(D) {
  const d = D.d;
  debutTour(d);
  // Les dégâts de début de tour (brûlure, poison) s'ajoutent au journal du tour qui vient de se jouer.
  if (d.tour === 1) D.journal = [];
  else { D.journal.push(...d.lignes); archiver(D); }
  if (d.fini) return terminer(D);
  D.choix = [null, null];
  const etape = etapeDuTour(d);
  if (etape && etape !== 'boost') {
    // Objet choisi dans une liste (départ, gros objet, bottes).
    D.phase = 'boost';
    D.etape = etape;
    D.boostPris = [false, false];
    if (D.ia) { choisirObjet(d, d.j[1], choixObjetIA(d, d.j[1], etape)); D.boostPris[1] = true; }
    if (d.tour > 1) D.deplacer = true;
    armer(D);
  } else if (etape === 'boost') {
    D.phase = 'boost';
    D.etape = 'boost';
    D.rarete = rareteTirage(d);
    D.offres = d.j.map((f) => offrirBoosts(d, f, D.rarete));
    D.boostPris = [false, false];
    if (D.ia) { choisirBoost(d, d.j[1], choixBoostBot(D)); D.boostPris[1] = true; }
    if (d.tour > 1) D.deplacer = true; // la carte des boosts s'affiche en bas du salon
    armer(D);
  } else phaseAction(D);
}

function phaseAction(D) {
  D.phase = 'action';
  D.choix = D.d.j.map((f) => (doitChoisir(f) ? null : 'attaque'));
  if (D.ia && !D.choix[1]) D.choix[1] = choixBot(D);
  if (D.choix.every(Boolean)) return resoudre(D);
  armer(D);
}

function resoudre(D) {
  const d = D.d;
  clearTimeout(D.minuteur);
  D.avant = d.j.map(instantane);
  for (const f of d.j) f.flux = { perdu: 0, soins: 0, absorbe: 0 };
  d.lignes = [];
  resoudreTour(d, D.choix);
  D.journal = d.lignes.slice();
  D.tourJournal = d.tour;
  D.ordre = d.ordre;
  if (d.fini) return terminer(D);
  nouveauTour(D);
}

function tempsEcoule(D) {
  if (D.phase === 'boost') {
    D.d.j.forEach((f, i) => {
      if (D.boostPris[i]) return;
      if (D.etape === 'boost') choisirBoost(D.d, f, D.offres[i][0]);
      else choisirObjet(D.d, f, choixObjetIA(D.d, f, D.etape));
    });
    phaseAction(D);
  } else if (D.phase === 'action') {
    for (const i of [0, 1]) {
      if (D.choix[i]) continue;
      D.choix[i] = 'attaque';
      D.inactifs[i]++;
    }
    const partis = [0, 1].filter((i) => D.inactifs[i] >= INACTIF_MAX);
    if (partis.length) {
      D.inactif = true;
      abandon(D.d, D.d.j[partis[0]]);
      if (partis.length === 2) D.d.gagnant = null; // les deux sont partis : personne ne gagne
      terminer(D);
      return rafraichir(D);
    }
    resoudre(D);
  }
  rafraichir(D);
}

function terminer(D) {
  clearTimeout(D.minuteur);
  D.phase = 'fin';
  archiver(D);
  duels.delete(D.id);
  archives.set(D.id, D);
  setTimeout(() => archives.delete(D.id), ARCHIVE_MS).unref?.();
  for (const f of D.d.j) if (enDuel.get(f.id) === D.id) enDuel.delete(f.id);
  const gagnant = D.d.gagnant;
  if (gagnant && !D.ia) enregistrerResultat(gagnant.id, gagnant.adv.id);
}

// ─── Entraînement contre le bot ─────────────────────────────────────────────

export const NIVEAUX = {
  facile: { nom: 'facile', emoji: '🟢', pv: 0.9, texte: 'joue au hasard, -10 % PV' },
  normal: { nom: 'normal', emoji: '🟡', pv: 1, texte: 'joue comme un vrai joueur' },
  difficile: { nom: 'difficile', emoji: '🔴', pv: 1.25, texte: 'joue bien, +25 % PV' },
};

function choixBot(D) {
  const f = D.d.j[1];
  if (D.ia.niveau !== 'facile') return choixIA(D.d, f);
  const ok = actionsDispo(D.d, f).filter((a) => a.ok);
  return ok[Math.floor(Math.random() * ok.length)]?.id ?? 'attaque';
}

/** Le bot prend un boost qui sert son profil (au hasard en facile). */
function choixBoostBot(D) {
  const f = D.d.j[1], offre = D.offres[1];
  if (D.ia.niveau === 'facile') return offre[Math.floor(Math.random() * offre.length)];
  const inutile = f.base.int > f.base.for ? ['entrainement', 'affutee'] : ['etude', 'economie'];
  return offre.find((id) => !inutile.includes(id)) ?? offre[0];
}

/** Lance un duel contre le bot (depuis /entrainement, « Rejouer » ou /duel @VirtualArena). */
export async function entrainer(interaction, { modeleId, niveau = 'normal' }) {
  const a = perso(interaction.user, interaction.member);
  if (enDuel.has(a.id)) return interaction.reply(info('❌ Tu es déjà en plein duel.'));
  const ea = verifierBuild(a);
  if (ea.length) return interaction.reply(info(`❌ Ton personnage n'est pas prêt (${ea.join(', ')}). Termine-le avec \`/build\`.`));
  const m = modele(modeleId) ?? MODELES[Math.floor(Math.random() * MODELES.length)];
  if (!NIVEAUX[niveau]) niveau = 'normal';
  const bot = { id: 'ia', nom: `${m.nom} (bot)`, stats: { ...m.stats }, attaque: m.attaque, comps: [...m.comps], talent: m.talent };
  const D = demarrer(a, bot, { modele: m.id, niveau });
  const rep = await interaction.reply({ ...ecranDuel(D), withResponse: true });
  D.message = rep.resource?.message;
  D.dernierClic = interaction;
}

// ─── Commande et boutons ────────────────────────────────────────────────────

export async function execute(interaction) {
  await inviter(interaction, interaction.options.getUser('adversaire'), interaction.options.getMember('adversaire'));
}

export async function bouton(interaction, [action, ...args]) {
  const uid = interaction.user.id;

  // ── Invitation
  if (action === 'accepter' || action === 'refuser') {
    const inv = invitations.get(args[0]);
    if (!inv) return interaction.reply(info('Ce défi n\'est plus valable.'));
    if (action === 'refuser') {
      if (uid !== inv.b.id && uid !== inv.a.id) return interaction.reply(info('Ce défi ne te concerne pas.'));
      invitations.delete(inv.id); clearTimeout(inv.minuteur);
      return interaction.update(ecranInvitation(inv, uid === inv.a.id ? 'annulé' : 'refusé'));
    }
    if (uid !== inv.b.id) return interaction.reply(info(uid === inv.a.id ? 'C\'est à ton adversaire d\'accepter.' : 'Ce défi ne te concerne pas.'));
    // Les builds sont relus maintenant : ils ont pu changer depuis le défi.
    const a = persoExiste(inv.a.id), b = perso(interaction.user, interaction.member);
    const err = verifier(a, b);
    if (err) return interaction.reply(info(`❌ ${err}`));
    invitations.delete(inv.id); clearTimeout(inv.minuteur);
    const D = demarrer(a, b);
    D.message = interaction.message;
    D.dernierClic = interaction;
    await interaction.update({ ...ecranDuel(D), allowedMentions: { parse: [] } });
    return;
  }

  // ── Changer de build avant d'accepter (chacun pour soi, dans un message visible de lui seul)
  if (action === 'builds' || action === 'slot') {
    const inv = invitations.get(args[0]);
    if (!inv) return interaction.reply(info('Ce défi n\'est plus valable.'));
    if (uid !== inv.a.id && uid !== inv.b.id) return interaction.reply(info('Ce défi ne te concerne pas.'));
    const { menuBuilds } = await import('./build.js');
    const p = perso(interaction.user, interaction.member);
    if (action === 'builds') {
      return interaction.reply(carte(COULEURS.build, [
        '### 📁 Quel build pour ce duel ?', sub(`Actuel : ⭐ ${nomBuild(p)}`), menuBuilds(p, `duel:slot:${inv.id}`),
      ], { ephemere: true }));
    }
    changerBuild(p, Number(interaction.values[0]));
    const err = verifierBuild(p);
    if (uid === inv.a.id) inv.a = p; if (uid === inv.b.id) inv.b = p;
    inv.message?.edit(ecranInvitation(inv)).catch(() => {});
    return interaction.update(carte(COULEURS.build, [
      '### 📁 Quel build pour ce duel ?',
      err.length ? `⚠️ **${nomBuild(p)}** n'est pas prêt : ${err.join(' · ')}. Termine-le avec \`/build\` ou choisis-en un autre.` : `✅ Tu combattras avec **${nomBuild(p)}**.`,
      menuBuilds(p, `duel:slot:${inv.id}`),
    ], { ephemere: true }));
  }

  if (action === 'defier') {
    const cible = await interaction.client.users.fetch(args[0]);
    return inviter(interaction, cible, await interaction.guild?.members.fetch(args[0]).catch(() => null));
  }
  if (action === 'revanche') {
    const [a, b] = args;
    if (uid !== a && uid !== b) return interaction.reply(info('Seuls les deux combattants peuvent demander une revanche.'));
    const autre = uid === a ? b : a;
    const cible = await interaction.client.users.fetch(autre);
    return inviter(interaction, cible, await interaction.guild?.members.fetch(autre).catch(() => null));
  }
  if (action === 'ia') {
    if (uid !== args[0]) return interaction.reply(info('Lance ton propre entraînement avec `/entrainement`.'));
    return entrainer(interaction, { modeleId: args[1], niveau: args[2] });
  }
  if (action === 'build') {
    const { ecranBuild } = await import('./build.js');
    return interaction.reply(ecranBuild(perso(interaction.user, interaction.member)));
  }

  // ── Détail d'un tour (ouvert à tous, même après la fin du duel)
  if (action === 'detail') {
    const D = duels.get(args[0]) ?? archives.get(args[0]);
    if (!D?.historique.length) return interaction.reply(info('Le détail de ce duel n\'est plus disponible.'));
    const ecran = ecranDetail(D, Number(args[1]));
    return args[2] === 'nav' ? interaction.update(ecran) : interaction.reply(ecran);
  }

  // ── Fiche des stats (ouverte à tous, même après la fin du duel)
  if (action === 'stats') {
    const D = duels.get(args[0]) ?? archives.get(args[0]);
    if (!D) return interaction.reply(info('Ce duel n\'est plus disponible.'));
    const ecran = ecranStats(D);
    return args[1] === 'nav' ? interaction.update(ecran) : interaction.reply(ecran);
  }

  // ── Duel en cours
  const D = duels.get(args[0]);
  if (!D) return interaction.reply(info('Ce duel est terminé.'));
  const i = D.d.j.findIndex((f) => f.id === uid);
  if (i < 0) return interaction.reply(info('Tu ne participes pas à ce duel.'));

  switch (action) {
    case 'act': {
      if (Number(args[1]) !== i) return interaction.reply(info('Ce ne sont pas tes boutons : les tiens sont sur l\'autre ligne.'));
      if (D.phase !== 'action' || D.choix[i]) return interaction.reply(info('Ton action est déjà choisie pour ce tour.'));
      const choix = actionsDispo(D.d, D.d.j[i]).find((a) => a.id === args[2]);
      if (!choix?.ok) return interaction.reply(info('Tu ne peux pas utiliser ça maintenant.'));
      D.choix[i] = choix.id;
      D.inactifs[i] = 0;
      D.dernierClic = interaction;
      await interaction.deferUpdate();
      if (D.choix.every(Boolean)) resoudre(D);
      return rafraichir(D);
    }
    case 'objet': {
      if (Number(args[1]) !== i) return interaction.reply(info('Ce n\'est pas ta liste : la tienne est sous ton nom.'));
      if (D.phase !== 'boost' || D.etape === 'boost' || D.boostPris[i]) return interaction.reply(info('Ton objet est déjà choisi.'));
      if (!choisirObjet(D.d, D.d.j[i], interaction.values[0])) return interaction.reply(info('Cet objet n\'est pas disponible.'));
      D.boostPris[i] = true;
      D.dernierClic = interaction;
      await interaction.deferUpdate();
      if (D.boostPris.every(Boolean)) phaseAction(D);
      return rafraichir(D);
    }
    case 'pick': case 'relancer': {
      if (Number(args[1]) !== i) return interaction.reply(info('Ce ne sont pas tes boosts : les tiens sont sur l\'autre ligne.'));
      if (D.phase !== 'boost' || D.etape !== 'boost' || D.boostPris[i]) return interaction.reply(info('Ton boost est déjà choisi.'));
      const f = D.d.j[i];
      if (action === 'relancer') {
        if (f.relances <= 0) return interaction.reply(info('Tu as déjà utilisé ta relance pour ce duel.'));
        f.relances--;
        D.offres[i] = offrirBoosts(D.d, f, D.rarete);
      } else {
        if (!D.offres[i].includes(args[2])) return interaction.reply(info('Ce boost n\'est plus proposé.'));
        choisirBoost(D.d, f, args[2]);
        D.boostPris[i] = true;
      }
      D.dernierClic = interaction;
      await interaction.deferUpdate();
      if (D.boostPris.every(Boolean)) phaseAction(D);
      return rafraichir(D);
    }
    case 'abandon': {
      if (args[1] !== 'ok') {
        return interaction.reply(carte(COULEURS.neutre, [
          '🏳️ **Abandonner le duel ?** La défaite sera comptée.',
          rangee(btn(`duel:abandon:${D.id}:ok`, 'Oui, abandonner', ButtonStyle.Danger)),
        ], { ephemere: true }));
      }
      abandon(D.d, D.d.j[i]);
      terminer(D);
      await interaction.update(carte(COULEURS.neutre, ['🏳️ Tu as abandonné.'], { ephemere: true }));
      return rafraichir(D);
    }
  }
}
