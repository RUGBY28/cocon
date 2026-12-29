// Code à l'ouverture, avec Face ID ou Touch ID si l'iPad le propose.
// C'est un écran de protection : il ne supprime et ne modifie jamais les données.
import { etat, lire, ecrire } from './stockage.js';
import { html, icone, fleur, brancher, feuille, confirmer, message } from './ui.js';
import { verifier } from './sauvegarde.js';

const LONGUEUR = 4, DELAI = 60000; // se referme après une minute hors de l'appli
let v = null, affiche = null, parti = 0;
const b64 = (o) => btoa(String.fromCharCode(...new Uint8Array(o)));
const octets = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
const hasard = (n) => crypto.getRandomValues(new Uint8Array(n));
async function empreinte(code, sel) {
  const cle = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']);
  return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: octets(sel), iterations: 210000 }, cle, 256));
}
const garder = (suite) => { v = suite; return ecrire('verrou', v); };
export const actif = () => !!v;

// ---- Écran à chiffres. essai(code) renvoie un message d'erreur, ou rien si c'est bon.
function ecran(titreEcran, { essai, annuler, bio, oubli }) {
  return new Promise((fini) => {
    const d = document.createElement('dialog'); d.className = 'verrou'; d.setAttribute('aria-label', titreEcran);
    let code = '', occupe = false;
    const touche = (n) => html`<button type="button" data-a="chiffre" data-i="${n}">${n}</button>`;
    d.innerHTML = html`<div class="code" tabindex="-1" autofocus>${fleur(5, 5, false, 84)}<h1>${titreEcran}</h1><div class="points" role="status" aria-label="0 chiffre">${Array.from({ length: LONGUEUR }, () => html`<i></i>`)}</div><p class="erreur" role="alert"></p>
      <div class="pave">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(touche)}${bio ? html`<button type="button" class="leger" aria-label="Face ID ou Touch ID" data-a="bio">${icone('visage', 34)}</button>` : html`<span></span>`}${touche(0)}<button type="button" class="leger" aria-label="Effacer" data-a="effacer">${icone('effacer', 30)}</button></div>
      ${annuler ? html`<button type="button" class="lien" data-a="annuler">${annuler}</button>` : ''}${oubli ? html`<button type="button" class="lien" data-a="oubli">Code oublié ?</button>` : ''}</div>`;
    const points = d.querySelector('.points'), erreur = d.querySelector('.erreur');
    const montrer = () => { [...points.children].forEach((p, i) => p.classList.toggle('plein', i < code.length)); points.setAttribute('aria-label', `${code.length} chiffre${code.length > 1 ? 's' : ''}`); };
    const finir = (r) => { d.close(); d.remove(); fini(r); };
    const chiffre = async (n) => {
      if (occupe || code.length >= LONGUEUR) return;
      code += n; erreur.textContent = ''; montrer();
      if (code.length < LONGUEUR) return;
      occupe = true;
      const essaye = code, faute = await essai(essaye);
      occupe = false;
      if (!faute) return finir(essaye);
      code = ''; montrer(); erreur.textContent = faute;
      points.classList.remove('non'); void points.offsetWidth; points.classList.add('non');
    };
    const parVisage = async (auto) => { if (occupe) return; occupe = true; const ok = await bio(); occupe = false; if (ok) finir(true); else if (!auto) erreur.textContent = 'Utilise ton code'; };
    brancher(d, () => ({ chiffre, effacer: () => { code = code.slice(0, -1); montrer(); }, annuler: () => finir(null), bio: () => parVisage(false), oubli: async () => { if (await oubli()) finir(true); } }));
    d.addEventListener('keydown', (e) => { if (/^\d$/.test(e.key)) chiffre(e.key); else if (e.key === 'Backspace') { code = code.slice(0, -1); montrer(); } });
    d.addEventListener('cancel', (e) => { e.preventDefault(); if (annuler) finir(null); });
    document.body.append(d); d.showModal();
    if (bio) parVisage(true);
  });
}

// ---- Vérifier le code, avec une pause après 5 erreurs
async function essayer(code) {
  const attente = Math.ceil(((v.jusqua || 0) - Date.now()) / 1000);
  if (attente > 0) return `Attends ${attente} s`;
  if (await empreinte(code, v.sel) === v.hash) { if (v.essais) await garder({ ...v, essais: 0, jusqua: 0 }); return ''; }
  const essais = (v.essais || 0) + 1, pause = essais >= 5 ? Math.min(300, 30 * 2 ** (essais - 5)) : 0;
  await garder({ ...v, essais, jusqua: pause ? Date.now() + pause * 1000 : 0 });
  return pause ? `Attends ${pause} s` : 'Ce n’est pas le bon code';
}

// ---- Face ID / Touch ID : la vérification est faite par l'iPad, rien ne sort de l'appareil
export const bioPossible = async () => { try { return !!(await window.PublicKeyCredential?.isUserVerifyingPlatformAuthenticatorAvailable()); } catch { return false; } };
async function activerBio() {
  try {
    const c = await navigator.credentials.create({ publicKey: {
      challenge: hasard(32), rp: { name: 'Cocon' }, user: { id: hasard(16), name: 'Cocon', displayName: 'Cocon' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' }, attestation: 'none', timeout: 60000,
    } });
    await garder({ ...v, bio: b64(c.rawId) }); message('C’est activé'); return true;
  } catch { message('Pas activé'); return false; }
}
async function reconnaitre() {
  try {
    const defi = hasard(32);
    const c = await navigator.credentials.get({ publicKey: { challenge: defi, allowCredentials: [{ type: 'public-key', id: octets(v.bio), transports: ['internal'] }], userVerification: 'required', timeout: 60000 } });
    const recu = JSON.parse(new TextDecoder().decode(c.response.clientDataJSON)).challenge.replace(/-/g, '+').replace(/_/g, '/');
    const verifie = new Uint8Array(c.response.authenticatorData)[32] & 4; // l'iPad a bien reconnu la personne
    if (b64(c.rawId) !== v.bio || recu !== b64(defi).replace(/=+$/, '') || !verifie) return false;
    if (v.essais) await garder({ ...v, essais: 0, jusqua: 0 });
    return true;
  } catch { return false; }
}

// ---- Code oublié : une sauvegarde de cette appli permet d'en choisir un nouveau. Rien n'est effacé.
const oublie = async () => {
  if (!(await confirmer('Code oublié', 'Choisis une de tes sauvegardes pour créer un nouveau code.', 'Choisir'))) return false;
  const texte = await new Promise((ok) => {
    const c = document.createElement('input'); c.type = 'file'; c.accept = '.json,application/json'; c.hidden = true; document.body.append(c);
    c.addEventListener('change', async () => { const f = c.files[0]; c.remove(); ok(f ? await f.text() : ''); }); c.addEventListener('cancel', () => { c.remove(); ok(''); }); c.click();
  });
  if (!texte) return false;
  const ids = new Set(etat.enveloppes.map((e) => e.id));
  if (!verifier(texte)?.etat.enveloppes.some((e) => ids.has(e.id))) { message('Ce n’est pas une de tes sauvegardes'); return false; }
  await garder(null); setTimeout(creerCode, 50); return true;
};

// ---- Ouverture
async function demander() {
  if (!v || affiche) return affiche;
  document.querySelector('.message')?.remove();
  affiche = ecran('Ton code', { essai: essayer, bio: v.bio ? reconnaitre : null, oubli: oublie });
  await affiche; affiche = null; document.documentElement.classList.remove('cache');
}
export async function ouvrirVerrou() {
  v = (await lire('verrou')) || null;
  document.addEventListener('visibilitychange', () => {
    if (!v) return;
    if (document.hidden) { parti = Date.now(); document.documentElement.classList.add('cache'); return; }
    if (!affiche && Date.now() - parti > DELAI) demander(); else if (!affiche) document.documentElement.classList.remove('cache');
  });
  await demander();
}

// ---- Réglages
export async function creerCode(annuler = 'Annuler') {
  let premier = '';
  for (;;) {
    premier = await ecran('Choisis un code', { essai: async () => '', annuler }); if (!premier) return false;
    let pareil = true;
    const encore = await ecran('Encore une fois', { essai: async (c) => { pareil = c === premier; return ''; }, annuler: 'Annuler' });
    if (!encore) return false;
    if (pareil) break;
    message('Les deux codes sont différents');
  }
  const sel = b64(hasard(16));
  await garder({ sel, hash: await empreinte(premier, sel), bio: v?.bio || null });
  if (!v.bio && await bioPossible()) { if (await confirmer('Face ID ou Touch ID', '', 'Activer', 'Plus tard')) await activerBio(); } else message('Code enregistré');
  return true;
}
const verifierAvant = () => ecran('Ton code', { essai: essayer, annuler: 'Annuler' });
export async function reglerCode() {
  if (!v) return creerCode();
  const possible = await bioPossible();
  const f = feuille('Code', () => html`<div class="carte lignes"><button type="button" class="ligne" data-a="changer"><span>Changer le code</span>${icone('droite', 18)}</button>
    ${possible || v.bio ? html`<button type="button" class="ligne" data-a="bio" role="switch" aria-checked="${v.bio ? 'true' : 'false'}"><span>Face ID ou Touch ID</span><i class="bascule"></i></button>` : ''}
    <button type="button" class="ligne" data-a="retirer"><span class="danger">Retirer le code</span></button></div>`, {
    changer: async () => { if (await verifierAvant()) { f.fermer(); await creerCode(); } },
    bio: async () => { if (v.bio) await garder({ ...v, bio: null }); else await activerBio(); f.dessiner(); },
    retirer: async () => { if (await verifierAvant()) { await garder(null); f.fermer(); message('Code retiré'); } },
  });
  return true;
}
