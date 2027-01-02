// Les fenêtres de la page « Repas » : un repas, une recette, un article de la liste de courses.
import { etat, modifier } from './stockage.js';
import { id } from './etat.js';
import * as P from './repas.js';
import { lireLien } from './envies.js';
import { aujourdhui, ajouterJours, lundi, jourLong } from './dates.js';
import { html, champ, groupe, puces, formulaire, feuille, message, icone } from './ui.js';

const trouver = (liste, i) => liste.find((x) => x.id === i);
const zone = (libelle, nom, valeur, indice, lignes = 3) => html`<div class="champ"><label for="z-${nom}">${libelle}</label><textarea id="z-${nom}" name="${nom}" rows="${Math.max(lignes, String(valeur || '').split('\n').length)}" placeholder="${indice}">${valeur || ''}</textarea></div>`;
const grandir = (form) => form.querySelectorAll('textarea').forEach((t) => { if (!t.scrollHeight) return; t.style.height = 'auto'; t.style.height = `${t.scrollHeight + 2}px`; });
const parts = (valeur) => groupe('Pour', puces('parts', [1, 2, 3, 4, 5, 6].map((n) => [n, n]), valeur, 'six', 'Pour combien'));
const prochainSoir = () => { let d = aujourdhui(); for (let k = 0; k < 14 && P.duMoment(etat, d, 'soir').length; k++) d = ajouterJours(d, 1); return d; };
export const aimer = (i) => modifier((s) => { s.favoris = s.favoris.includes(i) ? s.favoris.filter((x) => x !== i) : [...s.favoris, i]; });

export function repas(i, { date, moment = 'soir', nom = '', parts: combien } = {}) {
  const r = i && trouver(etat.repas, i), jour = r?.date || date || prochainSoir(), debut = [lundi(aujourdhui()), jour].sort()[0];
  const jours = []; for (let d = debut; d <= ajouterJours(aujourdhui(), 20) || d <= jour; d = ajouterJours(d, 1)) jours.push(d);
  const proposer = (texte) => {
    const c = P.cle(texte), aime = [...P.habituels(etat, aujourdhui()).map((h) => h.nom), ...P.favorites(etat).map((x) => x.nom), ...P.idees(etat, aujourdhui()).map((x) => x.nom)];
    const l = c ? [...aime.filter((n) => P.cle(n).includes(c)), ...P.chercher(etat, texte).map((x) => x.nom)] : aime;
    return [...new Map(l.map((n) => [P.cle(n), n])).entries()].filter(([k]) => k !== c).slice(0, c && P.parNom(etat, texte) ? 0 : 6).map(([, n]) => n);
  };
  const f = formulaire(r ? 'Repas' : 'Nouveau repas', html`${champ('Repas', 'nom', r ? P.nomRepas(etat, r) : nom, 'maxlength="80"')}
    <div class="puces" data-idees></div>
    <div class="cote">${groupe('Jour', html`<select name="date" class="large" aria-label="Jour">${jours.map((d) => html`<option value="${d}" ${d === jour ? html`selected` : ''}>${jourLong(d)}</option>`)}</select>`)}${groupe('Moment', puces('moment', Object.entries(P.MOMENTS), r?.moment || moment, 'deux', 'Moment'))}</div>
    <div data-parts>${parts(r?.parts || combien || etat.repasPour)}</div>
    <div data-acheter>${zone('À acheter', 'ingredients', r?.ingredients, '1 par ligne')}</div>`, {
    bas: html`<button type="button" class="second" data-a="recette">Voir la recette</button>`,
    actions: {
      choisir: (n) => { const c = f.d.querySelector('[name=nom]'); c.value = n; c.dispatchEvent(new Event('input', { bubbles: true })); },
      recette: () => { const x = P.parNom(etat, f.d.querySelector('[name=nom]').value); if (x) recette(x.id, { parts: Number(f.d.querySelector('[name=parts]:checked')?.value) }); },
    },
    saisie: (v, form) => {
      const connue = P.parNom(etat, v.nom);
      form.querySelector('[data-idees]').innerHTML = html`${proposer(v.nom).map((n) => html`<button type="button" data-a="choisir" data-i="${n}">${n}</button>`)}`;
      form.querySelector('[data-idees]').hidden = !form.querySelector('[data-idees]').childElementCount;
      form.querySelector('[data-parts]').hidden = !connue; form.querySelector('[data-a=recette]').hidden = !connue; form.querySelector('[data-acheter]').hidden = !!connue || !v.nom.trim();
      grandir(form);
    },
    valider: (v) => {
      const quoi = v.nom.trim(); if (!quoi) return 'Note un repas';
      const connue = P.parNom(etat, quoi), x = { nom: quoi, date: v.date, moment: v.moment, recette: connue?.id || null, parts: Number(v.parts) || etat.repasPour, ingredients: connue ? '' : v.ingredients.trim() };
      modifier((s) => {
        if (connue) s.repasPour = x.parts;
        if (!r) return s.repas.push({ id: id(), pris: {}, ...x });
        const y = trouver(s.repas, i); if (y.recette !== x.recette) y.pris = {}; Object.assign(y, x);
      });
    },
    supprimer: r && (() => { const annuler = modifier((s) => { s.repas = s.repas.filter((x) => x.id !== i); }); message('Repas supprimé', 'Annuler', annuler); }),
  });
}

export function recette(i, { parts: combien } = {}) {
  const la = () => P.recettes(etat).find((x) => x.id === i);
  let n = combien || la()?.parts || 2;
  const f = feuille(() => la()?.nom || 'Recette', () => {
    const r = la(); if (!r) return null;
    const aimee = etat.favoris.includes(i);
    return html`<div class="tete-recette"><span>${[r.minutes ? `${r.minutes} min` : '', r.vege ? 'Végé' : ''].filter(Boolean).join(' · ')}</span><button type="button" class="rond coeur ${aimee ? 'oui' : ''}" aria-label="Favorite" aria-pressed="${aimee ? 'true' : 'false'}" data-a="aimer">${icone('coeur')}</button></div>
    <div class="carte compte"><b>Pour ${n}</b><button type="button" class="rond" aria-label="Moins" data-a="moins" ${n > 1 ? '' : html`disabled`}>${icone('moins', 20)}</button><button type="button" class="rond" aria-label="Plus" data-a="plus" ${n < 12 ? '' : html`disabled`}>${icone('plus', 20)}</button></div>
    ${r.ingredients ? html`<ul class="carte ingredients">${P.pourParts(r, n).map((l) => html`<li>${P.ecrire(l)}</li>`)}</ul>` : ''}
    ${r.etapes ? html`<ol class="etapes-recette">${r.etapes.split('\n').filter((t) => t.trim()).map((t) => html`<li>${t}</li>`)}</ol>` : ''}
    ${lireLien(r.lien) ? html`<a class="lien ouvrir" href="${lireLien(r.lien)}" target="_blank" rel="noopener noreferrer">Ouvrir le lien${icone('sortir', 20)}</a>` : ''}
    <footer><button type="button" class="principal" data-a="prevoir">Prévoir</button>${r.ingredients ? html`<button type="button" class="second" data-a="acheter">Ajouter aux courses</button>` : ''}<button type="button" class="lien" data-a="modifier">Modifier</button></footer>`;
  }, {
    aimer: () => aimer(i), moins: () => { n = Math.max(1, n - 1); f.dessiner(); }, plus: () => { n = Math.min(12, n + 1); f.dessiner(); },
    prevoir: () => { const { nom } = la(); document.querySelectorAll('dialog.fenetre').forEach((d) => d.close()); repas(null, { nom, parts: Math.min(n, 6) }); },
    acheter: () => { const l = P.pourParts(la(), n).map(P.ecrire), annuler = modifier((s) => l.forEach((texte) => s.courses.push({ id: id(), texte, pris: false }))); f.fermer(); message('Ajouté aux courses', 'Annuler', annuler); },
    modifier: () => ecrireRecette(i),
  });
}

export function ecrireRecette(i) {
  const r = i && P.trouverRecette(etat, i);
  formulaire(r ? 'Recette' : 'Nouvelle recette', html`${champ('Nom', 'nom', r?.nom, 'maxlength="80"')}
    ${parts(r?.parts || 2)}
    <div class="cote">${champ('Minutes', 'minutes', r?.minutes || '', 'inputmode="numeric" maxlength="3"')}${groupe('Type', puces('vege', [['', 'Classique'], ['oui', 'Végé']], r?.vege ? 'oui' : '', 'deux', 'Type'))}</div>
    ${zone('Ingrédients', 'ingredients', r?.ingredients, '200 g de pâtes\n2 tomates')}
    ${zone('Préparation', 'etapes', r?.etapes, '')}
    ${champ('Lien', 'lien', r?.lien, 'type="url" inputmode="url" autocapitalize="off" placeholder="https://"')}`, {
    saisie: (_, form) => grandir(form),
    valider: (v) => {
      const nom = v.nom.trim(), lien = lireLien(v.lien), minutes = v.minutes.trim() ? Number(v.minutes) : 0;
      if (!nom) return 'Note un nom'; if (!Number.isInteger(minutes) || minutes < 0) return 'Vérifie les minutes'; if (lien === null) return 'Vérifie le lien';
      const meme = P.parNom(etat, nom); if (meme && meme.id !== i) return 'Ce nom existe déjà';
      const x = { nom, minutes, parts: Number(v.parts) || r?.parts || 2, vege: v.vege === 'oui', saison: r?.saison || '', ingredients: v.ingredients.trim(), etapes: v.etapes.trim(), lien };
      modifier((s) => {
        const y = r && trouver(s.recettes, i); if (y) return Object.assign(y, x);
        const n = r ? i : id(); s.recettes.push({ id: n, ...x }); if (!r) s.favoris.push(n);
      });
    },
    supprimer: r && (() => { const annuler = modifier((s) => { s.cachees.push(i); }); message('Recette supprimée', 'Annuler', annuler); }),
  });
}

export function article(c) {
  const la = () => { const l = P.courses(etat, aujourdhui()); return [...l.rayons.flatMap((r) => r.articles), ...l.panier].find((a) => a.cle === c); };
  const a = la(); if (!a) return;
  const seul = a.sources.length === 1 && a.sources[0].course, pour = [...new Set(a.sources.map((s) => s.pour).filter(Boolean))];
  formulaire(a.nom, html`${seul ? champ('Article', 'texte', trouver(etat.courses, seul).texte, 'maxlength="80"') : pour.length ? html`<p class="petit">${pour.join(' · ')}</p>` : ''}
    ${groupe('Rayon', puces('rayon', Object.entries(P.RAYONS), P.rayonDe(etat, a.nom), 'deux', 'Rayon'))}`, {
    valider: (v) => {
      const texte = seul ? v.texte.trim() : ''; if (seul && !P.lire(texte).nom) return 'Note un article';
      const nom = seul ? P.lire(texte).nom : a.nom;
      modifier((s) => { if (seul) trouver(s.courses, seul).texte = texte; if (v.rayon !== P.rayonDe(s, nom)) s.rayons[P.cle(nom)] = v.rayon; });
    },
    supprimer: () => { const annuler = modifier((s) => P.marquer(s, a, 2)); message('Article retiré', 'Annuler', annuler); },
  });
}
