import { etat, modifier } from './stockage.js';
import { html, champ, formulaire, icone } from './ui.js';
import { sauvegarder, restaurer } from './sauvegarde.js';
import { actif, reglerCode } from './verrou.js';
import { jourMois } from './dates.js';

export function reglages() {
  const { derniere } = etat.sauvegarde;
  const f = formulaire('Réglages', html`${champ('Prénom', 'prenom', etat.prenom, 'maxlength="30"')}
    <div class="carte lignes"><button type="button" class="ligne" data-a="code"><span>Code</span><b>${actif() ? 'activé' : ''}</b>${icone('droite', 18)}</button><button type="button" class="ligne" data-a="sauvegarder"><span>Sauvegarder${derniere ? html`<small>${jourMois(derniere)}</small>` : ''}</span>${icone('droite', 18)}</button><button type="button" class="ligne" data-a="restaurer"><span>Restaurer</span>${icone('droite', 18)}</button></div>`, {
    actions: { code: () => { f.fermer(); reglerCode(); }, sauvegarder: () => { f.fermer(); sauvegarder(); }, restaurer: () => { f.fermer(); restaurer(false); } },
    valider: (v) => { const p = v.prenom.trim(); if (!p) return 'Note ton prénom'; modifier((s) => { s.prenom = p; }); },
  });
}
