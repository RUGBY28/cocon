// Enregistrement sur l'appareil uniquement (IndexedDB). Rien n'est envoyé.
import { etatNeuf, migrer, VERSION } from './etat.js';

const ouvrirBase = () => new Promise((ok, non) => {
  const r = indexedDB.open('cocon', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('donnees');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => non(r.error);
});
let base;
export const lire = (cle) => new Promise((ok, non) => { const r = base.transaction('donnees').objectStore('donnees').get(cle); r.onsuccess = () => ok(r.result); r.onerror = () => non(r.error); });
export const ecrire = (cle, v) => new Promise((ok, non) => { const t = base.transaction('donnees', 'readwrite'); t.objectStore('donnees').put(v, cle); t.oncomplete = () => ok(); t.onerror = t.onabort = () => non(t.error); });
export const effacer = (cle) => new Promise((ok, non) => { const t = base.transaction('donnees', 'readwrite'); t.objectStore('donnees').delete(cle); t.oncomplete = () => ok(); t.onerror = t.onabort = () => non(t.error); });
export const lirePhotos = () => new Promise((ok, non) => {
  const l = [], t = base.transaction('donnees'), r = t.objectStore('donnees').openCursor(IDBKeyRange.bound('photo:', 'photo:\uffff'));
  r.onsuccess = () => { const c = r.result; if (c) { l.push([c.key.slice(6), c.value]); c.continue(); } };
  t.oncomplete = () => ok(l); t.onerror = t.onabort = () => non(t.error);
});

export let etat = etatNeuf();
let abonne = () => {}, enErreur = () => {};
export const surChangement = (f) => { abonne = f; };
export const surErreur = (f) => { enErreur = f; };

export async function charger() {
  base = await ouvrirBase();
  const garde = await lire('etat');
  if (!garde) return;
  if (garde.v < VERSION) await ecrire(`avant-version-${garde.v + 1}`, garde); // copie avant toute mise à jour
  etat = migrer(garde);
}

let file = Promise.resolve();
const enregistrer = () => { const copie = structuredClone(etat); file = file.then(() => ecrire('etat', copie)).catch((e) => enErreur(e)); return file; };

// Change les données, enregistre, réaffiche. Renvoie de quoi annuler.
export function modifier(f) {
  const avant = structuredClone(etat);
  f(etat);
  enregistrer(); abonne();
  return () => { etat = avant; enregistrer(); abonne(); };
}
// Pendant la frappe : enregistre sans réafficher, pour garder le curseur en place.
export function noterEnSilence(f) { f(etat); return enregistrer(); }
export async function remplacer(nouveau) {
  await ecrire('avant-restauration', structuredClone(etat));
  etat = migrer(nouveau);
  await enregistrer(); abonne();
}
