import { etat } from '../stockage.js';
import { aujourdhui, ajouterJours, jourCourt } from '../dates.js';
import { html, icone, titre } from '../ui.js';
import { tache, theme, cocherTache } from '../formulaires.js';

let filtre = '', ouvert = false;
const quand = (d, jour) => (d < jour ? 'En retard' : d === jour ? 'Aujourd’hui' : d === ajouterJours(jour, 1) ? 'Demain' : jourCourt(d));
export const trierTaches = (l) => [...l].sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
export const ligneTache = (t, jour) => html`<div class="ligne tache ${t.faite ? 'faite' : ''}"><button type="button" class="case" role="checkbox" aria-checked="${t.faite ? 'true' : 'false'}" aria-label="${t.titre}" data-a="cocher" data-i="${t.id}"><i>${t.faite ? icone('coche', 18) : ''}</i></button><button type="button" class="texte" data-a="tache" data-i="${t.id}">${t.titre}${t.date && !t.faite ? html`<em class="${t.date <= jour ? 'urgent' : ''}">${quand(t.date, jour)}</em>` : ''}</button></div>`;
export const actionsTaches = { cocher: (i) => cocherTache(i), tache: (i) => tache(i) };
const redessiner = (b) => b.dispatchEvent(new CustomEvent('redessiner', { bubbles: true }));

export default {
  id: 'todo', nom: 'To-do', icone: 'todo',
  rendu() {
    const jour = aujourdhui();
    if (filtre && !etat.themes.some((t) => t.id === filtre)) filtre = '';
    const visibles = etat.taches.filter((t) => !filtre || t.theme === filtre), afaire = trierTaches(visibles.filter((t) => !t.faite));
    const premier = afaire.filter((t) => t.date && t.date <= jour), suite = afaire.filter((t) => !premier.includes(t));
    const faites = visibles.filter((t) => t.faite).sort((a, b) => b.faite.localeCompare(a.faite)).slice(0, 60);
    const blocs = [...etat.themes, { id: null, nom: 'Sans thème' }].map((th) => ({ th, l: suite.filter((t) => t.theme === th.id) })).filter(({ th, l }) => (filtre ? th.id === filtre : l.length || th.id));
    return html`<header class="haut"><h1>To-do</h1><div class="outils"><button type="button" class="principal" data-a="ajouter">${icone('plus', 28)}Tâche</button></div></header>
    <div class="filtres">${[{ id: '', nom: 'Tout' }, ...etat.themes].map((t) => html`<button type="button" class="${t.id === filtre ? 'actif' : ''}" aria-pressed="${t.id === filtre ? 'true' : 'false'}" data-a="filtrer" data-i="${t.id}">${t.nom}</button>`)}<button type="button" class="leger" data-a="theme" aria-label="Ajouter un thème">${icone('plus', 20)}Thème</button></div>
    ${premier.length ? html`<section class="premier">${titre('En premier')}${premier.map((t) => ligneTache(t, jour))}</section>` : ''}
    <div class="grille">${blocs.map(({ th, l }) => html`<section>${titre(th.nom, th.id ? html`<button type="button" class="rond nu" aria-label="Modifier ${th.nom}" data-a="theme" data-i="${th.id}">${icone('crayon', 20)}</button>` : '')}${l.length ? html`<div class="carte lignes">${l.map((t) => ligneTache(t, jour))}</div>` : html`<button type="button" class="vide" data-a="ajouter" data-i="${th.id}">+ Tâche</button>`}</section>`)}</div>
    ${faites.length ? html`<section class="faites"><button type="button" class="replier" aria-expanded="${ouvert ? 'true' : 'false'}" data-a="replier">Faites (${faites.length})${icone('bas', 20)}</button>${ouvert ? html`<div class="carte lignes">${faites.map((t) => ligneTache(t, jour))}</div>` : ''}</section>` : ''}`;
  },
  actions: {
    ...actionsTaches, ajouter: (i) => tache(null, { theme: i || filtre }), theme: (i) => theme(i),
    filtrer: (i, b) => { filtre = i; redessiner(b); }, replier: (_, b) => { ouvert = !ouvert; redessiner(b); },
  },
};
