// Petits outils d'affichage : texte protégé, icônes, fenêtres, messages.
import { ajouterMois, nomMois } from './dates.js';

class Brut { constructor(t) { this.t = t; } toString() { return this.t; } }
const proteger = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const enTexte = (v) => (v === null || v === undefined || v === false || v === true ? '' : Array.isArray(v) ? v.map(enTexte).join('') : v instanceof Brut ? v.t : proteger(v));
export const html = (m, ...v) => new Brut(m.reduce((t, s, i) => t + enTexte(v[i - 1]) + s));
const brut = (t) => new Brut(t);

const fmt0 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }), fmt2 = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const nombre = (n) => (Number.isInteger(n) ? fmt0 : fmt2).format(n);
export const euros = (n) => `${nombre(n)}\u00a0€`;
export const euros2 = (n) => `${fmt2.format(n)}\u00a0€`;
export function lireMontant(t) {
  const n = Number(String(t ?? '').replace(/[\s\u00a0\u202f€]/g, '').replace(',', '.'));
  return String(t ?? '').trim() === '' || !Number.isFinite(n) || n < 0 ? NaN : Math.round(n * 100) / 100;
}
export const ecrireMontant = (n) => (n || n === 0 ? (Number.isInteger(n) ? String(n) : n.toFixed(2)).replace('.', ',') : '');

const T = {
  accueil: '<path d="M4 11.2 12 4.5l8 6.7V19a1.2 1.2 0 0 1-1.2 1.2H5.2A1.2 1.2 0 0 1 4 19z"/><path d="M9.6 20v-5.4h4.8V20"/>',
  fleur: '<circle cx="12" cy="12" r="2.3"/>' + [0, 72, 144, 216, 288].map((a) => `<path d="M12 9.700c-2.600-2-2.400-6 0-6.400 2.400.400 2.600 4.400 0 6.400z" transform="rotate(${a} 12 12)"/>`).join(''),
  todo: '<path d="M4.500 6.500 6 8l2.600-3M4.500 13.500 6 15l2.600-3M12 6.500h7.500M12 13.500h7.500M5 19.500h14.500"/>',
  agenda: '<rect x="4" y="5.500" width="16" height="14.500" rx="3"/><path d="M4 10h16M8.500 3.500v3.500M15.500 3.500v3.500"/>',
  budget: '<path d="M5.500 6.500h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-11a2.500 2.500 0 0 1-2.500-2.500V7a2.200 2.200 0 0 1 2.200-2.200H16"/><path d="M19.500 11h-3.700a2 2 0 0 0 0 4h3.700"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', moins: '<path d="M6 12h12"/>', gauche: '<path d="m14.500 5.500-6.500 6.500 6.500 6.500"/>', droite: '<path d="m9.500 5.500 6.500 6.500-6.500 6.500"/>',
  bas: '<path d="m6 9.500 6 6 6-6"/>', coche: '<path d="m5.500 12.500 4.300 4.300 8.700-9.300"/>', fermer: '<path d="m6.500 6.500 11 11M17.500 6.500l-11 11"/>',
  crayon: '<path d="M5 19h3.500L19 8.500 15.500 5 5 15.500z"/>', reglages: '<path d="M4.500 7.500h8M17.500 7.500h2M4.500 16.500h2M11.500 16.500h8"/><circle cx="15" cy="7.500" r="2.500"/><circle cx="9" cy="16.500" r="2.500"/>',
  partager: '<path d="M12 14.500V3.500M8.500 6.500 12 3.500l3.500 3M7.500 10H6.500a1.500 1.500 0 0 0-1.500 1.500V19a1.500 1.500 0 0 0 1.500 1.500h11A1.500 1.500 0 0 0 19 19v-7.500a1.500 1.500 0 0 0-1.500-1.500h-1"/>',
  cle: '<circle cx="8" cy="15.500" r="3.800"/><path d="m10.800 12.700 8-8M16 7.500l2.500 2.500"/>',
  visage: '<path d="M4 8.500V6.500A2.500 2.500 0 0 1 6.500 4h2M15.500 4h2A2.500 2.500 0 0 1 20 6.500v2M20 15.500v2a2.500 2.500 0 0 1-2.500 2.500h-2M8.500 20h-2A2.500 2.500 0 0 1 4 17.500v-2"/><path d="M9 9.500v1M15 9.500v1M12 9.500v3.200h-.8M9 15.300c1.700 1.400 4.300 1.400 6 0"/>',
  sac: '<path d="M5.500 8.500h13l1 10a1.800 1.800 0 0 1-1.800 2H6.300a1.800 1.800 0 0 1-1.800-2z"/><path d="M8.800 11V7.200a3.200 3.200 0 0 1 6.400 0V11"/>',
  menage: '<path d="M8 11h6l1.500 3.500V19a1.500 1.500 0 0 1-1.500 1.500H8A1.500 1.500 0 0 1 6.500 19v-4.500z"/><path d="M9 11V8h4v3M7 3.500h6.500L15 8H9L7 3.500zM18 3.800l2-.800M18.300 6h2.200M18 8.200l2 .800"/>',
  repas: '<path d="M5.500 3.500v5a2.500 2.500 0 0 0 5 0v-5M8 3.500v17M16.800 20.500v-17c-2.300 1.300-3.300 4.200-3.300 7.700 0 1.800 1 2.800 3.300 2.800"/>',
  coeur: '<path d="M12 19.800C7 16.300 3.800 13.200 3.800 9.400a4.300 4.300 0 0 1 8.200-1.800 4.300 4.300 0 0 1 8.200 1.800c0 3.800-3.200 6.900-8.200 10.400z"/>',
  etoile: '<path d="m12 3.600 2.600 5.300 5.800.850-4.200 4.100 1 5.800-5.200-2.750-5.200 2.750 1-5.800-4.200-4.100 5.800-.850z"/>',
  photo: '<path d="M4 9.500a2 2 0 0 1 2-2h2l1.300-2h5.400l1.300 2h2a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.200"/>',
  sortir: '<path d="M14 5h5v5M19 5l-8 8M10.500 6.500H7A2 2 0 0 0 5 8.500V17a2 2 0 0 0 2 2h8.500a2 2 0 0 0 2-2v-3.500"/>',
  effacer: '<path d="M9 5.500h9A2.500 2.500 0 0 1 20.500 8v8a2.500 2.500 0 0 1-2.500 2.500H9L3.500 12z"/><path d="m11 9.500 5 5M16 9.500l-5 5"/>',
  carre: '<rect x="4.500" y="4.500" width="15" height="15" rx="3.500"/><path d="M12 8.500v7M8.500 12h7"/>',
};
export const icone = (n, taille = 24) => brut(`<svg class="ic" aria-hidden="true" width="${taille}" height="${taille}" viewBox="0 0 24 24">${T[n]}</svg>`);

// La fleur : un pétale par fois prévue dans la semaine.
const LARGEUR = { 3: 12, 4: 10.5, 5: 9.3, 6: 8.2, 7: 7 };
export function fleur(faits, fois, cocheDuJour, taille = 64) {
  const n = fois >= 3 ? fois : fois === 2 ? 4 : 5, pleins = Math.min(n, Math.round(faits / fois * n));
  let t = '';
  for (let i = 0; i < n; i++) t += `<ellipse cx="32" cy="17" rx="${LARGEUR[n]}" ry="13" transform="rotate(${i * 360 / n} 32 32)" class="${i < pleins ? 'plein' : 'vide'}"/>`;
  return brut(`<svg class="fleur" aria-hidden="true" width="${taille}" height="${taille}" viewBox="0 0 64 64">${t}<circle cx="32" cy="32" r="9"/>${cocheDuJour ? '<path d="m27.800 32.300 2.900 2.900 5.600-6"/>' : ''}</svg>`);
}

// ---- Morceaux de formulaire
let numero = 0;
export const champ = (libelle, nom, valeur = '', attributs = '') => { const i = `c${++numero}`; return html`<div class="champ"><label for="${i}">${libelle}</label><input id="${i}" name="${nom}" value="${valeur ?? ''}" autocomplete="off" ${brut(attributs)}></div>`; };
export const champMontant = (libelle, nom, valeur) => champ(libelle, nom, ecrireMontant(valeur), 'inputmode="decimal" placeholder="0" class="nombre"');
export const grandMontant = (nom, valeur, libelle = 'Montant') => html`<label class="grand-montant"><input name="${nom}" value="${ecrireMontant(valeur)}" inputmode="decimal" placeholder="0" aria-label="${libelle}" autocomplete="off"><span>€</span></label>`;
export const puces = (nom, options, valeur, classe = '', libelle = '') => html`<div class="puces ${classe}" role="radiogroup" aria-label="${libelle || nom}">${options.map(([v, t, s]) => html`<label class="puce"><input type="radio" name="${nom}" value="${v}" ${brut(String(v) === String(valeur) ? 'checked' : '')}><span>${t}${s ? html`<small>${s}</small>` : ''}</span></label>`)}</div>`;
export const groupe = (titre, contenu) => html`<div class="champ"><span class="libelle">${titre}</span>${contenu}</div>`;
export const choixMois = (nom, valeur, debut, combien = 24, classe = '') => {
  const mois = Array.from({ length: combien }, (_, i) => ajouterMois(debut, i));
  if (valeur && !mois.includes(valeur)) mois.unshift(valeur);
  return html`<select name="${nom}" class="${classe}" aria-label="Mois">${mois.map((m) => html`<option value="${m}" ${brut(m === valeur ? 'selected' : '')}>${nomMois(m)}</option>`)}</select>`;
};
export const barre = (part, alerte) => html`<div class="barre ${alerte ? 'alerte' : ''}"><i style="width:${Math.max(0, Math.min(100, Math.round(part * 100)))}%"></i></div>`;
export const rond = (ic, libelle, action, plein) => html`<button type="button" class="rond ${plein ? 'plein' : ''}" aria-label="${libelle}" data-a="${action}">${icone(ic)}</button>`;
export const titre = (t, droite) => html`<div class="titre"><h2>${t}</h2>${droite}</div>`;
export const lienPlus = (t, action) => html`<button type="button" class="lien" data-a="${action}">+ ${t}</button>`;

// ---- Clics : chaque bouton porte data-a="nom" et data-i="identifiant"
export function brancher(racine, actions) {
  racine.addEventListener('click', (ev) => { const b = ev.target.closest('[data-a]'); if (b && racine.contains(b)) actions()[b.dataset.a]?.(b.dataset.i, b, ev); });
}

// ---- Fenêtres
const ouvertes = new Set();
export const rafraichirFenetres = () => ouvertes.forEach((f) => f.dessiner?.());
function creer(titreFenetre, classe) {
  const d = document.createElement('dialog');
  d.className = `fenetre ${classe || ''}`;
  d.setAttribute('aria-label', titreFenetre);
  document.body.append(d);
  const f = { d, fermer: () => { if (d.open) d.close(); } };
  d.addEventListener('close', () => { ouvertes.delete(f); d.remove(); });
  d.addEventListener('mousedown', (e) => { if (e.target === d && !d.classList.contains('tenir')) f.fermer(); });
  ouvertes.add(f);
  return f;
}
const entete = (t) => html`<header><h2>${t}</h2><button type="button" class="rond" aria-label="Fermer" data-a="fermer">${icone('fermer', 22)}</button></header>`;

// Liste vivante : se redessine quand les données changent.
export function feuille(t, rendu, actions = {}, classe = '') {
  const f = creer(typeof t === 'function' ? t() : t, classe);
  f.dessiner = () => { const c = rendu(); if (!c) return f.fermer(); const y = f.d.scrollTop; f.d.innerHTML = html`<div class="dedans" tabindex="-1" autofocus>${entete(typeof t === 'function' ? t() : t)}${c}</div>`; f.d.scrollTop = y; };
  brancher(f.d, () => ({ fermer: f.fermer, ...actions }));
  f.dessiner(); f.d.showModal();
  return f;
}
// Formulaire : valider(valeurs, formulaire) renvoie un texte d'erreur, false pour rester ouvert, ou rien.
export function formulaire(t, champs, { bouton = 'Enregistrer', valider, supprimer, saisie, actions = {}, bas = '' }) {
  const f = creer(t);
  f.d.innerHTML = html`<form class="dedans" tabindex="-1" autofocus novalidate>${entete(t)}${champs}<p class="erreur" role="alert" hidden></p><footer>${bas}<button class="principal">${bouton}</button>${supprimer ? html`<button type="button" class="lien danger" data-a="supprimer">Supprimer</button>` : ''}</footer></form>`;
  const form = f.d.querySelector('form'), erreur = f.d.querySelector('.erreur');
  const valeurs = () => Object.fromEntries(new FormData(form));
  brancher(f.d, () => ({ fermer: f.fermer, supprimer: async () => { if ((await supprimer()) !== false) f.fermer(); }, ...actions }));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = await valider(valeurs(), form);
    if (typeof r === 'string') { erreur.textContent = r; erreur.hidden = false; } else if (r !== false) f.fermer();
  });
  const grand = form.querySelector('.grand-montant input');
  const go = () => { erreur.hidden = true; if (grand) grand.style.width = `${Math.max(2, grand.value.length + 0.6)}ch`; saisie?.(valeurs(), form); };
  form.addEventListener('input', go); go();
  f.d.showModal();
  return f;
}
export function confirmer(t, texte, bouton, non = 'Annuler') {
  return new Promise((ok) => {
    const f = creer(t, 'petite'); let reponse = false;
    f.d.innerHTML = html`<div class="dedans"><h2>${t}</h2>${texte ? html`<p>${texte}</p>` : ''}<footer><button type="button" class="principal" data-a="oui">${bouton}</button><button type="button" class="lien" data-a="fermer">${non}</button></footer></div>`;
    brancher(f.d, () => ({ fermer: f.fermer, oui: () => { reponse = true; f.fermer(); } }));
    f.d.addEventListener('close', () => ok(reponse));
    f.d.showModal();
  });
}
let minuteur;
export function message(texte, bouton, action, duree = bouton ? 7000 : 3500) { // durée 0 : reste affiché
  document.querySelector('.message')?.remove();
  const m = document.createElement('div');
  m.className = 'message'; m.setAttribute('role', 'status');
  if (m.showPopover) m.popover = 'manual'; // passe au-dessus des fenêtres
  m.innerHTML = html`<span>${texte}</span>${bouton ? html`<button type="button">${bouton}</button>` : ''}`;
  document.body.append(m); m.showPopover?.();
  m.querySelector('button')?.addEventListener('click', () => { m.remove(); action(); });
  clearTimeout(minuteur); if (duree) minuteur = setTimeout(() => m.remove(), duree);
}
export const champDate = (libelle, nom, valeur) => champ(libelle, nom, valeur || '', 'type="date"');
