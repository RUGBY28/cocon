import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../js/budget.js';
import { etatNeuf, demarrer } from '../js/etat.js';
import { lireFichier } from '../js/releve.js';
import { ouvrirPdf } from '../js/pdf.js';
import * as T from '../js/tri.js';
import * as F from './releves-inventes.mjs';

const octets = (t) => new TextEncoder().encode(t);
const creer = () => { const s = etatNeuf(); demarrer(s, { prenom: 'Camille', revenu: 1500, emmenagement: '2027-01', lignes: B.proposer(1500, 615), mois: '2027-01' }); return s; };
const env = (s, role) => s.enveloppes.find((e) => e.role === role), nom = (s, n) => s.enveloppes.find((e) => e.nom === n);
const note = (s, role, montant, date, plus) => { const d = { id: `n${s.depenses.length}`, enveloppe: env(s, role).id, montant, date, source: 'main', ...plus }; s.depenses.push(d); return d; };
const bnp = async (s, o = F.bnpPdf()) => { const r = await lireFichier(o, '', ouvrirPdf); return { r, items: T.preparer(s, r.banque, r.format, r.lignes) }; };
const valider = (s, r, items) => T.enregistrer(s, { compte: r.banque, nom: T.BANQUES[r.banque], format: r.format, jour: '2027-04-01' }, items);
const total = (s) => [B.depenseTotale(s, '2027-03'), B.misDeCote(s, '2027-03')];
const ranger = (s, items) => { for (const l of items) if (l.etat === 'verifier' && !l.vers) T.choisir(items, l.n, env(s, 'imprevus').id); };

test('noms lisibles', () => {
  for (const [l, n] of [['FACTURE CARTE DU 030327 SUPERMARCHE LILAS CARTE 4974XXXXXXXX0000', 'Supermarche Lilas'], ['VIR SEPA EMIS /MOTIF LOYER MARS /BEN AGENCE EXEMPLE /REFDO 0002', 'Agence Exemple'], ['PRLV SEPA FREE MOBILE ECH/030327 ID EMETTEUR/FR00ZZZ000000', 'Free Mobile'], ['Cinéma Étoile', 'Cinéma Étoile'], ['* COMMISSIONS COTISATION ESPRIT LIBRE', 'Commissions Cotisation Esprit Libre']]) assert.equal(T.commerce(l), n);
});
test('chaque ligne BNP va au bon endroit', async () => {
  const s = creer(), { items } = await bnp(s);
  const ou = items.map((l) => (l.etat === 'verifier' ? '?' : s.enveloppes.find((e) => e.id === l.vers)?.nom || l.vers));
  assert.deepEqual(ou, ['recu', 'Loyer', 'Téléphone et internet', 'Courses', 'Essence', 'interne', 'epargne', '?', 'Santé et beauté', 'Vêtements', 'Courses', 'Courses', '?']);
});
test('import complet : dépenses, épargne, virement neutre, remboursement', async () => {
  const s = creer(); s.livrets.push({ id: 'l', nom: 'Livret A', montant: 500 });
  const { r, items } = await bnp(s); ranger(s, items); valider(s, r, items);
  assert.deepEqual(total(s), [B.arrondi(615 + 35 + 48.2 + 46 + 22.5 + 12.9 - 19.99 + 2.4 + 3.5), 180]);
  assert.equal(s.livrets[0].montant, 680); assert.equal(T.recuEnBanque(s, '2027-03'), 1500);
});
test('le même relevé deux fois, en PDF puis en CSV : aucun doublon', async () => {
  const s = creer(), a = await bnp(s); ranger(s, a.items); valider(s, a.r, a.items); const avant = total(s);
  for (const o of [F.bnpPdf(), octets(F.bnpCsv())]) assert.ok((await bnp(s, o)).items.every((l) => l.etat === 'double'));
  // Un relevé qui chevauche le premier n'ajoute que le nouveau, même identique à un ancien achat du même jour
  const b = await bnp(s, F.bnpPdf([...F.BNP, F.BNP[10]])); assert.equal(b.items.filter((l) => l.etat !== 'double').length, 1);
  assert.deepEqual(total(s), avant);
});
test('les dépenses notées à la main ne comptent pas deux fois', async () => {
  const s = creer();
  const c = note(s, 'courses', 48.2, '2027-03-03'), e = note(s, 'essence', 46, '2027-03-07'), arrondie = note(s, 'loisirs', 22, '2027-03-13'), autre = note(s, 'loisirs', 48.2, '2027-03-25');
  const loyer = note(s, 'loyer', 610, '2027-03-05', { auto: true });
  s.versements.push({ id: 'v', date: '2027-03-01', montant: 180, livret: null });
  const { r, items } = await bnp(s), deja = items.filter((l) => l.etat === 'deja').map((l) => l.avec);
  assert.deepEqual(deja.sort(), [c.id, e.id, arrondie.id, loyer.id, 'v'].sort());
  ranger(s, items); const i = valider(s, r, items);
  assert.equal(loyer.montant, 615); assert.equal(arrondie.montant, 22.5); assert.equal(autre.releve, undefined);
  assert.equal(B.misDeCote(s, '2027-03'), 180);
  assert.equal(s.regles['BOUTIQUE MYSTERE'], env(s, 'loisirs').id); // son choix à la main est retenu
  T.annulerImport(s, i);
  assert.equal(loyer.montant, 610); assert.equal(loyer.auto, true); assert.equal(arrondie.montant, 22); assert.equal(s.depenses.length, 5); assert.equal(s.versements.length, 1);
});
test('annuler un import remet tout comme avant', async () => {
  const s = creer(); s.livrets.push({ id: 'l', nom: 'Livret A', montant: 500 }); note(s, 'courses', 48.2, '2027-03-03');
  const avant = structuredClone(s), { r, items } = await bnp(s); ranger(s, items); T.annulerImport(s, valider(s, r, items));
  assert.deepEqual({ ...s, regles: 0, depenses: 0 }, { ...avant, regles: 0, depenses: 0 }); assert.deepEqual(s.depenses.map((d) => [d.id, d.montant]), avant.depenses.map((d) => [d.id, d.montant]));
  assert.ok((await bnp(s)).items.every((l) => l.etat !== 'double')); // on peut l'importer à nouveau
});
test('ses corrections sont retenues, et valent pour tout le commerçant', async () => {
  const s = creer(), ops = [...F.BNP, ['23.03', ['FACTURE CARTE DU 210327 BOUTIQUE MYSTERE', 'CARTE 4974XXXXXXXX0000'], -8]];
  const a = await bnp(s, F.bnpPdf(ops)), m = a.items.filter((l) => l.nom === 'Boutique Mystere');
  T.choisir(a.items, m[0].n, env(s, 'loisirs').id); assert.ok(m.every((l) => l.vers === env(s, 'loisirs').id));
  T.choisir(a.items, 3, env(s, 'imprevus').id); // corrige une ligne rangée toute seule
  ranger(s, a.items); valider(s, a.r, a.items); s.imports = [];
  const b = await bnp(s, F.bnpPdf(ops)); assert.ok(b.items.every((l) => l.etat !== 'verifier')); assert.equal(b.items[3].vers, env(s, 'imprevus').id);
  env(s, 'loisirs').fin = '2027-03'; assert.equal((await bnp(s, F.bnpPdf(ops))).items[7].etat, 'verifier'); // enveloppe supprimée : on redemande
});
test('Revolut : ajout d’argent neutre, poche en épargne', async () => {
  const s = creer(), r = await lireFichier(octets(F.revolutCsv(true)), '', ouvrirPdf), items = T.preparer(s, 'revolut', 'csv', r.lignes);
  assert.deepEqual(items.map((l) => l.vers && (s.enveloppes.find((e) => e.id === l.vers)?.role || l.vers)), ['interne', 'loisirs', 'loisirs', 'epargne', null]);
  ranger(s, items); valider(s, r, items);
  const p = await lireFichier(F.revolutPdf(true), '', ouvrirPdf); assert.ok(T.preparer(s, 'revolut', 'pdf', p.lignes).every((l) => l.etat === 'double'));
});
test('retour d’argent Revolut vers BNP : reconnu par l’autre compte', () => {
  const s = creer(); s.imports.push({ id: 'x', compte: 'revolut', format: 'csv', lignes: [{ op: '2027-03-10', date: '2027-03-10', montant: -60, cle: 'X', vers: 'interne' }] });
  const l = (montant) => ({ op: '2027-03-11', date: '2027-03-11', montant, libelle: 'VIR SEPA RECU /DE CAMILLE EXEMPLE', type: '' });
  assert.deepEqual(T.preparer(s, 'bnp', 'pdf', [l(60), l(61)]).map((x) => x.vers), ['interne', 'recu']);
});
test('les lignes d’avant le budget ne comptent pas', () => {
  const s = creer(), items = T.preparer(s, 'bnp', 'csv', [{ op: '2026-12-30', date: '2026-12-30', montant: -10, libelle: 'X', type: '' }]);
  assert.equal(items[0].etat, 'avant'); T.enregistrer(s, { compte: 'bnp', nom: 'B', format: 'csv', jour: '2027-01-01' }, items); assert.equal(s.depenses.length, 0);
});
test('ajustements : jamais plus au total', () => {
  const s = creer(); note(s, 'courses', 238, '2027-03-10'); note(s, 'essence', 104, '2027-03-10'); note(s, 'loisirs', 96, '2027-03-10'); note(s, 'vetements', 40, '2027-03-10'); note(s, 'sante', 40, '2027-03-10');
  const a = T.ajustements(s, '2027-03', '2027-04');
  assert.equal(a.reduce((t, x) => t + x.apres - x.avant, 0), 0); assert.ok(a.some((x) => x.nom === 'Courses' && x.apres > 220)); assert.ok(a.find((x) => x.nom === 'Essence').apres >= 105);
  const t = creer(); for (const r of ['courses', 'essence', 'loisirs', 'sante', 'vetements']) note(t, r, 500, '2027-03-10');
  assert.deepEqual(T.ajustements(t, '2027-03', '2027-04'), []);
});
