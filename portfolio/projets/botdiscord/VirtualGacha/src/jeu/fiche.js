// Fiche d'un personnage possédé : stats, capacités, bonus d'étoiles et boutons d'amélioration.
import { ButtonStyle } from 'discord.js';
import * as db from '../db.js';
import { personnage } from './personnages.js';
import { statsDe } from './battle.js';
import { puissance } from './equipe.js';
import { calculer } from './progression.js';
import { RARETES, OR, etoiles, niveauMax, coutNiveau } from './regles.js';
import { carte, sub, SEP, rangee, bouton as btn, etiquettes, nb, avecPortrait, fichierPortrait, grandPortrait } from './ui.js';

const coche = (ok) => (ok ? '✅' : '🔒');

const simplifier = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Autocomplétion sur les personnages du joueur (option « personnage »). */
export async function autocompletePersos(interaction) {
  const saisie = simplifier(interaction.options.getFocused());
  const choix = db.persos(interaction.user.id)
    .map((r) => ({ r, p: personnage(r.character_id) }))
    .filter(({ p }) => p && simplifier(p.nom).includes(saisie))
    .sort((a, b) => puissance(b.r) - puissance(a.r))
    .slice(0, 25)
    .map(({ r, p }) => ({ name: `${p.nom} · ${r.stars}★ · niv. ${r.level}`, value: r.character_id }));
  return interaction.respond(choix);
}

/** Exemplaire du joueur à partir de la valeur saisie (id du catalogue ou nom). */
export function trouverPerso(userId, saisie) {
  const t = simplifier(saisie ?? '');
  return db.persos(userId).find((r) => r.character_id === saisie || simplifier(personnage(r.character_id)?.nom ?? '') === t) ?? null;
}

/** Ligne de stat : « ❤️ PV **1 200** → 1 236 ». */
function stat(emoji, nom, v, suivant) {
  return `${emoji} ${nom} **${nb(v)}**${suivant !== undefined && suivant !== v ? ` → ${nb(suivant)}` : ''}`;
}

/**
 * Message de la fiche. `message` : ligne affichée en haut (résultat d'une amélioration).
 * Les boutons ne servent qu'au propriétaire (vérifié à la réception).
 */
export function fiche(row, { message = null, ephemere = false } = {}) {
  const p = personnage(row.character_id);
  const j = db.joueur(row.user_id);
  const or = j?.gold ?? 0;
  const plafond = niveauMax(row.stars);
  const s = statsDe({ def: p, level: row.level, stars: row.stars });
  const auMax = row.level >= plafond;
  const n = auMax ? null : statsDe({ def: p, level: row.level + 1, stars: row.stars });

  let progression;
  if (row.level >= niveauMax(5)) progression = '🏆 Niveau maximum atteint.';
  else if (auMax) progression = `🔒 Niveau maximum pour ${row.stars}★. Un doublon (étoile suivante) débloque jusqu'au niveau ${niveauMax(row.stars + 1)}.`;
  else progression = `Prochain niveau : **${nb(coutNiveau(p.rarete, row.level))}** ${OR} · Tu as ${nb(or)} ${OR}`;

  const choix = [[1, '+1'], [5, '+5'], ['max', 'Max']].map(([k, label]) => {
    const c = auMax ? null : calculer(row, or, k);
    const possible = c && c.niveau > row.level;
    const texte = possible ? `${label} → niv. ${c.niveau} (${nb(c.cout)} ${OR})` : label;
    return btn(`perso:up:${row.user_id}:${row.id}:${k}`, texte, k === 'max' ? ButtonStyle.Success : ButtonStyle.Primary, null, !possible);
  });

  return carte(RARETES[p.rarete].couleur, [
    message,
    // SSR : illustration animée en grand ; sinon portrait en vignette
    p.rarete === 'SSR' ? grandPortrait(p.id) : null,
    (p.rarete === 'SSR' ? (id, l) => l : avecPortrait)(p.id, [
      `### ${p.nom}`,
      sub(etiquettes(p)),
      `${etoiles(row.stars)} · Niveau **${row.level}**/${plafond}`,
      `Puissance ${nb(puissance(row))}`,
    ]),
    SEP,
    [
      stat('❤️', 'PV', s.pv, n?.pv),
      stat('⚔️', 'ATK', s.atk, n?.atk),
      stat('🛡️', 'DEF', s.def, n?.def),
      `💨 VIT **${s.vit}** · 🎯 Crit **${s.crit} %** · 💥 Dégâts crit. **${s.critDmg} %**`,
    ].join('\n'),
    SEP,
    `⚡ **${p.active.nom}** : ${p.active.texte}`,
    sub(`${coche(row.stars >= 5)} 5★ : ${p.active.texte5}`),
    `🔸 **${p.passive.nom}** : ${p.passive.texte}`,
    sub(`${coche(row.stars >= 3)} 3★ : ${p.passive.texte3}`),
    SEP,
    progression,
    auMax ? null : rangee(choix),
  ], { ephemere, fichiers: [fichierPortrait(p.id)] });
}
