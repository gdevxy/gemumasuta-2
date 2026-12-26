const FULL_DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

export function dayOf(instant: string, now = new Date()): string {
  const day = new Date(instant).toDateString()
  if (day === now.toDateString()) return 'today'
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  return day === yesterday.toDateString() ? 'yesterday' : FULL_DATE.format(new Date(instant))
}
