import { etat, modifier } from '../stockage.js';
import { id } from '../etat.js';
import * as P from '../repas.js';
import { COULEURS } from '../envies.js';
import { JOURS } from '../menage.js';
import { aujourdhui, lundi, ajouterJours, jourMois, jourLong } from '../dates.js';
import { html, icone, rond, titre, lienPlus, message } from '../ui.js';
import { repas, recette, ecrireRecette, article, aimer } from '../fiches-repas.js';

const TEINTES = Object.keys(COULEURS), VUES = { semaine: 'Semaine', courses: 'Courses', idees: 'Idées et recettes' };
const FILTRES = { '': 'Toutes', rapide: 'Rapide', vege: 'Végé' };
let vue = 'semaine', decalage = 0, periode = '', panier = true, tour = 0, filtre = '', cherche = '', article1 = '';
const redessiner = (b) => b.dispatchEvent(new CustomEvent('redessiner', { bubbles: true }));
const aller = (v) => (_, b) => { vue = v; redessiner(b); scrollTo(0, 0); };

// ---- Semaine
function semaine() {
  const jour = aujourdhui(), debut = ajouterJours(lundi(jour), decalage * 7), jours = JOURS.map((_, i) => ajouterJours(debut, i)), reste = P.courses(etat, jour).combien;
  const moment = (d, m) => { const l = P.duMoment(etat, d, m); return html`<div class="moment"><span>${P.MOMENTS[m]}</span><div>${l.map((r) => html`<button type="button" class="plat" data-a="repas" data-i="${r.id}">${P.nomRepas(etat, r)}</button>`)}${l.length ? '' : html`<button type="button" class="libre" aria-label="Ajouter, ${jourLong(d)}, ${P.MOMENTS[m]}" data-a="prevoir" data-i="${d}" data-m="${m}">${icone('plus', 20)}</button>`}</div></div>`; };
  const nom = decalage === 0 ? 'Cette semaine' : decalage === 1 ? 'Semaine prochaine' : `${jourMois(debut)} – ${jourMois(jours[6])}`;
  return html`<div class="outils centre-outils">${rond('gauche', 'Semaine précédente', 'avant')}<b class="periode">${nom}</b>${rond('droite', 'Semaine suivante', 'apres')}</div>
    <div class="jours">${jours.map((d, i) => html`<section class="carte rayon ${d === jour ? 'auj' : ''}"><header style="background:${TEINTES[i]}"><h2>${JOURS[i]}</h2><span>${jourMois(d)}</span><button type="button" class="rond nu" aria-label="Ajouter, ${jourLong(d)}" data-a="prevoir" data-i="${d}" data-m="soir">${icone('plus', 22)}</button></header>${moment(d, 'midi')}${moment(d, 'soir')}</section>`)}
      <button type="button" class="carte bilan" data-a="courses">${icone('sac', 44)}<strong>${reste}</strong><span>à acheter</span></button></div>`;
}

// ---- Courses
const ligne = (a, pris) => html`<div class="ligne tache ${pris ? 'faite' : ''}"><button type="button" class="case" role="checkbox" aria-checked="${pris ? 'true' : 'false'}" aria-label="${a.nom}" data-a="${pris ? 'reposer' : 'prendre'}" data-i="${a.cle}"><i>${pris ? icone('coche', 18) : ''}</i></button><button type="button" class="texte" data-a="article" data-i="${a.cle}"><span>${a.nom}</span>${a.combien ? html`<em>${a.combien}</em>` : ''}</button></div>`;
const TEINTE_RAYON = { legumes: 4, viande: 0, frais: 6, pain: 2, epicerie: 3, surgele: 5, boisson: 7, maison: 8, placard: 1, autre: 9 };
function courses() {
  const jour = aujourdhui(), apres = P.apresDimanche(etat, jour); if (!apres) periode = '';
  const l = P.courses(etat, jour, periode), colonne = (k) => html`<div class="colonne">${l.rayons.map((r, n) => (n % 2 === k ? html`<section class="carte rayon" style="order:${n}"><header style="background:${TEINTES[TEINTE_RAYON[r.id]]}"><h2>${r.nom}</h2><span>${r.articles.length}</span></header>${r.articles.map((a) => ligne(a))}</section>` : ''))}</div>`;
  return html`<form class="ajout" novalidate><input name="article" value="${article1}" placeholder="Lait, pain, 6 œufs…" aria-label="Articles" maxlength="200" autocomplete="off" enterkeyhint="done"><button class="principal">${icone('plus', 26)}Ajouter</button></form>
    ${apres ? html`<div class="filtres">${[['', 'Tout'], ['semaine', 'Cette semaine']].map(([v, t]) => html`<button type="button" class="${v === periode ? 'actif' : ''}" aria-pressed="${v === periode ? 'true' : 'false'}" data-a="periode" data-i="${v}">${t}</button>`)}</div>` : ''}
    ${l.rayons.length ? html`<div class="colonnes rayons">${colonne(0)}${colonne(1)}</div>` : l.panier.length ? '' : html`<button type="button" class="vide grand" data-a="semaine">Prévoir mes repas</button>`}
    ${l.panier.length ? html`<section><button type="button" class="replier" aria-expanded="${panier ? 'true' : 'false'}" data-a="replier">Dans le panier (${l.panier.length})${icone('bas', 20)}</button>${panier ? html`<div class="carte lignes">${l.panier.map((a) => ligne(a, true))}</div>` : ''}</section><button type="button" class="principal" data-a="terminer">Courses terminées</button>` : ''}`;
}

// ---- Idées et recettes
const coeur = (i) => { const oui = etat.favoris.includes(i); return html`<button type="button" class="rond nu coeur ${oui ? 'oui' : ''}" aria-label="Favorite" aria-pressed="${oui ? 'true' : 'false'}" data-a="aimer" data-i="${i}">${icone('coeur')}</button>`; };
const ligneRecette = (r) => html`<div class="ligne recette"><button type="button" class="texte" data-a="recette" data-i="${r.id}"><span>${r.nom}</span>${r.minutes ? html`<em>${r.minutes} min</em>` : ''}</button>${coeur(r.id)}<button type="button" class="rond nu" aria-label="Prévoir ${r.nom}" data-a="choisir" data-i="${r.nom}">${icone('plus')}</button></div>`;
const enColonnes = (l) => html`<div class="deux-listes">${[l.slice(0, Math.ceil(l.length / 2)), l.slice(Math.ceil(l.length / 2))].filter((x) => x.length).map((x) => html`<div class="carte lignes">${x.map(ligneRecette)}</div>`)}</div>`;
const trouvees = () => { const l = P.chercher(etat, cherche, filtre); return l.length ? enColonnes(l) : html`<button type="button" class="vide" data-a="nouvelle">+ Recette</button>`; };
function idees() {
  const favorites = P.favorites(etat);
  return html`<section>${titre('Idées', html`<button type="button" class="lien" data-a="autres">D’autres idées</button>`)}<div class="plats">${P.idees(etat, aujourdhui(), tour).map((x, n) => html`<div class="carte idee"><span class="repere" style="background:${TEINTES[(n + tour) % TEINTES.length]}">${x.raison}</span>${x.recette ? html`<button type="button" class="nom" data-a="recette" data-i="${x.recette}">${x.nom}</button>` : html`<span class="nom">${x.nom}</span>`}<div>${x.recette ? coeur(x.recette) : html`<i></i>`}<button type="button" class="second" data-a="choisir" data-i="${x.nom}">Prévoir</button></div></div>`)}</div></section>
    <section>${titre('Mes favorites', lienPlus('Recette', 'nouvelle'))}${favorites.length ? enColonnes(favorites) : html`<button type="button" class="vide" data-a="nouvelle">+ Recette</button>`}</section>
    <section>${titre('Recettes')}<div class="filtres"><input name="cherche" type="search" value="${cherche}" placeholder="Plat ou ingrédient" aria-label="Chercher une recette" autocomplete="off" enterkeyhint="search">${Object.entries(FILTRES).map(([v, t]) => html`<button type="button" class="${v === filtre ? 'actif' : ''}" aria-pressed="${v === filtre ? 'true' : 'false'}" data-a="filtre" data-i="${v}">${t}</button>`)}</div><div data-trouvees>${trouvees()}</div></section>`;
}

const chercherArticle = (c) => { const l = P.courses(etat, aujourdhui(), periode); return { la: l.rayons.flatMap((r) => r.articles).find((a) => a.cle === c), pris: l.panier.find((a) => a.cle === c) }; };
export default {
  id: 'repas', nom: 'Repas', icone: 'repas',
  arrivee() { vue = 'semaine'; decalage = 0; periode = ''; cherche = ''; filtre = ''; },
  rendu: () => html`<header class="haut"><h1>Repas</h1><div class="segment" role="group" aria-label="Repas">${Object.entries(VUES).map(([v, t]) => html`<button type="button" class="${v === vue ? 'actif' : ''}" aria-pressed="${v === vue ? 'true' : 'false'}" data-a="${v}">${t}</button>`)}</div></header>${{ semaine, courses, idees }[vue]()}`,
  actions: {
    semaine: aller('semaine'), courses: aller('courses'), idees: aller('idees'),
    avant: (_, b) => { decalage -= 1; redessiner(b); }, apres: (_, b) => { decalage += 1; redessiner(b); },
    repas: (i) => repas(i), prevoir: (date, b) => repas(null, { date, moment: b.dataset.m }), choisir: (nom) => repas(null, { nom }),
    prendre: (c) => { const { la } = chercherArticle(c); if (la) modifier((s) => P.marquer(s, la, 1)); },
    reposer: (c) => { const { pris } = chercherArticle(c); if (pris) modifier((s) => P.marquer(s, pris, 0)); },
    article: (c) => article(c), periode: (v, b) => { periode = v; redessiner(b); }, replier: (_, b) => { panier = !panier; redessiner(b); },
    terminer: () => { const l = P.courses(etat, aujourdhui(), periode).panier; message('Courses terminées', 'Annuler', modifier((s) => l.forEach((a) => P.marquer(s, a, 2)))); },
    recette: (i) => recette(i), nouvelle: () => ecrireRecette(), aimer, autres: (_, b) => { tour += 1; redessiner(b); }, filtre: (v, b) => { filtre = v; redessiner(b); },
  },
  ecoute: {
    input: ({ target: t }) => { if (t.name === 'article') article1 = t.value; else if (t.name === 'cherche') { cherche = t.value; t.closest('section').querySelector('[data-trouvees]').innerHTML = trouvees(); } },
    submit: (ev) => {
      ev.preventDefault();
      const l = P.decouper(ev.target.elements.article.value), page = ev.target.parentElement; if (!l.length) return ev.target.elements.article.focus();
      article1 = ''; modifier((s) => l.forEach((texte) => s.courses.push({ id: id(), texte, pris: false })));
      page.querySelector('.ajout [name=article]')?.focus();
    },
  },
};
