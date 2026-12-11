// Déblocage progressif : un nouveau joueur ne voit que la mine, le sac et la boutique.
// Une fois débloqué, un écran le reste (même après un prestige).
import * as db from '../db.js';
import { niveau } from './donnees.js';
import { NIVEAU_VOIE } from './equipement.js';

const aDecouvert = (j, minerai) => db.inventaire(j.id).some((l) => l.minerai === minerai && l.total > 0);

export const DEBLOCAGES = {
  etabli: { nom: '🔨 Établi', condition: 'Découvre du ⚫ Charbon', ok: (j) => aDecouvert(j, 'charbon') },
  talismans: { nom: '📿 Talismans', condition: 'Achète ta 2e pioche', ok: (j) => j.pioche >= 1 || db.talismans(j.id).length > 0 },
  talents: { nom: '🌳 Talents', condition: `Atteins le niveau ${NIVEAU_VOIE}`, ok: (j) => niveau(j.xp) >= NIVEAU_VOIE || !!j.voie },
};

const memorises = (j) => (j?.debloques ? JSON.parse(j.debloques) : null);

/** L'écran est-il accessible ? (les écrans sans condition le sont toujours) */
export function debloque(j, ecran) {
  if (!DEBLOCAGES[ecran]) return true;
  if (!j) return false;
  return (memorises(j) ?? []).includes(ecran) || DEBLOCAGES[ecran].ok(j);
}

/**
 * Écrans débloqués depuis la dernière fois (à annoncer), et mémorisation.
 * Première fois pour un joueur existant : on mémorise sans rien annoncer.
 */
export function nouveautes(j) {
  const avant = memorises(j);
  const maintenant = Object.keys(DEBLOCAGES).filter((e) => debloque(j, e));
  const nouveaux = avant ? maintenant.filter((e) => !avant.includes(e)) : [];
  if (!avant || nouveaux.length) {
    db.sauverDebloques(j.id, maintenant);
    j.debloques = JSON.stringify(maintenant);
  }
  return nouveaux.map((e) => DEBLOCAGES[e]);
}

/** Message pour une commande slash encore verrouillée, ou null si l'écran est accessible. */
export function verrou(j, ecran) {
  return debloque(j, ecran) ? null : `🔒 **${DEBLOCAGES[ecran].nom}** n'est pas encore débloqué · ${DEBLOCAGES[ecran].condition}.`;
}
