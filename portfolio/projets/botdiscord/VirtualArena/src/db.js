// Tout l'accès aux données passe par ce fichier.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const dossier = path.join(import.meta.dirname, '..', 'data');
mkdirSync(dossier, { recursive: true });
const db = new DatabaseSync(path.join(dossier, 'arena.db'));

db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS persos (
    id TEXT PRIMARY KEY,              -- id Discord
    nom TEXT NOT NULL,                -- nom du personnage (pseudo Discord par défaut)
    stats TEXT NOT NULL DEFAULT '{}', -- JSON : for, int, vit, agi, esp, rob
    attaque TEXT,
    comp1 TEXT,
    comp2 TEXT,
    talent TEXT,
    victoires INTEGER NOT NULL DEFAULT 0,
    defaites INTEGER NOT NULL DEFAULT 0
  );
`);

// Builds sauvegardés : 3 emplacements par joueur ; le build actif est aussi copié dans les colonnes ci-dessus.
const colonnes = db.prepare('PRAGMA table_info(persos)').all().map((c) => c.name);
if (!colonnes.includes('emplacements')) db.exec("ALTER TABLE persos ADD COLUMN emplacements TEXT NOT NULL DEFAULT '[]'");
if (!colonnes.includes('actif')) db.exec('ALTER TABLE persos ADD COLUMN actif INTEGER NOT NULL DEFAULT 0');
if (!colonnes.includes('ultime')) db.exec('ALTER TABLE persos ADD COLUMN ultime TEXT');

export const NB_BUILDS = 3;

const q = {
  creer: db.prepare('INSERT OR IGNORE INTO persos (id, nom) VALUES (?, ?)'),
  get: db.prepare('SELECT * FROM persos WHERE id = ?'),
  maj: db.prepare('UPDATE persos SET nom = :nom, stats = :stats, attaque = :attaque, comp1 = :comp1, comp2 = :comp2, talent = :talent, ultime = :ultime, emplacements = :emplacements, actif = :actif WHERE id = :id'),
  victoire: db.prepare('UPDATE persos SET victoires = victoires + 1 WHERE id = ?'),
  defaite: db.prepare('UPDATE persos SET defaites = defaites + 1 WHERE id = ?'),
};

const STATS_VIDES = { for: 0, int: 0, vit: 0, agi: 0, esp: 0, rob: 0 };

/** Nom affiché d'un membre Discord (pseudo du serveur, sinon nom global, sinon identifiant). */
export const nomDiscord = (user, member) => (member?.displayName ?? user.globalName ?? user.username).slice(0, 24);

/** Charge le personnage (le crée, vide, s'il n'existe pas). */
export function perso(user, member) {
  q.creer.run(user.id, nomDiscord(user, member));
  return depuisLigne(q.get.get(user.id));
}

// Éléments retirés du catalogue → leur remplaçant (les anciens builds restent valides).
const REMPLACES = { precis: 'taillade', premier_sang: 'predateur', bastion: 'granit', inebranlable: 'granit' };
const maj = (id) => REMPLACES[id] ?? id;
const majKit = (k) => k && { ...k, attaque: maj(k.attaque), talent: maj(k.talent) };

function depuisLigne(r) {
  const p = {
    id: r.id, nom: r.nom,
    stats: { ...STATS_VIDES, ...JSON.parse(r.stats) },
    attaque: maj(r.attaque), comps: [r.comp1, r.comp2], talent: maj(r.talent), ultime: r.ultime ?? null,
    victoires: r.victoires, defaites: r.defaites,
    actif: r.actif ?? 0,
    emplacements: Array.from({ length: NB_BUILDS }, (_, i) => majKit(JSON.parse(r.emplacements ?? '[]')[i]) ?? null),
  };
  // Le build actif est toujours rangé dans son emplacement (cas d'un ancien personnage).
  p.emplacements[p.actif] ??= kitActuel(p, `Build ${p.actif + 1}`);
  return p;
}

const kitActuel = (p, nom) => ({ nom, stats: { ...p.stats }, attaque: p.attaque, comps: [...p.comps], talent: p.talent, ultime: p.ultime ?? null });

/** Nom du build actif. */
export const nomBuild = (p) => p.emplacements[p.actif]?.nom ?? `Build ${p.actif + 1}`;

/** Passe sur un autre emplacement : le build actuel est gardé dans le sien, l'autre est chargé (vide s'il n'existe pas). */
export function changerBuild(p, i) {
  if (i === p.actif || i < 0 || i >= NB_BUILDS) return p;
  p.emplacements[p.actif] = kitActuel(p, nomBuild(p));
  const e = p.emplacements[i] ?? { nom: `Build ${i + 1}`, stats: { ...STATS_VIDES }, attaque: null, comps: [null, null], talent: null, ultime: null };
  Object.assign(p, { actif: i, stats: { ...STATS_VIDES, ...e.stats }, attaque: e.attaque, comps: [...e.comps], talent: e.talent, ultime: e.ultime ?? null });
  p.emplacements[i] = { ...e };
  sauverPerso(p);
  return p;
}

/** Lit un personnage sans le créer (null s'il n'existe pas). */
export function persoExiste(id) {
  const r = q.get.get(id);
  return r ? depuisLigne(r) : null;
}

export function sauverPerso(p) {
  p.emplacements[p.actif] = kitActuel(p, nomBuild(p));
  q.maj.run({
    id: p.id, nom: p.nom, stats: JSON.stringify(p.stats),
    attaque: p.attaque ?? null, comp1: p.comps[0] ?? null, comp2: p.comps[1] ?? null, talent: p.talent ?? null, ultime: p.ultime ?? null,
    emplacements: JSON.stringify(p.emplacements), actif: p.actif,
  });
}

export function enregistrerResultat(gagnantId, perdantId) {
  db.exec('BEGIN');
  try { q.victoire.run(gagnantId); q.defaite.run(perdantId); db.exec('COMMIT'); }
  catch (e) { db.exec('ROLLBACK'); throw e; }
}
