// Repas, recettes, idées et liste de courses. Aucun affichage ici, pour pouvoir tester.
import { RECETTES } from './recettes.js';
import { ajouterJours, lundi } from './dates.js';

export const MOMENTS = { midi: 'Midi', soir: 'Soir' };

// ---- Lire un ingrédient : « 200 g de pâtes », « 2 c. à s. d’huile », « 3 œufs », « sel »
const MOTS = { gousse: 'gousse', tranche: 'tranche', boite: 'boîte', sachet: 'sachet', pot: 'pot', botte: 'botte', bouquet: 'bouquet', pincee: 'pincée', brique: 'brique', paquet: 'paquet', verre: 'verre', feuille: 'feuille', filet: 'filet', pave: 'pavé', poignee: 'poignée', branche: 'branche', barquette: 'barquette', rouleau: 'rouleau', bouteille: 'bouteille', pack: 'pack' };
const MESURES = { g: ['g', 1], gr: ['g', 1], kg: ['g', 1000], ml: ['ml', 1], cl: ['ml', 10], dl: ['ml', 100], l: ['ml', 1000], litre: ['ml', 1000], cas: ['cas', 1], cac: ['cac', 1] };
const FRACTIONS = { '½': 0.5, '¼': 0.25, '¾': 0.75 };
const arrondi = (n) => Math.round(n * 100) / 100;
const sansAccent = (t) => t.toLowerCase().replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const singulier = (m) => (m.length > 3 && /[^s][sx]$/.test(m) ? m.slice(0, -1) : m);
// Le même article, écrit un peu autrement : « Tomates » et « tomate », « huile d’olive » et « Huile olive ».
export const cle = (t) => sansAccent(String(t ?? '')).replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter((m) => !/^(de|d|du|des|la|le|les|l)$/.test(m)).map(singulier).join(' ');

export function lire(ligne) {
  const t = String(ligne).replace(/^[\s•*–-]+/, '').replace(/\s+/g, ' ').trim();
  const propre = (n) => n.replace(/\s*\([^)]*\)/g, '').replace(/,(?!\d).*$/, '').replace(/[\s.;:]+$/, '').trim();
  const m = t.match(/^(\d+\s*\/\s*\d+|\d+(?:[.,]\d+)?\s?[½¼¾]?|[½¼¾])(?:\s*(?:-|à)\s*(\d+))?\s*(.+)$/);
  if (!m) return { nom: propre(t), qte: null, unite: '' };
  let qte;
  if (m[1].includes('/')) { const [a, b] = m[1].split('/').map(Number); qte = b ? a / b : 1; } else {
    const f = m[1].match(/[½¼¾]/)?.[0]; qte = (Number(m[1].replace(/[½¼¾]/, '').replace(',', '.').trim()) || 0) + (f ? FRACTIONS[f] : 0);
  }
  if (m[2]) qte = Number(m[2]);
  if (!(qte > 0)) return { nom: propre(t), qte: null, unite: '' };
  const reste = m[3].replace(/^c(?:uill?[eè]res?|\.)?\s*(?:à|a)\.?\s*(soupe|café|cafe|s|c)\.?(?=\s|$)/i, (_, x) => (/^s/i.test(x) ? 'cas' : 'cac')).replace(/^c[àa]([sc])(?=\s|$)/i, (_, x) => `ca${x.toLowerCase()}`);
  const [premier, ...suite] = reste.split(' '), mot = singulier(sansAccent(premier).replace(/\.$/, ''));
  const nom = propre(suite.join(' ').replace(/^(?:de |d['’]\s?)/i, ''));
  if (nom && MESURES[mot]) return { nom, qte: arrondi(qte * MESURES[mot][1]), unite: MESURES[mot][0] };
  if (nom && MOTS[mot]) return { nom, qte: arrondi(qte), unite: mot };
  return { nom: propre(reste), qte: arrondi(qte), unite: '' };
}
export const lireTout = (texte) => String(texte ?? '').split('\n').map(lire).filter((l) => l.nom);

const fr = (n) => String(arrondi(n)).replace('.', ',');
export function quantite(qte, unite) {
  if (qte === null) return '';
  if (unite === 'g') return qte >= 1000 ? `${fr(qte / 1000)} kg` : `${fr(qte)} g`;
  if (unite === 'ml') return qte >= 1000 ? `${fr(qte / 1000)} l` : qte >= 10 ? `${fr(qte / 10)} cl` : `${fr(qte)} ml`;
  if (unite === 'cas' || unite === 'cac') return `${fr(qte)} c. à ${unite === 'cas' ? 's' : 'c'}.`;
  if (!unite) return fr(qte);
  const mot = MOTS[unite]; return `${fr(qte)} ${mot}${qte >= 2 ? (mot.endsWith('eau') ? 'x' : 's') : ''}`;
}
export function ecrire({ nom, qte, unite }) {
  const lien = unite ? (/^(?:[aeiouyâéèêîôœ]|huile|herbe)/i.test(nom) ? 'd’' : 'de ') : '';
  return qte === null ? nom : `${quantite(qte, unite)} ${lien}${nom}`;
}
export const pourParts = (recette, parts) => lireTout(recette.ingredients).map((l) => ({ ...l, qte: l.qte === null ? null : arrondi(l.qte * parts / recette.parts) }));

// ---- Recettes : les siennes, et celles de l'appli. Une recette de l'appli qu'elle modifie est copiée chez elle avec le même id.
export const trouverRecette = (s, i) => (i ? s.recettes.find((r) => r.id === i) || RECETTES.find((r) => r.id === i) || null : null);
export function recettes(s) {
  const siennes = new Set(s.recettes.map((r) => r.id));
  return [...s.recettes, ...RECETTES.filter((r) => !siennes.has(r.id))].filter((r) => !s.cachees.includes(r.id));
}
export const favorites = (s) => recettes(s).filter((r) => s.favoris.includes(r.id)).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
export const parNom = (s, nom) => { const c = cle(nom), l = c ? recettes(s).filter((r) => cle(r.nom) === c) : []; return l.find((r) => s.favoris.includes(r.id)) || l[0] || null; };
export function chercher(s, texte, filtre = '') {
  const c = cle(texte);
  return recettes(s).filter((r) => (filtre === 'rapide' ? r.minutes > 0 && r.minutes <= 20 : filtre === 'vege' ? r.vege : true) && (!c || cle(r.nom).includes(c) || lireTout(r.ingredients).some((l) => cle(l.nom).includes(c))))
    .sort((a, b) => (cle(b.nom).includes(c) - cle(a.nom).includes(c)) || a.nom.localeCompare(b.nom, 'fr'));
}

// ---- Repas
export const nomRepas = (s, r) => trouverRecette(s, r.recette)?.nom || r.nom;
export const duMoment = (s, date, moment) => s.repas.filter((r) => r.date === date && r.moment === moment);

// Ce qu'elle mange souvent, d'après les repas notés des quatre derniers mois.
export function habituels(s, jour) {
  const depuis = ajouterJours(jour, -120), l = new Map();
  for (const r of s.repas) {
    if (r.date > jour || r.date < depuis) continue;
    const nom = nomRepas(s, r), c = cle(nom), x = l.get(c) || { nom, recette: parNom(s, nom)?.id || null, n: 0, dernier: '' };
    x.n += 1; if (r.date > x.dernier) x.dernier = r.date; l.set(c, x);
  }
  return [...l.values()].sort((a, b) => b.n - a.n || b.dernier.localeCompare(a.dernier));
}

const hasard = (t) => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
const saisonOk = (r, jour) => { const m = Number(jour.slice(5, 7)); return !r.saison || (r.saison === 'ete' ? m >= 5 && m <= 9 : m >= 10 || m <= 3); };
// Une idée sur deux est un plat qu'elle aime, l'autre ressemble à ce qu'elle mange. Rien de mangé ces 4 derniers jours ni déjà prévu.
export function idees(s, jour, tour = 0, combien = 6) {
  const pris = new Set(s.repas.filter((r) => r.date > ajouterJours(jour, -4)).map((r) => cle(nomRepas(s, r))));
  const habitude = habituels(s, jour), vus = new Map(habitude.map((h) => [cle(h.nom), h])), gouts = new Map();
  for (const h of habitude) { const r = trouverRecette(s, h.recette); if (r) for (const l of lireTout(r.ingredients)) if (rayonDe(s, l.nom) !== 'placard') gouts.set(cle(l.nom), (gouts.get(cle(l.nom)) || 0) + h.n); }
  for (const r of favorites(s)) for (const l of lireTout(r.ingredients)) if (rayonDe(s, l.nom) !== 'placard') gouts.set(cle(l.nom), (gouts.get(cle(l.nom)) || 0) + 1);
  const tous = recettes(s).map((r) => ({ nom: r.nom, recette: r.id, r }));
  for (const h of habitude) if (!h.recette && h.n >= 2) tous.push({ nom: h.nom, recette: null, r: null });
  const connus = [], neufs = [];
  for (const x of tous) {
    const c = cle(x.nom), h = vus.get(c), favori = s.favoris.includes(x.recette);
    if (pris.has(c)) continue;
    const alea = hasard(`${jour}${c}`);
    if (favori || h) {
      const raison = h && h.dernier < ajouterJours(jour, -21) ? 'Ça fait longtemps' : h?.n >= 2 ? 'Souvent au menu' : favori ? 'Favorite' : 'Déjà cuisinée';
      connus.push({ nom: x.nom, recette: x.recette, raison, note: (favori ? 2 : 0) + Math.min(h?.n || 0, 4) + alea * 2 });
    } else if (saisonOk(x.r, jour)) {
      const l = lireTout(x.r.ingredients), gout = l.reduce((t, i) => t + Math.min(gouts.get(cle(i.nom)) || 0, 3), 0) / l.length;
      neufs.push({ nom: x.nom, recette: x.recette, raison: gout >= 0.5 ? 'Dans tes goûts' : 'À essayer', note: gout * 2 + alea });
    }
  }
  const tri = (a, b) => b.note - a.note, melange = []; connus.sort(tri); neufs.sort(tri);
  while (connus.length || neufs.length) { if (connus.length) melange.push(connus.shift()); if (neufs.length) melange.push(neufs.shift()); }
  const n = Math.min(combien, melange.length);
  return Array.from({ length: n }, (_, k) => melange[(tour * combien + k) % melange.length]).map(({ nom, recette, raison }) => ({ nom, recette, raison }));
}

// ---- Courses
export const RAYONS = { legumes: 'Fruits et légumes', viande: 'Viande et poisson', frais: 'Frais', pain: 'Boulangerie', epicerie: 'Épicerie', surgele: 'Surgelés', boisson: 'Boissons', maison: 'Maison et beauté', placard: 'Fond de placard', autre: 'Autre' };
// Le premier mot reconnu décide. Ce qu'elle corrige est retenu dans s.rayons.
const INDICES = [
  ['placard', 'huile d’olive'],
  ['surgele', 'surgelé, glace, sorbet, frites'],
  ['epicerie', 'lait de coco, crème de coco, beurre de cacahuète, haricot rouge, haricot blanc, pois chiche, tomates concassées, coulis, compote, confiture, pâte à tartiner, maïs, bouillon, thon, sardine, olives, cornichon, chapelure, pesto, galette de riz'],
  ['placard', 'huile, sel, poivre, vinaigre, farine, sucre, levure, curry, paprika, cumin, curcuma, cannelle, muscade, moutarde, miel, sauce soja, herbes de provence, origan, thym, laurier, épice, maïzena, ail en poudre, concentré de tomate, ketchup, mayonnaise'],
  ['frais', 'pâte feuilletée, pâte brisée, pâte à pizza, gnocchi, ravioli, tortellini, tofu'],
  ['maison', 'papier, aluminium, essuie tout, lessive, éponge, sac poubelle, liquide vaisselle, shampoing, gel douche, dentifrice, savon, coton, déodorant, mouchoir, adoucissant, serviette'],
  ['boisson', 'eau, jus, soda, coca, thé glacé, sirop, bière, vin, limonade'],
  ['pain', 'pain, baguette, brioche, croissant, burger, wrap, tortilla, pita, naan, biscotte'],
  ['viande', 'poulet, dinde, boeuf, steak, veau, porc, agneau, jambon, lardon, saucisse, merguez, chorizo, bacon, saumon, cabillaud, colin, poisson, crevette, truite, viande'],
  ['frais', 'oeuf, lait, beurre, crème, yaourt, fromage, gruyère, emmental, parmesan, mozzarella, feta, chèvre, ricotta, mascarpone, comté, cheddar, reblochon, camembert, raclette, burrata, skyr, houmous'],
  ['epicerie', 'pâtes, spaghetti, penne, tagliatelles, coquillettes, macaroni, nouilles, lasagnes, riz, semoule, quinoa, boulgour, lentilles, céréales, avoine, chocolat, biscuit, gâteau, chips, café, thé, tisane, noix, amande, noisette, sésame, conserve'],
  ['legumes', 'tomate, oignon, échalote, ail, carotte, courgette, aubergine, poivron, pomme, poireau, champignon, épinard, salade, laitue, roquette, mâche, concombre, avocat, brocoli, chou, courge, potimarron, butternut, patate, haricot, petits pois, radis, betterave, navet, céleri, fenouil, endive, asperge, citron, orange, clémentine, banane, fraise, framboise, myrtille, poire, pêche, abricot, raisin, kiwi, mangue, ananas, melon, pastèque, fruit, légume, basilic, persil, coriandre, menthe, ciboulette, aneth, gingembre'],
].map(([r, mots]) => [r, mots.split(', ').map(cle)]);
export function rayonDe(s, nom) {
  const c = cle(nom); if (RAYONS[s.rayons[c]]) return s.rayons[c];
  return INDICES.find(([, mots]) => mots.some((m) => ` ${c} `.includes(` ${m} `)))?.[0] || 'autre';
}

// Tout ce qu'il faut : les ingrédients des repas à venir et ce qu'elle a noté elle-même. « pris » : 0 à acheter, 1 dans le panier, 2 terminé.
function besoins(s, jour, fin) {
  const l = s.courses.map((c) => ({ ...lire(c.texte), pris: c.pris ? 1 : 0, course: c.id }));
  for (const r of s.repas) {
    if (r.date < jour || (fin && r.date > fin)) continue;
    const recette = trouverRecette(s, r.recette), lignes = recette ? pourParts(recette, r.parts) : lireTout(r.ingredients);
    for (const x of lignes) l.push({ ...x, pris: r.pris[cle(x.nom)] || 0, repas: r.id, pour: nomRepas(s, r) });
  }
  return l.filter((x) => x.nom && x.pris < 2);
}
const aCompter = (u) => u !== 'g' && u !== 'ml';
function assembler(liste) {
  const l = new Map();
  for (const b of liste) { const c = cle(b.nom) || b.nom, x = l.get(c) || { cle: c, nom: b.nom, totaux: {}, sources: [] }; if (b.qte !== null) x.totaux[b.unite] = (x.totaux[b.unite] || 0) + b.qte; if (b.nom.length > x.nom.length) x.nom = b.nom; x.sources.push(b); l.set(c, x); }
  return [...l.values()].map(({ totaux, ...x }) => ({ ...x, nom: x.nom[0].toUpperCase() + x.nom.slice(1), combien: Object.entries(totaux).map(([u, q]) => quantite(aCompter(u) ? Math.ceil(arrondi(q)) : Math.ceil(arrondi(q)), u)).join(' + ') }));
}
// periode : '' tout, 'semaine' jusqu'à dimanche.
export function courses(s, jour, periode = '') {
  const b = besoins(s, jour, periode === 'semaine' ? ajouterJours(lundi(jour), 6) : null), acheter = assembler(b.filter((x) => !x.pris));
  const rayons = Object.entries(RAYONS).map(([id, nom]) => ({ id, nom, articles: acheter.filter((a) => rayonDe(s, a.nom) === id).sort((x, y) => x.nom.localeCompare(y.nom, 'fr')) })).filter((r) => r.articles.length);
  return { rayons, combien: acheter.length, panier: assembler(b.filter((x) => x.pris)).sort((x, y) => x.nom.localeCompare(y.nom, 'fr')) };
}
export const apresDimanche = (s, jour) => { const fin = ajouterJours(lundi(jour), 6); return besoins(s, jour).some((b) => b.repas && s.repas.find((r) => r.id === b.repas).date > fin); };
// Change l'état d'un article partout où il est demandé. Un article noté à la main et terminé disparaît.
export function marquer(s, article, pris) {
  for (const b of article.sources) {
    if (b.repas) { const r = s.repas.find((x) => x.id === b.repas); if (!r) continue; if (pris) r.pris[article.cle] = pris; else delete r.pris[article.cle]; } else if (pris === 2) s.courses = s.courses.filter((c) => c.id !== b.course); else { const c = s.courses.find((x) => x.id === b.course); if (c) c.pris = !!pris; }
  }
}
// « tomates, pain, 1,5 l de lait » : plusieurs articles d'un coup.
export const decouper = (texte) => String(texte).replace(/(\d),(\d)/g, '$1\u0001$2').split(/[\n,]/).map((t) => t.replace(/\u0001/g, ',').trim()).filter(Boolean);
