// Dates en texte : jour « 2027-03-11 », mois « 2027-03 ». Toujours en heure locale.
const p2 = (n) => String(n).padStart(2, '0');
export const versIso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const versDate = (iso) => { const [a, m, j] = iso.split('-').map(Number); return new Date(a, m - 1, j || 1); };
export const aujourdhui = () => versIso(new Date());
export const moisDe = (iso) => iso.slice(0, 7);
export const ajouterJours = (iso, n) => { const d = versDate(iso); d.setDate(d.getDate() + n); return versIso(d); };
export const ajouterMois = (mois, n) => { const d = versDate(mois); d.setMonth(d.getMonth() + n); return moisDe(versIso(d)); };
export const joursDuMois = (mois) => { const [a, m] = mois.split('-').map(Number); return new Date(a, m, 0).getDate(); };
export const rangJour = (iso) => (versDate(iso).getDay() + 6) % 7; // lundi = 0
export const lundi = (iso) => ajouterJours(iso, -rangJour(iso));
const ecrire = (iso, options) => versDate(iso).toLocaleDateString('fr-FR', options);
const maj = (t) => t[0].toUpperCase() + t.slice(1);
export const nomMois = (mois) => ecrire(mois, { month: 'long', year: 'numeric' });
export const NomMois = (mois) => maj(nomMois(mois));
export const moisSeul = (mois) => ecrire(mois, { month: 'long' });
export const jourLong = (iso) => maj(ecrire(iso, { weekday: 'long', day: 'numeric', month: 'long' }));
export const jourCourt = (iso) => ecrire(iso, { weekday: 'short', day: 'numeric', month: 'short' });
export const jourMois = (iso) => ecrire(iso, { day: 'numeric', month: 'short' });
export const heure = (h) => (h ? `${Number(h.slice(0, 2))} h${h.slice(3) === '00' ? '' : ' ' + h.slice(3)}` : '');
