// Range les lignes d'un relevé : enveloppes, doublons, virements entre ses comptes, épargne. Aucun affichage.
// Destination d'une ligne : identifiant d'enveloppe, 'emm', 'epargne', 'interne' (entre ses comptes), 'recu', 'non' (ne pas compter) ou null (à choisir).
import * as B from './budget.js';
import { id } from './etat.js';
import { moisDe, ajouterMois, ajouterJours, versDate } from './dates.js';
import { sansAccent, plat } from './releve.js';

const cts = (n) => Math.round(n * 100);
const jours = (a, b) => Math.round((versDate(a) - versDate(b)) / 864e5);
export const BANQUES = { bnp: 'BNP Paribas', revolut: 'Revolut' };
const HORS = ['epargne', 'interne', 'recu', 'non', 'emm'];

// ---- Nom lisible du commerçant ou de la personne
const beau = (t) => (/[a-zà-ÿ]/.test(t) ? t : t.toLowerCase().replace(/(^|[\s'.-])([a-zà-ÿ])/g, (x) => x.toUpperCase()).replace(/ (Du|De|Des|La|Le|Les|Et|Au|Aux|En)(?= )/g, (x) => x.toLowerCase()));
export function commerce(libelle) {
  let t = libelle.replace(/\s+/g, ' ').trim();
  const champ = (nom) => t.match(new RegExp(`/${nom}\\s+(.+?)(?=\\s*/[A-Z]{2,}|$)`))?.[1]?.trim();
  const personne = champ('BEN') || champ('DE');
  if (personne) t = personne;
  else {
    t = t.replace(/\b(ECH|ID EMETTEUR|MDT|REF|LIB|MOTIF)\s?\/.*$/i, '')
      .replace(/^\*\s*/, '')
      .replace(/^(facture|paiement|achat|avoir|remboursement|remboursmt|retrait|credit)\s+(par\s+)?(carte|cb|dab)\b/i, '')
      .replace(/^(prlv|prelevement)( sepa| europeen)?( emis| recu)?/i, '')
      .replace(/^(vir|virement)( sepa| cpte a cpte| instantane| permanent)*( emis| recu| inst| en votre faveur| faveur)*/i, '')
      .replace(/^\s*du\s+\d{2}[/.]?\d{2}[/.]?\d{2,4}/i, '')
      .replace(/\b(carte|cb)\s?[*\dX]{4,}.*$/i, '');
  }
  t = t.replace(/\b\d{1,2}[/.]\d{2}([/.]\d{2,4})?\b/g, ' ').replace(/\b\d{1,2}h\d{2}\b/gi, ' ').replace(/[*X]*\d{4,}\w*/g, ' ').replace(/\s+/g, ' ').replace(/^[\s*/-]+|[\s*/-]+$/g, '');
  return beau(t || libelle).slice(0, 48);
}
export const cleDe = (l) => (l.montant > 0 ? '+' : '') + sansAccent(commerce(l.libelle)).toUpperCase().replace(/[^A-Z ]/g, ' ').replace(/\s+/g, ' ').trim();

// ---- Mots connus
const MOTS = [
  [/pharma|\bdr\b|docteur|medecin|dentiste|dentaire|kine|osteo|opticien|optique|laboratoire|hopital|clinique|cpam|ameli|mutuelle|coiff|sephora|nocibe|marionnaud|yves rocher|onglerie|institut|esthet|parfumerie|normal\b/, 'sante'],
  [/total ?energies|\btotal\b|\besso\b|\bshell\b|\bavia\b|station|carburant|essence|\bbp\b|\bdac\b|\beni\b/, 'essence'],
  [/carrefour|leclerc|auchan|\blidl\b|\baldi\b|intermarche|monop|franprix|\bcasino\b|super ?u\b|hyper ?u\b|\bu express|picard|biocoop|naturalia|boulanger|boucher|fromager|primeur|epicerie|supermarche|superette|\bnetto\b|\bcora\b|\bmarche\b|grand frais|la vie claire|too good to go/, 'courses'],
  [/cinema|\bugc\b|pathe|\bcgr\b|theatre|concert|musee|restau|brasserie|pizz|sushi|kebab|\bbar\b|\bcafe\b|mc ?do|burger|\bkfc\b|starbucks|uber ?eats|deliveroo|\bfnac\b|cultura|ticketmaster|billet|bowling|piscine/, 'loisirs'],
  [/\bzara\b|h ?& ?m\b|kiabi|shein|vinted|uniqlo|primark|bershka|pull ?(and|&) ?bear|stradivarius|zalando|\basos\b|\bgemo\b|la halle|chauss|\bmango\b|\bpromod\b|\bjennyfer\b|etam|undiz/, 'vetements'],
];
const FIXES = [
  [/\bfree\b|orange|\bsfr\b|bouygues|\bsosh\b|red by|b&you|prixtel|la poste mobile/, null, /telephone|internet|mobile|forfait/],
  [/netflix|spotify|disney|deezer|apple\.com|itunes|google|amazon prime|canal ?\+|icloud|basic ?fit|fitness/, null, /abonnement/],
  [/\bedf\b|engie|total ?energies.*(elec|gaz)|eni gas|ekwateur|octopus|ohm energie|vattenfall/, 'elec', /electric/],
  [/veolia|\bsuez\b|\bsaur\b|\beaux?\b/, 'eau', /^eau/],
];
const ASSUREURS = /assur|\bmaif\b|macif|matmut|\bmma\b|\baxa\b|\bgmf\b|maaf|allianz|groupama|\blovys\b|luko|direct assurance/;
const BANALS = new Set(['assurance', 'charges', 'sorties', 'internet', 'telephone', 'autre', 'autres', 'divers', 'achats', 'mois', 'budget', 'pour', 'avec']);

const actives = (s, mois) => s.enveloppes.filter((e) => e.groupe !== 'epargne' && B.enveloppeActive(s, e, mois));
const estCarte = (t, l) => /carte|card|\bcb\b/.test(t) || /card|carte/.test(l.type);
const estVirement = (t, l) => /^vir|virement|cpte a cpte|^to |^from |^vers |^de |transfer/.test(t) || /transfer|virement/.test(l.type);
const estPrelevement = (t) => /^(prlv|prelevement)/.test(t);

const valable = (s, vers, mois) => HORS.includes(vers) || actives(s, mois).some((e) => e.id === vers);
export function classer(s, compte, l) {
  const mois = moisDe(l.date), t = plat(l.libelle), env = actives(s, mois), regle = s.regles[cleDe(l)], m = Math.abs(l.montant);
  if (regle && valable(s, regle, mois)) return { vers: regle, sur: true };
  const role = (r) => env.find((e) => e.role === r), sur = (e) => (e ? { vers: e.id, sur: true } : null);
  // Entre ses comptes
  if (compte === 'revolut' ? /^top.?up|\btopup\b|ajout de fonds|ajout d'argent|rechargement|\bbnp\b/.test(`${t} ${l.type}`) || /^top.?up|ajout de fonds|recharge|exchange|^change/.test(l.type) : /\brevolut\b/.test(t)) return { vers: 'interne', sur: true };
  // Vers ou depuis ses livrets
  if (!estCarte(t, l) && !estPrelevement(t) && (/\blivrets?\b|\bpockets?\b|\bpoches?\b|\bvaults?\b|\bcoffres?\b|\btirelire\b|\bsavings?\b/.test(t) || (/epargne/.test(t) && !/caisse d.?epargne/.test(t)) || (estVirement(t, l) && /\bldds?\b|\blep\b|\bpel\b|\bcel\b|cpte a cpte/.test(t)))) return { vers: 'epargne', sur: true };
  const connu = MOTS.find(([re]) => re.test(t));
  if (l.montant > 0) {
    if (!/rembours|avoir|refund|annul|cpam|ameli/.test(`${t} ${l.type}`)) return { vers: 'recu', sur: true };
    return (connu && sur(role(connu[1]))) || { vers: null, sur: false };
  }
  // Charges fixes
  const loyer = role('loyer'), prevuLoyer = loyer ? B.prevu(s, loyer, mois) : 0;
  if (loyer && !estCarte(t, l) && (/\bloyer\b|foncia|nexity|citya|\bimmo|gerance/.test(t) || (prevuLoyer > 0 && Math.abs(m - prevuLoyer) <= prevuLoyer * 0.02))) return sur(loyer);
  if (!/station|carburant/.test(t)) for (const [re, r, nom] of FIXES) if (re.test(t)) { const e = (r && role(r)) || env.find((x) => nom.test(plat(x.nom))); if (e) return sur(e); }
  if (ASSUREURS.test(t)) {
    const a = env.filter((e) => /assurance|mutuelle/.test(plat(e.nom))).sort((x, y) => Math.abs(B.prevu(s, x, mois) - m) - Math.abs(B.prevu(s, y, mois) - m));
    if (a.length) return { vers: a[0].id, sur: a.length === 1 || Math.abs(B.prevu(s, a[0], mois) - m) <= Math.max(3, m * 0.15) };
  }
  // Une enveloppe qu'elle a nommée elle-même
  const nommee = env.find((e) => plat(e.nom).split(/[^a-z]+/).some((x) => x.length > 3 && !BANALS.has(x) && new RegExp(`\\b${x}`).test(t)));
  if (nommee) return sur(nommee);
  if (connu && role(connu[1])) return sur(role(connu[1]));
  if (estPrelevement(t)) { const pareil = env.filter((e) => e.groupe === 'fixe' && cts(B.prevu(s, e, mois)) === cts(m)); if (pareil.length === 1) return sur(pareil[0]); }
  return { vers: null, sur: false };
}

// ---- Prépare l'écran de vérification
const compterPar = (liste, f) => liste.reduce((m, x) => { const k = f(x); (m.get(k) || m.set(k, []).get(k)).push(x); return m; }, new Map());
export function preparer(s, compte, format, lignes) {
  const items = lignes.map((l, n) => ({ ...l, n, nom: commerce(l.libelle), cle: cleDe(l), etat: null, vers: null, avec: null }));
  // 1. Déjà importées : même compte, même jour, même montant (autant de fois qu'avant)
  const avant = s.imports.filter((i) => i.compte === compte).flatMap((i) => i.lignes.map((l) => ({ ...l, format: i.format, pris: false })));
  const cle = (l) => `${l.op}|${cts(l.montant)}`, connues = compterPar(avant, cle);
  for (const l of items) { const a = (connues.get(cle(l)) || []).find((x) => !x.pris); if (a) { a.pris = true; l.etat = 'double'; } }
  // Un autre format de fichier peut décaler la date d'un jour
  for (const l of items) if (!l.etat) { const a = avant.find((x) => !x.pris && x.format !== format && cts(x.montant) === cts(l.montant) && x.cle === l.cle && Math.abs(jours(x.op, l.op)) <= 1); if (a) { a.pris = true; l.etat = 'double'; } }
  // 2. Avant le début du budget
  for (const l of items) if (!l.etat && moisDe(l.date) < s.debut) l.etat = 'avant';
  // 3. Où va chaque ligne
  const autres = s.imports.filter((i) => i.compte !== compte).flatMap((i) => i.lignes);
  for (const l of items) {
    if (l.etat) continue;
    const c = classer(s, compte, l), t = plat(l.libelle);
    if (!s.regles[l.cle] && c.vers !== 'interne' && c.vers !== 'epargne' && estVirement(t, l) && autres.some((a) => a.vers === 'interne' && cts(a.montant) === -cts(l.montant) && Math.abs(jours(a.op, l.op)) <= 4)) Object.assign(c, { vers: 'interne', sur: true });
    l.vers = c.vers; l.etat = c.sur ? 'range' : 'verifier';
  }
  // 4. Déjà notées à la main
  const libres = new Set(s.depenses.filter((d) => !d.import && !d.releve && d.montant > 0));
  const essais = [];
  for (const l of items) {
    if (!['range', 'verifier'].includes(l.etat) || l.montant >= 0 || (l.etat === 'range' && HORS.includes(l.vers) && l.vers !== 'emm')) continue;
    const m = -l.montant;
    for (const d of libres) {
      const dj = Math.abs(jours(d.date, l.date)), pareil = cts(d.montant) === cts(m), meme = d.enveloppe === l.vers, e = s.enveloppes.find((x) => x.id === d.enveloppe);
      const proche = d.date >= ajouterJours(l.op, -8) && d.date <= ajouterJours(l.op, 3);
      if (d.auto || e?.groupe === 'fixe') { if ((meme || (pareil && !l.vers)) && moisDe(d.date) === moisDe(l.date) && (d.auto || pareil)) essais.push([pareil ? 0 : 5, l, d]); }
      else if (pareil && proche && (meme || !l.vers || dj <= 2)) essais.push([dj + (meme ? 0 : 0.5), l, d]);
      else if (Number.isInteger(d.montant) && Math.abs(d.montant - m) < 1 && dj <= 3 && (meme || !l.vers)) essais.push([10 + dj, l, d]);
    }
  }
  essais.sort((a, b) => a[0] - b[0]);
  for (const [, l, d] of essais) if (!l.avec && libres.has(d)) { l.avec = d.id; l.propose = l.vers; l.vers = d.enveloppe; l.etat = 'deja'; libres.delete(d); }
  // 5. Épargne déjà notée
  const mises = new Set(s.versements.filter((v) => !v.import && !v.releve));
  for (const l of items) if (l.etat === 'range' && l.vers === 'epargne') for (const v of mises) if (cts(v.montant) === -cts(l.montant) && (moisDe(v.date) === moisDe(l.date) || Math.abs(jours(v.date, l.date)) <= 7)) { l.avec = v.id; l.etat = 'deja'; mises.delete(v); break; }
  return items;
}
// Choisir une destination : vaut pour les autres lignes du même commerçant encore à ranger.
export function choisir(items, n, vers) {
  const l = items.find((x) => x.n === n), aFaire = l.etat === 'verifier';
  for (const x of items) if (x === l || (aFaire && x.etat === 'verifier' && x.cle === l.cle && !x.choisi)) { x.vers = vers; x.choisi = true; if (x.etat !== 'verifier') { x.etat = 'range'; x.avec = null; } }
}
export function suggestions(s, l) {
  const env = B.enveloppesDuMois(s, moisDe(l.date), 'variable').map((x) => x.e), r = [];
  const ajouter = (e) => { if (e && !r.includes(e)) r.push(e); };
  if (l.vers && !HORS.includes(l.vers)) ajouter(s.enveloppes.find((e) => e.id === l.vers));
  for (const role of ['loisirs', 'courses', 'imprevus']) ajouter(env.find((e) => e.role === role));
  env.forEach(ajouter);
  return r.slice(0, 3);
}
export const moisPrincipal = (lignes) => { const n = {}; lignes.forEach((l) => { const m = moisDe(l.date); n[m] = (n[m] || 0) + 1; }); return Object.keys(n).sort((a, b) => n[b] - n[a] || b.localeCompare(a))[0]; };

// ---- Enregistrer, et tout défaire
function livretPour(s, l) {
  const t = plat(l.libelle);
  return s.livrets.find((x) => t.includes(plat(x.nom))) || (s.livrets.length === 1 ? s.livrets[0] : null);
}
export function enregistrer(s, { compte, nom, format, jour }, items) {
  const i = id(), gardees = items.filter((l) => l.etat !== 'double');
  for (const l of gardees) {
    if (l.etat === 'avant') continue;
    // Retient ses choix, et ceux qu'elle avait faits à la main pour un commerçant inconnu
    if (l.choisi || (l.etat === 'deja' && l.vers !== 'epargne' && !l.propose)) s.regles[l.cle] = l.vers;
    if (l.etat === 'deja') {
      const d = (l.vers === 'epargne' ? s.versements : s.depenses).find((x) => x.id === l.avec);
      if (l.vers === 'epargne') d.releve = { import: i };
      else { d.releve = { import: i, montant: d.montant, auto: !!d.auto, ...(d.libelle ? { libelle: d.libelle } : {}) }; d.montant = -l.montant; d.auto = false; d.libelle ??= l.nom; d.cle = l.cle; }
    } else if (l.vers === 'epargne') {
      const livret = livretPour(s, l);
      s.versements.push({ id: id(), date: l.date, montant: -l.montant, livret: livret?.id || null, import: i });
      if (livret) livret.montant = Math.max(0, B.arrondi(livret.montant - l.montant));
    } else if (!['interne', 'recu', 'non'].includes(l.vers)) s.depenses.push({ id: id(), montant: -l.montant, enveloppe: l.vers, date: l.date, source: 'releve', import: i, libelle: l.nom, cle: l.cle });
  }
  s.imports.push({ id: i, compte, nom, format, jour, mois: moisPrincipal(gardees), lignes: gardees.map((l) => ({ op: l.op, date: l.date, montant: l.montant, cle: l.cle, vers: l.etat === 'avant' ? 'avant' : l.vers })) });
  return i;
}
export function annulerImport(s, i) {
  s.depenses = s.depenses.filter((d) => d.import !== i);
  for (const d of s.depenses) if (d.releve?.import === i) { d.montant = d.releve.montant; d.auto = d.releve.auto; if (d.releve.libelle) d.libelle = d.releve.libelle; else delete d.libelle; delete d.releve; delete d.cle; }
  for (const v of s.versements) if (v.import === i) { const l = s.livrets.find((x) => x.id === v.livret); if (l) l.montant = Math.max(0, B.arrondi(l.montant - v.montant)); }
  s.versements = s.versements.filter((v) => v.import !== i);
  for (const v of s.versements) if (v.releve?.import === i) delete v.releve;
  s.imports = s.imports.filter((x) => x.id !== i);
}

// ---- Bilan : prévu et réel, puis des enveloppes plus justes pour la suite, sans dépenser plus au total
export const recuEnBanque = (s, mois) => B.arrondi(s.imports.flatMap((i) => i.lignes).filter((l) => l.vers === 'recu' && moisDe(l.date) === mois).reduce((t, l) => t + l.montant, 0));
const haut5 = (n) => Math.ceil(n / 5 - 1e-9) * 5, bas5 = (n) => Math.floor(n / 5 + 1e-9) * 5;
export function ajustements(s, mois, cible) {
  const env = B.enveloppesDuMois(s, mois, 'variable').filter((l) => B.enveloppeActive(s, l.e, cible)).map((l) => ({ e: l.e, base: B.prevu(s, l.e, cible), depense: l.depense }));
  const hausses = env.map((l) => ({ ...l, veut: l.depense > l.base + 2 ? haut5(Math.min(l.depense, l.base ? l.base * 1.5 : l.depense)) - l.base : 0 })).filter((l) => l.veut > 0).sort((a, b) => a.veut - b.veut);
  const baisses = env.map((l) => ({ ...l, peut: l.e.role === 'imprevus' ? 0 : bas5(Math.min(l.base - l.depense, l.base * 0.25)) })).filter((l) => l.peut > 0).sort((a, b) => b.peut - a.peut);
  const libre = Math.max(0, B.plusSerre(s, cible).libre), dispo = libre + baisses.reduce((t, l) => t + l.peut, 0), r = [];
  let donne = 0;
  for (const l of hausses) { const x = l.veut <= dispo - donne ? l.veut : bas5(dispo - donne); if (x <= 0) continue; donne = B.arrondi(donne + x); r.push({ id: l.e.id, nom: l.e.nom, avant: l.base, apres: B.arrondi(l.base + x) }); }
  let manque = donne - libre;
  for (const l of baisses) { if (manque <= 0.001) break; const x = Math.min(l.peut, haut5(manque)); manque -= x; r.push({ id: l.e.id, nom: l.e.nom, avant: l.base, apres: B.arrondi(l.base - x) }); }
  return r;
}
// Un mois à moitié importé ne permet pas de conclure.
export const moisComplet = (s, mois, jour) => mois < moisDe(jour) || s.imports.some((i) => i.lignes.some((l) => l.date >= `${mois}-25` && moisDe(l.date) === mois));
export const moisCible = (mois, jour) => { const m = ajouterMois(mois, 1), c = moisDe(jour); return m > c ? m : c; };
