// Crée un fichier de calendrier (.ics) sur l'appareil et l'ouvre : l'iPad propose alors « Ajouter ».
import { ajouterJours } from './dates.js';
import { message } from './ui.js';

const net = (t) => String(t || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
// Une ligne de calendrier fait 75 octets au plus.
function plier(ligne) {
  const enc = new TextEncoder(); let sortie = '', n = 0;
  for (const c of ligne) { const o = enc.encode(c).length; if (n + o > 74) { sortie += '\r\n '; n = 1; } sortie += c; n += o; }
  return sortie;
}
export function ics(r, maintenant = new Date()) {
  const jour = r.date.replace(/-/g, '');
  let quand;
  if (r.heure) {
    const [h, m] = r.heure.split(':').map(Number), fin = h + 1 > 23 ? [ajouterJours(r.date, 1).replace(/-/g, ''), 0] : [jour, h + 1], p = (n) => String(n).padStart(2, '0');
    quand = [`DTSTART:${jour}T${p(h)}${p(m)}00`, `DTEND:${fin[0]}T${p(fin[1])}${p(m)}00`];
  } else quand = [`DTSTART;VALUE=DATE:${jour}`, `DTEND;VALUE=DATE:${ajouterJours(r.date, 1).replace(/-/g, '')}`];
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Cocon//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT', `UID:${r.id}@cocon`,
    `DTSTAMP:${maintenant.toISOString().replace(/[-:]|\.\d+/g, '')}`, ...quand, `SUMMARY:${net(r.titre)}`,
    r.lieu && `LOCATION:${net(r.lieu)}`, r.note && `DESCRIPTION:${net(r.note)}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${net(r.titre)}`, `TRIGGER:${r.heure ? '-PT1H' : '-PT15H'}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', '']
    .filter((l) => l !== undefined && l !== '' && l !== null).map(plier).join('\r\n') + '\r\n';
}
export async function ajouterAuCalendrier(r) {
  const fichier = new File([ics(r)], 'rendez-vous.ics', { type: 'text/calendar' });
  // Dans l'appli installée : la feuille de partage de l'iPad. Sinon : ouverture du fichier.
  if (navigator.canShare?.({ files: [fichier] }) && navigator.maxTouchPoints > 1) {
    try { await navigator.share({ files: [fichier] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  telecharger(fichier);
  message('Ouvre le fichier pour l’ajouter');
}
export function telecharger(fichier) {
  const url = URL.createObjectURL(fichier), a = document.createElement('a');
  a.href = url; a.download = fichier.name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
