// Copie de src/jeu/compte.js du bot, faite par « npm run web » : ne pas modifier ici.
// Compte du joueur : jour de Paris, /daily et série de connexion.
import { ECO } from './regles.js';
import * as db from '../db.js';

const FUSEAU = 'Europe/Paris';

/** Jour courant à Paris, au format AAAA-MM-JJ. */
export const jourDe = (t = Date.now()) => new Date(t).toLocaleDateString('sv-SE', { timeZone: FUSEAU });

/** Jour précédent d'une date AAAA-MM-JJ. */
function veille(jour) {
  const d = new Date(`${jour}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** Horodatage (ms) du prochain minuit à Paris. */
export function prochainMinuit(t = Date.now()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('fr-FR', { timeZone: FUSEAU, hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' })
    .formatToParts(new Date(t)).map((p) => [p.type, Number(p.value)]));
  const ecoule = (parts.hour * 3600 + parts.minute * 60 + parts.second) * 1000 + (t % 1000);
  return t - ecoule + 24 * 3600 * 1000;
}

/** Jours depuis la création du compte (0 le premier jour). */
export const ancienneteJours = (j) => Math.floor((Date.now() - j.created_at) / (24 * 3600 * 1000));

/** /daily : une fois par jour (minuit, heure de Paris). La série continue si le dernier daily date d'hier. */
export function daily(userId) {
  return db.transaction(() => {
    const j = db.joueur(userId);
    const aujourdhui = jourDe();
    if (j.last_daily === aujourdhui) return { erreur: 'deja', prochain: prochainMinuit() };
    const serie = j.last_daily === veille(aujourdhui) ? j.daily_streak + 1 : 1;
    const bonusSerie = Math.min(ECO.dailySerieMax, ECO.dailySerie * (serie - 1));
    const debutant = ancienneteJours(j) < ECO.joursBonus;
    const cristaux = (ECO.daily + bonusSerie) * (debutant ? 2 : 1);
    db.majJoueur(userId, { crystals: j.crystals + cristaux, gold: j.gold + ECO.dailyOr, last_daily: aujourdhui, daily_streak: serie });
    return { cristaux, or: ECO.dailyOr, serie, bonusSerie, debutant, joueur: db.joueur(userId) };
  });
}

/** Récompense d'un duel pour l'attaquant : limitée à ECO.duelsRecompenses par jour. */
export function recompenseDuel(userId, gagne) {
  return db.transaction(() => {
    const j = db.joueur(userId);
    const jour = jourDe();
    const deja = j.duels_day === jour ? j.duels_rewarded_today : 0;
    if (deja >= ECO.duelsRecompenses) return { cristaux: 0, or: 0, restants: 0, limite: true };
    const r = gagne ? ECO.duelGagne : ECO.duelPerdu;
    db.majJoueur(userId, { crystals: j.crystals + r.cristaux, gold: j.gold + r.or, duels_day: jour, duels_rewarded_today: deja + 1 });
    return { ...r, restants: ECO.duelsRecompenses - deja - 1, limite: false };
  });
}
