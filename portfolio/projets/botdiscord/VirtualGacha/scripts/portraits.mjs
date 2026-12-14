// Génère les portraits des personnages dans images/ : <id>.gif (animé) et <id>.png (première image).
// Le dessin est dans src/jeu/dessin.js. Lancer : npm run portraits  [ids…]
// Aperçu hors du bot : PORTRAITS_DIR=<dossier> npm run portraits <id>
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { PERSONNAGES } from '../src/jeu/personnages.js';
import { FORMAT, image, agrandir, png, gif } from '../src/jeu/dessin.js';

const dossier = process.env.PORTRAITS_DIR ?? path.join(import.meta.dirname, '..', 'images');
mkdirSync(dossier, { recursive: true });

const demandes = process.argv.slice(2);
const liste = demandes.length ? PERSONNAGES.filter((p) => demandes.includes(p.id)) : PERSONNAGES;
for (const p of liste) {
  const F = FORMAT[p.rarete];
  const images = Array.from({ length: F.images }, (_, f) => image(p, f));
  writeFileSync(path.join(dossier, `${p.id}.png`), png(F.N * F.E, F.N * F.E, agrandir(images[0], F.N, F.N, F.E)));
  writeFileSync(path.join(dossier, `${p.id}.gif`), gif(images, F.N, F.N, F.E, F.delai));
}
console.log(`${liste.length} personnage(s) générés dans ${dossier}`);
