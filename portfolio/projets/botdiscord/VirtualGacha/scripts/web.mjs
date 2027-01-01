// Met à jour le jeu web (projets/virtualgacha/jouer/) : recopie les personnages, les règles et le combat du bot.
//   npm run web
// Les fichiers de jouer/moteur/jeu/ sont générés : ne pas les modifier. Le reste de jouer/ s'écrit à la main.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { PERSONNAGES } from '../src/jeu/personnages.js';
import { ARMES } from '../src/jeu/armes.js';
import { BOSS } from '../src/jeu/boss.js';
import { lirePng, png } from '../src/jeu/dessin.js';

const racine = path.join(import.meta.dirname, '..'), SITE = path.join(racine, '../../virtualgacha'), JEU = path.join(SITE, 'jouer'), MOTEUR = path.join(JEU, 'moteur/jeu');
const lire = (f) => readFileSync(f, 'utf8').replaceAll('\r\n', '\n');
const hash = (...contenus) => contenus.reduce((h, c) => h.update(c), createHash('sha1')).digest('hex').slice(0, 8);

// Ce qui n'existe pas dans un navigateur : [texte exact du bot, remplacement]
const ADAPTER = {
  // Le niveau compte moins dans le jeu web, où les modules prennent le relais. 1000 + : version des combats propre au web (2000 + si une autre règle change seulement ici).
  'battle.js': [
    ['REGLES.parNiveau * (level - 1)', 'REGLES.parNiveauWeb * (level - 1)'],
    ['export const EQUILIBRAGE = ', 'export const EQUILIBRAGE = 1000 + '],
  ],
  'regles.js': [
    ["import { readFileSync } from 'node:fs';\n", ''],
    ["const EMOJIS = (() => { try { return JSON.parse(readFileSync(new URL('./emojis.json', import.meta.url), 'utf8')); } catch { return {}; } })();", 'const EMOJIS = {};'],
  ],
};

mkdirSync(MOTEUR, { recursive: true });
for (const f of ['battle.js', 'personnages.js', 'regles.js', 'invocation.js', 'progression.js', 'compte.js', 'equipe.js', 'armes.js', 'boss.js', 'modules.js']) {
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
// Sire Bastien, le chevalier invoqué par Aéline : pas dans la collection, mais il a sa carte en combat (img/bastien.jpg et cartes/bastien.png)
// Une illustration par grade : Écuyer (bastien-ecuyer), Chevalier (bastien), Paladin (bastien-paladin)
for (const id of ['bastien', 'bastien-ecuyer', 'bastien-paladin']) infos[id] = { conseil: 'Le chevalier d\'Aéline : il la protège et monte en grade à chaque Appel aux armes.', cac: true, v: hash(readFileSync(path.join(SITE, 'img', `${id}.jpg`)), readFileSync(path.join(SITE, 'cartes', `${id}.png`))).slice(0, 6) };
// Orsane transformée (Métamorphose) : sa carte change en combat (img/orsane-ourse.jpg et cartes/orsane-ourse.png)
infos['orsane-ourse'] = { conseil: 'Orsane en ourse : elle frappe deux ennemis et encaisse mieux.', cac: true, v: hash(readFileSync(path.join(SITE, 'img/orsane-ourse.jpg')), readFileSync(path.join(SITE, 'cartes/orsane-ourse.png'))).slice(0, 6) };
// Drakaïa en dragon (Sang de dragon) : même principe
infos['drakaia-dragon'] = { conseil: 'Drakaïa en dragon : elle frappe tous les ennemis et se soigne.', cac: false, v: hash(readFileSync(path.join(SITE, 'img/drakaia-dragon.jpg')), readFileSync(path.join(SITE, 'cartes/drakaia-dragon.png'))).slice(0, 6) };
// Kaelen : une carte par posture (sans image : il garde la sienne). En Harmonie, il garde toujours la sienne, avec ses trois orbes. Jin : une carte quand il est en garde
for (const id of ['kaelen-offense', 'kaelen-defense', 'kaelen-soutien', 'jin-garde']) {
  const images = [path.join(SITE, 'img', `${id}.jpg`), path.join(SITE, 'cartes', `${id}.png`)];
  if (images.every((f) => existsSync(f))) infos[id] = { conseil: id === 'jin-garde' ? 'Jin en garde : il tranche l\'ennemi qui frappe son équipe.' : 'Kaelen change d\'image avec sa posture.', cac: true, v: hash(...images.map((f) => readFileSync(f))).slice(0, 6) };
}
// Illustrations nettes du style Moderne : jouer/moderne/heros/<id>.webp. Absente : l'image pixel sert aux deux styles. Le Rétro garde toujours la sienne.
const NETTES = path.join(JEU, 'moderne/heros');
for (const f of existsSync(NETTES) ? readdirSync(NETTES) : []) {
  const id = path.basename(f, '.webp');
  if (!f.endsWith('.webp') || !infos[id]) throw new Error(`jouer/moderne/heros/${f} : le nom doit être <id du héros>.webp`);
  infos[id].net = hash(readFileSync(path.join(NETTES, f))).slice(0, 6);
}
// Boss de la Zone Exclusive : image dans jouer/boss/<id>.webp (ou .svg, dessin provisoire en attendant l'illustration)
for (const b of BOSS) {
  const img = ['webp', 'svg'].find((x) => existsSync(path.join(JEU, 'boss', `${b.id}.${x}`)));
  if (!img) throw new Error(`Image du boss manquante : jouer/boss/${b.id}.webp`);
  infos[b.id] = { conseil: b.conseil, cac: b.cac, boss: true, img, v: hash(readFileSync(path.join(JEU, 'boss', `${b.id}.${img}`))).slice(0, 6) };
}

// Images des armes : illustrations/armes/<id>.png, réduites à 256 px. Une arme sans image garde son dessin provisoire (jouer/armes.js).
const COTE = 256, imagesArmes = {};
mkdirSync(path.join(SITE, 'armes'), { recursive: true });
for (const { id } of ARMES) {
  const source = path.join(racine, 'illustrations/armes', `${id}.png`), cible = path.join(SITE, 'armes', `${id}.png`);
  if (!existsSync(source)) continue;
  const im = lirePng(readFileSync(source)), c = Math.min(im.w, im.h), x0 = (im.w - c) >> 1, y0 = (im.h - c) >> 1, rvb = Buffer.alloc(COTE * COTE * 3);
  for (let y = 0; y < COTE; y++) for (let x = 0; x < COTE; x++) {
    const s = [0, 0, 0], [xa, xb, ya, yb] = [x, x + 1, y, y + 1].map((v) => Math.floor((v * c) / COTE)); let n = 0;
    for (let j = ya; j < Math.max(yb, ya + 1); j++) for (let i = xa; i < Math.max(xb, xa + 1); i++) { const p = im.get(x0 + i, y0 + j); for (let k = 0; k < 3; k++) s[k] += p[k]; n++; }
    rvb.set(s.map((v) => Math.round(v / n)), (y * COTE + x) * 3);
  }
  writeFileSync(cible, png(COTE, COTE, rvb));
  imagesArmes[id] = hash(readFileSync(cible)).slice(0, 6);
}
// Images des modules : jouer/modules/<set>-<1 à 4>.png (256 px). Absente : dessin provisoire (jouer/modules.js).
const imagesModules = {};
for (const f of existsSync(path.join(JEU, 'modules')) ? readdirSync(path.join(JEU, 'modules')) : []) { const m = /^([a-z]+-[1-4])\.png$/.exec(f); if (m) imagesModules[m[1]] = hash(readFileSync(path.join(JEU, 'modules', f))).slice(0, 6); }
// Images des attaques des SSR : jouer/attaques/<id>.png ou <id>-<variante>.png, déjà détourées. Absente : dessin en code (jouer/lutins.js).
const imagesAttaques = {};
for (const f of existsSync(path.join(JEU, 'attaques')) ? readdirSync(path.join(JEU, 'attaques')) : []) { const m = /^([a-z]+(-[a-z]+)?)\.png$/.exec(f); if (m) imagesAttaques[m[1]] = hash(readFileSync(path.join(JEU, 'attaques', f))).slice(0, 6); }
writeFileSync(path.join(MOTEUR, 'infos.js'), `// Généré par « npm run web » : ne pas modifier ici.\nexport const INFOS = ${JSON.stringify(infos)};\n/** Version de l'image de chaque arme (absente : pas encore d'image). */\nexport const IMAGES_ARMES = ${JSON.stringify(imagesArmes)};\n/** Version de l'image de chaque module, « set-place » (place de 1 à 4). */\nexport const IMAGES_MODULES = ${JSON.stringify(imagesModules)};\n/** Version de l'image de chaque attaque de SSR. */\nexport const IMAGES_ATTAQUES = ${JSON.stringify(imagesAttaques)};\n`);

// Numéros de version dans index.html, pour que le navigateur prenne toujours les derniers fichiers
const version = (f) => `./${f}?v=${hash(lire(path.join(JEU, f)))}`;
const modules = ['outils.js', 'style.js', 'decor.js', 'sons.js', 'effets.js', 'lutins.js', 'signatures.js', 'revelation.js', 'rituel.js', 'atelier.js', 'armes.js', 'modules.js', 'embleme.js', 'icones.js', 'fiche.js', 'combats.js', 'equipe.js', 'composer.js', 'zone.js', 'carrousel.js', 'arsenal.js', 'scenes.js', 'victoire.js', 'arene.js', 'missions.js', 'moteur/missions.js', 'tuto.js', 'moteur/tuto.js', 'moteur/db.js', 'moteur/web.js', ...['battle', 'personnages', 'regles', 'invocation', 'progression', 'compte', 'equipe', 'armes', 'boss', 'modules', 'infos'].map((m) => `moteur/jeu/${m}.js`)];
let html = lire(path.join(JEU, 'index.html'));
for (const [motif, par] of [
  [/(<script type="importmap">)[^<]*(<\/script>)/, (_, a, b) => `${a}${JSON.stringify({ imports: Object.fromEntries(modules.map((f) => [`./${f}`, version(f)])) })}${b}`],
  [/(href=")\.\/style\.css[^"]*/, (_, a) => a + version('style.css')],
  [/(href=")\.\/moderne\.css[^"]*/, (_, a) => a + version('moderne.css')],
  [/(src=")\.\/app\.js[^"]*/, (_, a) => a + version('app.js')],
]) {
  if (!motif.test(html)) throw new Error(`jouer/index.html : ${motif} introuvable`);
  html = html.replace(motif, par);
}
writeFileSync(path.join(JEU, 'index.html'), html);

// Boutons de combat : l'attaque et la capacité de chaque héros tiennent en 55 caractères (jouer/arene.js, COURT_ATTAQUE et COURT_CAPACITE).
{
  const arene = readFileSync(path.join(JEU, 'arene.js'), 'utf8').replace(/\r/g, '');
  const bloc = (n) => { const i = arene.indexOf('export const ' + n); return arene.slice(i, arene.indexOf('\n};', i)); };
  const courts = (b) => Object.fromEntries([...b.matchAll(/^  ([a-z]+): (?:\([^)]*\) => )?(.*),$/gm)].map((m) => [m[1], m[2]]));
  const A = courts(bloc('COURT_ATTAQUE')), C = courts(bloc('COURT_CAPACITE')), MAX = 55;
  const longueur = (t) => (/^'(.*)'$/.test(t) ? t.slice(1, -1).replace(/\\'/g, "'").length : 0); // texte calculé en combat : vérifié à la main
  const trop = [];
  for (const p of PERSONNAGES) {
    const a = A[p.id] ? longueur(A[p.id]) : p.basique.length, c = C[p.id] ? longueur(C[p.id]) : p.active.texte.length;
    if (a > MAX) trop.push(`${p.id} (attaque, ${a})`);
    if (c > MAX) trop.push(`${p.id} (capacité, ${c})`);
  }
  if (trop.length) throw new Error(`Texte de bouton trop long en combat (plus de ${MAX} caractères) : ${trop.join(', ')}. Ajoute un résumé dans COURT_ATTAQUE ou COURT_CAPACITE (jouer/arene.js).`);
}
console.log(`Jeu web à jour : ${PERSONNAGES.length} personnages, ${ARMES.length} armes (${Object.keys(imagesArmes).length} images).\nPour le voir : http://localhost/portfolio_espace/portfolio/projets/virtualgacha/jouer/`);
