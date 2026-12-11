import { PIECE } from './icones.js';
import { randomUUID } from 'node:crypto';
import * as db from '../db.js';
import {
  RARETES, COUCHES, PIOCHES, SACS, MINERAIS, RECETTES, EVENEMENTS, OUVRIERS, PRESTIGE,
  EVENEMENT_PROBA, EBOULEMENT_MS, niveau, prixOuvrier, bonusPrestige,
} from './donnees.js';
import { stats } from './stats.js';

export { stats };
export const fmt = (n) => Math.round(n).toLocaleString('fr-FR');
const alea = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
// Arrondi aléatoire : 2,3 → 2 (70 %) ou 3 (30 %), pour que les petits bonus comptent
const arrondiAlea = (x) => Math.floor(x) + (Math.random() < x % 1 ? 1 : 0);

/** Barre de progression texte : ▰▰▰▰▱▱▱▱ */
export function barre(pct, longueur = 10) {
  const plein = Math.max(0, Math.min(longueur, Math.round(pct * longueur)));
  return '▰'.repeat(plein) + '▱'.repeat(longueur - plein);
}

function tirerRarete(chance, minimum = 0) {
  // Le bonus de chance multiplie le poids de toutes les raretés au-dessus de Commun
  const poids = RARETES.map((r, i) => (i < minimum ? 0 : i === 0 ? r.poids : r.poids * (1 + chance)));
  let x = Math.random() * poids.reduce((a, b) => a + b, 0);
  for (let i = 0; i < poids.length; i++) if ((x -= poids[i]) < 0) return i;
  return minimum;
}

const RECETTE = Object.fromEntries(RECETTES.map((r) => [r.id, r]));

const prochainCoup = new Map(); // id → moment où le joueur peut de nouveau miner
const dernierCoup = new Map();  // id → moment du dernier coup de pioche
const series = new Map();       // id → nombre de coups enchaînés sans pause (voie Éclair)
const evenements = new Map();   // id → événement en attente de réponse
const assommes = new Map();     // id → fin de l'évanouissement (poche de gaz)

/** Oublie l'état en mémoire d'un joueur (après une remise à zéro). */
export function oublier(id) {
  for (const m of [prochainCoup, dernierCoup, series, evenements, assommes]) m.delete(id);
}

// ─── Chargement du joueur + remontée vers la surface ────────────────────────

/** Temps restant (ms) avant d'arriver à la surface, 0 si le joueur n'est pas en remontée. */
export const enVoyage = (j) => Math.max(0, j.voyage_fin - Date.now());

/** Charge le joueur et encaisse sa vente s'il est arrivé à la surface. */
export function charger(user) {
  const j = db.joueur(user);
  j.gainVoyage = 0;
  if (j.voyage_fin && Date.now() >= j.voyage_fin) {
    j.gainVoyage = j.voyage_gain;
    j.argent += j.voyage_gain;
    j.voyage_fin = 0;
    j.voyage_gain = 0;
    db.sauver(j);
  }
  return j;
}

export const dureeRemontee = (j) => Math.max(1, Math.round(COUCHES[j.couche].remontee * stats(j).remonteeMult));

/** Remonte à la surface pour tout vendre au prix fort. L'argent arrive à la fin du trajet. */
export function remonter(user) {
  return db.transaction(() => {
    const j = charger(user);
    if (enVoyage(j)) return { erreur: 'Tu es déjà en train de remonter.' };
    const items = aVendre(j);
    if (!items.length) return { erreur: 'Rien à vendre : ton sac est vide ou tout est gardé 🔒.' };
    const gain = items.reduce((s, m) => s + m.prix * m.qte, 0);
    const nb = items.reduce((s, m) => s + m.qte, 0);
    for (const m of items) db.retirerMinerai(j.id, m.id, m.qte);
    evenements.delete(j.id);
    j.voyage_gain = gain;
    j.voyage_fin = Date.now() + dureeRemontee(j) * 1000;
    db.sauver(j);
    return { gain, nb, fin: j.voyage_fin, joueur: j };
  });
}

/** Prix payé par le marchand des profondeurs (commission déduite). */
export const prixMarchand = (j, prix) => Math.floor(prix * (1 - stats(j).commission));

// ─── Sac ────────────────────────────────────────────────────────────────────

export const capacite = (j) => Math.floor(SACS[j.sac].capacite * (1 + stats(j).sacBonus));
export const prixVente = (j, minerai, st = stats(j)) => Math.round(minerai.prix * bonusPrestige(j.prestige) * st.venteMult);

/** Minerais possédés (qte > 0), triés par couche puis rareté, avec le prix de vente du joueur. */
export function sac(id) {
  const j = db.joueurExiste(id);
  if (!j) return [];
  const st = stats(j);
  return db.inventaire(id)
    .filter((l) => l.qte > 0 && MINERAIS.has(l.minerai))
    .map((l) => { const m = MINERAIS.get(l.minerai); return { ...m, prix: prixVente(j, m, st), qte: l.qte }; })
    .sort((a, b) => a.couche - b.couche || a.rarete - b.rarete);
}

/** Minerais que le joueur a choisi de garder (pour l'établi) : jamais vendus par « tout vendre ». */
export const gardes = (j) => new Set(JSON.parse(j.gardes || '[]'));

/** Ce qui part quand on remonte vendre ou qu'on vend tout au marchand. */
export function aVendre(j) {
  const g = gardes(j);
  return sac(j.id).filter((m) => !g.has(m.id));
}

/** Remplace la liste des minerais gardés présents dans le sac (ceux absents du sac restent gardés). */
export function choisirGardes(user, choisis) {
  const j = charger(user);
  const dansLeSac = new Set(sac(j.id).map((m) => m.id));
  const g = [...gardes(j)].filter((id) => !dansLeSac.has(id) && MINERAIS.has(id));
  j.gardes = JSON.stringify([...g, ...choisis.filter((id) => dansLeSac.has(id))]);
  db.sauver(j);
  return j;
}

/** Ajoute un minerai dans la limite de la place restante. */
function ajouterAuSac(j, minerai, qteVoulue) {
  const place = capacite(j) - db.contenuSac(j.id);
  const qte = Math.max(0, Math.min(qteVoulue, place));
  const nouveau = qte > 0 && !db.inventaire(j.id).some((l) => l.minerai === minerai.id && l.total > 0);
  if (qte > 0) { db.ajouterMinerai(j.id, minerai.id, qte); j.mines += qte; }
  return { qte, perdu: qteVoulue - qte, nouveau };
}

function gagnerXp(j, xp) {
  const avant = niveau(j.xp);
  j.xp += xp;
  return niveau(j.xp) > avant ? niveau(j.xp) : 0;
}

// ─── Ouvriers (+ intérêts du Magnat) ────────────────────────────────────────

const ACTIF_MS = 10 * 60 * 1000; // la Gamelle partagée compte si le joueur a miné dans les 10 dernières minutes

export function revenuOuvriers(j, st = stats(j), actif = false) {
  const mult = st.ouvriersMult + (actif ? st.ouvriersActif : 0);
  return j.ouvriers * OUVRIERS.revenuHeure * COUCHES[PIOCHES[j.pioche].coucheMax].mult * bonusPrestige(j.prestige) * mult;
}
const interets = (j, st) => j.argent * st.interets;
export const revenuHeure = (j, st = stats(j)) => revenuOuvriers(j, st) + interets(j, st);
export const heuresCaisse = (st) => Math.max(OUVRIERS.maxHeures + st.caisseHeures, st.caisseMax ?? 0);
const plafondCaisse = (j, st) => (revenuOuvriers(j, st, true) + interets(j, st)) * heuresCaisse(st);

/** Argent en caisse à l'instant (sans rien modifier). */
export function caisse(j, maintenant = Date.now()) {
  const st = stats(j);
  if (revenuHeure(j, st) <= 0) return j.caisse;
  const duree = Math.max(0, maintenant - j.caisse_depuis);
  // Partie « active » : depuis le dernier règlement, si le joueur minait à ce moment-là
  const actif = (dernierCoup.get(j.id) ?? 0) >= j.caisse_depuis - 5000 ? Math.min(duree, ACTIF_MS) : 0;
  const gain = (revenuOuvriers(j, st, true) * actif + revenuOuvriers(j, st) * (duree - actif) + interets(j, st) * duree) / 3_600_000;
  return Math.min(Math.max(j.caisse, plafondCaisse(j, st)), j.caisse + gain);
}
export function caissePleine(j) {
  const st = stats(j);
  return revenuHeure(j, st) > 0 && caisse(j) >= Math.min(plafondCaisse(j, st), revenuHeure(j, st) * heuresCaisse(st)) - 0.5;
}

/** Fige ce que les ouvriers ont produit jusqu'à maintenant (à faire avant de changer leur revenu). */
function reglerCaisse(j) {
  const maintenant = Date.now();
  j.caisse = caisse(j, maintenant);
  j.caisse_depuis = maintenant;
}

export function collecter(user) {
  return db.transaction(() => {
    const j = charger(user);
    reglerCaisse(j);
    const gain = Math.floor(j.caisse);
    j.caisse -= gain;
    j.argent += gain;
    db.sauver(j);
    return { gain, joueur: j };
  });
}

// ─── Boosts (objets de l'établi) ────────────────────────────────────────────

export const boostsActifs = (id) => db.boosts(id).filter((b) => RECETTE[b.boost]).map((b) => ({ ...RECETTE[b.boost], charges: b.charges }));

function effets(id) {
  const actifs = boostsActifs(id);
  return {
    chance: actifs.reduce((s, b) => s + (b.chance ?? 0), 0),
    qte: Math.max(1, ...actifs.map((b) => b.qte ?? 1)),
    vitesse: Math.min(1, ...actifs.map((b) => b.vitesse ?? 1)),
  };
}

// ─── Minage ─────────────────────────────────────────────────────────────────

export const attente = (id) => Math.max(0, (prochainCoup.get(id) ?? 0) - Date.now());
export const evenementEnCours = (id) => evenements.get(id) ?? null;
/** Temps restant (ms) d'évanouissement après une poche de gaz ratée, 0 sinon. */
export const assomme = (id) => Math.max(0, (assommes.get(id) ?? 0) - Date.now());

function tirerEvenement(j, st) {
  if (Math.random() >= EVENEMENT_PROBA * st.evenementMult) return null;
  const sansEboulement = st.immuneEboulement || st.evenementsPositifs || Math.random() < st.resisteEboulement;
  const types = Object.entries(EVENEMENTS)
    .filter(([t]) => !(t === 'eboulement' && sansEboulement))
    .map(([t, e]) => [t, e.poids * (t === 'filon' ? st.filonProbaMult : 1)]);
  let x = Math.random() * types.reduce((s, [, p]) => s + p, 0);
  const [type] = types.find(([, p]) => (x -= p) < 0) ?? types[0];
  const evt = { id: randomUUID().slice(0, 8), type, expire: Date.now() + EBOULEMENT_MS + st.esquiveMs };
  evenements.set(j.id, evt);
  return evt;
}

/**
 * Un coup de pioche. Renvoie l'un de :
 *  { attente }            le joueur doit patienter
 *  { voyage, joueur }     le joueur est en train de remonter
 *  { plein, joueur }      le sac est plein
 *  { evenement, joueur }  un événement se déclenche
 *  { joueur, minerai, qte, perdu, xp, prime, nouveau, niveauUp, bonus[] }
 */
export function miner(user) {
  const reste = attente(user.id);
  if (reste > 0) return { attente: reste };

  return db.transaction(() => {
    const j = charger(user);
    if (enVoyage(j)) return { voyage: enVoyage(j), joueur: j };
    reglerCaisse(j);
    if (db.contenuSac(j.id) >= capacite(j)) { db.sauver(j); return { plein: true, joueur: j }; }

    const st = stats(j);
    const fx = effets(j.id);
    const maintenant = Date.now();
    const recharge = Math.max(500, st.cooldownBase * st.cooldownMult * fx.vitesse);
    const bonus = [];

    // Série de coups enchaînés (Éclair)
    const serie = maintenant - (dernierCoup.get(j.id) ?? 0) < recharge + 4000 ? (series.get(j.id) ?? 0) + 1 : 1;
    series.set(j.id, serie);
    dernierCoup.set(j.id, maintenant);

    if (Math.random() < st.secondSouffle) { prochainCoup.set(j.id, maintenant); bonus.push('💨 Second souffle : pas de recharge !'); }
    else prochainCoup.set(j.id, maintenant + recharge);
    evenements.delete(j.id);
    j.coups += 1;

    const evt = tirerEvenement(j, st);
    if (evt) { db.sauver(j); return { evenement: evt, joueur: j }; }

    const pioche = PIOCHES[j.pioche];
    const chanceSerie = serie >= 10 ? st.enchainement : 0;
    if (chanceSerie) bonus.push(`🔗 Enchaînement ×${serie} : +${Math.round(chanceSerie * 100)} % de chance`);
    const r = tirerRarete(pioche.chance + fx.chance + st.chance + chanceSerie);
    const minerai = MINERAIS.get(COUCHES[j.couche].minerais[r][0]);

    const base = st.qteFixe ?? (r <= 1 ? alea(...pioche.qte) : 1);
    let mult = fx.qte * st.qteMult * (j.couche >= 3 ? st.qteProfonde : 1);
    if (Math.random() < st.seisme) { mult *= 10; bonus.push('🌍 **Coup sismique !** ×10'); }
    else if (Math.random() < st.critique) { mult *= 3; bonus.push('💥 **Coup puissant !** ×3'); }
    if (r >= 2 && Math.random() < st.doubleRare) { mult *= 2; bonus.push('🪬 Pendule du sourcier : doublé !'); }
    if (r >= 4 && st.doubleLegendaire) { mult *= 2; bonus.push('🍀 Panoplie du Prospecteur : doublé !'); }

    const { qte, perdu, nouveau } = ajouterAuSac(j, minerai, Math.max(1, arrondiAlea(base * mult)));
    const prime = Math.round(prixVente(j, minerai, st) * qte * st.primeMinage);
    j.argent += prime;
    const xp = Math.round(RARETES[r].xp * (j.couche + 1) * st.xpMult);
    const niveauUp = gagnerXp(j, xp);
    db.consommerBoosts(j.id);
    db.sauver(j);
    return { joueur: j, minerai, qte, perdu, xp, prime, nouveau, niveauUp, bonus };
  });
}

/** Résout un événement. choix = l'id du bouton cliqué, ou 'trop_tard'. */
export function resoudreEvenement(user, evtId, choix) {
  const evt = evenements.get(user.id);
  if (!evt || evt.id !== evtId) return { erreur: 'Cet événement est terminé.' };
  evenements.delete(user.id);

  return db.transaction(() => {
    const j = charger(user);
    const st = stats(j);
    const couche = COUCHES[j.couche];
    const lignes = [];
    let titre;
    let minerai = null;

    const trouver = (rareteMin, qteVoulue) => {
      const r = tirerRarete(PIOCHES[j.pioche].chance + st.chance, rareteMin);
      minerai = MINERAIS.get(couche.minerais[r][0]);
      const res = ajouterAuSac(j, minerai, qteVoulue);
      const niveauUp = gagnerXp(j, Math.round(RARETES[r].xp * (j.couche + 1) * qteVoulue * st.xpMult));
      lignes.push(`${RARETES[r].emoji} ${RARETES[r].nom} · ${fmt(prixVente(j, minerai, st))} ${PIECE} l'unité`);
      if (res.nouveau) lignes.push('🆕 **Nouvelle découverte !**');
      if (res.perdu) lignes.push(`⚠️ Sac plein : ${res.perdu} minerai(s) laissé(s) sur place.`);
      if (niveauUp) lignes.push(`🎉 **Niveau ${niveauUp} atteint !**`);
      return `+${res.qte} ${minerai.emoji} ${minerai.nom}`;
    };

    switch (evt.type) {
      case 'filon':
        if (choix !== 'creuser') { titre = '🚶 Tu laisses le filon derrière toi.'; break; }
        if (st.evenementsPositifs || Math.random() < 0.75 + st.filonReussite) titre = `💎 Filon ! ${trouver(2, 2)}`;
        else titre = '💨 Le filon s\'effondre… il n\'y avait rien.';
        break;

      case 'eboulement':
        if (choix === 'esquiver' && Date.now() <= evt.expire) {
          const xp = 10 * (j.couche + 1);
          gagnerXp(j, xp);
          titre = `🏃 Esquivé de justesse ! +${xp} XP pour tes réflexes.`;
        } else {
          let perdus = 0;
          for (const l of db.inventaire(j.id)) {
            const n = Math.floor(l.qte * 0.3);
            if (n > 0) { db.retirerMinerai(j.id, l.minerai, n); perdus += n; }
          }
          titre = perdus ? `💥 L'éboulement t'a fait perdre ${fmt(perdus)} minerais !` : '💥 L\'éboulement t\'a frôlé… ton sac était vide.';
        }
        break;

      case 'coffre': {
        const tirage = Math.random();
        if (tirage < 0.6) {
          const gain = Math.round(alea(20, 60) * couche.mult * bonusPrestige(j.prestige) * st.coffreMult);
          j.argent += gain;
          titre = `📦 Le coffre contenait ${fmt(gain)} ${PIECE} !`;
        } else if (tirage < 0.9) {
          db.ajouterBoost(j.id, 'dynamite', 3);
          titre = '📦 Le coffre contenait 🧨 3 charges de dynamite !';
          lignes.push('Tes 3 prochains coups rapportent ×3.');
        } else {
          titre = `📦 Un trésor ! ${trouver(3, 1)}`;
        }
        break;
      }

      case 'gaz':
        if (choix !== 'continuer') { titre = '🛗 Tu remontes prudemment. Mieux vaut être sûr.'; break; }
        if (st.evenementsPositifs || Math.random() < 0.5 + st.gazReussite) titre = `✨ Tu traverses le gaz ! ${trouver(3, 1)}`;
        else {
          prochainCoup.set(j.id, Date.now() + 30_000);
          assommes.set(j.id, Date.now() + 30_000);
          titre = '😵 Tu t\'évanouis… impossible de miner pendant 30 s.';
        }
        break;
    }
    db.sauver(j);
    return { joueur: j, titre, lignes, minerai };
  });
}

// ─── Vente au marchand (sur place, avec commission) ─────────────────────────

export function vendreTout(user) {
  return db.transaction(() => {
    const j = charger(user);
    const items = aVendre(j);
    const gain = items.reduce((s, m) => s + prixMarchand(j, m.prix * m.qte), 0);
    const nb = items.reduce((s, m) => s + m.qte, 0);
    for (const m of items) db.retirerMinerai(j.id, m.id, m.qte);
    j.argent += gain;
    db.sauver(j);
    return { gain, nb, argent: j.argent, joueur: j };
  });
}

export function vendre(user, mineraiId, qteVoulue) {
  return db.transaction(() => {
    const j = charger(user);
    const m = sac(j.id).find((x) => x.id === mineraiId);
    if (!m) return { erreur: "Tu n'as pas ce minerai." };
    const qte = Math.min(qteVoulue ?? m.qte, m.qte);
    const gain = prixMarchand(j, m.prix * qte);
    db.retirerMinerai(j.id, m.id, qte);
    j.argent += gain;
    db.sauver(j);
    return { minerai: m, qte, gain, argent: j.argent };
  });
}

// ─── Boutique ───────────────────────────────────────────────────────────────

/** Prochain achat possible pour chaque rayon de la boutique (null si rayon terminé). */
export function offres(j) {
  const st = stats(j);
  const remise = (o) => o && { ...o, prix: Math.round(o.prix * st.boutiqueMult) };
  return {
    pioche: remise(PIOCHES[j.pioche + 1]),
    sac: remise(SACS[j.sac + 1]),
    ouvrier: { nom: `Ouvrier n°${j.ouvriers + 1}`, emoji: '👷', prix: Math.round(prixOuvrier(j.ouvriers) * st.prixOuvrierMult) },
  };
}

export function acheter(user, rayon) {
  return db.transaction(() => {
    const j = charger(user);
    const offre = offres(j)[rayon];
    if (!offre) return { erreur: 'Tu as déjà le meilleur équipement de ce rayon !' };
    if (j.argent < offre.prix) return { erreur: `Il te manque ${fmt(offre.prix - j.argent)} ${PIECE}.` };
    reglerCaisse(j); // le revenu des ouvriers peut changer
    j.argent -= offre.prix;
    let nouvelleCouche = null;
    if (rayon === 'pioche') {
      j.pioche += 1;
      if (offre.coucheMax > PIOCHES[j.pioche - 1].coucheMax) nouvelleCouche = COUCHES[offre.coucheMax];
    } else if (rayon === 'sac') j.sac += 1;
    else j.ouvriers += 1;
    db.sauver(j);
    return { offre, nouvelleCouche, joueur: j };
  });
}

export function changerCouche(user, c) {
  const j = charger(user);
  if (c > PIOCHES[j.pioche].coucheMax) {
    const requise = PIOCHES.find((p) => p.coucheMax >= c);
    return { erreur: `Il te faut la **${requise.emoji} ${requise.nom}** pour descendre jusqu'à ${COUCHES[c].emoji} ${COUCHES[c].nom}.` };
  }
  j.couche = c;
  db.sauver(j);
  return { couche: COUCHES[c] };
}

// ─── Établi : objets de boost ───────────────────────────────────────────────

/** Pour chaque recette : ingrédients avec quantité possédée, et si elle est faisable. */
export function recettes(id) {
  const stock = new Map(db.inventaire(id).map((l) => [l.minerai, l.qte]));
  return RECETTES.map((r) => {
    const ingredients = Object.entries(r.ingredients).map(([mid, n]) => ({ ...MINERAIS.get(mid), requis: n, possede: stock.get(mid) ?? 0 }));
    return { ...r, ingredients, faisable: ingredients.every((i) => i.possede >= i.requis) };
  });
}

export function fabriquer(user, recetteId) {
  return db.transaction(() => {
    const j = charger(user);
    const r = recettes(j.id).find((x) => x.id === recetteId);
    if (!r) return { erreur: 'Recette inconnue.' };
    if (!r.faisable) return { erreur: 'Il te manque des minerais pour cette recette.' };
    for (const i of r.ingredients) db.retirerMinerai(j.id, i.id, i.requis);
    db.ajouterBoost(j.id, r.id, r.charges);
    return { recette: r };
  });
}

// ─── Prestige ───────────────────────────────────────────────────────────────

export const peutPrestige = (j) => j.pioche >= PRESTIGE.piocheRequise;

/** Remet à zéro la progression. On garde : niveau, collection, talismans, voie et talents. */
export function prestige(user) {
  return db.transaction(() => {
    const j = charger(user);
    if (!peutPrestige(j)) return { erreur: `Il te faut la **${PIOCHES[PRESTIGE.piocheRequise].nom}** pour passer prestige.` };
    Object.assign(j, { prestige: j.prestige + 1, argent: 0, pioche: 0, couche: 0, sac: 0, ouvriers: 0, caisse: 0, caisse_depuis: Date.now(), voyage_fin: 0, voyage_gain: 0 });
    db.viderInventaire(j.id);
    db.viderBoosts(j.id);
    db.sauver(j);
    return { joueur: j };
  });
}
