// Génère les portraits des personnages dans images/ : <id>.gif (animé).
// Le dessin est dans src/jeu/dessin.js. Lancer : npm run portraits  [ids…]
// Aperçu hors du bot : PORTRAITS_DIR=<dossier> npm run portraits <id>
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { PERSONNAGES } from '../src/jeu/personnages.js';
import { FORMAT, image, gif } from '../src/jeu/dessin.js';

const dossier = process.env.PORTRAITS_DIR ?? path.join(import.meta.dirname, '..', 'images');
mkdirSync(dossier, { recursive: true });

const demandes = process.argv.slice(2);
// Les personnages qui ont une illustration (illustrations/<id>.png) sont faits par npm run illustrations.
const illustre = (id) => !process.env.PORTRAITS_DIR && existsSync(path.join(import.meta.dirname, '..', 'illustrations', `${id}.png`));
const liste = (demandes.length ? PERSONNAGES.filter((p) => demandes.includes(p.id)) : PERSONNAGES).filter((p) => !illustre(p.id));
for (const p of liste) {
  const F = FORMAT[p.rarete];
  const images = Array.from({ length: F.images }, (_, f) => image(p, f));
  writeFileSync(path.join(dossier, `${p.id}.gif`), gif(images, F.N, F.N, F.E, F.delai));
}
console.log(`${liste.length} personnage(s) générés dans ${dossier}`);
