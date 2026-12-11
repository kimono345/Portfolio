// Icônes en pixel art, envoyées comme emojis de l'application (voir emojis.json : nom → id).
// Si une icône manque, l'emoji normal sert de secours.
import { readFileSync } from 'node:fs';

const table = JSON.parse(readFileSync(new URL('./emojis.json', import.meta.url), 'utf8'));
export const ic = (nom, secours) => (table[nom] ? `<:${nom}:${table[nom]}>` : secours);
export const PIECE = ic('piece', '🪙');
