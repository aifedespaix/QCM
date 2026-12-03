export { SUBJECT_TONES } from '@qcm/ui'

export function questionCountLabel(count: number): string {
  return count === 1 ? '1 question' : `${count} questions`
}

const DAY_MS = 86_400_000

/** Date PocketBase (« 2026-03-12 08:15:00.000Z ») en millisecondes ; NaN si illisible. */
export function recordTime(value: string): number {
  return Date.parse(value.replace(' ', 'T'))
}

/** QCM publié il y a moins d'une semaine : marqué « Nouveau » dans la bibliothèque. */
export function isRecent(value: string, now = Date.now()): boolean {
  const time = recordTime(value)
  return now - time < 7 * DAY_MS && now >= time
}

/**
 * Fuseau fixe : le serveur (souvent en UTC) et le navigateur écrivent exactement la même date,
 * sans écart au moment où la page devient interactive (autour de minuit notamment).
 */
const TIME_ZONE = 'Europe/Paris'
const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' })

/** Jour calendaire à Paris, en jours depuis 1970 (pour compter les jours d'écart). */
function parisDay(time: number): number {
  return Date.parse(`${dayKey.format(time)}T00:00:00Z`) / DAY_MS
}

/** Date courte d'une carte : « aujourd'hui », « hier », « il y a 3 j », « 12 mars », « 12 mars 2025 ». */
export function shortDate(value: string, now = Date.now()): string {
  const time = recordTime(value)
  if (Number.isNaN(time)) return ''
  const days = Math.round(parisDay(now) - parisDay(time))
  if (days <= 0) return 'aujourd\'hui'
  if (days === 1) return 'hier'
  if (days < 7) return `il y a ${days} j`
  const sameYear = dayKey.format(time).slice(0, 4) === dayKey.format(now).slice(0, 4)
  return new Date(time).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: TIME_ZONE, ...(sameYear ? {} : { year: 'numeric' }) })
}

/** Date complète pour l'infobulle et les lecteurs d'écran : « 12 mars 2026 ». */
export function longDate(value: string): string {
  const time = recordTime(value)
  return Number.isNaN(time) ? '' : new Date(time).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TIME_ZONE })
}
