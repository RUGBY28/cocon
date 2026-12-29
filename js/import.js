// Les écrans de l'import : relevés, vérification, bilan. La lecture est dans releve.js, le rangement dans tri.js.
import { etat, modifier } from './stockage.js';
import * as B from './budget.js';
import * as T from './tri.js';
import { lireFichier } from './releve.js';
import { ouvrirPdf } from './pdf.js';
import { aujourdhui, moisDe, moisSeul, jourMois } from './dates.js';
import { html, euros, euros2, icone, titre, barre, champ, puces, feuille, formulaire, confirmer, message } from './ui.js';
import { alerteTotal } from './formulaires.js';

const ERREURS = {
  vide: 'Ce PDF est une image, choisis le relevé de ta banque', devise: 'Choisis le relevé en euros', livret: 'C’est un relevé de livret',
  excel: 'Choisis un PDF ou un CSV', inconnu: 'Ce fichier n’est pas un relevé', code: 'Ce PDF est protégé par un code', casse: 'Fichier illisible',
};
const AUTRES = { epargne: 'Épargne', interne: 'Entre mes comptes', recu: 'Argent reçu', non: 'Ne pas compter', emm: 'Emménagement' };
const nomDe = (vers) => AUTRES[vers] || etat.enveloppes.find((e) => e.id === vers)?.nom || '';
const montant = (n) => (n > 0 ? `+ ${euros2(n)}` : euros2(-n));

// ---- Mes relevés
export function releves() {
  const tries = () => [...etat.imports].reverse();
  const f = feuille('Relevés', () => {
    const mois = [...new Set(tries().map((i) => i.mois))].sort().reverse().slice(0, 1);
    return html`<button type="button" class="principal" data-a="fichier">${icone('plus')}Choisir un relevé</button>
    ${mois.map((m) => html`<button type="button" class="second" data-a="bilan" data-i="${m}">Bilan de ${moisSeul(m)}</button>`)}
    ${etat.imports.length ? html`<div class="carte lignes">${tries().map((i) => html`<div class="ligne"><span>${i.nom}<small>${moisSeul(i.mois)}, ${i.lignes.length} ligne${i.lignes.length > 1 ? 's' : ''}</small></span><button type="button" class="lien danger" data-a="annuler" data-i="${i.id}">Annuler</button></div>`)}</div>` : ''}`;
  }, {
    fichier: () => choisirFichier(), bilan: (m) => bilan(m),
    annuler: async (i) => {
      const r = etat.imports.find((x) => x.id === i);
      if (!(await confirmer('Annuler cet import ?', `${r.nom}, ${moisSeul(r.mois)}`, 'Annuler l’import', 'Garder'))) return;
      message('Import annulé', 'Remettre', modifier((s) => T.annulerImport(s, i)));
    },
  });
  return f;
}
function choisirFichier() {
  const c = document.createElement('input');
  c.type = 'file'; c.accept = '.pdf,.csv,application/pdf,text/csv,text/comma-separated-values,text/plain'; c.hidden = true; document.body.append(c);
  c.addEventListener('cancel', () => c.remove());
  c.addEventListener('change', async () => { const x = c.files[0]; c.remove(); if (x) await lire(x); });
  c.click();
}
async function lire(fichier) {
  let r;
  message('Lecture…', null, null, 0);
  try { r = await lireFichier(new Uint8Array(await fichier.arrayBuffer()), fichier.name, ouvrirPdf); } catch (e) { console.warn(e); r = { erreur: e?.name === 'PasswordException' ? 'code' : 'casse' }; }
  if (!r.erreur && !r.lignes.length) r.erreur = 'inconnu';
  if (r.erreur) return message(ERREURS[r.erreur], null, null, 5000);
  document.querySelector('.message')?.remove();
  if (r.banque) return verifier(r, r.banque, T.BANQUES[r.banque]);
  const connus = [...new Map([...Object.entries(T.BANQUES), ...etat.imports.map((i) => [i.compte, i.nom])]).entries()];
  formulaire('Quelle banque ?', html`${puces('compte', [...connus, ['autre', 'Autre']], '', 'deux', 'Banque')}<div data-nom>${champ('Nom', 'nom', '', 'maxlength="24"')}</div>`, {
    bouton: 'Continuer',
    saisie: (v, form) => { form.querySelector('[data-nom]').hidden = v.compte !== 'autre'; },
    valider: (v) => {
      const nom = v.compte === 'autre' ? v.nom.trim() : new Map(connus).get(v.compte);
      if (!nom) return v.compte === 'autre' ? 'Note un nom' : 'Choisis une banque';
      verifier(r, v.compte === 'autre' ? nom.toLowerCase() : v.compte, nom);
    },
  });
}

// ---- À vérifier avant de valider
function verifier(r, compte, nom) {
  const items = T.preparer(etat, compte, r.format, r.lignes);
  if (items.every((l) => l.etat === 'double')) return message('Déjà importé', null, null, 5000);
  const ouverts = new Set();
  const groupes = [
    ['range', 'Rangées', (l) => l.etat === 'range' && !AUTRES[l.vers]], ['emm', 'Emménagement', (l) => l.etat === 'range' && l.vers === 'emm'],
    ['deja', 'Déjà notées', (l) => l.etat === 'deja'], ['epargne', 'Épargne', (l) => l.etat === 'range' && l.vers === 'epargne'],
    ['interne', 'Entre tes comptes', (l) => l.etat === 'range' && l.vers === 'interne'], ['recu', 'Argent reçu', (l) => l.etat === 'range' && l.vers === 'recu'],
    ['non', 'Pas comptées', (l) => l.etat === 'range' && l.vers === 'non'], ['double', 'Déjà importées', (l) => l.etat === 'double'], ['avant', `Avant ${moisSeul(etat.debut)}`, (l) => l.etat === 'avant'],
  ];
  const aRanger = () => {
    const m = new Map();
    for (const l of items) if (l.etat === 'verifier') { const k = l.choisi ? `${l.cle}|${l.vers}` : l.cle; (m.get(k) || m.set(k, []).get(k)).push(l); }
    return [...m.values()];
  };
  const carte = (g) => {
    const l = g[0], s = l.sugg ||= T.suggestions(etat, l), autre = l.vers && !s.some((e) => e.id === l.vers);
    return html`<div class="carte aranger"><div class="entre"><span><b>${l.nom}</b><small>${g.length > 1 ? `${g.length} fois` : jourMois(l.date)}</small></span><b>${montant(B.arrondi(g.reduce((t, x) => t + x.montant, 0)))}</b></div>
      <div class="puces">${s.map((e) => html`<button type="button" class="${l.vers === e.id ? 'actif' : ''}" aria-pressed="${l.vers === e.id ? 'true' : 'false'}" data-a="mettre" data-i="${l.n}|${e.id}">${e.nom}</button>`)}<button type="button" class="${autre ? 'actif' : ''}" data-a="autre" data-i="${l.n}">${autre ? nomDe(l.vers) : 'Autre'}</button></div></div>`;
  };
  const f = feuille(`${nom}, ${moisSeul(T.moisPrincipal(r.lignes))}`, () => {
    const g = aRanger(), reste = g.filter(([l]) => !l.vers).length;
    return html`${r.controle === false ? html`<p class="alerte-total" role="alert">Le total ne tombe pas juste, vérifie les lignes</p>` : ''}
    ${r.ecartees ? html`<p class="info">${r.ecartees} en autre devise, pas comptée${r.ecartees > 1 ? 's' : ''}</p>` : ''}
    ${g.length ? html`${titre('À vérifier', html`<span class="petit">${reste || ''}</span>`)}${g.map(carte)}` : ''}
    <div class="carte lignes">${groupes.map(([k, t, filtre]) => {
      const x = items.filter(filtre); if (!x.length) return '';
      const ouvert = ouverts.has(k), fixe = k === 'double' || k === 'avant';
      return html`<button type="button" class="ligne" aria-expanded="${ouvert ? 'true' : 'false'}" data-a="ouvrir" data-i="${k}"><span>${t}</span><b>${x.length}</b>${icone(ouvert ? 'bas' : 'droite', 18)}</button>
      ${ouvert ? x.map((l) => (fixe ? html`<div class="ligne detail"><span class="petit date">${jourMois(l.date)}</span><span>${l.nom}</span><b>${montant(l.montant)}</b></div>` : html`<button type="button" class="ligne detail" data-a="autre" data-i="${l.n}"><span class="petit date">${jourMois(l.date)}</span><span>${l.nom}<small>${nomDe(l.vers)}</small></span><b>${montant(l.montant)}</b></button>`)) : ''}`;
    })}</div>
    <footer class="colle"><button type="button" class="principal" data-a="valider">Valider</button></footer>`;
  }, {
    mettre: (i) => { const k = i.indexOf('|'); T.choisir(items, Number(i.slice(0, k)), i.slice(k + 1)); f.dessiner(); },
    autre: (n) => destination(items.find((l) => l.n === Number(n)), (vers) => { T.choisir(items, Number(n), vers); f.dessiner(); }),
    ouvrir: (k) => { if (!ouverts.delete(k)) ouverts.add(k); f.dessiner(); },
    valider: () => {
      const reste = aRanger().filter(([l]) => !l.vers).length;
      if (reste) { f.d.scrollTo({ top: 0, behavior: 'smooth' }); return message(`Encore ${reste} à ranger`); }
      let i; const defaire = modifier((s) => { i = T.enregistrer(s, { compte, nom, format: r.format, jour: aujourdhui() }, items); });
      const mois = etat.imports.find((x) => x.id === i).mois;
      f.fermer();
      const comptes = new Set(etat.imports.map((x) => x.compte)), faits = new Set(etat.imports.filter((x) => x.mois === mois).map((x) => x.compte));
      if (faits.size === comptes.size) { const b = bilan(mois); message('Relevé importé', 'Annuler', () => { defaire(); b.fermer(); }); } else message('Relevé importé', 'Annuler', defaire);
    },
  }, 'tenir large');
}
function destination(l, fini) {
  const mois = moisDe(l.date), env = etat.enveloppes.filter((e) => e.groupe !== 'epargne' && B.enveloppeActive(etat, e, mois)).sort((a, b) => (b.groupe === 'variable') - (a.groupe === 'variable'));
  const emm = B.cagnotte(etat, mois) > 0 || B.avantEmmenagement(etat, mois);
  const bouton = ([v, t]) => html`<button type="button" class="${l.vers === v ? 'actif' : ''}" data-a="mettre" data-i="${v}">${t}</button>`;
  const f = feuille(l.nom, () => html`<div class="puces libres">${env.map((e) => bouton([e.id, e.nom]))}</div>
    <div class="puces libres">${Object.entries(AUTRES).filter(([k]) => (k !== 'emm' || emm) && (k !== 'recu' || l.montant > 0)).map(bouton)}</div>`, { mettre: (v) => { f.fermer(); fini(v); } });
}

// ---- Bilan du mois
export function bilan(mois) {
  const jour = aujourdhui(), cible = T.moisCible(mois, jour), choix = new Set();
  const propose = T.moisComplet(etat, mois, jour) ? T.ajustements(etat, mois, cible) : [];
  propose.forEach((a) => choix.add(a.id));
  let fait = false;
  const f = feuille(`Bilan de ${moisSeul(mois)}`, () => {
    const v = B.enveloppesDuMois(etat, mois, 'variable'), prevu = B.arrondi(v.reduce((t, l) => t + l.prevu, 0)), reel = B.arrondi(v.reduce((t, l) => t + l.depense, 0)), reste = B.arrondi(prevu - reel), recu = T.recuEnBanque(etat, mois);
    return html`<div class="resume"><div><b>${reste < 0 ? 'En trop' : 'Il reste'}</b><strong class="${reste < 0 ? 'danger' : ''}">${euros(Math.abs(reste))}</strong></div><dl><div><dt>Prévu</dt><dd>${euros(prevu)}</dd></div><div><dt>Réel</dt><dd>${euros(reel)}</dd></div>${recu ? html`<div><dt>Reçu</dt><dd>${euros(recu)}</dd></div>` : ''}</dl></div>
    <div class="carte enveloppes">${v.map((l) => html`<div><span class="entre"><span>${l.e.nom}</span><span class="sur"><b class="${l.reste < 0 ? 'danger' : ''}">${euros(l.depense)}</b> sur ${euros(l.prevu)}</span></span>${barre(l.prevu ? l.depense / l.prevu : l.depense ? 1 : 0, l.reste < 0)}</div>`)}</div>
    ${propose.length && !fait ? html`${titre(`Pour ${moisSeul(cible)}`)}<div class="carte lignes">${propose.map((a) => html`<button type="button" class="ligne" role="checkbox" aria-checked="${choix.has(a.id) ? 'true' : 'false'}" data-a="cocher" data-i="${a.id}"><i class="coche">${choix.has(a.id) ? icone('coche', 18) : ''}</i><span>${a.nom}</span><span class="avant">${euros(a.avant)}</span><b>${euros(a.apres)}</b></button>`)}</div>
    <footer><button type="button" class="principal" data-a="ajuster">Ajuster</button><button type="button" class="lien" data-a="fermer">Garder comme avant</button></footer>` : ''}`;
  }, {
    cocher: (i) => { if (!choix.delete(i)) choix.add(i); f.dessiner(); },
    ajuster: async () => {
      const liste = propose.filter((a) => choix.has(a.id)); if (!liste.length) return f.fermer();
      const appliquer = (s) => { for (const a of liste) B.poser(s.enveloppes.find((e) => e.id === a.id).montants, cible, a.apres, moisDe(jour)); };
      if (!(await alerteTotal(appliquer, cible))) return;
      fait = true; const annuler = modifier(appliquer); f.fermer(); message('Enveloppes ajustées', 'Annuler', annuler);
    },
  }, 'large');
  return f;
}
