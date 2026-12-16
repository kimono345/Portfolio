// Affichage d'une invocation : animation en plusieurs éditions du message, puis révélation.
import { ButtonStyle, AttachmentBuilder, MediaGalleryBuilder, MediaGalleryItemBuilder } from 'discord.js';
import { plancheInvocation } from './planche.js';
import { RARETES, ORDRE_RARETES, ECO, CRISTAL, ELEMENTS, ROLES, eveil, txtEveil } from './regles.js';
import { carte, sub, SEP, rangee, bouton, nb, etiquettes, pause, COULEURS, avecPortrait, fichierPortrait, grandPortrait, illustre } from './ui.js';
import * as db from '../db.js';
import { chanceSSR, seuilsSSR, sansSSR } from './invocation.js';

const LUEURS = { R: 'bleue', SR: 'violette', SSR: '**dorée** ✨' };
const DELAI = 1300;

const meilleure = (res) => ORDRE_RARETES.find((r) => res.some((x) => x.perso.rarete === r));

/** Texte du résultat d'un tirage : nouveau, éveil ou Cristaux. */
function issue(x) {
  if (x.nouveau) return '✨ **Nouveau !**';
  if (x.cristaux) return `déjà ${txtEveil(ECO.etoilesMax)} (max) : +${x.cristaux} ${CRISTAL}`;
  return `⬆️ ${txtEveil(x.etoiles)}`;
}

/** Boutons pour rejouer, avec le solde et le pity. */
export function piedInvocation(userId) {
  const j = db.joueur(userId), premier = sansSSR(userId), { douce, dure } = seuilsSSR(premier), quoi = premier ? 'premier SSR' : 'SSR';
  return [
    SEP,
    `${CRISTAL} **${nb(j.crystals)}** Cristaux · 🎯 pity **${Math.min(j.pity_counter, dure - 1)}/${dure}**`,
    sub(j.pity_counter + 1 >= douce
      ? `🔥 Pity douce active : **${(chanceSSR(j.pity_counter, premier) * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %** de SSR à la prochaine · garanti dans ${Math.max(1, dure - j.pity_counter)} au plus`
      : `Chances de SSR en hausse dès la ${douce}e invocation · ${quoi} garanti à la ${dure}e au plus`),
    rangee(
      bouton(`invoquer:x1:${userId}`, `x1 · ${ECO.prixInvocation}`, ButtonStyle.Primary, '🔮', j.crystals < ECO.prixInvocation),
      bouton(`invoquer:x10:${userId}`, `x10 · ${nb(ECO.prixX10)}`, ButtonStyle.Success, '🌠', j.crystals < ECO.prixX10),
      bouton(`collection:voir:${userId}`, 'Collection', ButtonStyle.Secondary, '📚'),
    ),
  ];
}

/** Planche des 10 cartes (GIF) ; null si le rendu échoue (on garde alors l'affichage avec vignette). */
function planche(res) {
  try { return new AttachmentBuilder(plancheInvocation(res), { name: 'invocation.gif' }); }
  catch (e) { console.error('Planche d\'invocation :', e); return null; }
}

/** Écrans de l'animation. */
function ecrans(userId, res, titre) {
  const top = meilleure(res);
  const n = res.length;
  const e1 = ecrans.premier(titre, n);
  const e2 = carte(RARETES[top].couleur, [
    `### 🔮 ${titre}`,
    n > 1 ? `Les sceaux brillent… la plus forte lueur est ${LUEURS[top]} !` : `Une lueur ${LUEURS[top]} jaillit !`,
  ]);
  let fin;
  if (n === 1) {
    const x = res[0], p = x.perso;
    fin = carte(RARETES[p.rarete].couleur, [
      illustre(p.id) ? grandPortrait(p.id) : null,
      (illustre(p.id) ? (id, l) => l : avecPortrait)(p.id, [`### ${RARETES[p.rarete].emoji} ${p.nom}`, etiquettes(p), `${issue(x)}`]),
      sub(`Active · ${p.active.nom} : ${p.active.texte}`),
      sub(`Passif · ${p.passive.nom} : ${p.passive.texte}`),
      ...piedInvocation(userId),
    ], { fichiers: [fichierPortrait(p.id)] });
  } else {
    const lignes = res.map((x) => {
      const p = x.perso;
      const nom = p.rarete === 'R' ? p.nom : `**${p.nom}**`;
      return `${RARETES[p.rarete].emoji} ${p.rarete.padEnd(3)} ${ELEMENTS[p.element].emoji}${ROLES[p.role].emoji} ${nom} · ${issue(x)}`;
    });
    const compte = ORDRE_RARETES.map((r) => [r, res.filter((x) => x.perso.rarete === r).length]).filter(([, k]) => k).map(([r, k]) => `${k} ${r}`).join(' · ');
    const image = planche(res);
    if (image) {
      fin = carte(RARETES[top].couleur, [
        `### 🌠 ${titre}`, sub(compte),
        new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL('attachment://invocation.gif')),
        ...lignes, ...piedInvocation(userId),
      ], { fichiers: [image] });
      return [e1, e2, fin];
    }
    // Secours : vignette du meilleur tirage (rareté la plus haute, un nouveau personnage en priorité).
    const vedette = [...res].sort((a, b) => ORDRE_RARETES.indexOf(a.perso.rarete) - ORDRE_RARETES.indexOf(b.perso.rarete) || b.nouveau - a.nouveau)[0].perso;
    const grand = illustre(vedette.id);
    fin = carte(RARETES[top].couleur, [
      grand ? grandPortrait(vedette.id) : null,
      grand ? [`### 🌠 ${titre}`, sub(compte)] : avecPortrait(vedette.id, [`### 🌠 ${titre}`, sub(compte)]),
      ...lignes, ...piedInvocation(userId),
    ], { fichiers: [fichierPortrait(vedette.id)] });
  }
  return [e1, e2, fin];
}

ecrans.premier = (titre, n) => carte(COULEURS.neutre, [`### 🔮 ${titre}`, n > 1 ? `${n} sceaux s'allument sur l'autel…` : 'L\'autel s\'illumine…']);

/**
 * Joue l'animation. envoyer(msg) affiche le premier écran (reply ou update), editer(msg) les suivants.
 */
export async function animer(userId, res, titre, envoyer, editer) {
  const e1 = ecrans.premier(titre, res.length);
  await envoyer(e1);
  const debut = Date.now();
  const [, e2, fin] = ecrans(userId, res, titre); // la planche se calcule pendant que le joueur lit le 1er écran
  await pause(Math.max(0, DELAI - (Date.now() - debut)));
  await editer(e2);
  await pause(DELAI);
  await editer(fin);
}
