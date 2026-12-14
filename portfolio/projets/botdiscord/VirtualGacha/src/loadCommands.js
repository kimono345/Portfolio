import { readdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

// Charge automatiquement chaque fichier de src/commands/
export async function loadCommands() {
  const dir = path.join(import.meta.dirname, 'commands');
  const files = (await readdir(dir)).filter((f) => f.endsWith('.js'));
  const commands = new Map();
  for (const file of files) {
    const mod = await import(pathToFileURL(path.join(dir, file)).href);
    if (mod.data && mod.execute) commands.set(mod.data.name, mod);
    else console.warn(`[!] ${file} n'exporte pas "data" et "execute"`);
  }
  return commands;
}
