import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.matchMedia ??= () => ({ matches: false });
const { etatNeuf, migrer, VERSION } = await import('../js/etat.js');
const M = await import('../js/menage.js');
const { verifier } = await import('../js/sauvegarde.js');

const SEMAINE = Array.from({ length: 7 }, (_, i) => `2027-01-${String(4 + i).padStart(2, '0')}`); // lundi 4 au dimanche 10
const t = (id, rythme, jours = []) => ({ id, nom: id, rythme, jours, faits: {} });
const avec = (...l) => ({ ...etatNeuf(), menage: l });

test('chaque tâche tombe le bon jour', () => {
  const s = avec(t('a', 'semaine', [0, 3]), t('b', 'semaine', [6]), t('c', 'jour'));
  assert.deepEqual(SEMAINE.map((j) => M.duJour(s, j).map((x) => x.id).join()), ['a', '', '', 'a', '', '', 'b']);
});
test('cocher un jour ne coche pas l’autre, ni la semaine suivante', () => {
  const s = avec(t('a', 'semaine', [0, 3])); M.basculer(s, 'a', '2027-01-04');
  assert.equal(M.faites(M.duJour(s, '2027-01-04'), '2027-01-04'), 1); assert.equal(M.faites(M.duJour(s, '2027-01-07'), '2027-01-07'), 0); assert.equal(M.faites(M.duJour(s, '2027-01-11'), '2027-01-11'), 0);
  M.basculer(s, 'a', '2027-01-04'); assert.deepEqual(s.menage[0].faits, {}); M.basculer(s, 'absente', 'x');
});
test('bilan de la semaine : tâches du jour et de tous les jours seulement', () => {
  const s = avec(t('a', 'semaine', [0, 3]), t('c', 'jour'), t('m', 'mois'), t('q', 'trimestre'));
  M.basculer(s, 'a', '2027-01-07'); M.basculer(s, 'c', '2027-01-04'); M.basculer(s, 'c', '2027-01-03'); M.basculer(s, 'm', '2027-01');
  assert.deepEqual(M.semaine(s, SEMAINE), { faits: 2, prevus: 9 }); assert.deepEqual(M.semaine(avec(), SEMAINE), { faits: 0, prevus: 0 });
});
test('périodes de 3 et 6 mois', () => {
  assert.deepEqual(M.periodes('trimestre', '2027').map((p) => [p.cle, p.debut]), [['2027-T1', '2027-01'], ['2027-T2', '2027-04'], ['2027-T3', '2027-07'], ['2027-T4', '2027-10']]);
  assert.deepEqual(M.periodes('semestre', '2027').map((p) => [p.cle, p.debut]), [['2027-S1', '2027-01'], ['2027-S2', '2027-07']]);
});
test('planning tout prêt : complet et valable', () => {
  let n = 0; const l = M.planningDepart(() => `m${++n}`), s = avec(...l);
  assert.equal(new Set(l.map((x) => x.id)).size, l.length); for (const r in M.RYTHMES) assert.ok(M.duRythme(s, r).length, r);
  for (const j of SEMAINE) assert.ok(M.duJour(s, j).length, j); for (const x of l) assert.equal(x.jours.length > 0, x.rythme === 'semaine');
});
test('données de la version 2 gardées, ménage vide ajouté', () => {
  const avant = { ...etatNeuf(), v: 2, pret: true, prenom: 'Camille', envies: [{ id: 'e' }] }; delete avant.menage;
  const s = migrer(structuredClone(avant)); assert.equal(s.v, VERSION); assert.deepEqual(s.menage, []);
  for (const k in avant) if (k !== 'v') assert.deepEqual(s[k], avant[k], k);
});
test('sauvegarde : ménage repris, liste abîmée refusée, ancienne acceptée', () => {
  const s = { ...avec(t('a', 'jour')), pret: true }, lire = (e) => verifier(JSON.stringify({ appli: 'cocon', date: '2027-01-04', etat: e }));
  assert.equal(lire(s).etat.menage.length, 1); assert.equal(lire({ ...s, menage: 'x' }), null);
  const { menage, ...vieille } = s; assert.ok(lire({ ...vieille, v: 2 }));
});
