import { describe, expect, it } from 'vitest'
import { formatDateLabel, formatMonthLabel, isRealDate, monthOf, shiftMonth, toDateString } from './date'

describe('date', () => {
  it('현지 날짜를 YYYY-MM-DD로', () => {
    expect(toDateString(new Date(2026, 0, 5))).toBe('2026-01-05')
    expect(monthOf('2026-12-13')).toBe('2026-12')
  })
  it('월 이동은 연도를 넘긴다', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
  })
  it('한국어 표시', () => {
    expect(formatMonthLabel('2026-03')).toBe('2026년 3월')
    expect(formatDateLabel('2026-12-13')).toBe('12월 13일 (일)')
  })
  it.each([
    ['2026-02-28', true],
    ['2028-02-29', true],
    ['2026-02-29', false],
    ['2026-13-01', false],
    ['', false],
  ])('%s 실제 날짜 여부 %s', (d, ok) => expect(isRealDate(d)).toBe(ok))
})
