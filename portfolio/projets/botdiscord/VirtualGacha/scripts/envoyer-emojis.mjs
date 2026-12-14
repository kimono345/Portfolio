// Envoie les icônes PNG (icones/) comme emojis de l'application et écrit la table nom → id (src/jeu/emojis.json).
// Lancer : node --env-file=.env scripts/envoyer-emojis.mjs icones src/jeu/emojis.json
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
const [dossier, sortie] = process.argv.slice(2);
const { DISCORD_TOKEN: token, CLIENT_ID: app } = process.env;
if (!token || !app) { console.log('token ou CLIENT_ID manquant dans .env'); process.exit(1); }
const api = async (methode, chemin, corps) => {
  for (;;) {
    const r = await fetch(`https://discord.com/api/v10${chemin}`, { method: methode, headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' }, body: corps && JSON.stringify(corps) });
    if (r.status === 429) { const j = await r.json(); await new Promise((s) => setTimeout(s, (j.retry_after ?? 1) * 1000 + 100)); continue; }
    if (!r.ok) throw new Error(`${methode} ${chemin} → ${r.status} ${await r.text()}`);
    return r.status === 204 ? null : r.json();
  }
};
const existants = new Map((await api('GET', `/applications/${app}/emojis`)).items.map((e) => [e.name, e.id]));
const table = {};
let envoyes = 0;
for (const f of readdirSync(dossier).filter((x) => x.endsWith('.png') && !x.startsWith('_')).sort()) {
  const nom = f.slice(0, -4);
  if (existants.has(nom)) { table[nom] = existants.get(nom); continue; }
  const image = `data:image/png;base64,${readFileSync(`${dossier}/${f}`).toString('base64')}`;
  const e = await api('POST', `/applications/${app}/emojis`, { name: nom, image });
  table[nom] = e.id; envoyes++;
}
writeFileSync(sortie, JSON.stringify(table, null, 2) + '\n');
console.log(`${envoyes} envoyés, ${Object.keys(table).length} au total`);
