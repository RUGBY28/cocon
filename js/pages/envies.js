import { etat, modifier, noterEnSilence } from '../stockage.js';
import { id } from '../etat.js';
import * as E from '../envies.js';
import { aujourdhui, moisDe } from '../dates.js';
import { html, icone, euros, lireMontant, message } from '../ui.js';
import { envie, categorie, acheter, etoiles, lireEtoile, choixCategorie } from '../fiches.js';
import { urlPhoto } from '../photos.js';

let ouvert = false, nom = '', prix = ''; // ce qu'elle est en train d'écrire reste là si la page se redessine
const trouver = (i) => etat.envies.find((e) => e.id === i);
const redessiner = (b) => b.dispatchEvent(new CustomEvent('redessiner', { bubbles: true }));
const ajuster = (t) => { t.style.height = 'auto'; t.style.height = `${t.scrollHeight}px`; };

const ligne = (e, mois) => {
  const r = E.repere(etat, e, mois), photo = urlPhoto(e.photo);
  return html`<div class="envie"><button type="button" class="case" role="checkbox" aria-checked="false" aria-label="Acheté : ${e.nom}" data-a="cocher" data-i="${e.id}"><i></i></button>
    ${photo ? html`<button type="button" class="vignette" data-a="ouvrir" data-i="${e.id}" aria-label="Ouvrir ${e.nom}"><img src="${photo}" alt=""></button>` : ''}
    <div><button type="button" class="nom" data-a="ouvrir" data-i="${e.id}"><span>${e.nom}</span>${typeof e.prix === 'number' ? html`<b>${euros(e.prix)}</b>` : ''}</button>
    <div class="bas">${etoiles(e.note, e.id)}${r ? html`<span class="repere ${r}">${r === 'oui' ? 'Dans ton budget' : 'Plutôt le mois prochain'}</span>` : ''}</div></div></div>`;
};
const carte = ({ c, envies }, n, mois) => html`<section class="carte rayon" style="order:${n}"><header style="background:${E.couleurSure(c.couleur)}"><h2>${c.nom}</h2>${envies.length ? html`<span>${envies.length}</span>` : ''}${E.total(envies) ? html`<b>${euros(E.total(envies))}</b>` : ''}${c.id ? html`<button type="button" class="rond nu" aria-label="Modifier ${c.nom}" data-a="categorie" data-i="${c.id}">${icone('crayon', 20)}</button>` : ''}</header>
  ${envies.map((e) => ligne(e, mois))}<div class="vrac"><textarea rows="1" data-note="${c.id}" placeholder="Idée en vrac…" aria-label="Idée en vrac, ${c.nom}">${c.note}</textarea></div></section>`;

export default {
  id: 'envies', nom: 'Want to buy', icone: 'sac',
  rendu() {
    const mois = moisDe(aujourdhui()), la = E.aAcheter(etat), faites = E.achetees(etat), blocs = E.cartes(etat);
    const dans = etat.categories.some((c) => c.id === etat.envieDans) ? etat.envieDans : etat.categories[0]?.id;
    const colonne = (k) => html`<div class="colonne">${blocs.map((b, n) => (n % 2 === k ? carte(b, n, mois) : ''))}</div>`;
    return html`<header class="haut"><h1>Want to buy</h1><div class="somme"><span>${la.length} envie${la.length > 1 ? 's' : ''}</span><strong>${euros(E.total(la))}</strong></div></header>
    <form class="ajout" novalidate><input name="nom" value="${nom}" placeholder="Une envie ?" aria-label="Nom de l’envie" maxlength="80" autocomplete="off" enterkeyhint="done"><input name="prix" value="${prix}" placeholder="Prix €" aria-label="Prix" inputmode="decimal" autocomplete="off">${choixCategorie(dans)}<button class="principal">${icone('plus', 26)}Ajouter</button></form>
    <div class="colonnes rayons">${colonne(0)}${colonne(1)}</div>
    <button type="button" class="vide" data-a="categorie">+ Catégorie</button>
    ${faites.length ? html`<section class="faites"><button type="button" class="replier" aria-expanded="${ouvert ? 'true' : 'false'}" data-a="replier">Acheté (${faites.length})${icone('bas', 20)}</button>${ouvert ? html`<div class="carte lignes">${faites.map((e) => html`<div class="ligne tache faite"><button type="button" class="case" role="checkbox" aria-checked="true" aria-label="Remettre ${e.nom}" data-a="cocher" data-i="${e.id}"><i>${icone('coche', 18)}</i></button><button type="button" class="texte" data-a="ouvrir" data-i="${e.id}">${e.nom}${typeof e.prix === 'number' ? html`<em>${euros(e.prix)}</em>` : ''}</button></div>`)}</div>` : ''}</section>` : ''}`;
  },
  dessinee: (vue) => vue.querySelectorAll('.vrac textarea').forEach((t) => { if (t.value) ajuster(t); }),
  actions: {
    cocher: (i) => acheter(i), ouvrir: (i) => envie(i), categorie: (i) => categorie(i),
    etoile: (d) => { const [i, n] = lireEtoile(d); modifier((s) => { const e = s.envies.find((x) => x.id === i); e.note = e.note === n ? 0 : n; }); },
    replier: (_, b) => { ouvert = !ouvert; redessiner(b); },
  },
  ecoute: {
    input: ({ target: t }) => {
      if (t.name === 'nom') nom = t.value; else if (t.name === 'prix') prix = t.value;
      else if (t.dataset.note !== undefined) { ajuster(t); noterEnSilence((s) => { const c = s.categories.find((x) => x.id === t.dataset.note); if (c) c.note = t.value; else s.noteSans = t.value; }); }
    },
    change: ({ target: t }) => { if (t.name === 'categorie') noterEnSilence((s) => { s.envieDans = t.value || null; }); },
    submit: (ev) => {
      ev.preventDefault();
      const form = ev.target, v = form.elements, combien = v.prix.value.trim() ? lireMontant(v.prix.value) : null, quoi = v.nom.value.trim(), dans = v.categorie.value || null;
      if (!quoi) return v.nom.focus();
      if (Number.isNaN(combien)) { message('Vérifie le prix'); return v.prix.focus(); }
      const vue = form.parentElement; nom = ''; prix = '';
      modifier((s) => { s.envieDans = dans; s.envies.push({ id: id(), nom: quoi, prix: combien, categorie: dans, note: 0, lien: '', details: '', photo: null, achete: null, depense: null }); });
      vue.querySelector('.ajout [name=nom]')?.focus();
    },
  },
};
