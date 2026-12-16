// Tout l'accès aux données passe par ce fichier.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const dossier = path.join(import.meta.dirname, '..', 'data');
mkdirSync(dossier, { recursive: true });
const db = new DatabaseSync(path.join(dossier, 'gacha.db'));

db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS players (
    user_id TEXT PRIMARY KEY,
    crystals INTEGER NOT NULL DEFAULT 0,
    gold INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,              -- horodatage (ms)
    last_daily TEXT,                          -- jour (AAAA-MM-JJ, heure de Paris) du dernier /daily
    daily_streak INTEGER NOT NULL DEFAULT 0,
    pity_counter INTEGER NOT NULL DEFAULT 0,  -- invocations depuis le dernier SSR
    total_summons INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS owned_characters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    character_id TEXT NOT NULL,
    level INTEGER NOT NULL DEFAULT 1,
    stars INTEGER NOT NULL DEFAULT 1,
    obtained_at INTEGER NOT NULL,
    UNIQUE (user_id, character_id)
  );
  CREATE TABLE IF NOT EXISTS summon_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    character_id TEXT NOT NULL,
    rarity TEXT NOT NULL,
    date INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS teams (
    user_id TEXT PRIMARY KEY,
    slot_1 INTEGER, slot_2 INTEGER, slot_3 INTEGER, slot_4 INTEGER  -- owned_characters.id, de gauche à droite
  );
  CREATE TABLE IF NOT EXISTS battles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    attacker_id TEXT NOT NULL,
    defender_id TEXT,
    mode TEXT NOT NULL,          -- 'duel' ou 'tour'
    seed INTEGER NOT NULL,
    winner TEXT,                 -- 'A' (attaquant), 'B' (défenseur) ou NULL
    teams TEXT NOT NULL,         -- [équipe A, équipe B, choix d'un combat manuel, ses règles] (JSON), pour le rejouer à l'identique
    date INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS live_battles (
    user_id TEXT PRIMARY KEY,
    data TEXT NOT NULL,          -- combat manuel en cours (JSON) : équipes, seed, infos, règles, choix déjà faits
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_owned_user ON owned_characters (user_id);
  CREATE INDEX IF NOT EXISTS idx_history_user ON summon_history (user_id);
`);

// Colonnes ajoutées après la v0.1.
const colonnes = new Set(db.prepare('PRAGMA table_info(players)').all().map((c) => c.name));
if (!colonnes.has('duels_day')) db.exec('ALTER TABLE players ADD COLUMN duels_day TEXT');
if (!colonnes.has('quests_day')) db.exec('ALTER TABLE players ADD COLUMN quests_day TEXT');
if (!colonnes.has('quests')) db.exec('ALTER TABLE players ADD COLUMN quests TEXT');
if (!colonnes.has('tower_best')) db.exec('ALTER TABLE players ADD COLUMN tower_best INTEGER NOT NULL DEFAULT 0');
if (!colonnes.has('tower_day')) db.exec('ALTER TABLE players ADD COLUMN tower_day TEXT');
if (!colonnes.has('tower_wins_today')) db.exec('ALTER TABLE players ADD COLUMN tower_wins_today INTEGER NOT NULL DEFAULT 0');
if (!colonnes.has('duels_rewarded_today')) db.exec('ALTER TABLE players ADD COLUMN duels_rewarded_today INTEGER NOT NULL DEFAULT 0');
if (!colonnes.has('pity_sr')) db.exec('ALTER TABLE players ADD COLUMN pity_sr INTEGER NOT NULL DEFAULT 0'); // invocations depuis le dernier SR

const q = {
  joueur: db.prepare('SELECT * FROM players WHERE user_id = ?'),
  creer: db.prepare('INSERT INTO players (user_id, created_at) VALUES (?, ?)'),
  persos: db.prepare('SELECT * FROM owned_characters WHERE user_id = ? ORDER BY obtained_at'),
  perso: db.prepare('SELECT * FROM owned_characters WHERE user_id = ? AND character_id = ?'),
  ajouter: db.prepare('INSERT INTO owned_characters (user_id, character_id, obtained_at) VALUES (?, ?, ?)'),
  eveiller: db.prepare('UPDATE owned_characters SET stars = stars + 1 WHERE id = ?'),
  niveau: db.prepare('UPDATE owned_characters SET level = ? WHERE id = ?'),
  historique: db.prepare('INSERT INTO summon_history (user_id, character_id, rarity, date) VALUES (?, ?, ?, ?)'),
  persoParId: db.prepare('SELECT * FROM owned_characters WHERE id = ?'),
  equipe: db.prepare('SELECT * FROM teams WHERE user_id = ?'),
  majEquipe: db.prepare(`INSERT INTO teams (user_id, slot_1, slot_2, slot_3, slot_4) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (user_id) DO UPDATE SET slot_1 = excluded.slot_1, slot_2 = excluded.slot_2, slot_3 = excluded.slot_3, slot_4 = excluded.slot_4`),
  combat: db.prepare('INSERT INTO battles (attacker_id, defender_id, mode, seed, winner, teams, date) VALUES (?, ?, ?, ?, ?, ?, ?)'),
  combatParId: db.prepare('SELECT * FROM battles WHERE id = ?'),
  partie: db.prepare('SELECT data FROM live_battles WHERE user_id = ?'),
  majPartie: db.prepare(`INSERT INTO live_battles (user_id, data, updated_at) VALUES (?, ?, ?)
    ON CONFLICT (user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`),
  supprimerPartie: db.prepare('DELETE FROM live_battles WHERE user_id = ?'),
  classementTour: db.prepare('SELECT user_id, tower_best FROM players WHERE tower_best > 0 ORDER BY tower_best DESC, created_at LIMIT ?'),
  statsDuels: db.prepare(`SELECT
    SUM(CASE WHEN (attacker_id = $u AND winner = 'A') OR (defender_id = $u AND winner = 'B') THEN 1 ELSE 0 END) AS gagnes,
    SUM(CASE WHEN (attacker_id = $u AND winner = 'B') OR (defender_id = $u AND winner = 'A') THEN 1 ELSE 0 END) AS perdus
    FROM battles WHERE mode = 'duel' AND (attacker_id = $u OR defender_id = $u)`),
  rangTour: db.prepare('SELECT COUNT(*) + 1 AS rang FROM players WHERE tower_best > ?'),
};

export function transaction(fn) {
  db.exec('BEGIN');
  try { const r = fn(); db.exec('COMMIT'); return r; }
  catch (e) { db.exec('ROLLBACK'); throw e; }
}

export const joueur = (id) => q.joueur.get(id) ?? null;
export function creerJoueur(id) { q.creer.run(id, Date.now()); return joueur(id); }
export const persos = (id) => q.persos.all(id);
export const perso = (id, charId) => q.perso.get(id, charId) ?? null;
export const ajouterPerso = (id, charId) => q.ajouter.run(id, charId, Date.now());
export const eveiller = (rowId) => q.eveiller.run(rowId);
export const majNiveau = (rowId, level) => q.niveau.run(level, rowId);
export const noterInvocation = (id, charId, rarete) => q.historique.run(id, charId, rarete, Date.now());

export const persoParId = (rowId) => q.persoParId.get(rowId) ?? null;
/** Slots de l'équipe (ids de owned_characters, null si vide), ou null si le joueur n'a jamais réglé son équipe. */
export function equipe(id) { const e = q.equipe.get(id); return e ? [e.slot_1, e.slot_2, e.slot_3, e.slot_4] : null; }
export const majEquipe = (id, slots) => q.majEquipe.run(id, ...[0, 1, 2, 3].map((i) => slots[i] ?? null));
export function noterCombat({ attaquant, defenseur, mode, seed, gagnant, equipes }) {
  return Number(q.combat.run(attaquant, defenseur ?? null, mode, seed, gagnant ?? null, JSON.stringify(equipes), Date.now()).lastInsertRowid);
}
export const combat = (bid) => q.combatParId.get(bid) ?? null;
/** Combat manuel en cours du joueur, ou null. */
export function partie(id) { const r = q.partie.get(id); return r ? JSON.parse(r.data) : null; }
export const majPartie = (id, data) => q.majPartie.run(id, JSON.stringify(data), Date.now());
export const supprimerPartie = (id) => q.supprimerPartie.run(id);
export const classementTour = (n = 10) => q.classementTour.all(n);
export function statsDuels(id) { const r = q.statsDuels.get({ u: id }); return { gagnes: r.gagnes ?? 0, perdus: r.perdus ?? 0 }; }
export const rangTour = (best) => q.rangTour.get(best).rang;

const CHAMPS = new Set(['crystals', 'gold', 'last_daily', 'daily_streak', 'pity_counter', 'pity_sr', 'total_summons', 'duels_day', 'duels_rewarded_today', 'tower_best', 'tower_day', 'tower_wins_today', 'quests_day', 'quests']);
/** Met à jour des champs du joueur : majJoueur(id, { crystals: 100 }). */
export function majJoueur(id, champs) {
  const cles = Object.keys(champs).filter((k) => CHAMPS.has(k));
  if (!cles.length) return;
  db.prepare(`UPDATE players SET ${cles.map((k) => `${k} = ?`).join(', ')} WHERE user_id = ?`).run(...cles.map((k) => champs[k]), id);
}

// Suppression du compte : toutes les tables qui contiennent le joueur.
const TABLES_JOUEUR = [['players', 'user_id'], ['owned_characters', 'user_id'], ['summon_history', 'user_id'], ['teams', 'user_id'], ['live_battles', 'user_id'], ['battles', 'attacker_id']];
export function supprimerCompte(id) {
  transaction(() => { for (const [t, c] of TABLES_JOUEUR) db.prepare(`DELETE FROM ${t} WHERE ${c} = ?`).run(id); });
}

export default db;
