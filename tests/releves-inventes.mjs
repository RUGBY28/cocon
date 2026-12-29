// Fabrique de faux relevés pour les tests. Personnes, comptes, magasins et montants inventés.
const code = (t) => { const o = { '€': 128, '’': 146 }; return [...t].map((c) => { const n = o[c] ?? c.charCodeAt(0); return n > 126 || '()\\'.includes(c) ? `\\${n.toString(8).padStart(3, '0')}` : c; }).join(''); };
const largeur = (t, h) => [...t].reduce((s, c) => s + ('.,: /il'.includes(c) ? 0.278 : /[0-9a-z€*-]/.test(c) ? 0.54 : 0.68), 0) * h;
// pages : [[texte, x, y depuis le haut, taille?, aligné à droite?], …]
export function pdf(pages) {
  const o = []; const obj = (t) => o.push(t);
  obj('<< /Type /Catalog /Pages 2 0 R >>');
  obj(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}] >>`);
  obj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  pages.forEach((p, i) => {
    const flux = p.map(([t, x, y, h = 9, droite]) => `BT /F1 ${h} Tf 1 0 0 1 ${(droite ? x - largeur(t, h) : x).toFixed(2)} ${842 - y} Tm (${code(t)}) Tj ET`).join('\n');
    obj(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`);
    obj(`<< /Length ${flux.length} >>\nstream\n${flux}\nendstream`);
  });
  let t = '%PDF-1.4\n'; const pos = o.map((x, i) => { const p = t.length; t += `${i + 1} 0 obj\n${x}\nendobj\n`; return p; });
  const x = t.length; t += `xref\n0 ${o.length + 1}\n0000000000 65535 f \n${pos.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer << /Size ${o.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
  return Uint8Array.from(t, (c) => c.charCodeAt(0));
}
const fr = (n) => Math.abs(n).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

export const BNP = [
  ['01.03', ['VIR SEPA RECU /DE SOCIETE EXEMPLE', '/MOTIF SALAIRE FEVRIER /REF 000111'], 1500],
  ['02.03', ['VIR SEPA EMIS /MOTIF LOYER MARS', '/BEN AGENCE EXEMPLE /REFDO 0002'], -615],
  ['03.03', ['PRLV SEPA FREE MOBILE ECH/030327', 'ID EMETTEUR/FR00ZZZ000000 MDT/XX-1 REF/9 LIB/FORFAIT'], -35],
  ['04.03', ['FACTURE CARTE DU 030327 SUPERMARCHE LILAS', 'CARTE 4974XXXXXXXX0000'], -48.2],
  ['08.03', ['FACTURE CARTE DU 060327 STATION DU PONT', 'CARTE 4974XXXXXXXX0000'], -46],
  ['09.03', ['VIR SEPA EMIS /MOTIF /BEN REVOLUT BANK'], -100],
  ['10.03', ['VIR CPTE A CPTE EMIS /MOTIF EPARGNE /BEN LIVRET A'], -180],
  ['15.03', ['FACTURE CARTE DU 130327 BOUTIQUE MYSTERE', 'CARTE 4974XXXXXXXX0000'], -22.5],
  ['16.03', ['FACTURE CARTE DU 150327 PHARMACIE DU PARC', 'CARTE 4974XXXXXXXX0000'], -12.9],
  ['18.03', ['AVOIR CARTE DU 170327 ZARA EXEMPLE', 'CARTE 4974XXXXXXXX0000'], 19.99],
  ['22.03', ['FACTURE CARTE DU 200327 BOULANGERIE DU COIN', 'CARTE 4974XXXXXXXX0000'], -1.2],
  ['22.03', ['FACTURE CARTE DU 200327 BOULANGERIE DU COIN', 'CARTE 4974XXXXXXXX0000'], -1.2],
  ['31.03', ['* COMMISSIONS COTISATION ESPRIT LIBRE'], -3.5],
];
export function bnpPdf(ops = BNP, { faux = 0 } = {}) {
  const pages = []; let p, y;
  const page = (n) => { p = [['BNP PARIBAS', 40, 40, 12], ['RELEVE DE COMPTE CHEQUES', 200, 60, 12], [`P. ${n}`, 540, 60], ['du 28 février 2027 au 31 mars 2027', 200, 76], ['Date', 42, 120], ['Nature des opérations', 80, 120], ['Valeur', 380, 120], ['Débit', 455, 120], ['Crédit', 530, 120]]; pages.push(p); y = 140; };
  page(1);
  p.push(['SOLDE CREDITEUR AU 28.02.2027', 80, y], ['1 234,56', 560, y, 9, true]); y += 16;
  for (const [d, mots, m] of ops) {
    if (y > 260 && pages.length === 1) { p.push(['BNP PARIBAS SA au capital de 2 000 000 000,00 euros', 80, 800, 6]); page(2); }
    p.push([d, 42, y], [mots[0], 80, y], [d, 380, y], [fr(m), m < 0 ? 485 : 560, y, 9, true]); y += 10;
    for (const x of mots.slice(1)) { p.push([x, 80, y]); y += 10; }
    y += 4;
  }
  const s = (f) => ops.filter(([, , m]) => f(m)).reduce((t, [, , m]) => t + m, 0);
  p.push(['TOTAL DES OPERATIONS', 80, y], [fr(s((m) => m < 0)), 485, y, 9, true], [fr(s((m) => m > 0)), 560, y, 9, true]); y += 16;
  p.push(['SOLDE CREDITEUR AU 31.03.2027', 80, y], [fr(1234.56 + s(() => true) + faux), 560, y, 9, true]); y += 30;
  p.push(['BNP PARIBAS SA au capital de 2 000 000 000,00 euros', 80, y, 6]);
  return pdf(pages);
}
export const bnpCsv = (ops = BNP) => `Compte de chèques;****0000;31/03/2027;;1 000,00\nDate operation;Libelle court;Type operation;Libelle operation;Montant operation en euro\n${ops.map(([d, mots, m]) => `${d.replace('.', '/')}/2027;;;${mots.join(' ')};${m < 0 ? '-' : ''}${fr(m)}`).join('\n')}\n`;

export const REV = [
  ['TOPUP', '2027-03-09 08:00:00', 'Top-Up by *0000', 100, 0, 'COMPLETED'],
  ['CARD_PAYMENT', '2027-03-11 12:30:00', 'Cinéma Étoile', -10.5, 0, 'COMPLETED'],
  ['CARD_PAYMENT', '2027-03-12 19:00:00', 'Café, des Arts', -15, 0, 'COMPLETED'],
  ['CARD_PAYMENT', '2027-03-13 10:00:00', 'Magasin refusé', -50, 0, 'REVERTED'],
  ['TRANSFER', '2027-03-20 10:00:00', 'To pocket Vacances', -20, 0, 'COMPLETED'],
  ['ATM', '2027-03-21 10:00:00', 'Cash at Distributeur', -20, 1, 'COMPLETED'],
];
export function revolutCsv(fr) {
  const T = fr ? { t: 'Type,Produit,Date de début,Date de fin,Description,Montant,Frais,Devise,État,Solde', COMPLETED: 'TERMINÉ', REVERTED: 'ANNULÉ', p: 'Actuel', e: 'Épargne' } : { t: 'Type,Product,Started Date,Completed Date,Description,Amount,Fee,Currency,State,Balance', COMPLETED: 'COMPLETED', REVERTED: 'REVERTED', p: 'Current', e: 'Savings' };
  let s = 0;
  return `${T.t}\n${REV.map(([t, d, l, m, f, e]) => { if (e === 'COMPLETED') s += m - f; return `${t},${T.p},${d},${e === 'COMPLETED' ? d : ''},${l.includes(',') ? `"${l}"` : l},${m.toFixed(2)},${f.toFixed(2)},EUR,${T[e]},${s.toFixed(2)}`; }).join('\n')}\nTRANSFER,${T.e},2027-03-20 10:00:00,2027-03-20 10:00:00,Vacances,20.00,0.00,EUR,${T.COMPLETED},20.00\nCARD_PAYMENT,${T.p},2027-03-22 10:00:00,2027-03-22 10:00:00,London Shop,-9.00,0.00,GBP,${T.COMPLETED},3.00\n`;
}
export function revolutPdf(francais) {
  const T = francais ? ['Relevé en EUR', 'Solde du compte', 'Transactions du compte du 1 mars 2027 au 31 mars 2027', 'Argent sortant', 'Argent entrant', 'Solde', 'En attente du 1 mars 2027 au 31 mars 2027', 'mars'] : ['EUR Statement', 'Balance summary', 'Account transactions from 1 March 2027 to 31 March 2027', 'Money out', 'Money in', 'Balance', 'Pending from 1 March 2027 to 31 March 2027', 'Mar'];
  const e = (n) => (francais ? `${fr(n)} €` : `€${Math.abs(n).toFixed(2)}`);
  const p = [['Revolut', 40, 40, 16], [T[0], 420, 40, 14], [T[1], 40, 90, 12], ['Product', 40, 110], [T[3], 300, 110], [T[4], 380, 110], [T[5], 500, 110], ['Account (Current)', 40, 124], ['€66.50', 300, 124], ['€100.00', 380, 124], ['€33.50', 500, 124]];
  let y = 150; const titres = () => { p.push(['Date', 40, y], ['Description', 130, y], [T[3], 340, y], [T[4], 420, y], [T[5], 500, y]); y += 18; };
  p.push([T[6], 40, y, 12]); y += 16; titres(); p.push([`31 ${T[7]} 2027`, 40, y], ['Achat en attente', 130, y], [e(7), 340, y]); y += 24;
  p.push([T[2], 40, y, 12]); y += 16; titres(); let s = 0;
  for (const [, d, l, m, f, etat] of REV) {
    if (etat !== 'COMPLETED') continue;
    s += m - f;
    p.push([`${Number(d.slice(8, 10))} ${T[7]} 2027`, 40, y], [l, 130, y], [e(m - f), m < 0 ? 340 : 420, y], [e(s), 500, y]); y += 11;
    p.push(['Card: 516793******0000', 130, y, 7]); y += 18;
  }
  p.push(['Revolut Bank UAB', 40, 800, 7]);
  return pdf([p]);
}
