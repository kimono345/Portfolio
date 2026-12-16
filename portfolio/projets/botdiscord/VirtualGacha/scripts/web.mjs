// Met à jour le jeu web (projets/virtualgacha/jouer/) : recopie les personnages, les règles et le combat du bot.
//   npm run web
// Les fichiers de jouer/moteur/jeu/ sont générés : ne pas les modifier. Le reste de jouer/ s'écrit à la main.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { PERSONNAGES } from '../src/jeu/personnages.js';

const racine = path.join(import.meta.dirname, '..'), SITE = path.join(racine, '../../virtualgacha'), JEU = path.join(SITE, 'jouer'), MOTEUR = path.join(JEU, 'moteur/jeu');
const lire = (f) => readFileSync(f, 'utf8').replaceAll('\r\n', '\n');
const hash = (...contenus) => contenus.reduce((h, c) => h.update(c), createHash('sha1')).digest('hex').slice(0, 8);

// Ce qui n'existe pas dans un navigateur : [texte exact du bot, remplacement]
const ADAPTER = {
  'regles.js': [
    ["import { readFileSync } from 'node:fs';\n", ''],
    ["const EMOJIS = (() => { try { return JSON.parse(readFileSync(new URL('./emojis.json', import.meta.url), 'utf8')); } catch { return {}; } })();", 'const EMOJIS = {};'],
  ],
};

mkdirSync(MOTEUR, { recursive: true });
for (const f of ['battle.js', 'personnages.js', 'regles.js', 'invocation.js', 'progression.js', 'compte.js', 'equipe.js']) {
  let code = lire(path.join(racine, 'src/jeu', f));
  for (const [de, vers] of ADAPTER[f] ?? []) {
    if (code.split(de).length !== 2) throw new Error(`${f} a changé : adapte scripts/web.mjs. Texte introuvable : ${de.trim()}`);
    code = code.replace(de, () => vers);
  }
  if (/node:|discord/.test(code)) throw new Error(`${f} utilise maintenant Node ou Discord : adapte scripts/web.mjs.`);
  writeFileSync(path.join(MOTEUR, f), `// Copie de src/jeu/${f} du bot, faite par « npm run web » : ne pas modifier ici.\n${code}`);
}

// Conseil de jeu, corps à corps ou non (animation du combat) et version des images (une image modifiée n'est pas reprise du cache)
const CAC = lire(path.join(racine, 'src/jeu/animation.js')).match(/const CAC = new Set\((\[[^\]]*\])\)/)?.[1];
if (!CAC) throw new Error('animation.js a changé : liste CAC introuvable, adapte scripts/web.mjs.');
const cac = new Set(JSON.parse(CAC.replaceAll("'", '"')));
const textes = JSON.parse(lire(path.join(racine, 'page/textes.json')));
const infos = Object.fromEntries(PERSONNAGES.map(({ id }) => {
  if (!textes[id]?.conseil) throw new Error(`${id} : « conseil » manquant dans page/textes.json`);
  return [id, { conseil: textes[id].conseil, cac: cac.has(id), v: hash(readFileSync(path.join(SITE, 'img', `${id}.jpg`)), readFileSync(path.join(SITE, 'cartes', `${id}.png`))).slice(0, 6) }];
}));
writeFileSync(path.join(MOTEUR, 'infos.js'), `// Généré par « npm run web » : ne pas modifier ici.\nexport const INFOS = ${JSON.stringify(infos)};\n`);

// Numéros de version dans index.html, pour que le navigateur prenne toujours les derniers fichiers
const version = (f) => `./${f}?v=${hash(lire(path.join(JEU, f)))}`;
const modules = ['outils.js', 'decor.js', 'sons.js', 'effets.js', 'equipe.js', 'arene.js', 'moteur/db.js', 'moteur/web.js', ...['battle', 'personnages', 'regles', 'invocation', 'progression', 'compte', 'equipe', 'infos'].map((m) => `moteur/jeu/${m}.js`)];
let html = lire(path.join(JEU, 'index.html'));
for (const [motif, par] of [
  [/(<script type="importmap">)[^<]*(<\/script>)/, (_, a, b) => `${a}${JSON.stringify({ imports: Object.fromEntries(modules.map((f) => [`./${f}`, version(f)])) })}${b}`],
  [/(href=")\.\/style\.css[^"]*/, (_, a) => a + version('style.css')],
  [/(src=")\.\/app\.js[^"]*/, (_, a) => a + version('app.js')],
]) {
  if (!motif.test(html)) throw new Error(`jouer/index.html : ${motif} introuvable`);
  html = html.replace(motif, par);
}
writeFileSync(path.join(JEU, 'index.html'), html);
console.log(`Jeu web à jour : ${PERSONNAGES.length} personnages.\nPour le voir : http://localhost/portfolio_espace/portfolio/projets/virtualgacha/jouer/`);
