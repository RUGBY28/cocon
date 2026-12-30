import pages from './pages.js';
import { etat, charger, surChangement, surErreur } from './stockage.js';
import { html, icone, brancher, rafraichirFenetres, message } from './ui.js';
import { bienvenue } from './bienvenue.js';
import { ouvrirVerrou } from './verrou.js';
import { chargerPhotos } from './photos.js';
import { aujourdhui } from './dates.js';

const vue = document.querySelector('#vue'), onglets = document.querySelector('#onglets');
let page = null, dernierJour = aujourdhui();

function dessiner() {
  if (!etat.pret) { onglets.hidden = true; page = null; bienvenue(vue); return; }
  const suivante = pages.find((p) => p.id === location.hash.slice(1)) || pages[0];
  const change = suivante !== page, hauteur = scrollY;
  if (change) { page = suivante; page.arrivee?.(); }
  vue.className = `page-${page.id}`;
  vue.innerHTML = page.rendu();
  onglets.hidden = false;
  onglets.innerHTML = html`${pages.map((p) => html`<a href="#${p.id}" ${p === page ? html`aria-current="page"` : ''}><span>${icone(p.icone, 25)}</span>${p.nom}</a>`)}`;
  document.title = `${page.nom} · Cocon`;
  page.dessinee?.(vue);
  if (change) scrollTo(0, 0); else if (scrollY !== hauteur) scrollTo(0, hauteur);
}

brancher(vue, () => (etat.pret ? page.actions : {}));
for (const quoi of ['input', 'change', 'submit']) vue.addEventListener(quoi, (e) => { if (etat.pret) page?.ecoute?.[quoi]?.(e); });
vue.addEventListener('redessiner', dessiner);
addEventListener('hashchange', dessiner);
document.addEventListener('visibilitychange', () => { if (!document.hidden && dernierJour !== aujourdhui()) { dernierJour = aujourdhui(); page?.arrivee?.(); dessiner(); } });
surChangement(() => { dessiner(); rafraichirFenetres(); });
surErreur(() => message('Enregistrement impossible. Fais une sauvegarde.', 'Fermer', () => {}, 0));

try {
  await charger();
  await chargerPhotos().catch((e) => console.warn('Photos indisponibles', e));
  await ouvrirVerrou();
  dessiner();
  navigator.storage?.persist?.();
} catch (e) {
  // On n'efface jamais rien : on propose seulement de réessayer.
  console.error(e);
  vue.innerHTML = html`<div class="bienvenue"><div class="centre"><h1>Oups</h1><p>Tes données sont toujours là.</p><button type="button" class="principal" id="encore">Réessayer</button></div></div>`;
  document.querySelector('#encore').addEventListener('click', () => location.reload());
}

if ('serviceWorker' in navigator && (location.hostname !== 'localhost' || location.search.includes('horsligne'))) {
  const deja = !!navigator.serviceWorker.controller;
  const reg = await navigator.serviceWorker.register('sw.js').catch((e) => { console.warn('Hors connexion indisponible', e); return null; });
  if (reg) {
    const proposer = (sw) => message('Nouvelle version', 'Mettre à jour', () => sw.postMessage('activer'), 0);
    if (reg.waiting && deja) proposer(reg.waiting);
    reg.addEventListener('updatefound', () => { const sw = reg.installing; sw.addEventListener('statechange', () => { if (sw.state === 'installed' && navigator.serviceWorker.controller) proposer(sw); }); });
    if (deja) navigator.serviceWorker.addEventListener('controllerchange', () => location.reload());
  }
}
