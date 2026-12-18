// Met à jour le site public (tableau, tier list, fiches, équipes) dans projets/virtualgacha/. Ne recalcule que ce qui a changé.
//   npm run page            nouveaux personnages et personnages modifiés
//   npm run page tout       tout recalculer (environ 10 min)
// À écrire à la main pour un nouveau personnage : page/textes.json (« apporte » et « conseil »).
// page/ : modèle, textes et données. Le site est mis en ligne avec le portfolio (GitHub Pages) au prochain git push.
import { readFileSync, writeFileSync, existsSync, statSync, mkdirSync, copyFileSync, rmSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { PERSONNAGES } from '../src/jeu/personnages.js';
import { simuler, avancement } from './simulation.mjs';

const racine = path.join(import.meta.dirname, '..'), PAGE = path.join(racine, 'page'), SITE = path.join(racine, '../../virtualgacha'), IMG = path.join(SITE, 'img'), CARTES = path.join(SITE, 'cartes'), t0 = Date.now();
const lire = (f) => (existsSync(path.join(PAGE, f)) ? JSON.parse(readFileSync(path.join(PAGE, f), 'utf8')) : {});
const tout = process.argv.includes('tout'), textes = lire('textes.json'), avant = tout ? {} : lire('donnees.json');

// 1. Ce qui manque : on le dit avant de lancer les calculs
const manque = [];
for (const p of PERSONNAGES) {
  if (!textes[p.id]?.apporte || !textes[p.id]?.conseil) manque.push(`${p.id} : ajoute dans page/textes.json   "${p.id}": { "apporte": "Soin, Bouclier", "conseil": "Comment bien le jouer." }`);
  if (!existsSync(path.join(racine, 'illustrations', `${p.id}.png`)) || !existsSync(path.join(racine, 'images/cartes', `${p.id}.png`))) manque.push(`${p.id} : mets son image dans illustrations/${p.id}.png puis lance   npm run illustrations ${p.id}`);
}
if (manque.length) { console.log('Il manque :\n- ' + manque.join('\n- ')); process.exit(1); }

// 2. Qui a changé ?
const ids = PERSONNAGES.map((p) => p.id), emp = await simuler(ids.map((id) => ['empreinte', { id }]));
const D = {}, neufs = [], modifies = [];
ids.forEach((id, i) => { D[id] = { ...avant[id], empreinte: emp[i] }; if (!avant[id]) neufs.push(id); else if (avant[id].empreinte !== emp[i]) modifies.push(id); });
const retires = Object.keys(avant).filter((id) => !ids.includes(id));
const changes = [...neufs, ...modifies], nom = (l) => (l.length > 8 ? `${l.length} personnages` : l.join(', '));
console.log(changes.length + retires.length ? [neufs.length && `Nouveaux : ${nom(neufs)}`, modifies.length && `Modifiés : ${nom(modifies)}`, retires.length && `Retirés : ${nom(retires)}`].filter(Boolean).join('\n') : 'Aucun changement en combat : pas de calcul à refaire.');

if (changes.length || retires.length) {
  // 3. Tier list : tout le monde, car les équipes adverses ont changé
  (await simuler(ids.map((id) => ['rang', { id, n: 2000 }]), avancement('Tier list'))).forEach((w, i) => { D[ids[i]].rang = w; });
  // 4. Équipes : recherche complète si lui ou un de ses coéquipiers a changé, sinon seulement les équipes avec un nouveau
  const taches = [], ou = [];
  for (const id of ids) for (const sans of [false, true]) {
    const cle = sans ? 'sans' : 'ssr', vieux = D[id][cle], groupe = changes.filter((c) => (PERSONNAGES.find((p) => p.id === c).rarete === 'SSR') === !sans);
    const complet = changes.includes(id) || !vieux || vieux.some((e) => e.t.some((q) => q !== id && (modifies.includes(q) || retires.includes(q))));
    if (!complet && !groupe.length) continue;
    taches.push(['equipes', { id, sans, ...(complet ? {} : { avant: vieux, nouveaux: groupe }) }]); ou.push([id, cle]);
  }
  (await simuler(taches, avancement('Équipes'))).forEach((r, i) => { const [id, cle] = ou[i]; D[id][cle] = r; });
}

// Rang des SSR dans la tier list (0 = T0, 1 = T1, 2 = T2), comparé aux SSR de son rôle :
// T0 = le meilleur et ceux à 2 points ou moins de lui ; T1 = au moins la moyenne du rôle moins 2 ; T2 en dessous.
// Marge : un personnage ne change de rang que s'il passe la limite d'au moins 1 point (le guide mesure à ±1 point près).
const MARGE = 1, SSR = PERSONNAGES.filter((p) => p.rarete === 'SSR');
for (const role of new Set(SSR.map((p) => p.role))) {
  const l = SSR.filter((p) => p.role === role).map((p) => D[p.id].rang), haut = Math.max(...l) - 2, moyen = l.reduce((a, b) => a + b, 0) / l.length - 2;
  const tier = (w, m) => (w >= haut + m ? 0 : w >= moyen + m ? 1 : 2);
  for (const p of SSR.filter((q) => q.role === role)) {
    const w = D[p.id].rang, avantT = D[p.id].tier;
    D[p.id].tier = avantT === undefined ? tier(w, 0) : Math.min(Math.max(avantT, tier(w, -MARGE)), tier(w, MARGE));
  }
}
writeFileSync(path.join(PAGE, 'donnees.json'), '{\n' + ids.map((id) => `${JSON.stringify(id)}: ${JSON.stringify(D[id])}`).join(',\n') + '\n}\n');

// 5. Grandes images des fiches (720 px, JPEG) : seulement les nouvelles ou modifiées
const ICONES = path.join(SITE, 'icones'); // éléments et rôles
for (const d of [IMG, CARTES, ICONES]) mkdirSync(d, { recursive: true });
for (const f of readdirSync(path.join(racine, 'icones'))) copyFileSync(path.join(racine, 'icones', f), path.join(ICONES, f));
for (const [d, ext] of [[IMG, '.jpg'], [CARTES, '.png']]) for (const f of readdirSync(d)) if (!ids.includes(path.basename(f, ext))) rmSync(path.join(d, f));
for (const id of ids) copyFileSync(path.join(racine, 'images/cartes', `${id}.png`), path.join(CARTES, `${id}.png`));
const aFaire = ids.map((id) => [path.join(racine, 'illustrations', `${id}.png`), path.join(IMG, `${id}.jpg`)]).filter(([a, b]) => !existsSync(b) || statSync(a).mtimeMs > statSync(b).mtimeMs);
if (aFaire.length) execFileSync('powershell', ['-NoProfile', '-Command', `$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Drawing
$c=[Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object MimeType -eq 'image/jpeg'; $p=New-Object Drawing.Imaging.EncoderParameters 1; $p.Param[0]=New-Object Drawing.Imaging.EncoderParameter ([Drawing.Imaging.Encoder]::Quality),([long]86)
foreach($x in ($env:IMAGES | ConvertFrom-Json)){ $i=[Drawing.Image]::FromFile($x[0]); $b=New-Object Drawing.Bitmap 720,720; $g=[Drawing.Graphics]::FromImage($b); $g.InterpolationMode='HighQualityBicubic'; $g.DrawImage($i,0,0,720,720); $b.Save($x[1],$c,$p); $g.Dispose(); $b.Dispose(); $i.Dispose() }`], { env: { ...process.env, IMAGES: JSON.stringify(aFaire) }, stdio: ['ignore', 'ignore', 'inherit'] });

// 6. La page
const PLUS = { // précisions du moteur (battle.js) absentes des textes du jeu : [capacité, passif]
  pyros: [null, 'Retire aussi ses malus en revenant'],
  aurel: [null, 'Déjà compté dans ses 170 % de dégâts critiques'],
};
// w : victoires à sa place dans une équipe type (la tier list compare chaque SSR aux autres de son rôle, voir modele.html)
const L = PERSONNAGES.map((p) => ({ g: textes[p.id].apporte, w: D[p.id].rang, j: textes[p.id].conseil, t: D[p.id].tier, q: [...D[p.id].ssr].sort((a, b) => b.w - a.w).concat(D[p.id].sans).map((e) => [e.t, Math.round(e.w)]), id: p.id, n: p.nom, r: p.rarete, e: p.element, o: p.role, k: p.touches, s: p.stats, b: p.basique, a: [p.active.nom, p.active.texte, PLUS[p.id]?.[0], p.active.texte5], p: [p.passive.nom, p.passive.texte, PLUS[p.id]?.[1], p.passive.texte3] }));
for (const d of L) if (!d.a[3] || !d.p[3] || !Number.isFinite(d.w) || d.q.length !== 3) throw new Error(`Données incomplètes : ${d.id}`);
// Numéro de version des images : une image modifiée n'est pas reprise du cache du navigateur
for (const d of L) d.v = createHash('sha1').update(readFileSync(path.join(CARTES, `${d.id}.png`))).update(readFileSync(path.join(IMG, `${d.id}.jpg`))).digest('hex').slice(0, 6);
const n = (r) => L.filter((d) => d.r === r).length;
writeFileSync(path.join(SITE, 'index.html'), readFileSync(path.join(PAGE, 'modele.html'), 'utf8').replace('/*D*/', () => `const D=${JSON.stringify(L)};`).replaceAll('{T}', L.length).replaceAll('{SSR}', n('SSR')).replaceAll('{SR}', n('SR')).replaceAll('{R}', n('R')));
console.log(`Site prêt : ${L.length} personnages, ${aFaire.length} image(s) refaite(s), ${Math.round((Date.now() - t0) / 1000)} s.\nPour le voir : http://localhost/portfolio_espace/portfolio/projets/virtualgacha/\nPour le mettre en ligne : git add, commit et push du dossier portfolio/projets/virtualgacha`);
await import('./web.mjs'); // le jeu web suit les mêmes personnages
