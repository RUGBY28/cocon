import { etat } from '../stockage.js';
import * as B from '../budget.js';
import { aujourdhui, jourLong, moisDe, lundi, ajouterJours } from '../dates.js';
import { html, euros, icone, fleur, titre, barre, rond } from '../ui.js';
import { ajouter, cocherHabitude, habitude, rdv, tache } from '../formulaires.js';
import { ligneTache, trierTaches } from './todo.js';
import { ligneRdv, prochains } from './agenda.js';
import { faitsSemaine } from './habitudes.js';
import { rappel, sauvegarder, plusTard } from '../sauvegarde.js';
import { reglages } from '../reglages.js';
import { actionsTaches } from './todo.js';

export default {
  id: 'accueil', nom: 'Accueil', icone: 'accueil',
  rendu() {
    const jour = aujourdhui(), mois = moisDe(jour), reste = B.reste(etat, mois);
    const prevu = B.enveloppesDuMois(etat, mois, 'variable').reduce((t, l) => t + l.prevu, 0);
    const taches = trierTaches(etat.taches.filter((t) => !t.faite && t.date && t.date <= jour)), rdvs = prochains(3);
    const semaine = Array.from({ length: 7 }, (_, i) => ajouterJours(lundi(jour), i));
    return html`<header class="haut"><div><h1>Bonjour ${etat.prenom}</h1><p>${jourLong(jour)}</p></div><div class="outils">${rond('reglages', 'Réglages', 'reglages')}<button type="button" class="principal" data-a="ajouter">${icone('plus', 28)}Ajouter</button></div></header>
    ${rappel(jour) ? html`<div class="rappel"><b>Sauvegarde tes données</b><button type="button" class="lien" data-a="plusTard">Plus tard</button><button type="button" class="second" data-a="sauvegarder">Sauvegarder</button></div>` : ''}
    <div class="colonnes"><div class="colonne">
      <button type="button" class="reste" data-a="budget"><span class="entre"><b>Il te reste</b>${reste > 0 ? html`<span>${euros(B.parJour(etat, jour))} par jour</span>` : ''}</span><strong class="${reste < 0 ? 'danger' : ''}">${euros(reste)}</strong>${barre(prevu ? reste / prevu : 0)}</button>
      <section>${titre('Habitudes')}${etat.habitudes.length ? html`<div class="tuiles">${etat.habitudes.map((h) => { const n = faitsSemaine(h, semaine), fait = !!h.faits[jour]; return html`<button type="button" class="tuile ${fait ? 'fait' : ''}" aria-pressed="${fait ? 'true' : 'false'}" data-a="habitude" data-i="${h.id}">${fleur(n, h.fois, fait, 84)}<span><b>${h.nom}</b><small>${n} sur ${h.fois}</small></span></button>`; })}</div>` : html`<button type="button" class="vide" data-a="nouvelleHabitude">+ Habitude</button>`}</section>
    </div><div class="colonne">
      <section>${titre('À faire')}${taches.length ? html`<div class="carte lignes">${taches.map((t) => ligneTache(t, jour))}</div>` : html`<button type="button" class="vide" data-a="nouvelleTache">+ Tâche</button>`}</section>
      <section>${titre('Rendez-vous')}${rdvs.length ? html`<div class="carte lignes">${rdvs.map((r) => ligneRdv(r))}</div>` : html`<button type="button" class="vide" data-a="nouveauRdv">+ Rendez-vous</button>`}</section>
    </div></div>`;
  },
  actions: {
    ajouter, reglages, sauvegarder, plusTard, ...actionsTaches,
    budget: () => { location.hash = 'budget'; },
    habitude: (i) => cocherHabitude(i, aujourdhui()), nouvelleHabitude: () => habitude(),
    nouvelleTache: () => tache(), nouveauRdv: () => rdv(), rdv: (i) => rdv(i),
  },
};
