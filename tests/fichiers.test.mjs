import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
globalThis.matchMedia ??= () => ({ matches: false });
const { ics } = await import('../js/calendrier.js');
const { lireMontant, html } = await import('../js/ui.js');
const { verifier } = await import('../js/sauvegarde.js');
const { migrer } = await import('../js/etat.js');

test('fichier de calendrier', () => {
  const t = ics({ id: '1', titre: 'Dîner, chez Léa; apéro', date: '2027-03-20', heure: '23:30', lieu: '', note: 'é'.repeat(90) }, new Date('2027-03-01T10:00:00Z'));
  assert.match(t, /DTSTART:20270320T233000\r\n/); assert.match(t, /DTEND:20270321T003000\r\n/);
  assert.match(t, /SUMMARY:Dîner\\, chez Léa\\; apéro\r\n/); assert.match(t, /DTSTAMP:20270301T100000Z\r\n/);
  assert.ok(!t.includes('LOCATION')); assert.ok(t.endsWith('END:VCALENDAR\r\n'));
  for (const l of t.split('\r\n')) assert.ok(Buffer.byteLength(l) <= 75);
  assert.match(ics({ id: '2', titre: 'x', date: '2027-12-31' }), /DTSTART;VALUE=DATE:20271231\r\nDTEND;VALUE=DATE:20280101/);
});
test('montants', () => {
  assert.equal(lireMontant('1 250,50 €'), 1250.5); assert.equal(lireMontant('12.345'), 12.35);
  for (const x of ['', 'abc', '-5', '1,2,3']) assert.ok(Number.isNaN(lireMontant(x)));
});
test('le texte saisi est protégé', () => assert.equal(String(html`<p>${'<img src=x onerror=1>"'}</p>`), '<p>&lt;img src=x onerror=1&gt;&quot;</p>'));
test('une mauvaise sauvegarde est refusée', () => {
  for (const x of ['', '{}', '[]', '{"appli":"cocon"}', '{"appli":"cocon","etat":{"v":1,"pret":true}}', '{"appli":"autre","etat":{}}']) assert.equal(verifier(x), null);
});
test('les données d’une ancienne version sont gardées', () => {
  const s = migrer({ v: 1, pret: true, prenom: 'Camille', depenses: [{ id: 'a' }] });
  assert.equal(s.depenses.length, 1); assert.deepEqual(s.livrets, []);
});
test('tous les fichiers sont gardés hors connexion', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const liste = new Function(`${sw.match(/const FICHIERS[\s\S]*?;\n/)[0]} return FICHIERS`)();
  const racine = new URL('../', import.meta.url).pathname.replace(/%20/g, ' ').replace(/%26/g, '&');
  for (const f of liste) assert.ok(existsSync(racine + f), f);
  for (const d of ['js', 'js/pages', 'css', 'icons', 'lib']) for (const f of readdirSync(racine + d)) if (f.includes('.') && !/^\.|\.txt$/.test(f)) assert.ok(liste.includes(`${d}/${f}`), `${d}/${f} manque dans sw.js`);
});
