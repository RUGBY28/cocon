// Photos des envies : réduites, gardées sur l'appareil à part du reste, et ajoutées à la sauvegarde.
import { etat, lire, ecrire, lirePhotos, effacer } from './stockage.js';
import { id } from './etat.js';

const COTE = 720, DEBUT = 'data:image/jpeg;base64,', photos = new Map(); // id -> { donnee, url }
function garder(i, donnee) {
  const octets = Uint8Array.from(atob(donnee.slice(DEBUT.length)), (c) => c.charCodeAt(0));
  photos.set(i, { donnee, url: URL.createObjectURL(new Blob([octets], { type: 'image/jpeg' })) });
}
export const urlPhoto = (i) => (i && photos.get(i)?.url) || null;

export async function chargerPhotos() {
  const avant = await lire('avant-restauration');
  const utiles = new Set([...etat.envies, ...(avant?.envies || [])].map((e) => e.photo));
  for (const [i, donnee] of await lirePhotos()) {
    if (etat.pret && !utiles.has(i)) await effacer(`photo:${i}`); // plus aucune envie ne s'en sert
    else try { garder(i, donnee); } catch (e) { console.warn('Photo illisible', e); }
  }
}

export async function ajouterPhoto(fichier) {
  const source = URL.createObjectURL(fichier);
  try {
    const img = new Image(); img.src = source; await img.decode();
    const e = Math.min(1, COTE / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.naturalWidth * e)); c.height = Math.max(1, Math.round(img.naturalHeight * e));
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    const donnee = c.toDataURL('image/jpeg', 0.78), i = id();
    if (!donnee.startsWith(DEBUT)) throw new Error('Image vide');
    await ecrire(`photo:${i}`, donnee); garder(i, donnee);
    return i;
  } finally { URL.revokeObjectURL(source); }
}

// ---- Sauvegarde
export const photosUtiles = () => Object.fromEntries(etat.envies.filter((e) => photos.has(e.photo)).map((e) => [e.photo, photos.get(e.photo).donnee]));
export const photosValides = (p) => Object.fromEntries(Object.entries(p && typeof p === 'object' ? p : {}).filter(([, d]) => typeof d === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(d)));
export async function remettrePhotos(p) {
  for (const [i, donnee] of Object.entries(p)) { await ecrire(`photo:${i}`, donnee); try { garder(i, donnee); } catch (e) { console.warn('Photo illisible', e); } }
}
