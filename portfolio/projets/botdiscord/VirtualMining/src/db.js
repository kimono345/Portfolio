// Tout l'accès aux données passe par ce fichier (facile à remplacer plus tard).
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const dossier = path.join(import.meta.dirname, '..', 'data');
mkdirSync(dossier, { recursive: true });
const db = new DatabaseSync(path.join(dossier, 'minage.db'));

db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS joueurs (
    id TEXT PRIMARY KEY,
    nom TEXT NOT NULL DEFAULT '',
    argent INTEGER NOT NULL DEFAULT 0,
    xp INTEGER NOT NULL DEFAULT 0,
    pioche INTEGER NOT NULL DEFAULT 0,
    couche INTEGER NOT NULL DEFAULT 0,
    coups INTEGER NOT NULL DEFAULT 0,
    mines INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS minerais (
    joueur TEXT NOT NULL,
    minerai TEXT NOT NULL,
    qte INTEGER NOT NULL DEFAULT 0,
    total INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (joueur, minerai)
  );
  CREATE TABLE IF NOT EXISTS talismans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    joueur TEXT NOT NULL,
    type TEXT NOT NULL,
    rarete INTEGER NOT NULL DEFAULT 0,
    niveau INTEGER NOT NULL DEFAULT 0,
    gemmes TEXT NOT NULL DEFAULT '[]',
    equipe INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS boosts (
    joueur TEXT NOT NULL,
    boost TEXT NOT NULL,
    charges INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (joueur, boost)
  );
`);

// Migrations : ajoute les colonnes apparues après la version 1
const NOUVELLES_COLONNES = {
  sac: 'INTEGER NOT NULL DEFAULT 0',
  ouvriers: 'INTEGER NOT NULL DEFAULT 0',
  caisse: 'REAL NOT NULL DEFAULT 0',
  caisse_depuis: 'INTEGER NOT NULL DEFAULT 0',
  prestige: 'INTEGER NOT NULL DEFAULT 0',
  voyage_fin: 'INTEGER NOT NULL DEFAULT 0',
  voyage_gain: 'INTEGER NOT NULL DEFAULT 0',
  voie: "TEXT NOT NULL DEFAULT ''",
  talents: "TEXT NOT NULL DEFAULT '{}'",
  gardes: "TEXT NOT NULL DEFAULT '[]'", // minerais que les ventes « tout » ne touchent pas
};
const existantes = db.prepare('PRAGMA table_info(joueurs)').all().map((c) => c.name);
for (const [nom, def] of Object.entries(NOUVELLES_COLONNES)) {
  if (!existantes.includes(nom)) db.exec(`ALTER TABLE joueurs ADD COLUMN ${nom} ${def}`);
}

// Écrans débloqués : NULL = pas encore initialisé. Hors de MODIFIABLES pour qu'un vieux `sauver(j)` ne l'écrase pas.
if (!existantes.includes('debloques')) db.exec('ALTER TABLE joueurs ADD COLUMN debloques TEXT');
const majDebloques = db.prepare('UPDATE joueurs SET debloques = ? WHERE id = ?');
export const sauverDebloques = (id, liste) => majDebloques.run(JSON.stringify(liste), id);

const MODIFIABLES = ['argent', 'xp', 'pioche', 'couche', 'coups', 'mines', ...Object.keys(NOUVELLES_COLONNES)];

const q = {
  creer: db.prepare('INSERT OR IGNORE INTO joueurs (id, nom) VALUES (?, ?)'),
  nom: db.prepare('UPDATE joueurs SET nom = ? WHERE id = ?'),
  get: db.prepare('SELECT * FROM joueurs WHERE id = ?'),
  maj: db.prepare(`UPDATE joueurs SET ${MODIFIABLES.map((c) => `${c} = :${c}`).join(', ')} WHERE id = :id`),
  ajouter: db.prepare(`INSERT INTO minerais (joueur, minerai, qte, total) VALUES (?, ?, ?, ?)
    ON CONFLICT (joueur, minerai) DO UPDATE SET qte = qte + excluded.qte, total = total + excluded.total`),
  retirer: db.prepare('UPDATE minerais SET qte = qte - ? WHERE joueur = ? AND minerai = ?'),
  vider: db.prepare('UPDATE minerais SET qte = 0 WHERE joueur = ?'),
  inventaire: db.prepare('SELECT minerai, qte, total FROM minerais WHERE joueur = ?'),
  contenu: db.prepare('SELECT COALESCE(SUM(qte), 0) AS n FROM minerais WHERE joueur = ?'),
  boosts: db.prepare('SELECT boost, charges FROM boosts WHERE joueur = ? AND charges > 0'),
  ajouterBoost: db.prepare(`INSERT INTO boosts (joueur, boost, charges) VALUES (?, ?, ?)
    ON CONFLICT (joueur, boost) DO UPDATE SET charges = charges + excluded.charges`),
  consommer: db.prepare('UPDATE boosts SET charges = charges - 1 WHERE joueur = ? AND charges > 0'),
  viderBoosts: db.prepare('DELETE FROM boosts WHERE joueur = ?'),
  talismans: db.prepare('SELECT * FROM talismans WHERE joueur = ? ORDER BY equipe DESC, rarete DESC, niveau DESC, id'),
  talismansEquipes: db.prepare('SELECT * FROM talismans WHERE joueur = ? AND equipe = 1'),
  talisman: db.prepare('SELECT * FROM talismans WHERE id = ?'),
  ajouterTalisman: db.prepare('INSERT INTO talismans (joueur, type, rarete) VALUES (?, ?, ?)'),
  majTalisman: db.prepare('UPDATE talismans SET niveau = :niveau, gemmes = :gemmes, equipe = :equipe WHERE id = :id'),
  supprimerTalisman: db.prepare('DELETE FROM talismans WHERE id = ?'),
  top: {
    argent: db.prepare('SELECT * FROM joueurs ORDER BY argent DESC LIMIT 10'),
    xp: db.prepare('SELECT * FROM joueurs ORDER BY xp DESC LIMIT 10'),
    mines: db.prepare('SELECT * FROM joueurs ORDER BY mines DESC LIMIT 10'),
    prestige: db.prepare('SELECT * FROM joueurs ORDER BY prestige DESC, pioche DESC, argent DESC LIMIT 10'),
  },
};

export function joueur(user) {
  q.creer.run(user.id, user.username);
  q.nom.run(user.username, user.id);
  return { ...q.get.get(user.id) };
}
export const joueurExiste = (id) => { const j = q.get.get(id); return j ? { ...j } : null; };
export const sauver = (j) => q.maj.run(Object.fromEntries([['id', j.id], ...MODIFIABLES.map((c) => [c, j[c]])]));
export const ajouterMinerai = (id, minerai, qte) => q.ajouter.run(id, minerai, qte, qte);
export const retirerMinerai = (id, minerai, qte) => q.retirer.run(qte, id, minerai);
export const viderInventaire = (id) => q.vider.run(id);
export const inventaire = (id) => q.inventaire.all(id);
export const contenuSac = (id) => q.contenu.get(id).n;
export const boosts = (id) => q.boosts.all(id);
export const ajouterBoost = (id, boost, charges) => q.ajouterBoost.run(id, boost, charges);
export const consommerBoosts = (id) => q.consommer.run(id);
export const viderBoosts = (id) => q.viderBoosts.run(id);
export const classement = (type) => q.top[type].all();
export const talismans = (id) => q.talismans.all(id);
export const talismansEquipes = (id) => q.talismansEquipes.all(id);
export const talisman = (tid) => { const t = q.talisman.get(tid); return t ? { ...t } : null; };
export const ajouterTalisman = (id, type, rarete) => Number(q.ajouterTalisman.run(id, type, rarete).lastInsertRowid);
export const majTalisman = (t) => q.majTalisman.run({ id: t.id, niveau: t.niveau, gemmes: t.gemmes, equipe: t.equipe });
export const supprimerTalisman = (tid) => q.supprimerTalisman.run(tid);

// Efface toute la progression d'un joueur (il repart de zéro à sa prochaine commande)
const effacer = ['joueurs WHERE id', 'minerais WHERE joueur', 'talismans WHERE joueur', 'boosts WHERE joueur']
  .map((t) => db.prepare(`DELETE FROM ${t} = ?`));
export function reinitialiser(id) {
  transaction(() => { for (const q of effacer) q.run(id); });
}

// Exécute plusieurs écritures d'un coup (tout ou rien)
export function transaction(fn) {
  db.exec('BEGIN');
  try { const r = fn(); db.exec('COMMIT'); return r; }
  catch (e) { db.exec('ROLLBACK'); throw e; }
}
