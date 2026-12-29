// Première ouverture : installation, puis prénom, revenus et loyer, puis enveloppes à corriger.
import { modifier } from './stockage.js';
import { demarrer } from './etat.js';
import { proposer, arrondi } from './budget.js';
import { aujourdhui, moisDe } from './dates.js';
import { html, euros, champ, champMontant, choixMois, groupe, puces, titre, lireMontant, ecrireMontant, icone, fleur, brancher, confirmer } from './ui.js';
import { creerCode } from './verrou.js';
import { restaurer } from './sauvegarde.js';

const surIpad = () => /iPad|iPhone/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const installee = () => navigator.standalone || matchMedia('(display-mode: standalone)').matches;
let etape = null, r = {}, lignes = [];

export function bienvenue(racine) {
  etape ??= surIpad() && !installee() ? 'installer' : 'debut';
  const zone = document.createElement('div'); zone.className = 'bienvenue'; racine.replaceChildren(zone);
  ({ installer, debut, enveloppes })[etape](zone, (e) => { etape = e; bienvenue(racine); scrollTo(0, 0); });
}
function installer(z, aller) {
  z.innerHTML = html`<div class="centre">${fleur(5, 5, true, 120)}<h1>Cocon</h1><ol class="carte etapes"><li>Touche ${icone('partager', 26)}<b>Partager</b></li><li>${icone('carre', 26)}<b>Sur l’écran d’accueil</b></li><li>Ouvre <b>Cocon</b></li></ol><button type="button" class="lien" data-a="suite">Continuer ici</button></div>`;
  brancher(z, () => ({ suite: () => aller('debut') }));
}
function debut(z, aller) {
  const mois = moisDe(aujourdhui());
  z.innerHTML = html`<form class="centre" novalidate>${fleur(5, 5, true, 96)}<h1>Bienvenue</h1><div class="carte bloc">
    ${champ('Ton prénom', 'prenom', r.prenom, 'maxlength="30"')}
    <div class="cote">${champMontant('Tes revenus par mois', 'revenu', r.revenu)}${champMontant('Ton loyer', 'loyer', r.loyer)}</div>
    ${groupe('Ton emménagement', choixMois('emmenagement', r.emmenagement || mois, mois, 24, 'large'))}
    <div class="cote">${groupe('Électricité', puces('elec', [['oui', 'Comprise'], ['non', 'En plus']], r.elec || 'oui', 'deux', 'Électricité'))}${groupe('Eau', puces('eau', [['oui', 'Comprise'], ['non', 'En plus']], r.eau || 'oui', 'deux', 'Eau'))}</div>
    <p class="erreur" role="alert" hidden></p><button class="principal">Continuer</button></div><button type="button" class="lien" data-a="restaurer">Restaurer une sauvegarde</button></form>`;
  brancher(z, () => ({ restaurer: () => restaurer(true) }));
  z.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault(); const v = Object.fromEntries(new FormData(e.target)), p = z.querySelector('.erreur');
    const revenu = lireMontant(v.revenu), loyer = lireMontant(v.loyer || '0');
    const faute = !v.prenom.trim() ? 'Note ton prénom' : !(revenu > 0) ? 'Note tes revenus' : Number.isNaN(loyer) ? 'Note ton loyer' : '';
    if (faute) { p.textContent = faute; p.hidden = false; return; }
    r = { ...v, prenom: v.prenom.trim(), revenu, loyer };
    lignes = proposer(revenu, loyer, { elecComprise: v.elec === 'oui', eauComprise: v.eau === 'oui' });
    aller('enveloppes');
  });
}
function enveloppes(z, aller) {
  const total = () => arrondi(lignes.reduce((t, l) => t + (l.montant || 0), 0));
  const bloc = (g, t) => html`<section>${titre(t, g === 'epargne' ? '' : html`<button type="button" class="lien" data-a="ajouter" data-i="${g}">+ Enveloppe</button>`)}<div class="carte lignes">${lignes.map((l, i) => (l.groupe === g ? html`<div class="ligne saisie"><input class="nom" value="${l.nom}" data-nom="${i}" aria-label="Nom de l’enveloppe" maxlength="30" ${l.role === 'epargne' || l.role === 'loyer' ? html`readonly` : ''}><input class="nombre" value="${ecrireMontant(l.montant)}" data-montant="${i}" inputmode="decimal" aria-label="${l.nom || 'Montant'}"><span>€</span></div>` : ''))}</div></section>`;
  z.innerHTML = html`<header class="haut"><h1>Tes enveloppes</h1><button type="button" class="lien" data-a="retour">Retour</button></header><div class="colonnes"><div class="colonne">${bloc('fixe', 'Charges fixes')}${bloc('epargne', 'Épargne')}</div><div class="colonne">${bloc('variable', 'Charges variables')}</div></div>
    <footer class="valider"><div><strong data-total></strong><span data-reste aria-live="polite"></span></div><button type="button" class="principal" data-a="valider">Valider</button></footer>`;
  const compter = () => { const t = total(), d = arrondi(r.revenu - t), p = z.querySelector('[data-reste]'); z.querySelector('[data-total]').textContent = `${euros(t)} sur ${euros(r.revenu)}`; p.textContent = d < 0 ? `${euros(-d)} de trop` : d > 0 ? `${euros(d)} à répartir` : 'Tout est réparti'; p.className = d < 0 ? 'danger' : ''; };
  z.addEventListener('input', (e) => { const { nom, montant } = e.target.dataset; if (nom) lignes[nom].nom = e.target.value; if (montant) lignes[montant].montant = lireMontant(e.target.value) || 0; compter(); });
  brancher(z, () => ({
    retour: () => aller('debut'),
    ajouter: (g) => { lignes.push({ nom: '', groupe: g, montant: 0 }); aller('enveloppes'); document.querySelector(`[data-nom="${lignes.length - 1}"]`)?.focus(); },
    valider: async () => {
      const trop = arrondi(total() - r.revenu);
      if (trop > 0 && !(await confirmer(`${euros(trop)} de trop`, 'Tes enveloppes dépassent tes revenus.', 'Garder quand même'))) return;
      const jour = aujourdhui();
      modifier((s) => demarrer(s, { prenom: r.prenom, revenu: r.revenu, emmenagement: r.emmenagement, lignes: lignes.map((l) => ({ ...l, nom: l.nom.trim() || 'Enveloppe' })), mois: moisDe(jour), jour }));
      creerCode('Plus tard');
    },
  }));
  compter();
}
