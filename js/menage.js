// Le planning de ménage : rythmes, périodes et avancement. Aucun affichage ici, pour pouvoir tester.
import { rangJour } from './dates.js';

export const RYTHMES = { jour: 'Tous les jours', semaine: 'Chaque semaine', mois: 'Tous les mois', trimestre: 'Tous les 3 mois', semestre: 'Tous les 6 mois' };
export const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

// Chaque tâche garde dans « faits » les périodes cochées : un jour « 2027-03-11 », un mois « 2027-03 »,
// un trimestre « 2027-T1 » ou un semestre « 2027-S1 ».
export const periodes = (rythme, annee) => (rythme === 'trimestre'
  ? [['T1', 'Janv-mars', '01'], ['T2', 'Avril-juin', '04'], ['T3', 'Juil-sept', '07'], ['T4', 'Oct-déc', '10']]
  : [['S1', 'Janv-juin', '01'], ['S2', 'Juil-déc', '07']]).map(([c, nom, m]) => ({ cle: `${annee}-${c}`, nom, debut: `${annee}-${m}` }));

export const duRythme = (s, rythme) => s.menage.filter((t) => t.rythme === rythme);
export const duJour = (s, date) => duRythme(s, 'semaine').filter((t) => t.jours.includes(rangJour(date)));
export const faites = (taches, cle) => taches.filter((t) => t.faits[cle]).length;

// Tout ce qui est prévu dans la semaine : les tâches de chaque jour et celles de tous les jours.
export function semaine(s, jours) {
  const chaque = duRythme(s, 'jour');
  return jours.reduce((r, j) => { const l = [...duJour(s, j), ...chaque]; return { faits: r.faits + faites(l, j), prevus: r.prevus + l.length }; }, { faits: 0, prevus: 0 });
}
export function basculer(s, i, cle) { const t = s.menage.find((x) => x.id === i); if (!t) return; if (t.faits[cle]) delete t.faits[cle]; else t.faits[cle] = 1; }

// Le planning proposé au départ. Elle change ensuite ce qu'elle veut.
const DEPART = [
  ['jour', 'Faire le lit'], ['jour', 'Aérer'], ['jour', 'Faire la vaisselle'], ['jour', 'Ranger 10 minutes'],
  ['semaine', 'Lancer une machine', [0, 4]], ['semaine', 'Faire la poussière', [1]], ['semaine', 'Laver la salle de bain', [2]], ['semaine', 'Laver les toilettes', [2]],
  ['semaine', 'Passer l’aspirateur', [3, 6]], ['semaine', 'Sortir les poubelles', [3]], ['semaine', 'Laver le sol', [5]], ['semaine', 'Changer les draps', [5]], ['semaine', 'Trier le frigo', [6]],
  ['mois', 'Nettoyer le frigo'], ['mois', 'Nettoyer le four'], ['mois', 'Laver les vitres'], ['mois', 'Détartrer la bouilloire'],
  ['trimestre', 'Laver la couette'], ['trimestre', 'Nettoyer le lave-linge'], ['trimestre', 'Trier les papiers'],
  ['semestre', 'Trier les vêtements'], ['semestre', 'Nettoyer derrière les meubles'], ['semestre', 'Aspirer le matelas'],
];
export const planningDepart = (id) => DEPART.map(([rythme, nom, jours = []]) => ({ id: id(), nom, rythme, jours: [...jours], faits: {} }));
