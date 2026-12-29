import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../js/budget.js';
import { etatNeuf, demarrer } from '../js/etat.js';
import * as D from '../js/dates.js';

// Personne et montants inventés.
const creer = (mois = '2027-01', emm = '2027-02') => {
  const s = etatNeuf();
  demarrer(s, { prenom: 'Camille', revenu: 1500, emmenagement: emm, lignes: B.proposer(1500, 615), mois });
  return s;
};
const env = (s, role) => s.enveloppes.find((e) => e.role === role);
const dep = (s, role, montant, date) => s.depenses.push({ id: String(Math.random()), enveloppe: role === 'emm' ? 'emm' : env(s, role).id, montant, date });

test('exemple 1 500 € / 615 € respecté à l’euro', () => {
  const p = Object.fromEntries(B.proposer(1500, 615).map((l) => [l.nom, l.montant]));
  assert.deepEqual(p, { Loyer: 615, 'Assurance voiture': 70, 'Téléphone et internet': 35, 'Assurance habitation': 10, Abonnements: 15,
    Courses: 220, Essence: 120, 'Loisirs et sorties': 90, 'Santé et beauté': 40, 'Vêtements': 40, 'Imprévus': 65, 'Épargne': 180 });
});
test('la proposition ne dépasse jamais les revenus et les utilise en entier', () => {
  for (let r = 800; r <= 4000; r += 37.5) for (const l of [0, 350, 615, 900]) for (const c of [true, false]) {
    const t = B.arrondi(B.proposer(r, l, { elecComprise: c, eauComprise: c }).reduce((a, x) => a + x.montant, 0));
    const fixes = l + 130 + (c ? 0 : 70);
    assert.equal(t, Math.max(r, fixes), `${r}/${l}`);
  }
});
test('électricité et eau seulement si non comprises', () => {
  assert.ok(!B.proposer(1500, 615).some((l) => l.nom === 'Électricité'));
  assert.ok(B.proposer(1500, 615, { elecComprise: false }).some((l) => l.nom === 'Électricité'));
});
test('le loyer ne compte qu’à partir de l’emménagement', () => {
  const s = creer();
  assert.equal(B.totalPrevu(s, '2027-01'), 875);
  assert.equal(B.totalPrevu(s, '2027-02'), 1500);
  assert.equal(B.futurLoyer(s), 625);
  assert.equal(B.epargne(s, '2027-01').possible, 625);
  s.emm.parMois['2027-01'] = 625;
  assert.equal(B.epargne(s, '2027-01').possible, 0);
  assert.equal(B.cagnotte(s, '2027-02'), 625);
  s.logement.mois = '2027-03';
  assert.equal(B.totalPrevu(s, '2027-02'), 875);
});
test('payer avec la cagnotte ne touche pas au reste du mois', () => {
  const s = creer(); s.emm.parMois['2027-01'] = 625;
  const avant = B.reste(s, '2027-02');
  dep(s, 'emm', 400, '2027-02-03');
  assert.equal(B.reste(s, '2027-02'), avant);
  assert.equal(B.cagnotte(s, '2027-02'), 225);
  assert.equal(B.depenseTotale(s, '2027-02'), 0);
});
test('reste à dépenser et par jour', () => {
  const s = creer();
  [['courses', 42.3, '11'], ['courses', 53.7, '06'], ['essence', 58, '08'], ['loisirs', 42, '05'], ['sante', 18, '04'], ['imprevus', 25, '03']].forEach(([r, m, j]) => dep(s, r, m, `2027-03-${j}`));
  assert.equal(B.reste(s, '2027-03'), 336);
  assert.equal(B.parJour(s, '2027-03-11'), 16);
  dep(s, 'loyer', 615, '2027-03-02');
  assert.equal(B.reste(s, '2027-03'), 336);
  dep(s, 'loyer', 5, '2027-03-02');
  assert.equal(B.reste(s, '2027-03'), 331);
});
test('une aide ne compte qu’à partir de son mois, l’APL au propriétaire baisse le loyer', () => {
  const s = creer();
  s.revenus.push({ id: 'p', type: 'prime', debut: '2027-04', montants: { '2027-04': 120 } });
  assert.equal(B.revenus(s, '2027-03'), 1500); assert.equal(B.revenus(s, '2027-04'), 1620);
  s.revenus.push({ id: 'a', type: 'apl', verse: 'proprio', debut: '2027-04', montants: { '2027-04': 180 } });
  assert.equal(B.revenus(s, '2027-04'), 1620);
  assert.equal(B.prevu(s, env(s, 'loyer'), '2027-03'), 615); assert.equal(B.prevu(s, env(s, 'loyer'), '2027-04'), 435);
});
test('répartition d’une aide : tout est distribué', () => {
  const s = creer(); const e = s.enveloppes.filter((x) => x.groupe !== 'fixe');
  for (const m of [5, 33.4, 120, 187, 250]) assert.equal(B.arrondi(Object.values(B.proposerAide(m, e)).reduce((a, b) => a + b, 0)), m);
  assert.equal(B.proposerAide(120, e)[env(s, 'epargne').id], 60);
});
test('les montants passés ne bougent pas', () => {
  const m = { '2027-01': 220 };
  B.poser(m, '2027-03', 250, '2027-03');
  assert.equal(B.valeur(m, '2027-02'), 220); assert.equal(B.valeur(m, '2027-08'), 250);
  B.poser(m, '2027-01', 200, '2027-03');
  assert.equal(B.valeur(m, '2027-01'), 200); assert.equal(B.valeur(m, '2027-02'), 220);
  B.augmenter(m, '2027-02', 10);
  assert.equal(B.valeur(m, '2027-01'), 200); assert.equal(B.valeur(m, '2027-02'), 230); assert.equal(B.valeur(m, '2027-03'), 260);
});
test('ce qui reste du mois d’avant peut être mis de côté une seule fois', () => {
  const s = creer();
  assert.equal(B.epargne(s, '2027-03').possible, 0);
  dep(s, 'courses', 533, '2027-02-10');
  assert.equal(B.reste(s, '2027-02'), 42);
  assert.deepEqual(B.epargne(s, '2027-03'), { prevu: 180, mis: 0, aFaire: 180, possible: 42 });
  s.versements.push({ id: 'v', date: '2027-03-02', montant: 200 });
  assert.deepEqual(B.epargne(s, '2027-03'), { prevu: 180, mis: 200, aFaire: 0, possible: 22 });
});
test('dates', () => {
  assert.equal(D.lundi('2027-03-11'), '2027-03-08'); assert.equal(D.lundi('2027-03-14'), '2027-03-08');
  assert.equal(D.ajouterMois('2027-12', 1), '2028-01'); assert.equal(D.ajouterMois('2027-01', -1), '2026-12');
  assert.equal(D.joursDuMois('2028-02'), 29); assert.equal(D.ajouterJours('2027-03-28', 1), '2027-03-29');
});
test('prévient dès janvier si février dépassera', () => {
  const s = creer();
  assert.deepEqual(B.plusSerre(s, '2027-01'), { mois: '2027-02', libre: 0 });
  B.poser(env(s, 'courses').montants, '2027-01', 250, '2027-01');
  assert.equal(B.depassement(s, '2027-01'), 0);
  assert.deepEqual(B.plusSerre(s, '2027-01'), { mois: '2027-02', libre: -30 });
});
