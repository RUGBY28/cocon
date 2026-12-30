import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.matchMedia ??= () => ({ matches: false });
const { etatNeuf, demarrer, migrer, VERSION } = await import('../js/etat.js');
const B = await import('../js/budget.js'), E = await import('../js/envies.js');
const { verifier } = await import('../js/sauvegarde.js');
const { annulerImport } = await import('../js/tri.js');

const creer = () => { const s = etatNeuf(); demarrer(s, { prenom: 'Camille', revenu: 1500, emmenagement: '2027-01', lignes: B.proposer(1500, 615), mois: '2027-01' }); s.pret = true; return s; };
const cat = (s, nom) => s.categories.find((c) => c.nom === nom), nomEnv = (s, c) => s.enveloppes.find((e) => e.id === c.enveloppe)?.nom;
const mettre = (s, id, nom, prix, note = 0) => { const e = { id, nom: id, prix, note, categorie: cat(s, nom).id, achete: null }; s.envies.push(e); return e; };

test('les dix catégories et leur enveloppe', () => {
  const s = creer();
  assert.deepEqual(s.categories.map((c) => [c.nom, nomEnv(s, c)]), [['Skincare', 'Santé et beauté'], ['Habits', 'Shopping'], ['Chaussures', 'Shopping'], ['Maquillage', 'Santé et beauté'], ['Déco', 'Shopping'], ['Parfum', 'Santé et beauté'], ['Bijoux', 'Shopping'], ['Cheveux', 'Santé et beauté'], ['Tech', 'Shopping'], ['Divers', 'Shopping']]);
  assert.equal(new Set(s.categories.map((c) => c.couleur)).size, 10);
});
test('des données de la première version : rien ne change, la page s’ajoute', () => {
  const s = creer(); for (const k of ['envies', 'categories', 'noteSans', 'envieDans']) delete s[k];
  s.v = 1; s.enveloppes.find((e) => e.role === 'vetements').nom = 'Vêtements'; s.depenses.push({ id: 'd', montant: 12, enveloppe: s.enveloppes[5].id, date: '2027-01-03', source: 'main' });
  const avant = structuredClone(s), d = verifier(JSON.stringify({ appli: 'cocon', date: '2027-01-04', etat: s }));
  assert.ok(d); assert.deepEqual(d.photos, {});
  const n = migrer(d.etat); assert.equal(n.v, VERSION);
  for (const k in avant) if (k !== 'v') assert.deepEqual(n[k], avant[k], k);
  assert.equal(n.categories.length, 10); assert.equal(nomEnv(n, cat(n, 'Déco')), 'Vêtements'); assert.deepEqual(n.envies, []);
});
test('une enveloppe Shopping déjà créée est choisie', () => {
  const s = creer(); s.enveloppes.find((e) => e.role === 'vetements').nom = 'Vêtements';
  s.enveloppes.push({ id: 'sh', nom: 'Mon shopping', groupe: 'variable', role: null, debut: '2027-01', montants: { '2027-01': 30 } });
  let n = 0; const c = E.categoriesDepart(s.enveloppes, () => `c${++n}`); assert.equal(c.find((x) => x.nom === 'Déco').enveloppe, 'sh'); assert.equal(c.find((x) => x.nom === 'Skincare').enveloppe, s.enveloppes.find((e) => e.role === 'sante').id);
});
test('repère du budget', () => {
  const s = creer(), a = mettre(s, 'a', 'Déco', 40), b = mettre(s, 'b', 'Déco', 40.01), c = mettre(s, 'c', 'Déco', null), m = '2027-01';
  assert.deepEqual([a, b, c].map((e) => E.repere(s, e, m)), ['oui', 'tard', null]);
  s.depenses.push({ id: 'd', montant: 10, enveloppe: cat(s, 'Déco').enveloppe, date: '2027-01-09' }); assert.equal(E.repere(s, a, m), 'tard'); assert.equal(E.repere(s, a, '2027-02'), 'oui');
  cat(s, 'Déco').enveloppe = null; assert.equal(E.repere(s, a, m), null);
  cat(s, 'Déco').enveloppe = 'disparue'; assert.equal(E.repere(s, a, m), null);
});
test('tri par note, totaux, achetées à part', () => {
  const s = creer(); mettre(s, 'a', 'Tech', 10.1, 2); mettre(s, 'b', 'Tech', 20.2, 5); mettre(s, 'c', 'Tech', null, 5); mettre(s, 'd', 'Tech', 99, 5).achete = '2027-01-02';
  const k = E.cartes(s).find((x) => x.c.nom === 'Tech'); assert.deepEqual(k.envies.map((e) => e.id), ['b', 'c', 'a']); assert.equal(E.total(k.envies), 30.3);
  assert.deepEqual(E.achetees(s).map((e) => e.id), ['d']); assert.ok(!E.cartes(s).some((x) => x.c.nom === 'Sans catégorie'));
});
test('supprimer une catégorie garde ses envies et sa note, et s’annule', () => {
  const s = creer(); mettre(s, 'a', 'Parfum', 68); cat(s, 'Parfum').note = 'Un parfum doux'; const avant = structuredClone(s);
  const annuler = E.supprimerCategorie(s, cat(s, 'Parfum').id), sans = E.cartes(s).at(-1);
  assert.equal(s.categories.length, 9); assert.equal(sans.c.nom, 'Sans catégorie'); assert.deepEqual(sans.envies.map((e) => e.id), ['a']); assert.equal(sans.c.note, 'Un parfum doux');
  annuler(s); assert.deepEqual(s, avant);
});
test('liens', () => {
  assert.equal(E.lireLien(''), ''); assert.equal(E.lireLien('boutique.fr/sac'), 'https://boutique.fr/sac'); assert.equal(E.lireLien('Regarde ce sac ! https://boutique.fr/a?b=1'), 'https://boutique.fr/a?b=1');
  for (const x of ['javascript:alert(1)', 'data:text/html,x', 'un sac', 'http://', 'file:///etc']) assert.equal(E.lireLien(x), null, x);
});
test('sauvegarde : photos reprises, fausses photos ignorées, liste abîmée refusée', () => {
  const s = creer(), t = (x) => verifier(JSON.stringify({ appli: 'cocon', date: '2027-01-04', etat: s, ...x }));
  assert.deepEqual(t({ photos: { a: 'data:image/jpeg;base64,/9j/AA==', b: 'data:text/html;base64,AAAA', c: 3, d: 'data:image/jpeg;base64,"><b>' } }).photos, { a: 'data:image/jpeg;base64,/9j/AA==' });
  s.envies = 'x'; assert.equal(t({}), null);
});
test('annuler un import garde le nom d’un achat venu de la liste', () => {
  const s = creer(); s.depenses.push({ id: 'd', montant: 12, enveloppe: 'e', date: '2027-01-03', libelle: 'MAGASIN', cle: 'M', releve: { import: 'i', montant: 11, auto: false, libelle: 'Gilet écru' } });
  annulerImport(s, 'i'); assert.deepEqual(s.depenses, [{ id: 'd', montant: 11, enveloppe: 'e', date: '2027-01-03', libelle: 'Gilet écru', auto: false }]);
});
