const p = (n: number) => String(n).padStart(2, '0')

/** 현지 날짜 기준 "YYYY-MM-DD" */
export function toDateString(d: Date): string {
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export function todayString(now = new Date()): string {
  return toDateString(now)
}

/** "YYYY-MM" */
export function monthOf(date: string | Date): string {
  return typeof date === 'string' ? date.slice(0, 7) : toDateString(date).slice(0, 7)
}

/** "2026-12" + 1 → "2027-01" */
export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}`
}

/** "2026-12" → "2026년 12월" */
export function formatMonthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return `${y}년 ${m}월`
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']

/** "2026-12-13" → "12월 13일 (일)" */
export function formatDateLabel(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  const day = new Date(y, m - 1, d).getDay()
  return `${m}월 ${d}일 (${WEEKDAYS[day]})`
}

/** 달력에 실제로 있는 날짜인지 (2026-02-30 같은 값 거부) */
export function isRealDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false
  const [y, m, d] = date.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d
}
