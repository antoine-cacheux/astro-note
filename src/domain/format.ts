/** Date courte pour la liste : heure si aujourd'hui, sinon jour et mois (+ année si différente). */
export function formatNoteDate(timestamp: number, now: number = Date.now()): string {
  const d = new Date(timestamp);
  const today = new Date(now);
  const sameDay = d.toDateString() === today.toDateString();
  if (sameDay) {
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
  const months = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const base = `${d.getDate()} ${months[d.getMonth()]}`;
  return d.getFullYear() === today.getFullYear() ? base : `${base} ${d.getFullYear()}`;
}
