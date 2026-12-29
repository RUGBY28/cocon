import { etat } from '../stockage.js';
import * as B from '../budget.js';
import { aujourdhui, moisDe, ajouterMois, NomMois, moisSeul, jourMois } from '../dates.js';
import { html, euros, euros2, icone, titre, barre, rond, lienPlus, feuille } from '../ui.js';
import * as F from '../formulaires.js';
import { releves } from '../import.js';

let mois = null, fixes = false;
const redessiner = (b) => b.dispatchEvent(new CustomEvent('redessiner', { bubbles: true }));
const nomEnv = (i) => (i === 'emm' ? 'Emménagement' : etat.enveloppes.find((e) => e.id === i)?.nom || 'Sans enveloppe');
const ligneDepense = (d) => html`<button type="button" class="ligne" data-a="depense" data-i="${d.id}"><span class="petit date">${jourMois(d.date)}</span><span>${d.libelle || nomEnv(d.enveloppe)}${d.libelle ? html`<small>${nomEnv(d.enveloppe)}</small>` : ''}</span><b>${d.montant < 0 ? '+ ' : ''}${euros2(Math.abs(d.montant))}</b></button>`;
const triees = () => B.depensesDuMois(etat, mois).map((d, i) => [d, i]).sort(([a, i], [b, j]) => b.date.localeCompare(a.date) || j - i).map(([d]) => d);

function emmenagement() {
  const pot = B.cagnotte(etat, mois), avant = B.avantEmmenagement(etat, mois);
  if (!avant && pot <= 0) return '';
  const loyer = B.futurLoyer(etat), choix = etat.emm.parMois[mois], a50 = (n) => Math.floor(n / 50) * 50;
  const options = [...new Set([loyer, a50(loyer * 2 / 3), a50(loyer / 3)])].filter((n) => n > 0), but = B.objectifEmm(etat);
  return html`<section class="emm">${titre('Emménagement', html`<span class="petit">${NomMois(etat.logement.mois).toLowerCase()}</span>`)}<div class="carte">
    <div class="pot"><strong>${euros(pot)}</strong>${but ? html`<span>sur ${euros(but)}</span>` : ''}</div>${but ? barre(pot / but) : ''}
    ${avant ? html`<div class="choix">${options.map((n, i) => html`<button type="button" class="${choix === n ? 'actif' : ''}" aria-pressed="${choix === n ? 'true' : 'false'}" data-a="cagnotte" data-i="${n}">${i ? '' : 'Tout, '}${euros(n)}</button>`)}<button type="button" class="${choix && !options.includes(choix) ? 'actif' : ''}" data-a="autreCagnotte">${choix && !options.includes(choix) ? euros(choix) : 'Autre'}</button></div>` : ''}
    <div class="lignes">${etat.emm.objectifs.map((o) => html`<button type="button" class="ligne" data-a="objectif" data-i="${o.id}"><span>${o.nom}</span><b>${euros(o.montant)}</b></button>`)}</div>${lienPlus('À prévoir', 'objectif')}</div></section>`;
}

export default {
  id: 'budget', nom: 'Budget', icone: 'budget',
  arrivee() { mois = moisDe(aujourdhui()); },
  rendu() {
    mois ??= moisDe(aujourdhui());
    const reste = B.reste(etat, mois), trop = B.depassement(etat, mois), ep = B.epargne(etat, mois), depenses = triees();
    const variables = B.enveloppesDuMois(etat, mois, 'variable'), lf = B.enveloppesDuMois(etat, mois, 'fixe'), totalF = lf.reduce((t, l) => t + l.prevu, 0), payees = lf.filter((l) => l.depense > 0).length;
    return html`<header class="haut"><h1>Budget</h1><div class="outils">${mois > etat.debut ? rond('gauche', 'Mois précédent', 'avant') : ''}<b class="periode">${NomMois(mois)}</b>${rond('droite', 'Mois suivant', 'apres')}${rond('reglages', 'Revenus et logement', 'revenus')}<button type="button" class="principal" data-a="ajouter">${icone('plus', 28)}Dépense</button></div></header>
    <div class="resume"><div><b>Il te reste</b><strong class="${reste < 0 ? 'danger' : ''}">${euros(reste)}</strong></div><dl><div><dt>Revenus</dt><dd>${euros(B.revenus(etat, mois))}</dd></div><div><dt>Dépensé</dt><dd>${euros(B.depenseTotale(etat, mois))}</dd></div><div><dt>Mis de côté</dt><dd>${euros(ep.mis)}</dd></div></dl></div>
    ${trop ? html`<p class="alerte-total" role="alert">Enveloppes : ${euros(trop)} de trop</p>` : ''}
    <div class="colonnes"><div class="colonne">
      <section>${titre('Enveloppes', lienPlus('Enveloppe', 'enveloppe'))}<div class="carte enveloppes">${variables.map((l) => html`<button type="button" data-a="enveloppe" data-i="${l.e.id}"><span class="entre"><span>${l.e.nom}</span>${l.reste < 0 ? html`<b class="danger">${euros(-l.reste)} de trop</b>` : html`<span class="sur"><b>${euros(l.reste)}</b> sur ${euros(l.prevu)}</span>`}</span>${barre(l.reste < 0 ? 1 : l.prevu ? l.reste / l.prevu : 0, l.reste < 0)}</button>`)}</div></section>
      <section class="carte lignes"><button type="button" class="ligne" aria-expanded="${fixes ? 'true' : 'false'}" data-a="fixes"><span>Charges fixes<small>${payees} sur ${lf.length} payées</small></span><b>${euros(B.arrondi(totalF))}</b>${icone(fixes ? 'bas' : 'droite', 18)}</button>
      ${fixes ? lf.map((l) => html`<div class="ligne tache"><button type="button" class="case" role="checkbox" aria-checked="${l.depense > 0 ? 'true' : 'false'}" aria-label="${l.e.nom} payé" data-a="payer" data-i="${l.e.id}"><i>${l.depense > 0 ? icone('coche', 18) : ''}</i></button><button type="button" class="texte" data-a="enveloppe" data-i="${l.e.id}">${l.e.nom}<b class="${l.depense > l.prevu ? 'danger' : ''}">${euros(l.depense || l.prevu)}</b></button></div>`) : ''}</section>
      ${emmenagement()}
    </div><div class="colonne">
      <section>${titre('Dépenses', html`<span class="liens">${depenses.length > 6 ? html`<button type="button" class="lien" data-a="toutes">Tout voir</button>` : ''}${lienPlus('Relevé', 'releves')}</span>`)}${depenses.length ? html`<div class="carte lignes">${depenses.slice(0, 6).map(ligneDepense)}</div>` : html`<button type="button" class="vide" data-a="ajouter">+ Dépense</button>`}</section>
      <section>${titre('Épargne', lienPlus('Livret', 'livret'))}<div class="carte lignes">
        ${ep.aFaire > 0 ? html`<div class="ligne"><span>À mettre de côté</span><b>${euros(ep.aFaire)}</b><button type="button" class="second" data-a="cote" data-i="${ep.aFaire}">C’est fait</button></div>` : ''}
        ${ep.possible > 0 ? html`<div class="ligne"><span>Encore possible</span><b>${euros(ep.possible)}</b><button type="button" class="second" data-a="cote" data-i="${ep.possible}">Mettre de côté</button></div>` : ''}
        ${ep.mis > 0 ? html`<button type="button" class="ligne" data-a="versements"><span>Mis de côté</span><b>${euros(ep.mis)}</b>${icone('droite', 18)}</button>` : ''}
        ${etat.enveloppes.filter((e) => e.groupe === 'epargne').map((e) => html`<button type="button" class="ligne" data-a="enveloppe" data-i="${e.id}"><span>Prévu</span><b>${euros(B.prevu(etat, e, mois))}</b>${icone('droite', 18)}</button>`)}</div></section>
      ${etat.livrets.length ? html`<section class="carte lignes">${etat.livrets.map((l) => html`<button type="button" class="ligne" data-a="livret" data-i="${l.id}"><span>${l.nom}</span><b>${euros(l.montant)}</b>${icone('droite', 18)}</button>`)}<div class="ligne total"><b>Total</b><strong>${euros(B.totalLivrets(etat))}</strong></div></section>` : ''}
    </div></div>`;
  },
  actions: {
    ajouter: () => F.depense(null, { mois }), depense: (i) => F.depense(i), enveloppe: (i) => F.enveloppe(i, mois), payer: (i) => F.payer(i, mois),
    revenus: () => F.revenusEtLogement(), livret: (i) => F.livret(i), cote: (i) => F.mettreDeCote(Number(i), mois), versements: () => F.versements(mois), releves: () => releves(),
    cagnotte: (i) => F.choisirCagnotte(mois, etat.emm.parMois[mois] === Number(i) ? 0 : Number(i)), autreCagnotte: () => F.autreCagnotte(mois), objectif: (i) => F.objectif(i),
    toutes: () => feuille(`Dépenses de ${moisSeul(mois)}`, () => html`<div class="carte lignes">${triees().map(ligneDepense)}</div>`, { depense: (i) => F.depense(i) }),
    fixes: (_, b) => { fixes = !fixes; redessiner(b); },
    avant: (_, b) => { mois = ajouterMois(mois, -1); redessiner(b); }, apres: (_, b) => { mois = ajouterMois(mois, 1); redessiner(b); },
  },
};
