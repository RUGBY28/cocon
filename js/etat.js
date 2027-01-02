// Forme des données enregistrées. Pour la changer : augmenter VERSION et ajouter une étape dans MIGRATIONS,
// sans jamais supprimer ce qu'elle a déjà noté.
import { revenus } from './budget.js';
import { categoriesDepart } from './envies.js';

export const VERSION = 4;
export const MIGRATIONS = {
  2: (s) => { s.envies ??= []; s.categories ??= s.pret ? categoriesDepart(s.enveloppes || [], id) : []; }, // Want to buy
  3: (s) => { s.menage ??= []; }, // planning de ménage
  4: (s) => { s.repas ??= []; s.recettes ??= []; s.favoris ??= []; s.cachees ??= []; s.courses ??= []; s.rayons ??= {}; }, // repas, recettes et courses
};

export const id = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2));

export const etatNeuf = () => ({
  v: VERSION, pret: false, prenom: '', debut: '',
  logement: { mois: '' },
  revenus: [], enveloppes: [], depenses: [], versements: [], livrets: [],
  emm: { objectifs: [], parMois: {} },
  imports: [], regles: {}, // relevés déjà lus, et où ranger chaque commerçant
  habitudes: [], themes: [], taches: [], rdv: [],
  envies: [], categories: [], noteSans: '', envieDans: null, // Want to buy ; les photos sont gardées à part (photos.js)
  menage: [], // planning de ménage
  repas: [], repasPour: 1, recettes: [], favoris: [], cachees: [], courses: [], rayons: {}, // repas, recettes et courses ; rayons : ses corrections
  sauvegarde: { derniere: null, plusTard: null },
});

export function migrer(s) {
  while (s.v < VERSION) { s.v += 1; MIGRATIONS[s.v]?.(s); }
  const neuf = etatNeuf();
  for (const cle in neuf) if (s[cle] === undefined) s[cle] = neuf[cle];
  return s;
}

export function demarrer(s, { prenom, revenu, emmenagement, lignes, mois, jour }) {
  s.prenom = prenom; s.debut = mois; s.logement.mois = emmenagement;
  if (revenu > 0) s.revenus.push({ id: id(), type: 'salaire', debut: mois, montants: { [mois]: revenu } });
  s.enveloppes = lignes.filter((l) => l.montant > 0 || l.groupe === 'epargne' || l.role === 'loyer').map((l) => ({
    id: id(), nom: l.nom, groupe: l.groupe, role: l.role || null, logement: !!l.logement, debut: mois, montants: { [mois]: l.montant },
  }));
  const loyer = lignes.find((l) => l.role === 'loyer')?.montant || 0, assurance = lignes.find((l) => l.role === 'assurance')?.montant || 0;
  if (mois < emmenagement) s.emm.objectifs = [['Dépôt de garantie', loyer], ['Premier loyer', loyer], ['Meubles', 400], ['Assurance habitation', assurance]]
    .map(([nom, montant]) => ({ id: id(), nom, montant }));
  s.categories = categoriesDepart(s.enveloppes, id);
  s.themes = ['Appart', 'Papiers', 'Perso'].map((nom) => ({ id: id(), nom }));
  s.sauvegarde.plusTard = jour || null;
  s.pret = true;
  return revenus(s, mois);
}
