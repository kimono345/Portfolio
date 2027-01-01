// Règle les PV et l'ATK d'un personnage (REGLAGE, personnages.js) par simulation, puis contrôle ses combats.
//   npm run equilibrer dragan            règle puis écrit la valeur
//   npm run equilibrer dragan 58         vise 58 % de victoires au lieu de la valeur habituelle
//   npm run equilibrer dragan -- --essai  mesure et propose, sans rien écrire
// Le bot ne prend la nouvelle valeur qu'après un redémarrage.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { PERSONNAGES, SOLITAIRES } from '../src/jeu/personnages.js';
import { combat, REGLES_COMMUNES } from '../src/jeu/battle.js';
import { simuler } from './simulation.mjs';

const FICHIER = path.join(import.meta.dirname, '../src/jeu/personnages.js'), DONNEES = path.join(import.meta.dirname, '../page/donnees.json');
const args = process.argv.slice(2), essai = args.includes('--essai'), voulu = Number(args.find((a) => /^\d+(\.\d+)?$/.test(a))) || null;
const noms = args.filter((a) => !a.startsWith('--') && !/^\d/.test(a)), ids = noms.filter((a) => PERSONNAGES.some((p) => p.id === a));
if (!ids.length || ids.length !== noms.length) { console.log('Personnage inconnu. Exemple : npm run equilibrer dragan'); process.exit(1); }
const L = ids.map((id) => { const p = PERSONNAGES.find((q) => q.id === id);
  return { p, k: 1, cible: voulu ?? (['lumiere', 'ombre'].includes(p.element) ? 51.5 : 48.5) }; });
const mesurer = async (n, graine) => (await simuler(L.map((x) => ['niveau', { id: x.p.id, k: x.k, n, graine }]))).forEach((v, i) => { L[i].v = v; L[i].m = v.reduce((a, b) => a + b) / 4; });

let texte = readFileSync(FICHIER, 'utf8');
const debut = texte.indexOf('const REGLAGE = {'), lire = (id) => { const m = new RegExp(`\\b${id}: ([\\d.]+)`).exec(texte.slice(debut, texte.indexOf('};', debut))); return m ? Number(m[1]) : null; };
for (const x of L) x.avant = lire(x.p.id);
for (let t = 0; t < 7; t++) { await mesurer(700, 1000 * (t + 1) + 7); if (!t) for (const x of L) x.depart = x.m; for (const x of L) { const total = (x.avant ?? 1) * x.k * (1 + (x.cible - x.m) * (t < 4 ? 0.011 : 0.006)); x.k = Math.min(1.5, Math.max(0.65, total)) / (x.avant ?? 1); } }
for (const x of L) { x.apres = Math.round((x.avant ?? 1) * x.k * 100) / 100; x.k = x.apres / (x.avant ?? 1); }
await mesurer(2000, 5e5);
const pub = existsSync(DONNEES) ? JSON.parse(readFileSync(DONNEES, 'utf8')) : {};
for (const x of L) {
  const { p } = x, change = x.apres !== x.avant;
  console.log(`\n${p.nom} (${p.rarete})\n  Victoires : ${x.depart.toFixed(0)} % → ${x.m.toFixed(0)} % (visé : ${x.cible} %)\n  Détail : niveau 10 ${x.v[0].toFixed(0)} %, entraînement ${x.v[1].toFixed(0)} % ; éveil +4 niveau 30 ${x.v[2].toFixed(0)} %, entraînement ${x.v[3].toFixed(0)} %\n  Réglage : ${x.avant ?? 'aucun'} → ${x.apres}`);
  if (Math.abs(x.m - x.cible) > 4) console.log(`  ⚠️  Les PV et l'ATK ne suffisent pas : sa capacité ou son passif est trop ${x.m > x.cible ? 'fort' : 'faible'}. Change ses valeurs, puis relance.`);
  if (change && !essai) {
    if (x.avant == null) texte = texte.slice(0, debut) + texte.slice(debut).replace(new RegExp(`(  // ${p.rarete}\\r?\\n  )`), `$1${p.id}: ${x.apres.toFixed(2)}, `);
    else { const fin = texte.indexOf('};', debut); texte = texte.slice(0, debut) + texte.slice(debut, fin).replace(new RegExp(`\\b${p.id}: [\\d.]+`), `${p.id}: ${x.apres.toFixed(2)}`) + texte.slice(fin); }
    if (pub[p.id]) console.log('  ⚠️  Personnage déjà en jeu : augmente EQUILIBRAGE de 1 dans src/jeu/battle.js, sinon les anciens combats se rejoueraient mal.');
  }
}
// Contrôle : un combat doit se rejouer à l'identique, finir, et garder des valeurs normales.
let ko = 0; const N = 400;
for (const { p } of L) for (let i = 0; i < N; i++) {
  const autres = PERSONNAGES.filter((q) => q !== p && !SOLITAIRES.has(q.id)), eq = (n) => Array.from({ length: n }, (_, j) => autres[(i * 7 + j * 11 + n * 5) % autres.length]), m = (t) => t.map((def) => ({ def, level: 10 + (i % 3) * 10, stars: 1 + i % 5 }));
  const a = m([p, ...eq(3)]), b = m(eq(4)), x = combat(a, b, i, null, REGLES_COMMUNES), y = combat(a, b, i, null, REGLES_COMMUNES);
  if (!x.gagnant || JSON.stringify(x.journal) !== JSON.stringify(y.journal) || x.unites.some((u) => !Number.isFinite(u.pv) || u.pv < 0 || !(u.energie >= 0 && u.energie <= 100))) ko++;
}
console.log(`\nContrôle : ${N * L.length} combats, ${ko} problème(s).`);
if (essai) console.log('Essai seulement : rien n’a été écrit.');
else if (L.some((x) => x.apres !== x.avant)) { writeFileSync(FICHIER, texte); console.log('Réglage écrit dans src/jeu/personnages.js. Redémarre le bot pour l’appliquer.'); }
else console.log('Réglage déjà bon, rien à changer.');
