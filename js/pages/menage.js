import { etat, modifier } from '../stockage.js';
import { id } from '../etat.js';
import * as M from '../menage.js';
import { COULEURS } from '../envies.js';
import { aujourdhui, lundi, ajouterJours, jourMois, jourLong, moisDe, moisSeul } from '../dates.js';
import { html, icone, fleur, rond, barre, message } from '../ui.js';
import { menage } from '../formulaires.js';

const TEINTES = Object.keys(COULEURS);
let decalage = 0; // 0 = cette semaine
const redessiner = (b) => b.dispatchEvent(new CustomEvent('redessiner', { bubbles: true }));

const ligne = (t, cle) => { const f = !!t.faits[cle]; return html`<div class="ligne tache ${f ? 'faite' : ''}"><button type="button" class="case" role="checkbox" aria-checked="${f ? 'true' : 'false'}" aria-label="${t.nom}" data-a="cocher" data-i="${t.id}" data-c="${cle}"><i>${f ? icone('coche', 18) : ''}</i></button><button type="button" class="texte" data-a="tache" data-i="${t.id}">${t.nom}</button></div>`; };
const pastille = (t, cle, texte, { nom = texte, ferme, actuel } = {}) => html`<button type="button" class="${t.faits[cle] ? 'fait' : ''} ${actuel ? 'actuel' : ''}" aria-pressed="${t.faits[cle] ? 'true' : 'false'}" aria-label="${t.nom}, ${nom}" ${ferme ? html`disabled` : ''} data-a="cocher" data-i="${t.id}" data-c="${cle}">${texte}</button>`;
const entete = (titre, couleur, rythme, j = '', droite = '') => html`<header style="background:${couleur}"><h2>${titre}</h2>${droite ? html`<span>${droite}</span>` : ''}<button type="button" class="rond nu" aria-label="Ajouter, ${titre}" data-a="ajouter" data-i="${rythme}" data-j="${j}">${icone('plus', 22)}</button></header>`;
const suivi = (t, boutons, classe = '') => html`<div class="suivi ${classe}"><button type="button" class="nom" data-a="tache" data-i="${t.id}">${t.nom}</button><div class="semaine">${boutons}</div></div>`;

export default {
  id: 'menage', nom: 'Ménage', icone: 'menage',
  arrivee() { decalage = 0; },
  rendu() {
    const jour = aujourdhui(), debut = ajouterJours(lundi(jour), decalage * 7), jours = M.JOURS.map((_, i) => ajouterJours(debut, i));
    const repere = decalage ? jours[6] : jour, mois = moisDe(repere), annee = repere.slice(0, 4);
    if (!etat.menage.length) return html`<header class="haut"><h1>Ménage</h1></header><button type="button" class="vide grand" data-a="depart">Planning tout prêt</button><button type="button" class="vide" data-a="ajouter">+ Tâche</button>`;
    const { faits, prevus } = M.semaine(etat, jours), part = prevus ? faits / prevus : 0;
    const long = (rythme, n) => html`<section class="carte rayon">${entete(M.RYTHMES[rythme], TEINTES[n], rythme, '', annee)}${M.duRythme(etat, rythme).map((t) => suivi(t, M.periodes(rythme, annee).map((p) => pastille(t, p.cle, p.nom, { ferme: p.debut > moisDe(jour) })), 'periodes'))}</section>`;
    return html`<header class="haut"><h1>Ménage</h1><div class="outils">${rond('gauche', 'Semaine précédente', 'avant')}<b class="periode">${decalage ? `${jourMois(debut)} – ${jourMois(jours[6])}` : 'Cette semaine'}</b><button type="button" class="rond" aria-label="Semaine suivante" data-a="apres" ${decalage ? '' : html`disabled`}>${icone('droite')}</button><button type="button" class="principal" data-a="ajouter">${icone('plus', 28)}Tâche</button></div></header>
    <div class="jours">${jours.map((j, i) => { const l = M.duJour(etat, j), n = M.faites(l, j); return html`<section class="carte rayon ${j === jour ? 'auj' : ''}">${entete(M.JOURS[i], TEINTES[i], 'semaine', i)}${l.map((t) => ligne(t, j))}${l.length ? html`<div class="part">${barre(n / l.length)}<span>${Math.round(n / l.length * 100)} %</span></div>` : ''}</section>`; })}
      <section class="carte bilan">${fleur(Math.floor(part * 7), 7, part === 1, 104)}<strong>${faits} sur ${prevus}</strong></section></div>
    <div class="colonnes reguliers"><section class="carte rayon">${entete(M.RYTHMES.jour, TEINTES[7], 'jour')}${M.duRythme(etat, 'jour').map((t) => suivi(t, jours.map((j, i) => pastille(t, j, 'LMMJVSD'[i], { nom: jourLong(j), ferme: j > jour, actuel: j === jour }))))}</section>
      <section class="carte rayon">${entete(M.RYTHMES.mois, TEINTES[8], 'mois', '', moisSeul(mois))}${M.duRythme(etat, 'mois').map((t) => ligne(t, mois))}</section></div>
    <div class="colonnes">${long('trimestre', 0)}${long('semestre', 6)}</div>`;
  },
  actions: {
    cocher: (i, b) => modifier((s) => M.basculer(s, i, b.dataset.c)),
    tache: (i) => menage(i), ajouter: (rythme, b) => menage(null, { rythme, jour: b.dataset.j }),
    depart: () => message('Planning ajouté', 'Annuler', modifier((s) => { s.menage = M.planningDepart(id); })),
    avant: (_, b) => { decalage -= 1; redessiner(b); }, apres: (_, b) => { decalage = Math.min(0, decalage + 1); redessiner(b); },
  },
};
