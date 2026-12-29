// Lit un relevé bancaire (CSV ou PDF) et en sort des lignes simples. Aucun affichage, aucun envoi.
// Une ligne : { op: jour de l'opération, date: jour de l'achat, montant: négatif si l'argent sort, libelle, type }
import { ajouterJours } from './dates.js';

export const sansAccent = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’`]/g, "'");
export const plat = (t) => sansAccent(t).toLowerCase().replace(/\s+/g, ' ').trim();
const cts = (n) => Math.round(n * 100);

// « 1 250,40 € », « -12.90 », « €1,250.40 », « 12,90- »
export function lireNombre(t) {
  let x = String(t ?? '').replace(/[\s'’]|€|eur\b/gi, '').replace(/−|–/g, '-');
  if (!/^[-+(]?\d[\d.,]*[-)]?$/.test(x)) return NaN;
  const negatif = /^[-(]|-$/.test(x);
  x = x.replace(/[-+()]/g, '');
  const d = x.match(/[.,](\d{1,2})$/);
  const n = Number((d ? x.slice(0, -d[0].length) : x).replace(/[.,]/g, '') + (d ? `.${d[1]}` : ''));
  return negatif ? -n : n;
}

const MOIS = [/^jan/, /^fe[vb]/, /^mar/, /^a[vp]r/, /^ma[iy]/, /^jui?n/, /^jui?l/, /^ao|^aug/, /^sep/, /^oct/, /^nov/, /^dec/];
const NOM_MOIS = '(?:janv?|jan|fevr?|feb|mars?|avr|apr|mai|may|juin|jun|juil|jul|aout|aug|sept?|oct|nov|dec)[a-z]*\\.?';
const iso = (a, m, j) => {
  a = Number(a); m = Number(m); j = Number(j); if (a < 100) a += 2000;
  const d = new Date(a, m - 1, j);
  return a > 1999 && a < 2100 && d.getMonth() === m - 1 && d.getDate() === j ? `${a}-${String(m).padStart(2, '0')}-${String(j).padStart(2, '0')}` : null;
};
const DATES = [
  [/^(\d{4})-(\d{2})-(\d{2})(?:[T ]\d{2}:\d{2}.*)?/, (m) => iso(m[1], m[2], m[3])],
  [/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?!\d)/, (m) => iso(m[3], m[2], m[1])],
  [new RegExp(`^(\\d{1,2})(?:er)? (${NOM_MOIS}) (\\d{4})`), (m) => iso(m[3], MOIS.findIndex((r) => r.test(m[2])) + 1, m[1])],
  [new RegExp(`^(${NOM_MOIS}) (\\d{1,2}),? (\\d{4})`), (m) => iso(m[3], MOIS.findIndex((r) => r.test(m[1])) + 1, m[2])],
];
// Date au début d'un texte : { date, longueur }. « fin » sert à deviner l'année de « 24.03 ».
export function dateEnTete(t, fin) {
  const x = sansAccent(t).toLowerCase();
  for (const [re, f] of DATES) { const m = x.match(re); if (m) { const date = f(m); if (date) return { date, longueur: m[0].length }; } }
  const m = fin && x.match(/^(\d{2})[/. ](\d{2})(?![\d/.,])/);
  if (!m) return null;
  let a = Number(fin.slice(0, 4)), date = iso(a, m[2], m[1]);
  if (date && date > ajouterJours(fin, 10)) date = iso(a - 1, m[2], m[1]);
  return date ? { date, longueur: m[0].length } : null;
}
const lireDate = (t) => dateEnTete(String(t ?? '').trim())?.date || null;

// « … CARTE DU 240327 … » : le vrai jour de l'achat, si c'est plausible.
function jourAchat(libelle, op) {
  const m = sansAccent(libelle).match(/\bDU (\d{2})[/.]?(\d{2})[/.]?(\d{2})\b/i), d = m && iso(m[3], m[2], m[1]);
  return d && d <= op && d >= ajouterJours(op, -12) ? d : op;
}
const ligne = (op, montant, libelle, type = '') => ({ op, date: jourAchat(libelle, op), montant: cts(montant) / 100, libelle: libelle.replace(/\s+/g, ' ').trim(), type });

export function decoder(octets) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(octets); } catch { return new TextDecoder('windows-1252').decode(octets); }
}

// ---- CSV
export function decouper(texte) {
  const t = texte.replace(/^\ufeff/, ''), debut = t.split(/\r?\n/).slice(0, 15).join('\n').replace(/"[^"]*"/g, '');
  const sep = [';', '\t', ','].map((s) => [s, debut.split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
  const lignes = []; let l = [], c = '', dedans = false;
  for (let i = 0; i < t.length; i++) {
    const x = t[i];
    if (dedans) { if (x !== '"') c += x; else if (t[i + 1] === '"') { c += x; i++; } else dedans = false; }
    else if (x === '"' && !c.trim()) { dedans = true; c = ''; } else if (x === sep) { l.push(c.trim()); c = ''; }
    else if (x === '\n' || x === '\r') { if (c || l.length) { l.push(c.trim()); lignes.push(l); } l = []; c = ''; } else c += x;
  }
  if (c || l.length) { l.push(c.trim()); lignes.push(l); }
  return lignes;
}
function colonnes(entete) {
  const n = entete.map((x) => plat(x).replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim());
  const col = (...res) => { for (const re of res) { const i = n.findIndex((x) => re.test(x)); if (i >= 0) return i; } return -1; };
  const c = {
    date: col(/^started date|^date de debut/, /^date (d )?operation/, /^date/), fin: col(/^completed date|^date de fin/),
    libelle: col(/^libelle (de l |d )?operation/, /^description/, /^libelle/, /^nature|^intitule|^detail/), court: col(/^libelle court/, /^libelle simplifie/),
    montant: col(/^montant|^amount/), debit: col(/^debit/, /^argent sortant|^money out/), credit: col(/^credit/, /^argent entrant|^money in/),
    frais: col(/^frais|^fee/), devise: col(/^devise|^currency/), etat: col(/^etat|^state|^statut/), type: col(/^type/), produit: col(/^produit|^product/), solde: col(/^solde|^balance/),
  };
  return c.date >= 0 && (c.montant >= 0 || (c.debit >= 0 && c.credit >= 0)) ? c : null;
}
// Sans ligne de titres : on regarde ce que contient chaque colonne.
function deviner(lignes) {
  const l = lignes.filter((x) => x.length >= 3), large = Math.max(0, ...l.map((x) => x.length)), part = (i, f) => l.filter((x) => f(x[i] ?? '')).length / (l.length || 1);
  const cols = Array.from({ length: large }, (_, i) => i), estDate = (x) => !!lireDate(x), estNombre = (x) => /[.,]\d{1,2}\b/.test(x) && !estDate(x) && !Number.isNaN(lireNombre(x));
  const date = cols.find((i) => part(i, estDate) >= 0.6), nombres = cols.filter((i) => part(i, estNombre) >= 0.6);
  if (date === undefined || !nombres.length) return null;
  const longueur = (i) => l.reduce((t, x) => t + (estDate(x[i] ?? '') || estNombre(x[i] ?? '') ? 0 : (x[i] ?? '').length), 0);
  const libelle = cols.filter((i) => i !== date && !nombres.includes(i)).sort((a, b) => longueur(b) - longueur(a))[0] ?? -1;
  return { date, libelle, montant: nombres[0], fin: -1, court: -1, debit: -1, credit: -1, frais: -1, devise: -1, etat: -1, type: -1, produit: -1, solde: -1 };
}
export function lireCsv(texte, nom = '') {
  const tout = decouper(texte);
  let debut = 0, c = null;
  for (let i = 0; i < Math.min(12, tout.length) && !c; i++) { c = colonnes(tout[i]); if (c) debut = i + 1; }
  c ||= deviner(tout);
  if (!c) return null;
  const lignes = []; let ecartees = 0;
  for (const l of tout.slice(debut)) {
    const v = (k) => (c[k] >= 0 ? l[c[k]] ?? '' : ''), op = lireDate(v('date')) || lireDate(v('fin'));
    if (!op) continue;
    let m = c.montant >= 0 ? lireNombre(v('montant')) : (Math.abs(lireNombre(v('credit'))) || 0) - (Math.abs(lireNombre(v('debit'))) || 0);
    if (Number.isNaN(m)) continue;
    if (v('etat') && !/^(completed|termine|effectue|complete)/.test(plat(v('etat')))) continue; // en attente, refusé, annulé
    if (/saving|epargne|deposit|depot|pocket|poche|coffre|invest|crypto/.test(plat(v('produit')))) continue; // l'autre côté du virement
    if (v('devise') && v('devise').toUpperCase() !== 'EUR') { ecartees++; continue; }
    m -= Math.abs(lireNombre(v('frais'))) || 0;
    if (!cts(m)) continue;
    lignes.push(ligne(op, m, v('libelle') || v('court') || v('type'), plat(v('type'))));
  }
  const haut = plat(tout.slice(0, 3).flat().join(' ')), fichier = plat(nom);
  const banque = /started date|date de debut/.test(haut) || /revolut/.test(fichier) ? 'revolut' : /libelle court|\bbnp|compte (de )?cheques?|\*{4}\d{4}/.test(haut) || /bnp/.test(fichier) ? 'bnp' : null;
  return { banque, format: 'csv', lignes, controle: null, ecartees };
}

// ---- PDF : pages = listes de morceaux de texte { t, x, y, l (largeur), h (hauteur) }, y vers le bas
const MONTANT = /(?:€ ?)?[-−+]? ?(?:€ ?)?(?:\d{1,3}(?:[ .,]\d{3})+|\d+) ?[.,] ?\d{2}(?!\d)(?: ?€)?/g;
export function enLignes(morceaux) {
  const tri = morceaux.filter((m) => m.t.trim()).sort((a, b) => a.y - b.y || a.x - b.x), rangs = [];
  for (const m of tri) { const r = rangs.at(-1); if (r && Math.abs(m.y - r.y) <= Math.max(2, m.h * 0.35)) r.m.push(m); else rangs.push({ y: m.y, h: m.h || 9, m: [m] }); }
  return rangs.map((r) => {
    const cases = [];
    for (const m of r.m.sort((a, b) => a.x - b.x)) {
      const t = m.t.replace(/\s+/g, ' '), c = cases.at(-1), trou = c ? m.x - c.x1 : Infinity;
      if (trou > (m.h || 9) * 0.9) cases.push({ t, x0: m.x, x1: m.x + m.l });
      else { c.t += (trou > (m.h || 9) * 0.15 && !/ $/.test(c.t) ? ' ' : '') + t; c.x1 = Math.max(c.x1, m.x + m.l); }
    }
    return { y: r.y, h: r.h, cases, texte: cases.map((c) => c.t.trim()).join(' ') };
  });
}
// Où se trouve un mot dans la page, même si plusieurs colonnes sont collées dans un seul morceau.
function reperer(l, re) {
  for (const c of l.cases) {
    const t = sansAccent(c.t).toLowerCase(), m = t.match(re);
    if (m) { const pas = (c.x1 - c.x0) / (t.length || 1); return { x0: c.x0 + m.index * pas, x1: c.x0 + (m.index + m[0].length) * pas }; }
  }
  return null;
}
function entete(l) {
  const t = plat(l.texte);
  if (!/\bdate\b/.test(t) || !/nature|libelle|description|operation|detail/.test(t)) return null;
  const debit = reperer(l, /debits?\b|argent sortant|sorties?\b|money out/), credit = reperer(l, /credits?\b|argent entrant|entrees?\b|money in/);
  if (!debit || !credit) return null;
  return { debit, credit, solde: reperer(l, /solde|balance/), texte: reperer(l, /nature|libelle|description|operation|detail/) };
}
const ecart = (a, b) => Math.max(0, a.x0 - b.x1, b.x0 - a.x1) * 1000 + Math.abs((a.x0 + a.x1) - (b.x0 + b.x1)) / 2;
function montants(l, cols) {
  const r = [];
  for (const c of l.cases) for (const m of c.t.matchAll(MONTANT)) {
    const pas = (c.x1 - c.x0) / (c.t.length || 1), p = { x0: c.x0 + m.index * pas, x1: c.x0 + (m.index + m[0].length) * pas };
    if (p.x1 < Math.min(cols.debit.x0, cols.credit.x0) - 4) continue;
    const ou = ['debit', 'credit', 'solde'].filter((k) => cols[k]).sort((a, b) => ecart(p, cols[a]) - ecart(p, cols[b]))[0];
    r.push({ ou, v: lireNombre(m[0]), x0: p.x0 });
  }
  return r;
}
const DEVISES = /\b(usd|gbp|chf|pln|ron|sek|nok|dkk|jpy|cad|aud|czk|huf)\b/;
export function lirePdf(pages) {
  const doc = pages.map(enLignes), texte = plat(doc.map((p) => p.map((l) => l.texte).join('\n')).join('\n'));
  if (texte.replace(/\W/g, '').length < 40) return { erreur: 'vide' };
  const banque = /revolut/.test(texte) && !/bnp paribas|bnpafrpp/.test(texte.slice(0, 1500)) ? 'revolut' : /bnp paribas|bnpafrpp/.test(texte) ? 'bnp' : null;
  if (banque === 'revolut') { const d = texte.slice(0, 800).match(new RegExp(`(?:releve[^.]{0,20}|statement[^.]{0,12})${DEVISES.source}|${DEVISES.source} statement`)); if (d) return { erreur: 'devise' }; }
  // Fin de période, pour retrouver l'année des dates courtes
  let fin = null;
  for (const m of texte.matchAll(new RegExp(`\\bau (\\d{1,2}(?:er)? ${NOM_MOIS} \\d{4}|\\d{2}[/.]\\d{2}[/.]\\d{4})`, 'g'))) { const d = lireDate(m[1]); if (d && (!fin || d > fin)) fin = d; }
  if (!fin) for (const m of texte.matchAll(/\b\d{2}[/.]\d{2}[/.]\d{4}\b/g)) { const d = lireDate(m[0]); if (d && (!fin || d > fin)) fin = d; }
  const lignes = [], soldes = []; let cols = null, cours = null, ouvert = true, dernier = null;
  const clore = () => {
    if (cours && cours.montant !== null && (!cours.attendSolde || cours.solde !== null)) { const l = ligne(cours.op, cours.montant, cours.libelle); if (cts(l.montant)) lignes.push(cours.solde !== null ? { ...l, solde: cours.solde } : l); }
    cours = null;
  };
  for (const page of doc) {
    clore(); dernier = null;
    for (const l of page) {
      const t = plat(l.texte), e = entete(l);
      if (e) { clore(); cols = e; continue; }
      if (/^releve de (livret|compte epargne|ldd|lep|pel|cel)/.test(t)) { clore(); ouvert = false; if (!lignes.length && !soldes.length) return { erreur: 'livret' }; continue; }
      if (/^releve de compte|account transactions|transactions du compte|operations du compte/.test(t)) { clore(); ouvert = true; continue; }
      const tete = dateEnTete(l.texte, fin);
      if (!tete && /\b(pending|reverted|en attente|annulee?s?|refusee?s?|pockets?|poches?|coffres?|savings)\b/.test(t) && /\b(from|du|de|depuis)\b.*\d{4}/.test(t)) { clore(); ouvert = false; continue; }
      if (!cols || !ouvert) continue;
      const m = montants(l, cols);
      if (/^(ancien |nouveau )?solde\b|^total des (operations|mouvements)|^sous.?total/.test(t)) {
        clore();
        if (/solde/.test(t) && m.length) { const v = m.at(-1); soldes.push(Math.abs(v.v) * (/debiteur/.test(t) || (v.ou === 'debit' && !/crediteur/.test(t)) ? -1 : 1)); }
        dernier = null; continue;
      }
      const prendre = () => {
        for (const x of m) if (x.ou === 'solde') cours.solde = x.v; else if (cours.montant === null) cours.montant = Math.abs(x.v) * (x.ou === 'debit' ? -1 : 1);
      };
      const mots = (saut) => {
        let r = '', reste = saut;
        for (const c of l.cases) {
          if (m.some((x) => x.x0 >= c.x0 - 1 && x.x0 <= c.x1)) { const a = c.t.search(MONTANT); if (a > 0) r += ` ${c.t.slice(Math.min(reste, a), a)}`; reste = Math.max(0, reste - c.t.length - 1); continue; }
          r += ` ${c.t.slice(reste)}`; reste = Math.max(0, reste - c.t.trim().length - 1);
        }
        return r.trim();
      };
      if (tete) {
        clore();
        cours = { op: tete.date, montant: null, solde: null, attendSolde: !!cols.solde, libelle: '' };
        prendre();
        let suite = mots(tete.longueur);
        const v = dateEnTete(suite, fin); if (v) suite = suite.slice(v.longueur).trim(); // date de valeur juste après
        cours.libelle = suite.replace(/ \d{2}[/.]\d{2}([/.]\d{2,4})?$/, ''); // ou en fin de ligne
      } else if (cours && dernier && l.y - dernier.y <= Math.max(l.h, dernier.h) * 2.2 && (!cols.texte || Math.abs(l.cases[0].x0 - cols.texte.x0) < 160)) {
        if (cours.montant === null) prendre();
        if (banque !== 'revolut' || !cours.libelle) cours.libelle += ` ${mots(0)}`;
      } else if (cours) clore();
      dernier = l;
    }
  }
  clore();
  if (!cols) return { erreur: 'inconnu' };
  // Contrôle : le compte doit tomber juste.
  let controle = null;
  if (lignes.length > 1 && lignes.every((l) => l.solde !== undefined)) {
    const suit = (sens) => lignes.every((l, i) => { const p = lignes[i + sens]; return !p || cts(p.solde) + cts(l.montant) === cts(l.solde); });
    controle = suit(-1) || suit(1);
  } else if (soldes.length > 1) controle = cts(soldes[0]) + lignes.reduce((t, l) => t + cts(l.montant), 0) === cts(soldes.at(-1));
  return { banque, format: 'pdf', lignes: lignes.map(({ solde, ...l }) => l), controle, ecartees: 0 };
}

// ---- Fichier choisi → relevé, ou { erreur }
export async function lireFichier(octets, nom, ouvrirPdf) {
  const tete = String.fromCharCode(...octets.slice(0, 1024));
  if (tete.includes('%PDF-')) return lirePdf(await ouvrirPdf(octets));
  if (/^PK|^\xd0\xcf/.test(tete)) return { erreur: 'excel' };
  const r = lireCsv(decoder(octets), nom);
  return r || { erreur: 'inconnu' };
}
