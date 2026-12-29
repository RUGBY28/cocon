import { etat } from '../stockage.js';
import { aujourdhui, lundi, ajouterJours, jourMois, jourLong } from '../dates.js';
import { html, icone, fleur, rond } from '../ui.js';
import { habitude, cocherHabitude } from '../formulaires.js';

export const faitsSemaine = (h, jours) => jours.filter((j) => h.faits[j]).length;
let decalage = 0; // 0 = cette semaine

export default {
  id: 'habitudes', nom: 'Habitudes', icone: 'fleur',
  arrivee() { decalage = 0; },
  rendu() {
    const jour = aujourdhui(), debut = ajouterJours(lundi(jour), decalage * 7), jours = Array.from({ length: 7 }, (_, i) => ajouterJours(debut, i));
    return html`<header class="haut"><h1>Habitudes</h1><div class="outils">${rond('gauche', 'Semaine précédente', 'avant')}<b class="periode">${decalage ? `${jourMois(debut)} – ${jourMois(jours[6])}` : 'Cette semaine'}</b><button type="button" class="rond" aria-label="Semaine suivante" data-a="apres" ${decalage ? '' : html`disabled`}>${icone('droite')}</button><button type="button" class="principal" data-a="ajouter">${icone('plus', 28)}Habitude</button></div></header>
    ${etat.habitudes.length ? html`<div class="grille">${etat.habitudes.map((h) => { const n = faitsSemaine(h, jours); return html`<section class="carte habitude"><div class="tete">${fleur(n, h.fois, n >= h.fois, 76)}<div><h2>${h.nom}</h2><span>${n} sur ${h.fois}</span></div><button type="button" class="rond nu" aria-label="Modifier ${h.nom}" data-a="modifier" data-i="${h.id}">${icone('crayon', 22)}</button></div>
      <div class="semaine">${jours.map((j, i) => html`<button type="button" class="${h.faits[j] ? 'fait' : ''} ${j === jour ? 'jour' : ''}" aria-pressed="${h.faits[j] ? 'true' : 'false'}" aria-label="${h.nom}, ${jourLong(j)}" ${j > jour ? html`disabled` : ''} data-a="cocher" data-i="${h.id}" data-j="${j}">${'LMMJVSD'[i]}</button>`)}</div></section>`; })}</div>` : html`<button type="button" class="vide grand" data-a="ajouter">+ Habitude</button>`}`;
  },
  actions: {
    ajouter: () => habitude(), modifier: (i) => habitude(i), cocher: (i, b) => cocherHabitude(i, b.dataset.j),
    avant: (_, b) => { decalage -= 1; b.dispatchEvent(new CustomEvent('redessiner', { bubbles: true })); },
    apres: (_, b) => { decalage = Math.min(0, decalage + 1); b.dispatchEvent(new CustomEvent('redessiner', { bubbles: true })); },
  },
};
