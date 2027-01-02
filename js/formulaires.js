// Les fenêtres d'ajout et de modification, partagées entre les pages.
import { etat, modifier } from './stockage.js';
import { id } from './etat.js';
import * as B from './budget.js';
import { aujourdhui, ajouterJours, moisDe, moisSeul } from './dates.js';
import { html, euros, nombre, champ, champMontant, champDate, grandMontant, puces, groupe, choixMois, formulaire, feuille, confirmer, message, lireMontant, titre, icone } from './ui.js';
import { ajouterAuCalendrier } from './calendrier.js';
import { RYTHMES, JOURS } from './menage.js';

const trouver = (liste, i) => liste.find((x) => x.id === i);
const retirer = (liste, i) => { const k = liste.findIndex((x) => x.id === i); if (k >= 0) liste.splice(k, 1); };
const effacer = (liste, i, texte) => { const annuler = modifier((s) => retirer(s[liste], i)); message(texte, 'Annuler', annuler); };
const moisCourant = () => moisDe(aujourdhui());

// ---- Bouton « Ajouter »
export const ajouter = () => depense(null, { rapide: true });
const genres = (actif) => html`<div class="segment" role="group" aria-label="Quoi ajouter">${[['depense', 'Dépense'], ['tache', 'Tâche'], ['rdv', 'Rendez-vous']].map(([g, t]) => html`<button type="button" class="${g === actif ? 'actif' : ''}" aria-pressed="${g === actif ? 'true' : 'false'}" data-a="vers" data-i="${g}">${t}</button>`)}</div>`;
const vers = (ouvrir) => ({ vers: (g, b) => { b.closest('dialog').close(); ({ depense, tache, rdv })[g](null, { rapide: true }); }, ...ouvrir });

export function depense(i, { rapide, enveloppe, mois, montant: propose, libelle, fait } = {}) {
  const d = i && trouver(etat.depenses, i), jour = aujourdhui(), hier = ajouterJours(jour, -1);
  const m = d ? moisDe(d.date) : mois || moisDe(jour);
  const lignes = B.enveloppesDuMois(etat, m, 'variable');
  const options = lignes.map((l) => [l.e.id, l.e.nom, euros(l.reste)]);
  const pot = B.cagnotte(etat, m);
  if (pot > 0 || B.avantEmmenagement(etat, m) || d?.enveloppe === 'emm') options.push(['emm', 'Emménagement', euros(pot)]);
  const autre = d?.enveloppe || enveloppe;
  if (autre && !options.some(([v]) => v === autre)) { const e = trouver(etat.enveloppes, autre); if (e) options.push([e.id, e.nom]); }
  const date = d?.date || (m === moisDe(jour) ? jour : `${m}-01`);
  const quand = date === jour ? 'jour' : date === hier ? 'hier' : 'autre';
  const signe = d?.montant < 0 ? -1 : 1; // un remboursement reste un remboursement
  formulaire(d ? d.libelle || 'Dépense' : libelle || 'Ajouter', html`${rapide ? genres('depense') : ''}${grandMontant('montant', d ? Math.abs(d.montant) : propose)}
    ${puces('enveloppe', options, autre, 'deux hautes', 'Enveloppe')}
    ${puces('quand', [['jour', 'Aujourd’hui'], ['hier', 'Hier'], ['autre', 'Autre date']], quand, 'trois', 'Date')}
    <div data-autre>${champDate('Date', 'date', date)}</div>`, {
    actions: vers({}),
    saisie: (v, form) => { form.querySelector('[data-autre]').hidden = v.quand !== 'autre'; },
    valider: (v) => {
      const montant = lireMontant(v.montant), quel = v.quand === 'jour' ? jour : v.quand === 'hier' ? hier : v.date;
      if (!(montant > 0)) return 'Note un montant';
      if (!v.enveloppe) return 'Choisis une enveloppe';
      if (!quel) return 'Choisis une date';
      modifier((s) => { if (d) { if (d.cle && d.enveloppe !== v.enveloppe) s.regles[d.cle] = v.enveloppe; Object.assign(trouver(s.depenses, i), { montant: montant * signe, enveloppe: v.enveloppe, date: quel, auto: false }); } else { const nouveau = id(); s.depenses.push({ id: nouveau, montant, enveloppe: v.enveloppe, date: quel, source: 'main', ...(libelle ? { libelle } : {}) }); fait?.(s, nouveau); } });
      const l = B.enveloppesDuMois(etat, moisDe(quel)).find((x) => x.e.id === v.enveloppe);
      if (l?.e.groupe === 'variable') message(l.reste < 0 ? `${l.e.nom} : ${euros(-l.reste)} de trop` : `${l.e.nom} : reste ${euros(l.reste)}`);
    },
    supprimer: d && (() => effacer('depenses', i, 'Dépense supprimée')),
  });
}

export function tache(i, { rapide, theme } = {}) {
  const t = i && trouver(etat.taches, i);
  formulaire(t ? 'Tâche' : 'Ajouter', html`${rapide ? genres('tache') : ''}${champ('Tâche', 'titre', t?.titre)}
    ${etat.themes.length ? groupe('Thème', puces('theme', etat.themes.map((x) => [x.id, x.nom]), t?.theme || theme || etat.themes[0].id, 'libres', 'Thème')) : ''}
    ${champDate('Date', 'date', t?.date)}`, {
    actions: vers({}),
    valider: (v) => {
      const nom = v.titre.trim(); if (!nom) return 'Note la tâche';
      modifier((s) => { const x = { titre: nom, theme: v.theme || null, date: v.date || null }; if (t) Object.assign(trouver(s.taches, i), x); else s.taches.push({ id: id(), faite: null, ...x }); });
    },
    supprimer: t && (() => effacer('taches', i, 'Tâche supprimée')),
  });
}
export const cocherTache = (i) => modifier((s) => { const t = trouver(s.taches, i); t.faite = t.faite ? null : aujourdhui(); });

export function rdv(i, { rapide, date } = {}) {
  const r = i && trouver(etat.rdv, i);
  formulaire(r ? 'Rendez-vous' : 'Ajouter', html`${rapide ? genres('rdv') : ''}${champ('Titre', 'titre', r?.titre)}
    <div class="cote">${champDate('Date', 'date', r?.date || date || aujourdhui())}${champ('Heure', 'heure', r?.heure, 'type="time"')}</div>
    ${champ('Lieu', 'lieu', r?.lieu)}${champ('Note', 'note', r?.note)}`, {
    actions: vers({ calendrier: () => ajouterAuCalendrier(trouver(etat.rdv, i)) }),
    bas: r ? html`<button type="button" class="second" data-a="calendrier">${icone('agenda', 20)}Ajouter au calendrier</button>` : '',
    valider: (v) => {
      const nom = v.titre.trim(); if (!nom) return 'Note un titre'; if (!v.date) return 'Choisis une date';
      const x = { titre: nom, date: v.date, heure: v.heure || '', lieu: v.lieu.trim(), note: v.note.trim() }, nouveau = id();
      modifier((s) => { if (r) Object.assign(trouver(s.rdv, i), x); else s.rdv.push({ id: nouveau, ...x }); });
      if (!r) message('Rendez-vous noté', 'Ajouter au calendrier', () => ajouterAuCalendrier(trouver(etat.rdv, nouveau)), 9000);
    },
    supprimer: r && (() => effacer('rdv', i, 'Rendez-vous supprimé')),
  });
}

export function habitude(i) {
  const h = i && trouver(etat.habitudes, i);
  formulaire(h ? 'Habitude' : 'Nouvelle habitude', html`${champ('Nom', 'nom', h?.nom, 'maxlength="30"')}
    ${groupe('Fois par semaine', puces('fois', [1, 2, 3, 4, 5, 6, 7].map((n) => [n, n]), h?.fois || 3, 'sept', 'Fois par semaine'))}`, {
    valider: (v) => { const nom = v.nom.trim(); if (!nom) return 'Note un nom'; modifier((s) => { if (h) Object.assign(trouver(s.habitudes, i), { nom, fois: Number(v.fois) }); else s.habitudes.push({ id: id(), nom, fois: Number(v.fois), faits: {} }); }); },
    supprimer: h && (() => effacer('habitudes', i, 'Habitude supprimée')),
  });
}
export const cocherHabitude = (i, jour) => modifier((s) => { const f = trouver(s.habitudes, i).faits; if (f[jour]) delete f[jour]; else f[jour] = 1; });

export function menage(i, { rythme, jour } = {}) {
  const t = i && trouver(etat.menage, i), choisis = t ? t.jours : jour ? [Number(jour)] : [];
  formulaire(t ? 'Tâche' : 'Nouvelle tâche', html`${champ('Tâche', 'nom', t?.nom, 'maxlength="60"')}
    ${groupe('Quand', puces('rythme', Object.entries(RYTHMES), t?.rythme || rythme || 'semaine', 'deux', 'Quand'))}
    <div data-jours>${groupe('Jours', html`<div class="puces sept" role="group" aria-label="Jours">${JOURS.map((nom, n) => html`<label class="puce"><input type="checkbox" name="jours" value="${n}" aria-label="${nom}" ${choisis.includes(n) ? html`checked` : ''}><span>${nom[0]}</span></label>`)}</div>`)}</div>`, {
    saisie: (v, form) => { form.querySelector('[data-jours]').hidden = v.rythme !== 'semaine'; },
    valider: (v, form) => {
      const nom = v.nom.trim(), jours = v.rythme === 'semaine' ? [...form.querySelectorAll('[name=jours]:checked')].map((x) => Number(x.value)) : [];
      if (!nom) return 'Note la tâche'; if (v.rythme === 'semaine' && !jours.length) return 'Choisis un jour';
      modifier((s) => { const x = { nom, rythme: v.rythme, jours }; if (t) Object.assign(trouver(s.menage, i), x); else s.menage.push({ id: id(), faits: {}, ...x }); });
    },
    supprimer: t && (() => effacer('menage', i, 'Tâche supprimée')),
  });
}

export function theme(i) {
  const t = i && trouver(etat.themes, i);
  formulaire(t ? 'Thème' : 'Nouveau thème', champ('Nom', 'nom', t?.nom, 'maxlength="24"'), {
    valider: (v) => { const nom = v.nom.trim(); if (!nom) return 'Note un nom'; modifier((s) => { if (t) trouver(s.themes, i).nom = nom; else s.themes.push({ id: id(), nom }); }); },
    supprimer: t && (() => { const annuler = modifier((s) => { retirer(s.themes, i); s.taches.forEach((x) => { if (x.theme === i) x.theme = null; }); }); message('Thème supprimé', 'Annuler', annuler); }),
  });
}

// ---- Enveloppes
export const alerteTotal = async (essai, mois) => {
  const copie = structuredClone(etat); essai(copie);
  const apres = B.plusSerre(copie, mois), avant = B.plusSerre(etat, mois);
  return apres.libre < 0 && apres.libre < avant.libre
    ? confirmer(`${euros(-apres.libre)} de trop${apres.mois > mois ? ` dès ${moisSeul(apres.mois)}` : ''}`, 'Tes enveloppes dépassent tes revenus.', 'Garder quand même') : true;
};
export function enveloppe(i, mois) {
  const e = i && trouver(etat.enveloppes, i);
  const apl = e?.role === 'loyer' ? B.aplProprio(etat, mois) : 0;
  const depenses = e ? B.depensesDuMois(etat, mois).filter((d) => d.enveloppe === i) : [];
  const appliquer = (v, montant) => (s) => {
    if (e) { const x = trouver(s.enveloppes, i); x.nom = v.nom.trim(); if (B.valeur(x.montants, mois) !== montant) B.poser(x.montants, mois, montant, moisCourant()); }
    else s.enveloppes.push({ id: id(), nom: v.nom.trim(), groupe: v.groupe, role: null, logement: false, debut: mois, montants: { [mois]: montant } });
  };
  const f = formulaire(e ? e.nom : 'Nouvelle enveloppe', html`${champ('Nom', 'nom', e?.nom, 'maxlength="30"')}
    ${champMontant('Prévu par mois', 'montant', e ? B.valeur(e.montants, mois) : null)}
    ${apl ? html`<p class="info">${euros(B.prevu(etat, e, mois))} avec l’APL</p>` : ''}
    ${e ? '' : puces('groupe', [['variable', 'Variable'], ['fixe', 'Fixe']], 'variable', 'deux', 'Type')}
    <p class="info" data-libre></p>
    ${depenses.length ? html`<div class="carte lignes">${depenses.map((d) => html`<button type="button" class="ligne" data-a="depense" data-i="${d.id}"><span class="petit date">${Number(d.date.slice(8))} ${moisSeul(moisDe(d.date))}</span><b>${euros(d.montant)}</b></button>`)}</div>` : ''}`, {
    actions: { depense: (x) => { f.fermer(); depense(x); } },
    saisie: (v, form) => {
      const montant = lireMontant(v.montant), copie = structuredClone(etat), p = form.querySelector('[data-libre]');
      if (Number.isNaN(montant)) { p.textContent = ''; return; }
      appliquer({ nom: 'x', groupe: 'variable', ...v }, montant)(copie);
      const { libre } = B.plusSerre(copie, mois);
      p.textContent = libre < 0 ? `${euros(-libre)} de trop` : libre > 0 ? `${euros(libre)} à répartir` : 'Tout est réparti';
      p.classList.toggle('danger', libre < 0);
    },
    valider: async (v) => {
      const montant = lireMontant(v.montant); if (!v.nom.trim()) return 'Note un nom'; if (Number.isNaN(montant)) return 'Note un montant';
      if (!(await alerteTotal(appliquer(v, montant), mois))) return false;
      modifier(appliquer(v, montant));
    },
    supprimer: e && e.groupe !== 'epargne' && (() => { const annuler = modifier((s) => supprimerEnveloppe(s, i, mois)); message('Enveloppe supprimée', 'Annuler', annuler); }),
  });
}
// Les mois passés gardent l'enveloppe. Sans aucune dépense et créée ce mois-ci, elle disparaît vraiment.
export function supprimerEnveloppe(s, i, mois) {
  const e = trouver(s.enveloppes, i);
  if (e.debut >= mois && !s.depenses.some((d) => d.enveloppe === i)) retirer(s.enveloppes, i); else e.fin = mois;
}
export function payer(i, mois) {
  const deja = etat.depenses.filter((d) => d.enveloppe === i && moisDe(d.date) === mois);
  if (deja.some((d) => !d.auto)) return enveloppe(i, mois);
  const e = trouver(etat.enveloppes, i), jour = aujourdhui();
  const date = moisDe(jour) === mois ? jour : `${mois}-01`;
  modifier((s) => { if (deja.length) s.depenses = s.depenses.filter((d) => !deja.some((x) => x.id === d.id)); else if (B.prevu(etat, e, mois) > 0) s.depenses.push({ id: id(), montant: B.prevu(etat, e, mois), enveloppe: i, date, source: 'main', auto: true }); });
}

// ---- Épargne
export function mettreDeCote(montant, mois) {
  const date = mois === moisCourant() ? aujourdhui() : `${mois}-01`;
  formulaire('Mettre de côté', html`${grandMontant('montant', montant || null)}
    ${etat.livrets.length ? puces('livret', [...etat.livrets.map((l) => [l.id, l.nom]), ['', 'Sans livret']], etat.livrets[0].id, 'deux', 'Livret') : ''}`, {
    valider: (v) => { const m = lireMontant(v.montant); if (!(m > 0)) return 'Note un montant'; modifier((s) => { s.versements.push({ id: id(), date, montant: m, livret: v.livret || null }); const l = trouver(s.livrets, v.livret); if (l) l.montant = B.arrondi(l.montant + m); }); },
  });
}
export function versements(mois) {
  const liste = () => etat.versements.filter((v) => moisDe(v.date) === mois);
  feuille('Mis de côté', () => (liste().length ? html`<div class="carte lignes">${liste().map((v) => html`<div class="ligne"><span>${Number(v.date.slice(8))} ${moisSeul(mois)}<small>${trouver(etat.livrets, v.livret)?.nom || ''}</small></span><b>${euros(v.montant)}</b><button type="button" class="lien danger" data-a="retirer" data-i="${v.id}">Retirer</button></div>`)}</div>` : null), {
    retirer: (i) => modifier((s) => { const v = trouver(s.versements, i), l = trouver(s.livrets, v.livret); if (l) l.montant = Math.max(0, B.arrondi(l.montant - v.montant)); retirer(s.versements, i); }),
  });
}
export function livret(i) {
  const l = i && trouver(etat.livrets, i);
  formulaire(l ? 'Livret' : 'Nouveau livret', html`${champ('Nom', 'nom', l?.nom, 'maxlength="30" placeholder="Livret A"')}${champMontant('Montant', 'montant', l?.montant)}`, {
    valider: (v) => { const montant = lireMontant(v.montant || '0'); if (!v.nom.trim()) return 'Note un nom'; if (Number.isNaN(montant)) return 'Note un montant'; modifier((s) => { if (l) Object.assign(trouver(s.livrets, i), { nom: v.nom.trim(), montant }); else s.livrets.push({ id: id(), nom: v.nom.trim(), montant }); }); },
    supprimer: l && (() => effacer('livrets', i, 'Livret supprimé')),
  });
}

// ---- Emménagement
export const choisirCagnotte = (mois, montant) => modifier((s) => { if (montant > 0) s.emm.parMois[mois] = montant; else delete s.emm.parMois[mois]; });
export function autreCagnotte(mois) {
  formulaire('Emménagement', grandMontant('montant', etat.emm.parMois[mois]), { valider: (v) => { const m = lireMontant(v.montant || '0'); if (Number.isNaN(m)) return 'Note un montant'; choisirCagnotte(mois, m); } });
}
export function objectif(i) {
  const o = i && trouver(etat.emm.objectifs, i);
  formulaire(o ? o.nom : 'À prévoir', html`${champ('Nom', 'nom', o?.nom, 'maxlength="30"')}${champMontant('Montant', 'montant', o?.montant)}`, {
    valider: (v) => { const montant = lireMontant(v.montant || '0'); if (!v.nom.trim()) return 'Note un nom'; if (Number.isNaN(montant)) return 'Note un montant'; modifier((s) => { if (o) Object.assign(trouver(s.emm.objectifs, i), { nom: v.nom.trim(), montant }); else s.emm.objectifs.push({ id: id(), nom: v.nom.trim(), montant }); }); },
    supprimer: o && (() => { const annuler = modifier((s) => retirer(s.emm.objectifs, i)); message('Supprimé', 'Annuler', annuler); }),
  });
}

// ---- Revenus et logement
export const TYPES = { salaire: 'Salaire', prime: 'Prime d’activité', apl: 'APL', autre: 'Autre' };
export const nomRevenu = (r) => r.nom || TYPES[r.type];
export function revenusEtLogement() {
  const mois = moisCourant(), charge = (role) => etat.enveloppes.find((e) => e.role === role && !e.fin);
  const f = feuille('Revenus', () => {
    const loyer = charge('loyer');
    return html`<div class="carte lignes">${etat.revenus.filter((r) => !r.fin || r.fin > mois).map((r) => html`<button type="button" class="ligne" data-a="revenu" data-i="${r.id}"><span>${nomRevenu(r)}${r.debut > mois ? html`<small>dès ${moisSeul(r.debut)}</small>` : B.estCompte(r) ? '' : html`<small>au propriétaire</small>`}</span><b>${euros(B.valeur(r.montants, r.debut > mois ? r.debut : mois))}</b>${icone('droite', 18)}</button>`)}</div>
    <button type="button" class="principal" data-a="revenu">${icone('plus')}Revenu ou aide</button>
    ${titre('Logement')}<div class="carte lignes">
      <label class="ligne"><span>Emménagement</span>${choixMois('emm', etat.logement.mois, etat.debut, 30)}</label>
      <button type="button" class="ligne" data-a="loyer"><span>Loyer</span><b>${loyer ? euros(B.valeur(loyer.montants, mois)) : '0 €'}</b>${icone('droite', 18)}</button>
      ${[['elec', 'Électricité'], ['eau', 'Eau']].map(([r, n]) => html`<button type="button" class="ligne" data-a="charge" data-i="${r}"><span>${n}</span><b>${charge(r) ? euros(B.valeur(charge(r).montants, mois)) : 'comprise'}</b>${icone('droite', 18)}</button>`)}
    </div>`;
  }, {
    revenu: (i) => revenu(i),
    loyer: () => { const e = charge('loyer'); if (e) enveloppe(e.id, mois); else creerCharge('loyer', 'Loyer'); },
    charge: (r) => { const e = charge(r), nom = r === 'elec' ? 'Électricité' : 'Eau'; if (e) enveloppe(e.id, mois); else creerCharge(r, nom); },
  });
  f.d.addEventListener('change', (e) => { if (e.target.name === 'emm') modifier((s) => { s.logement.mois = e.target.value; }); });
}
function creerCharge(role, nom) {
  const mois = moisCourant();
  formulaire(nom, champMontant('Par mois', 'montant', null), { valider: async (v) => {
    const m = lireMontant(v.montant); if (!(m > 0)) return 'Note un montant';
    const f = (s) => s.enveloppes.push({ id: id(), nom, groupe: 'fixe', role, logement: true, debut: mois, montants: { [mois]: m } });
    if (!(await alerteTotal(f, mois))) return false;
    modifier(f);
  } });
}
export function revenu(i) {
  const r = i && trouver(etat.revenus, i), mois = moisCourant();
  const lu = (v) => ({ type: v.type, nom: v.type === 'autre' ? v.nom.trim() : '', verse: v.type === 'apl' ? v.verse : 'moi', debut: v.debut });
  formulaire(r ? nomRevenu(r) : 'Nouveau revenu', html`${puces('type', Object.entries(TYPES), r?.type || 'prime', 'deux', 'Type')}
    <div data-nom>${champ('Nom', 'nom', r?.nom, 'maxlength="30"')}</div>
    ${grandMontant('montant', r ? B.valeur(r.montants, r.debut > mois ? r.debut : mois) : null, 'Montant par mois')}
    ${groupe('À partir de', choixMois('debut', r?.debut || mois, etat.debut, 24, 'large'))}
    <div data-verse>${groupe('Versée', puces('verse', [['moi', 'Sur mon compte'], ['proprio', 'Au propriétaire']], r?.verse || 'moi', 'deux', 'Versée'))}</div>
    <div class="info-rose" data-loyer hidden></div>`, {
    bouton: r ? 'Enregistrer' : 'Continuer',
    saisie: (v, form) => {
      form.querySelector('[data-nom]').hidden = v.type !== 'autre'; form.querySelector('[data-verse]').hidden = v.type !== 'apl';
      const zone = form.querySelector('[data-loyer]'), m = lireMontant(v.montant), loyer = etat.enveloppes.find((e) => e.role === 'loyer' && !e.fin);
      zone.hidden = !(v.type === 'apl' && v.verse === 'proprio' && m > 0 && loyer);
      if (!zone.hidden) { const base = B.valeur(loyer.montants, v.debut); zone.innerHTML = html`<span>Loyer</span><s>${euros(base)}</s><b>${euros(Math.max(0, B.arrondi(base - m)))}</b>`; }
    },
    valider: (v) => {
      const montant = lireMontant(v.montant); if (!(montant > 0)) return 'Note un montant'; if (v.type === 'autre' && !v.nom.trim()) return 'Note un nom';
      const x = lu(v);
      if (r) { modifier((s) => { const y = trouver(s.revenus, i), m = x.debut > mois ? x.debut : mois; if (!Object.keys(y.montants).some((k) => k <= x.debut)) y.montants[x.debut] = y.montants[Object.keys(y.montants).sort()[0]]; Object.assign(y, x); if (B.valeur(y.montants, m) !== montant) y.montants[m] = montant; });
        const { libre } = B.plusSerre(etat, mois); if (libre < 0) message(`Enveloppes : ${euros(-libre)} de trop`); return; }
      let plus = montant, des = x.debut;
      if (x.verse === 'proprio') { const l = etat.enveloppes.find((e) => e.role === 'loyer' && !e.fin); if (etat.logement.mois > des) des = etat.logement.mois; plus = l ? Math.min(montant, B.prevu(etat, l, des)) : 0; }
      modifier((s) => s.revenus.push({ id: id(), ...x, montants: { [x.debut]: montant } }));
      if (plus > 0) repartir(plus, des, x.nom || TYPES[x.type]);
    },
    supprimer: r && (() => { const annuler = modifier((s) => { if (r.debut >= mois) retirer(s.revenus, i); else trouver(s.revenus, i).fin = mois; }); const { libre } = B.plusSerre(etat, mois); message(libre < 0 ? `Enveloppes : ${euros(-libre)} de trop` : 'Revenu supprimé', 'Annuler', annuler); }),
  });
}
export function repartir(plus, mois) {
  const env = etat.enveloppes.filter((e) => e.groupe !== 'fixe' && B.enveloppeActive(etat, e, mois)).sort((a, b) => (b.groupe === 'epargne') - (a.groupe === 'epargne'));
  if (!env.length) return;
  const partout = B.proposerAide(plus, env), ep = env.find((e) => e.groupe === 'epargne');
  const epargne = Object.fromEntries(env.map((e) => [e.id, e === ep ? plus : 0]));
  let parts = { ...partout };
  const libre = () => B.arrondi(plus - Object.values(parts).reduce((a, b) => a + b, 0)), pareil = (o) => env.every((e) => o[e.id] === parts[e.id]);
  const f = feuille(`+ ${euros(plus)} dès ${moisSeul(mois)}`, () => html`
    <div class="segment deux">${[['partout', 'Un peu partout', partout], ['epargne', 'Tout en épargne', epargne]].filter(([k]) => ep || k === 'partout').map(([k, t, o]) => html`<button type="button" class="${pareil(o) ? 'actif' : ''}" data-a="${k}">${t}</button>`)}</div>
    <div class="carte lignes">${env.map((e) => html`<div class="ligne"><span>${e.nom}<small>${euros(B.arrondi(B.valeur(e.montants, mois) + parts[e.id]))}</small></span><button type="button" class="rond" aria-label="${e.nom}, moins" data-a="moins" data-i="${e.id}">${icone('moins', 20)}</button><b class="pas">${parts[e.id] ? `+ ${nombre(parts[e.id])}` : '0'}</b><button type="button" class="rond" aria-label="${e.nom}, plus" data-a="plus" data-i="${e.id}">${icone('plus', 20)}</button></div>`)}</div>
    <footer><div class="total"><span>À répartir</span><strong>${euros(libre())}</strong></div><button type="button" class="principal" data-a="valider">Valider</button></footer>`, {
    partout: () => { parts = { ...partout }; f.dessiner(); }, epargne: () => { parts = { ...epargne }; f.dessiner(); },
    plus: (i) => { parts[i] = B.arrondi(parts[i] + Math.min(10, libre())); f.dessiner(); }, moins: (i) => { parts[i] = B.arrondi(parts[i] - Math.min(10, parts[i])); f.dessiner(); },
    valider: () => { modifier((s) => { for (const e of s.enveloppes) if (parts[e.id]) B.augmenter(e.montants, mois, parts[e.id]); }); f.fermer(); message('C’est réparti'); },
  });
}
