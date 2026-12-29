import test from 'node:test';
import assert from 'node:assert/strict';
import { lireFichier, lireCsv, lireNombre, dateEnTete } from '../js/releve.js';
import { ouvrirPdf } from '../js/pdf.js';
import * as F from './releves-inventes.mjs';
const octets = (t) => new TextEncoder().encode(t);
const lire = (o, nom = 'x') => lireFichier(o, nom, ouvrirPdf);

test('nombres et dates', () => {
  for (const [t, n] of [['1 250,40 €', 1250.4], ['-12.90', -12.9], ['€1,250.40', 1250.4], ['12,90-', -12.9], ['−5,00', -5], ['1.234,56', 1234.56], ['(3,20)', -3.2], ['725 ,93', 725.93]]) assert.equal(lireNombre(t), n, t);
  for (const t of ['', 'abc', '12/03', '1-2']) assert.ok(Number.isNaN(lireNombre(t)), t);
  for (const [t, d] of [['2027-03-04 10:00:00', '2027-03-04'], ['04/03/2027', '2027-03-04'], ['4 févr. 2027', '2027-02-04'], ['Mar 4, 2027', '2027-03-04'], ['1er août 2027', '2027-08-01'], ['31.12', '2026-12-31'], ['04.03', '2027-03-04'], ['31/02/2027', undefined]]) assert.equal(dateEnTete(t, '2027-03-31')?.date, d, t);
});
for (const [nom, o] of [['PDF', F.bnpPdf()], ['CSV', octets(F.bnpCsv())]]) test(`BNP Paribas, ${nom}`, async () => {
  const r = await lire(o);
  assert.equal(r.banque, 'bnp'); assert.equal(r.controle, nom === 'PDF' ? true : null);
  assert.deepEqual(r.lignes.map((l) => l.montant), F.BNP.map((l) => l[2]));
  assert.deepEqual(r.lignes.map((l) => l.op), F.BNP.map((l) => `2027-03-${l[0].slice(0, 2)}`));
  assert.deepEqual(r.lignes.map((l) => l.libelle), F.BNP.map((l) => l[1].join(' ')));
  assert.equal(r.lignes[3].date, '2027-03-03'); // jour de l'achat
});
test('un relevé BNP qui ne tombe pas juste est signalé', async () => assert.equal((await lire(F.bnpPdf(F.BNP, { faux: 5 }))).controle, false));
for (const [nom, o] of [['CSV anglais', octets(F.revolutCsv())], ['CSV français', octets(F.revolutCsv(true))], ['PDF anglais', F.revolutPdf()], ['PDF français', F.revolutPdf(true)]]) test(`Revolut, ${nom}`, async () => {
  const r = await lire(o);
  assert.equal(r.banque, 'revolut');
  assert.deepEqual(r.lignes.map((l) => l.montant), [100, -10.5, -15, -20, -21]);
  assert.deepEqual(r.lignes.map((l) => l.date), ['2027-03-09', '2027-03-11', '2027-03-12', '2027-03-20', '2027-03-21']);
  assert.equal(r.lignes[1].libelle, 'Cinéma Étoile'); assert.equal(r.lignes[2].libelle, 'Café, des Arts');
  if (nom.startsWith('CSV')) assert.equal(r.ecartees, 1); else assert.equal(r.controle, true);
});
test('CSV sans titres, colonnes séparées et vieux encodage', async () => {
  assert.deepEqual(lireCsv('01/03/2027;02/03/2027;Magasin A;-12,50\n03/03/2027;03/03/2027;Magasin B;-1 200,00\n').lignes.map((l) => [l.op, l.montant, l.libelle]), [['2027-03-01', -12.5, 'Magasin A'], ['2027-03-03', -1200, 'Magasin B']]);
  assert.deepEqual(lireCsv('Date;Libellé;Débit;Crédit\n01/03/2027;A;12,50;\n02/03/2027;B;;30,00\n').lignes.map((l) => l.montant), [-12.5, 30]);
  const r = await lire(Uint8Array.from('Date;Libellé;Montant\n01/03/2027;Café;-2,00\n', (c) => c.charCodeAt(0)));
  assert.equal(r.lignes[0].libelle, 'Café');
});
test('mauvais fichiers refusés proprement', async () => {
  assert.equal((await lire(octets('bonjour\nrien ici'))).erreur, 'inconnu');
  assert.equal((await lire(octets('PK\x03\x04xxxx'))).erreur, 'excel');
  assert.equal((await lire(F.pdf([[['Bonjour', 40, 40]]]))).erreur, 'vide');
  assert.equal((await lire(F.pdf([[['BNP PARIBAS', 40, 40], ['RELEVE DE LIVRET A', 40, 60], ['du 1 mars 2027 au 31 mars 2027', 40, 80]]]))).erreur, 'livret');
  assert.equal((await lire(F.pdf([[['Une lettre quelconque, sans aucun tableau ni montant dedans', 40, 40]]]))).erreur, 'inconnu');
  await assert.rejects(lire(octets('%PDF-1.4 cassé')));
});
