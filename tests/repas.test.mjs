import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.matchMedia ??= () => ({ matches: false });
const { etatNeuf, migrer, VERSION } = await import('../js/etat.js');
const P = await import('../js/repas.js');
const { RECETTES } = await import('../js/recettes.js');
const { verifier } = await import('../js/sauvegarde.js');

const JOUR = '2027-01-06'; // mercredi ; dimanche 10
let n = 0;
const repas = (date, nom, recette = null, x = {}) => ({ id: `p${++n}`, date, moment: 'soir', nom, recette, parts: 2, ingredients: '', pris: {}, ...x });
const avec = (l, x = {}) => ({ ...etatNeuf(), repas: l, ...x });
const course = (texte) => ({ id: `c${++n}`, texte, pris: false });
const liste = (s, periode) => Object.fromEntries(P.courses(s, JOUR, periode).rayons.flatMap((r) => r.articles.map((a) => [a.nom, a.combien])));
const article = (s, nom) => P.courses(s, JOUR).rayons.flatMap((r) => r.articles).find((a) => a.nom === nom);

test('lire un ingrédient', () => {
  for (const [t, nom, qte, unite] of [['200 g de pâtes', 'pâtes', 200, 'g'], ['1,5 kg pommes', 'pommes', 1500, 'g'], ['20 cl de crème', 'crème', 200, 'ml'], ['1 l de lait', 'lait', 1000, 'ml'], ['2 laitues', 'laitues', 2, ''], ['3 œufs', 'œufs', 3, ''],
    ['2 c. à s. d’huile d’olive', 'huile d’olive', 2, 'cas'], ['1 cuillère à café de sel', 'sel', 1, 'cac'], ['2 càs de sucre', 'sucre', 2, 'cas'], ['½ citron', 'citron', 0.5, ''], ['1/2 concombre', 'concombre', 0.5, ''], ['2 à 3 tomates', 'tomates', 3, ''],
    ['2 gousses d\'ail', 'ail', 2, 'gousse'], ['1 boîte de thon', 'thon', 1, 'boite'], ['- oignons, émincés', 'oignons', null, ''], ['sel et poivre', 'sel et poivre', null, ''], ['2 gésiers', 'gésiers', 2, ''], ['1 pot', 'pot', 1, ''], ['2 cacahuètes', 'cacahuètes', 2, ''], ['250g de riz (basmati)', 'riz', 250, 'g']]) assert.deepEqual(P.lire(t), { nom, qte, unite }, t);
  assert.deepEqual(P.lireTout('\n  \n- \nlait'), [{ nom: 'lait', qte: null, unite: '' }]);
});
test('écrire un ingrédient', () => {
  for (const [t, e] of [['300 g farine', '300 g de farine'], ['1500 ml d\'eau', '1,5 l d’eau'], ['2 tranche jambon', '2 tranches de jambon'], ['2 càs huile', '2 c. à s. d’huile'], ['4 tomates', '4 tomates'], ['sel', 'sel']]) assert.equal(P.ecrire(P.lire(t)), e);
});
test('un même article écrit autrement', () => {
  assert.equal(P.cle('Tomates'), P.cle('tomate')); assert.equal(P.cle('Huile d’olive'), P.cle("huile d'olive")); assert.equal(P.cle('Œufs'), P.cle('oeuf')); assert.notEqual(P.cle('tomate cerise'), P.cle('tomate'));
});
test('recettes de l’appli : complètes, lisibles, rangées', () => {
  assert.equal(new Set(RECETTES.map((r) => r.id)).size, RECETTES.length); assert.equal(new Set(RECETTES.map((r) => P.cle(r.nom))).size, RECETTES.length);
  for (const r of RECETTES) {
    const l = P.lireTout(r.ingredients); assert.ok(l.length >= 4 && r.etapes && r.minutes > 0, r.id);
    for (const i of l) { assert.deepEqual(P.lire(P.ecrire(i)), i, `${r.id} ${i.nom}`); assert.notEqual(P.rayonDe(etatNeuf(), i.nom), 'autre', `${r.id} ${i.nom}`); }
  }
});
test('rayons : devinés, puis retenus', () => {
  const s = etatNeuf(); for (const [a, r] of [['Pommes de terre', 'legumes'], ['lait de coco', 'epicerie'], ['lait', 'frais'], ['poivron', 'legumes'], ['poivre', 'placard'], ['Huile d’olive', 'placard'], ['olives noires', 'epicerie'], ['vinaigre', 'placard'], ['haricots rouges', 'epicerie'], ['haricots verts', 'legumes'], ['Papier toilette', 'maison'], ['pâte feuilletée', 'frais'], ['pâtes', 'epicerie'], ['truc', 'autre']]) assert.equal(P.rayonDe(s, a), r, a);
  s.rayons[P.cle('Trucs')] = 'maison'; assert.equal(P.rayonDe(s, 'truc'), 'maison');
});
test('courses : additionne les repas et ce qu’elle note', () => {
  const s = avec([repas(JOUR, '', 'r:pates-tomate', { parts: 1 }), repas('2027-01-08', '', 'r:bolognaise'), repas('2027-01-05', '', 'r:quiche'), repas('2027-01-09', 'Raclette', null, { ingredients: '400 g de raclette\n1 oignon' })], { courses: [course('2 oignons'), course('lessive')] });
  const l = liste(s); assert.equal(l['Tomates concassées'], '2 boîtes'); assert.equal(l['Pâtes'], '100 g'); assert.equal(l.Oignons, '4'); assert.equal(l.Raclette, '400 g'); assert.equal(l.Lessive, ''); assert.equal(l['Pâte brisée'], undefined, 'repas passé');
  assert.equal(l.Ail, '1 gousse'); assert.equal(l['Huile d’olive'], '2 c. à s.');
});
test('deux mesures différentes restent lisibles', () => assert.equal(liste(avec([], { courses: [course('200 g de tomates'), course('3 tomates')] })).Tomates, '200 g + 3'));
test('cette semaine ou tout', () => {
  const s = avec([repas('2027-01-10', 'a', null, { ingredients: 'pain' }), repas('2027-01-11', 'b', null, { ingredients: 'riz' })], { courses: [course('café')] });
  assert.deepEqual(Object.keys(liste(s, 'semaine')).sort(), ['Café', 'Pain']); assert.equal(Object.keys(liste(s)).length, 3); assert.equal(P.apresDimanche(s, JOUR), true); s.repas.pop(); assert.equal(P.apresDimanche(s, JOUR), false);
});
test('cocher : un repas ajouté ensuite redemande seulement ce qui manque', () => {
  const s = avec([repas(JOUR, '', 'r:bolognaise')], { courses: [course('2 oignons')] }); P.marquer(s, article(s, 'Oignons'), 1);
  assert.equal(article(s, 'Oignons'), undefined); assert.equal(P.courses(s, JOUR).panier[0].combien, '3');
  s.repas.push(repas('2027-01-07', '', 'r:risotto')); assert.equal(article(s, 'Oignon').combien, '1'); assert.equal(P.courses(s, JOUR).panier[0].combien, '3');
  P.marquer(s, P.courses(s, JOUR).panier[0], 0); assert.equal(article(s, 'Oignons').combien, '4');
});
test('courses terminées : ce qui est dans le panier disparaît, le reste reste', () => {
  const s = avec([repas(JOUR, '', 'r:bolognaise')], { courses: [course('pain'), course('lait')] }); P.marquer(s, article(s, 'Oignon'), 1); P.marquer(s, article(s, 'Pain'), 1);
  P.courses(s, JOUR).panier.forEach((a) => P.marquer(s, a, 2)); assert.equal(P.courses(s, JOUR).panier.length, 0); assert.deepEqual(s.courses.map((c) => c.texte), ['lait']); assert.equal(article(s, 'Oignon'), undefined); assert.ok(article(s, 'Carotte'));
});
test('recette modifiée, supprimée ou favorite', () => {
  const s = avec([repas(JOUR, 'Quiche', 'r:quiche')]), total = P.recettes(s).length;
  s.recettes.push({ ...RECETTES.find((r) => r.id === 'r:quiche'), nom: 'Quiche de Mamie', ingredients: '6 œufs' }); assert.equal(P.recettes(s).length, total); assert.equal(P.nomRepas(s, s.repas[0]), 'Quiche de Mamie'); assert.equal(liste(s)['Œufs'], '6');
  s.favoris.push('r:quiche'); assert.deepEqual(P.favorites(s).map((r) => r.nom), ['Quiche de Mamie']); assert.equal(P.parNom(s, 'quiche de mamie').id, 'r:quiche');
  s.cachees.push('r:quiche'); assert.equal(P.favorites(s).length, 0); assert.equal(P.nomRepas(s, s.repas[0]), 'Quiche de Mamie', 'le repas prévu garde sa recette');
});
test('chercher par nom, ingrédient ou filtre', () => {
  const s = etatNeuf(); assert.equal(P.chercher(s, 'risotto')[0].id, 'r:risotto'); assert.ok(P.chercher(s, 'Courgettes').some((r) => r.id === 'r:ratatouille'));
  assert.ok(P.chercher(s, '', 'vege').every((r) => r.vege)); assert.ok(P.chercher(s, '', 'rapide').every((r) => r.minutes <= 20)); assert.equal(P.chercher(s, 'zzz').length, 0);
});
test('les recettes végé ne contiennent ni viande ni poisson', () => {
  for (const r of RECETTES.filter((x) => x.vege)) for (const i of P.lireTout(r.ingredients)) assert.ok(P.rayonDe(etatNeuf(), i.nom) !== 'viande' && !/thon|lardon/.test(i.nom), `${r.id} ${i.nom}`);
});
test('idées : ses habitudes, ses favorites et des nouvelles', () => {
  const s = avec([...['2026-12-10', '2026-12-17', '2026-12-24'].map((d) => repas(d, '', 'r:carbonara')), repas('2026-11-01', 'Pizza surgelée'), repas('2026-11-08', 'pizza surgelée'), repas('2027-01-05', '', 'r:chili'), repas('2027-01-08', '', 'r:dahl')], { favoris: ['r:tacos'] });
  assert.deepEqual(P.habituels(s, JOUR).slice(0, 2).map((h) => [h.nom, h.n]), [['Pâtes carbonara', 3], ['Pizza surgelée', 2]]);
  const i = P.idees(s, JOUR), noms = i.map((x) => x.nom); assert.equal(i.length, 6); assert.equal(new Set(noms).size, 6);
  for (const x of ['Pâtes carbonara', 'Tacos au bœuf']) assert.ok(noms.includes(x), x); assert.ok(noms.map((x) => x.toLowerCase()).includes('pizza surgelée')); assert.equal(i.filter((x) => /goûts|essayer/.test(x.raison)).length, 3);
  const tout = Array.from({ length: 12 }, (_, t) => P.idees(s, JOUR, t)).flat().map((x) => x.recette); for (const x of ['r:chili', 'r:dahl', 'r:ratatouille']) assert.ok(!tout.includes(x), x);
  assert.notDeepEqual(P.idees(s, JOUR, 1), i); assert.deepEqual(P.idees(s, JOUR), i); assert.equal(P.idees(etatNeuf(), JOUR).length, 6);
});
test('plusieurs articles d’un coup', () => assert.deepEqual(P.decouper('tomates, pain,1,5 l de lait\ncafé'), ['tomates', 'pain', '1,5 l de lait', 'café']));
test('données de la version 3 gardées, repas vides ajoutés', () => {
  const avant = { ...etatNeuf(), v: 3, pret: true, prenom: 'Camille', menage: [{ id: 'm' }] }; for (const k of ['repas', 'repasPour', 'recettes', 'favoris', 'cachees', 'courses', 'rayons']) delete avant[k];
  const s = migrer(structuredClone(avant)); assert.equal(s.v, VERSION); assert.deepEqual([s.repas, s.recettes, s.courses, s.rayons], [[], [], [], {}]);
  for (const k in avant) if (k !== 'v') assert.deepEqual(s[k], avant[k], k);
});
test('sauvegarde : repas repris, liste abîmée refusée, ancienne acceptée', () => {
  const s = { ...avec([repas(JOUR, 'x')]), pret: true }, lire = (e) => verifier(JSON.stringify({ appli: 'cocon', date: JOUR, etat: e }));
  assert.equal(lire(s).etat.repas.length, 1); for (const k of ['repas', 'recettes', 'favoris', 'cachees', 'courses']) assert.equal(lire({ ...s, [k]: 'x' }), null, k); assert.equal(lire({ ...s, rayons: null }), null);
  const { repas: r, recettes, favoris, cachees, courses, rayons, ...vieille } = s; assert.ok(lire({ ...vieille, v: 3 }));
});
