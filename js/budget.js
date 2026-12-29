// Tous les calculs du budget. Aucun affichage ici, pour pouvoir les tester.
import { ajouterMois, joursDuMois, moisDe } from './dates.js';

export const arrondi = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const somme = (liste, f) => arrondi(liste.reduce((t, x) => t + f(x), 0));

// Un montant garde son historique : { '2027-01': 220, '2027-04': 250 }.
// Il vaut pour son mois et tous les suivants, jusqu'au prochain changement.
export function valeur(montants, mois) {
  let cle = null;
  for (const m in montants) if (m <= mois && (cle === null || m > cle)) cle = m;
  return cle === null ? 0 : montants[cle];
}
// Changer un mois passé ne touche pas aux mois d'après.
export function poser(montants, mois, montant, moisCourant) {
  const suivant = ajouterMois(mois, 1);
  if (mois < moisCourant && !(suivant in montants)) montants[suivant] = valeur(montants, mois);
  montants[mois] = montant;
}
export function augmenter(montants, mois, plus) {
  const base = valeur(montants, mois);
  for (const m in montants) if (m > mois) montants[m] = Math.max(0, arrondi(montants[m] + plus));
  montants[mois] = Math.max(0, arrondi(base + plus));
}

const actif = (debut, fin, mois) => debut <= mois && (!fin || mois < fin);

// ---- Revenus
export const estCompte = (r) => !(r.type === 'apl' && r.verse === 'proprio');
export const revenuActif = (r, mois) => actif(r.debut, r.fin, mois);
export const revenus = (s, mois) => somme(s.revenus.filter((r) => estCompte(r) && revenuActif(r, mois)), (r) => valeur(r.montants, mois));
export const aplProprio = (s, mois) => somme(s.revenus.filter((r) => !estCompte(r) && revenuActif(r, mois)), (r) => valeur(r.montants, mois));

// ---- Dépenses
export const depensesDuMois = (s, mois) => s.depenses.filter((d) => moisDe(d.date) === mois);
export const depenseDans = (s, id, mois) => somme(depensesDuMois(s, mois).filter((d) => d.enveloppe === id), (d) => d.montant);

// ---- Enveloppes
export function enveloppeActive(s, e, mois) {
  const debut = e.logement && s.logement.mois > e.debut ? s.logement.mois : e.debut;
  return actif(debut, e.fin, mois);
}
export function prevu(s, e, mois) {
  if (!enveloppeActive(s, e, mois)) return 0;
  const v = valeur(e.montants, mois);
  return e.role === 'loyer' ? Math.max(0, arrondi(v - aplProprio(s, mois))) : v;
}
export const enveloppesDuMois = (s, mois, groupe) => s.enveloppes
  .filter((e) => (!groupe || e.groupe === groupe) && (enveloppeActive(s, e, mois) || depenseDans(s, e.id, mois) > 0))
  .map((e) => { const p = prevu(s, e, mois), d = depenseDans(s, e.id, mois); return { e, prevu: p, depense: d, reste: arrondi(p - d) }; });
export const totalPrevu = (s, mois) => arrondi(somme(s.enveloppes, (e) => prevu(s, e, mois)) + (s.emm.parMois[mois] || 0));
export const depassement = (s, mois) => Math.max(0, arrondi(totalPrevu(s, mois) - revenus(s, mois)));

// Le mois le plus serré à partir de celui-ci (loyer qui commence, aide qui s'arrête…).
export function plusSerre(s, mois) {
  const dates = new Set([mois, s.logement.mois]);
  s.revenus.forEach((r) => { dates.add(r.debut); if (r.fin) dates.add(r.fin); Object.keys(r.montants).forEach((m) => dates.add(m)); });
  s.enveloppes.forEach((e) => { dates.add(e.debut); if (e.fin) dates.add(e.fin); Object.keys(e.montants).forEach((m) => dates.add(m)); });
  Object.keys(s.emm.parMois).forEach((m) => { dates.add(m); dates.add(ajouterMois(m, 1)); });
  let pire = null;
  for (const m of [...dates].filter((d) => d && d >= mois).sort()) {
    const libre = arrondi(revenus(s, m) - totalPrevu(s, m));
    if (!pire || libre < pire.libre) pire = { mois: m, libre };
  }
  return pire;
}

// Ce qu'il lui reste à dépenser : les enveloppes variables, moins les charges fixes plus chères que prévu.
export function reste(s, mois) {
  const variables = somme(enveloppesDuMois(s, mois, 'variable'), (l) => l.reste);
  const surplus = somme(enveloppesDuMois(s, mois, 'fixe'), (l) => Math.max(0, -l.reste));
  return arrondi(variables - surplus);
}
export function parJour(s, jour) {
  const mois = moisDe(jour), jours = joursDuMois(mois) - Number(jour.slice(8)) + 1;
  return Math.max(0, Math.floor(reste(s, mois) / jours));
}
// Les achats payés avec l'enveloppe Emménagement viennent d'argent déjà mis de côté.
export const depenseTotale = (s, mois) => somme(depensesDuMois(s, mois).filter((d) => d.enveloppe !== 'emm'), (d) => d.montant);

// ---- Épargne
export const misDeCote = (s, mois) => somme(s.versements.filter((v) => moisDe(v.date) === mois), (v) => v.montant);
export function epargne(s, mois) {
  const p = somme(s.enveloppes.filter((e) => e.groupe === 'epargne'), (e) => prevu(s, e, mois));
  const mis = misDeCote(s, mois);
  const avant = ajouterMois(mois, -1);
  // Le premier mois est souvent entamé, et un mois sans aucune dépense notée ne prouve rien : on ne reporte pas.
  const suivi = avant > s.debut && enveloppesDuMois(s, avant, 'variable').some((l) => l.depense > 0);
  const report = suivi ? Math.max(0, reste(s, avant)) : 0;
  const libre = Math.max(0, arrondi(revenus(s, mois) - totalPrevu(s, mois)));
  return { prevu: p, mis, aFaire: Math.max(0, arrondi(p - mis)), possible: Math.max(0, arrondi(libre + report - Math.max(0, mis - p))) };
}
export const totalLivrets = (s) => somme(s.livrets, (l) => l.montant);

// ---- Emménagement
export const avantEmmenagement = (s, mois) => mois < s.logement.mois;
export const futurLoyer = (s) => somme(s.enveloppes.filter((e) => e.logement && enveloppeActive(s, e, s.logement.mois)), (e) => prevu(s, e, s.logement.mois));
export const cagnotte = (s, mois) => arrondi(
  Object.entries(s.emm.parMois).reduce((t, [m, v]) => t + (m <= mois ? v : 0), 0)
  - somme(s.depenses.filter((d) => d.enveloppe === 'emm' && moisDe(d.date) <= mois), (d) => d.montant));
export const objectifEmm = (s) => somme(s.emm.objectifs, (o) => o.montant);

// ---- Propositions
const BASE = { courses: 220, essence: 120, loisirs: 90, sante: 40, vetements: 40, imprevus: 65, epargne: 180 };
const MINI = { courses: 150, essence: 80, loisirs: 30, sante: 20, vetements: 10, imprevus: 30, epargne: 30 };
const PLUS = { courses: 0.1, essence: 0, loisirs: 0.2, sante: 0, vetements: 0.1, imprevus: 0.1, epargne: 0.5 };
const NOMS = { courses: 'Courses', essence: 'Essence', loisirs: 'Loisirs et sorties', sante: 'Santé et beauté', vetements: 'Vêtements', imprevus: 'Imprévus', epargne: 'Épargne' };
const totalDe = (o) => Object.values(o).reduce((a, b) => a + b, 0);
const a5 = (n) => Math.max(0, Math.floor(n / 5 + 1e-9) * 5);

export function proposer(revenu, loyer, { elecComprise = true, eauComprise = true } = {}) {
  const fixes = [
    { nom: 'Loyer', role: 'loyer', logement: true, montant: loyer },
    { nom: 'Assurance voiture', montant: 70 },
    { nom: 'Téléphone et internet', montant: 35 },
    { nom: 'Assurance habitation', role: 'assurance', logement: true, montant: 10 },
    { nom: 'Abonnements', montant: 15 },
  ];
  if (!elecComprise) fixes.push({ nom: 'Électricité', role: 'elec', logement: true, montant: 50 });
  if (!eauComprise) fixes.push({ nom: 'Eau', role: 'eau', logement: true, montant: 20 });
  const dispo = Math.max(0, arrondi(revenu - fixes.reduce((t, f) => t + f.montant, 0)));
  const base = totalDe(BASE), mini = totalDe(MINI), parts = {};
  for (const k in BASE) {
    if (dispo >= base) parts[k] = a5(BASE[k] + (dispo - base) * PLUS[k]);
    else if (dispo >= mini) parts[k] = a5(MINI[k] + (BASE[k] - MINI[k]) * (dispo - mini) / (base - mini));
    else parts[k] = a5(MINI[k] * dispo / mini);
  }
  parts.epargne = arrondi(parts.epargne + dispo - totalDe(parts)); // les centimes et arrondis vont à l'épargne
  return [
    ...fixes.map((f) => ({ ...f, groupe: 'fixe' })),
    ...Object.keys(BASE).map((k) => ({ nom: NOMS[k], role: k, groupe: k === 'epargne' ? 'epargne' : 'variable', montant: parts[k] })),
  ];
}

// Une nouvelle aide : la moitié en épargne, le reste en courses et loisirs.
export function proposerAide(montant, enveloppes) {
  const parts = Object.fromEntries(enveloppes.map((e) => [e.id, 0]));
  const ep = enveloppes.find((e) => e.groupe === 'epargne'), autres = enveloppes.filter((e) => e.groupe === 'variable');
  const choix = [autres.find((e) => e.role === 'courses'), autres.find((e) => e.role === 'loisirs')].filter(Boolean);
  if (!choix.length && autres.length) choix.push(autres[0]);
  let libre = montant;
  const donner = (e, v) => { const x = Math.min(libre, Math.max(0, v)); parts[e.id] = arrondi(parts[e.id] + x); libre = arrondi(libre - x); };
  if (!ep && !choix.length) return parts;
  if (ep) donner(ep, choix.length ? Math.round(montant / 20) * 10 : montant);
  const part = Math.floor(libre / choix.length / 10) * 10;
  choix.forEach((e) => donner(e, part));
  donner(ep || choix[0], libre);
  return parts;
}
