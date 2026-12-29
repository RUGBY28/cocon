import { etat } from '../stockage.js';
import { aujourdhui, ajouterJours, moisDe, ajouterMois, joursDuMois, rangJour, NomMois, jourLong, versDate, heure } from '../dates.js';
import { html, icone, titre, rond } from '../ui.js';
import { rdv } from '../formulaires.js';
import { ajouterAuCalendrier } from '../calendrier.js';

let mois = null, choisi = null;
const trier = (l) => [...l].sort((a, b) => (a.date + (a.heure || '')).localeCompare(b.date + (b.heure || '')));
const passe = (r, maintenant) => { const j = aujourdhui(); return r.date < j || (r.date === j && r.heure && r.heure < maintenant); };
export const prochains = (n) => { const d = new Date(), h = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; return trier(etat.rdv.filter((r) => !passe(r, h))).slice(0, n); };
export const ligneRdv = (r, complet) => html`<div class="ligne rdv"><button type="button" class="texte" data-a="rdv" data-i="${r.id}"><span class="jour"><b>${Number(r.date.slice(8))}</b>${versDate(r.date).toLocaleDateString('fr-FR', complet || r.date > ajouterJours(aujourdhui(), 6) ? { month: 'short' } : { weekday: 'short' })}</span><span>${r.titre}<small>${[heure(r.heure), r.lieu].filter(Boolean).join(', ')}</small>${complet && r.note ? html`<small class="note">${r.note}</small>` : ''}</span></button>${complet ? html`<button type="button" class="second" aria-label="Ajouter ${r.titre} au calendrier" data-a="calendrier" data-i="${r.id}">${icone('agenda', 20)}Calendrier</button>` : ''}</div>`;
const redessiner = (b) => b.dispatchEvent(new CustomEvent('redessiner', { bubbles: true }));

export default {
  id: 'agenda', nom: 'Agenda', icone: 'agenda',
  arrivee() { mois = moisDe(aujourdhui()); choisi = null; },
  rendu() {
    const jour = aujourdhui(); mois ??= moisDe(jour);
    const vides = rangJour(`${mois}-01`), pris = new Set(etat.rdv.map((r) => r.date));
    const liste = choisi ? trier(etat.rdv.filter((r) => r.date === choisi)) : prochains(30);
    return html`<header class="haut"><h1>${NomMois(mois)}</h1><div class="outils">${rond('gauche', 'Mois précédent', 'avant')}${rond('droite', 'Mois suivant', 'apres')}<button type="button" class="principal" data-a="ajouter">${icone('plus', 28)}Rendez-vous</button></div></header>
    <div class="colonnes"><div class="colonne"><div class="carte calendrier">${[...'LMMJVSD'].map((l) => html`<span class="lettre">${l}</span>`)}${Array.from({ length: vides }, () => html`<span></span>`)}${Array.from({ length: joursDuMois(mois) }, (_, i) => { const d = `${mois}-${String(i + 1).padStart(2, '0')}`; return html`<button type="button" class="${d === jour ? 'aujourdhui' : ''} ${d === choisi ? 'choisi' : ''} ${pris.has(d) ? 'pris' : ''}" aria-label="${jourLong(d)}${pris.has(d) ? ', rendez-vous' : ''}" data-a="jour" data-i="${d}"><i>${i + 1}</i></button>`; })}</div></div>
    <div class="colonne"><section>${titre(choisi ? jourLong(choisi) : 'Prochains', choisi ? html`<button type="button" class="lien" data-a="tous">Tout voir</button>` : '')}${liste.length ? html`<div class="carte lignes">${liste.map((r) => ligneRdv(r, true))}</div>` : html`<button type="button" class="vide" data-a="ajouter">+ Rendez-vous</button>`}</section></div></div>`;
  },
  actions: {
    ajouter: () => rdv(null, { date: choisi || (mois === moisDe(aujourdhui()) ? aujourdhui() : `${mois}-01`) }), rdv: (i) => rdv(i),
    calendrier: (i) => ajouterAuCalendrier(etat.rdv.find((r) => r.id === i)),
    jour: (i, b) => { choisi = choisi === i ? null : i; redessiner(b); }, tous: (_, b) => { choisi = null; redessiner(b); },
    avant: (_, b) => { mois = ajouterMois(mois, -1); choisi = null; redessiner(b); }, apres: (_, b) => { mois = ajouterMois(mois, 1); choisi = null; redessiner(b); },
  },
};
