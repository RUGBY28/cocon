// Sauvegarde dans un fichier et restauration.
import { etat, modifier, remplacer } from './stockage.js';
import { VERSION } from './etat.js';
import { aujourdhui, ajouterJours, jourMois } from './dates.js';
import { telecharger } from './calendrier.js';
import { confirmer, message } from './ui.js';
import { photosUtiles, photosValides, remettrePhotos } from './photos.js';

const noter = () => { modifier((s) => { s.sauvegarde = { derniere: aujourdhui(), plusTard: null }; }); message('Sauvegardé'); };
export async function sauvegarder() {
  const fichier = new File([JSON.stringify({ appli: 'cocon', date: aujourdhui(), etat, photos: photosUtiles() })], `cocon-${aujourdhui()}.json`, { type: 'application/json' });
  if (navigator.canShare?.({ files: [fichier] }) && navigator.maxTouchPoints > 1) {
    try { await navigator.share({ files: [fichier] }); return noter(); } catch (e) { if (e.name === 'AbortError') return; }
  }
  telecharger(fichier); noter();
}
export function verifier(texte) {
  let d; try { d = JSON.parse(texte); } catch { return null; }
  const s = d?.appli === 'cocon' ? d.etat : null;
  const listes = ['revenus', 'enveloppes', 'depenses', 'habitudes', 'taches', 'rdv'];
  if (!s || !s.pret || !Number.isInteger(s.v) || !listes.every((l) => Array.isArray(s[l]))) return null;
  if (![s.envies, s.categories, s.menage, s.repas, s.recettes, s.favoris, s.cachees, s.courses].every((l) => l === undefined || Array.isArray(l))) return null; // absentes des anciennes sauvegardes
  if (s.rayons !== undefined && (!s.rayons || typeof s.rayons !== 'object')) return null;
  return { date: d.date, etat: s, photos: photosValides(d.photos) };
}
export function restaurer(vide) {
  const c = document.createElement('input');
  c.type = 'file'; c.accept = '.json,application/json'; c.hidden = true; document.body.append(c);
  c.addEventListener('change', async () => {
    const f = c.files[0]; c.remove(); if (!f) return;
    const d = verifier(await f.text());
    if (!d) return message('Ce fichier n’est pas une sauvegarde');
    if (d.etat.v > VERSION) return message('Mets d’abord l’appli à jour');
    if (!vide && !(await confirmer(`Restaurer la sauvegarde du ${jourMois(d.date)} ?`, 'Elle remplacera ce qui est noté ici.', 'Restaurer'))) return;
    try { await remettrePhotos(d.photos); } catch { return message('Plus assez de place sur l’iPad'); }
    await remplacer(d.etat); message('Restauré');
  });
  c.click();
}
export function rappel(jour) {
  const { derniere, plusTard } = etat.sauvegarde;
  if (plusTard && jour < ajouterJours(plusTard, 7)) return false;
  return !derniere || jour >= ajouterJours(derniere, 30);
}
export const plusTard = () => modifier((s) => { s.sauvegarde.plusTard = aujourdhui(); });
