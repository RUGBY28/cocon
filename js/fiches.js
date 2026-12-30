// Les fenêtres de la page « Want to buy » : fiche d'une envie, catégorie, achat.
import { etat, modifier } from './stockage.js';
import { id } from './etat.js';
import * as E from './envies.js';
import { enveloppesDuMois } from './budget.js';
import { aujourdhui, moisDe } from './dates.js';
import { html, champ, groupe, puces, formulaire, confirmer, message, lireMontant, ecrireMontant, icone } from './ui.js';
import { depense } from './formulaires.js';
import { ajouterPhoto, urlPhoto } from './photos.js';

const trouver = (liste, i) => liste.find((x) => x.id === i);
export const etoiles = (note, i = '') => html`<div class="etoiles" role="group" aria-label="Note d’envie">${[1, 2, 3, 4, 5].map((n) => html`<button type="button" class="${n <= note ? 'pleine' : ''}" aria-label="${n} étoile${n > 1 ? 's' : ''}" aria-pressed="${n <= note ? 'true' : 'false'}" data-a="etoile" data-i="${i}:${n}">${icone('etoile', 24)}</button>`)}</div>`;
export const lireEtoile = (d) => { const [i, n] = d.split(':'); return [i, Number(n)]; };
export const choixCategorie = (valeur, sans) => html`<select name="categorie" aria-label="Catégorie">${[...etat.categories, ...(sans || !etat.categories.length ? [{ id: '', nom: 'Sans catégorie' }] : [])].map((c) => html`<option value="${c.id}" ${c.id === (valeur || '') ? html`selected` : ''}>${c.nom}</option>`)}</select>`;

export function envie(i) {
  const e = trouver(etat.envies, i); if (!e) return;
  let { note, photo } = e, occupe = false;
  const vignette = () => html`<button type="button" class="photo" data-a="photo">${urlPhoto(photo) ? html`<img src="${urlPhoto(photo)}" alt="Photo"><span>Changer</span>` : html`${icone('photo', 34)}<span>Photo</span>`}</button>${urlPhoto(photo) ? html`<button type="button" class="lien" data-a="enlever">Enlever</button>` : ''}`;
  const redire = () => { f.d.querySelector('[data-photo]').innerHTML = vignette(); };
  const f = formulaire(e.nom, html`<div class="fiche"><div class="cadre" data-photo>${vignette()}</div><div>${champ('Nom', 'nom', e.nom, 'maxlength="80"')}<div data-note>${etoiles(note)}</div></div></div><input type="file" accept="image/*" hidden aria-label="Choisir une photo">
    <div class="cote prix">${champ('Prix', 'prix', ecrireMontant(e.prix), 'inputmode="decimal" placeholder="€"')}${groupe('Catégorie', choixCategorie(e.categorie, true))}</div>
    <div class="avec">${champ('Lien', 'lien', e.lien, 'type="url" inputmode="url" autocapitalize="off" placeholder="https://"')}<a class="rond plein" data-ouvrir target="_blank" rel="noopener noreferrer" aria-label="Ouvrir le lien" hidden>${icone('sortir', 22)}</a></div>
    ${champ('Détails', 'details', e.details, 'maxlength="300" placeholder="Taille, couleur, modèle"')}`, {
    actions: {
      etoile: (d) => { const [, n] = lireEtoile(d); note = n === note ? 0 : n; f.d.querySelector('[data-note]').innerHTML = etoiles(note); },
      photo: () => { if (!occupe) f.d.querySelector('[type=file]').click(); },
      enlever: () => { photo = null; redire(); },
    },
    saisie: (v, form) => { const a = form.querySelector('[data-ouvrir]'), l = E.lireLien(v.lien); a.hidden = !l; if (l) a.href = l; else a.removeAttribute('href'); },
    valider: (v) => {
      if (occupe) return 'La photo arrive…';
      const nom = v.nom.trim(), prix = v.prix.trim() ? lireMontant(v.prix) : null, lien = E.lireLien(v.lien);
      if (!nom) return 'Note un nom'; if (Number.isNaN(prix)) return 'Vérifie le prix'; if (lien === null) return 'Vérifie le lien';
      modifier((s) => Object.assign(trouver(s.envies, i), { nom, prix, lien, note, photo, categorie: v.categorie || null, details: v.details.trim() }));
    },
    supprimer: async () => {
      if (!(await confirmer('Supprimer cette envie ?', '', 'Supprimer', 'Garder'))) return false;
      const place = etat.envies.findIndex((x) => x.id === i), copie = etat.envies[place];
      modifier((s) => s.envies.splice(place, 1));
      message('Envie supprimée', 'Annuler', () => modifier((s) => s.envies.splice(place, 0, copie)));
    },
  });
  f.d.querySelector('[type=file]').addEventListener('change', async (ev) => {
    const fichier = ev.target.files[0]; ev.target.value = ''; if (!fichier) return;
    occupe = true; f.d.querySelector('.erreur').hidden = true;
    try { photo = await ajouterPhoto(fichier); redire(); } catch (err) { console.warn('Photo refusée', err); const p = f.d.querySelector('.erreur'); p.textContent = err?.name === 'QuotaExceededError' ? 'Plus assez de place sur l’iPad' : 'Cette photo ne s’ouvre pas'; p.hidden = false; p.scrollIntoView({ block: 'nearest' }); } finally { occupe = false; }
  });
}

export function categorie(i) {
  const c = i && trouver(etat.categories, i), couleur = c ? c.couleur : E.couleurSuivante(etat);
  const env = enveloppesDuMois(etat, moisDe(aujourdhui()), 'variable').map((l) => l.e);
  formulaire(c ? 'Catégorie' : 'Nouvelle catégorie', html`${champ('Nom', 'nom', c?.nom, 'maxlength="24"')}
    ${groupe('Couleur', html`<div class="couleurs" role="radiogroup" aria-label="Couleur">${Object.entries(E.COULEURS).map(([v, nom]) => html`<label><input type="radio" name="couleur" value="${v}" aria-label="${nom}" ${v === couleur ? html`checked` : ''}><i style="background:${v}"></i></label>`)}</div>`)}
    ${groupe('Enveloppe à regarder', html`<select name="enveloppe" class="large" aria-label="Enveloppe à regarder"><option value="">Aucune</option>${env.map((e) => html`<option value="${e.id}" ${e.id === c?.enveloppe ? html`selected` : ''}>${e.nom}</option>`)}</select>`)}`, {
    valider: (v) => {
      const nom = v.nom.trim(); if (!nom) return 'Note un nom';
      const x = { nom, couleur: v.couleur || couleur, enveloppe: v.enveloppe || null };
      modifier((s) => { if (c) Object.assign(trouver(s.categories, i), x); else s.categories.push({ id: id(), note: '', ...x }); });
    },
    supprimer: c && (async () => {
      if (!(await confirmer(`Supprimer ${c.nom} ?`, 'Tes envies restent dans « Sans catégorie ».', 'Supprimer', 'Garder'))) return false;
      let remettre; modifier((s) => { remettre = E.supprimerCategorie(s, i); });
      message('Catégorie supprimée', 'Annuler', () => modifier((s) => remettre(s)));
    }),
  });
}

// Cocher propose la dépense, décocher propose de la retirer. Rien n'est jamais fait d'office.
export function acheter(i) {
  const e = trouver(etat.envies, i), notee = () => etat.depenses.find((d) => d.id === trouver(etat.envies, i)?.depense);
  modifier((s) => { const x = trouver(s.envies, i); x.achete = x.achete ? null : aujourdhui(); });
  if (!trouver(etat.envies, i).achete) {
    if (notee()) message('Remis dans ta liste', 'Retirer la dépense', () => modifier((s) => { const x = trouver(s.envies, i); s.depenses = s.depenses.filter((d) => d.id !== x.depense); x.depense = null; }), 9000);
    return;
  }
  if (!(e.prix > 0) || notee()) return message('Acheté');
  message('Acheté', 'Ajouter la dépense', () => depense(null, {
    montant: e.prix, libelle: e.nom, enveloppe: trouver(etat.categories, e.categorie)?.enveloppe,
    fait: (s, d) => { const x = trouver(s.envies, i); if (x) x.depense = d; },
  }), 9000);
}
