// La liste d'envies : catégories, tri, totaux et repère du budget. Aucun affichage ici, pour pouvoir tester.
import { arrondi, enveloppesDuMois } from './budget.js';

export const COULEURS = { '#F3D3D2': 'Rose', '#F6DCC8': 'Pêche', '#EADBC3': 'Sable', '#F4E6BE': 'Beurre', '#D9E2CC': 'Sauge', '#CFE3DA': 'Menthe', '#D3E0EA': 'Bleu', '#DEDAEC': 'Lavande', '#E8D5E4': 'Mauve', '#E4DAD6': 'Gris rosé' };
const TEINTES = Object.keys(COULEURS);
export const couleurSure = (c) => (COULEURS[c] ? c : '#EFE3D6');
export const couleurSuivante = (s) => TEINTES.find((c) => !s.categories.some((x) => x.couleur === c)) || TEINTES[s.categories.length % TEINTES.length];

const DEPART = [['Skincare', 'sante'], ['Habits', 'vetements'], ['Chaussures', 'vetements'], ['Maquillage', 'sante'], ['Déco', 'vetements'], ['Parfum', 'sante'], ['Bijoux', 'vetements'], ['Cheveux', 'sante'], ['Tech', 'vetements'], ['Divers', 'vetements']];
// Chaque catégorie regarde une enveloppe qui existe déjà. Rien n'est créé ni renommé dans son budget.
export function categoriesDepart(enveloppes, id) {
  const la = enveloppes.filter((e) => e.groupe === 'variable' && !e.fin), shopping = la.find((e) => /shopping/i.test(e.nom));
  const pour = (role) => ((role === 'vetements' && shopping) || la.find((e) => e.role === role))?.id || null;
  return DEPART.map(([nom, role], i) => ({ id: id(), nom, couleur: TEINTES[i], enveloppe: pour(role), note: '' }));
}

export const total = (liste) => arrondi(liste.reduce((t, e) => t + (e.prix || 0), 0));
export const aAcheter = (s) => s.envies.filter((e) => !e.achete);
export const achetees = (s) => s.envies.filter((e) => e.achete).sort((a, b) => b.achete.localeCompare(a.achete));
export const parNote = (liste) => [...liste].sort((a, b) => b.note - a.note); // à note égale, l'ordre d'ajout

// Les cartes de la page. « Sans catégorie » n'apparaît que si elle contient quelque chose.
export function cartes(s) {
  const la = aAcheter(s), connue = new Set(s.categories.map((c) => c.id));
  const l = s.categories.map((c) => ({ c, envies: parNote(la.filter((e) => e.categorie === c.id)) }));
  const seules = parNote(la.filter((e) => !connue.has(e.categorie)));
  if (seules.length || s.noteSans) l.push({ c: { id: '', nom: 'Sans catégorie', couleur: null, enveloppe: null, note: s.noteSans }, envies: seules });
  return l;
}

// 'oui' : le prix tient dans ce qu'il reste ce mois-ci. 'tard' : non. null : pas de prix ou pas d'enveloppe.
export function repere(s, envie, mois) {
  const c = s.categories.find((x) => x.id === envie.categorie);
  if (typeof envie.prix !== 'number' || !c?.enveloppe) return null;
  const l = enveloppesDuMois(s, mois, 'variable').find((x) => x.e.id === c.enveloppe);
  return l ? (envie.prix <= l.reste ? 'oui' : 'tard') : null;
}

// Supprime la catégorie, garde ses envies et sa note. Renvoie de quoi revenir en arrière.
export function supprimerCategorie(s, i) {
  const place = s.categories.findIndex((c) => c.id === i), [c] = s.categories.splice(place, 1), avant = s.noteSans;
  const dedans = s.envies.filter((e) => e.categorie === i).map((e) => e.id);
  s.envies.forEach((e) => { if (e.categorie === i) e.categorie = null; });
  if (c.note.trim()) s.noteSans = [avant, c.note].filter(Boolean).join('\n');
  const apres = s.noteSans;
  return (t) => {
    t.categories.splice(place, 0, c);
    t.envies.forEach((e) => { if (dedans.includes(e.id) && !e.categorie) e.categorie = i; });
    if (t.noteSans === apres) t.noteSans = avant;
  };
}

// Un lien collé depuis une boutique, parfois avec du texte autour. null : ce n'est pas un lien.
export function lireLien(texte) {
  const t = String(texte ?? '').trim(); if (!t) return '';
  const u = t.match(/https?:\/\/\S+/i)?.[0] || (/^[^\s/:]+\.[^\s:]{2,}$/.test(t) ? `https://${t}` : null);
  try { const x = new URL(u); return /^https?:$/.test(x.protocol) && x.hostname.includes('.') ? x.href : null; } catch { return null; }
}
