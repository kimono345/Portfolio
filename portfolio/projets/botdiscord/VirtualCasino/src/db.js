// Tout l'accès aux données passe par ce fichier.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const dossier = path.join(import.meta.dirname, '..', 'data');
mkdirSync(dossier, { recursive: true });
const db = new DatabaseSync(path.join(dossier, 'casino.db'));

export const JETONS_DEPART = 1000;

db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS joueurs (
    id TEXT PRIMARY KEY,
    nom TEXT NOT NULL DEFAULT '',
    jetons INTEGER NOT NULL DEFAULT ${JETONS_DEPART},
    daily_dernier INTEGER NOT NULL DEFAULT 0,  -- horodatage (ms) du dernier /daily
    serie INTEGER NOT NULL DEFAULT 0,          -- jours de /daily d'affilée
    secours_dernier INTEGER NOT NULL DEFAULT 0,
    parties INTEGER NOT NULL DEFAULT 0,
    mise_totale INTEGER NOT NULL DEFAULT 0,
    gagne_total INTEGER NOT NULL DEFAULT 0,    -- bénéfices cumulés des parties gagnées
    perdu_total INTEGER NOT NULL DEFAULT 0,    -- pertes cumulées des parties perdues
    plus_gros_gain INTEGER NOT NULL DEFAULT 0
  );
`);

// Cagnotte commune de la machine à sous (une seule ligne). REAL : on y verse 1 % de mises parfois petites.
db.exec(`CREATE TABLE IF NOT EXISTS cagnotte (id INTEGER PRIMARY KEY CHECK (id = 1), montant REAL NOT NULL);`);

const MODIFIABLES = ['jetons', 'daily_dernier', 'serie', 'secours_dernier', 'parties', 'mise_totale', 'gagne_total', 'perdu_total', 'plus_gros_gain'];

const q = {
  creer: db.prepare('INSERT OR IGNORE INTO joueurs (id, nom) VALUES (?, ?)'),
  nom: db.prepare('UPDATE joueurs SET nom = ? WHERE id = ?'),
  get: db.prepare('SELECT * FROM joueurs WHERE id = ?'),
  maj: db.prepare(`UPDATE joueurs SET ${MODIFIABLES.map((c) => `${c} = :${c}`).join(', ')} WHERE id = :id`),
  top: db.prepare('SELECT * FROM joueurs ORDER BY jetons DESC LIMIT 10'),
  rang: db.prepare('SELECT COUNT(*) + 1 AS r FROM joueurs WHERE jetons > ?'),
};

/** Charge le joueur (le crée avec les jetons de départ s'il n'existe pas). */
export function joueur(user) { 
  q.creer.run(user.id, user.username);
  q.nom.run(user.username, user.id);
  return { ...q.get.get(user.id) };
}

export const cagnotte = () => db.prepare('SELECT montant FROM cagnotte WHERE id = 1').get()?.montant ?? null;
export const fixerCagnotte = (montant) => db.prepare('INSERT INTO cagnotte (id, montant) VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET montant = excluded.montant').run(montant);

export const sauver = (j) => q.maj.run(Object.fromEntries([['id', j.id], ...MODIFIABLES.map((c) => [c, j[c]])]));
export const classement = () => q.top.all();
export const rang = (jetons) => q.rang.get(jetons).r;

/** Exécute fn dans une transaction (tout ou rien). */
export function transaction(fn) {
  db.exec('BEGIN');
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}
