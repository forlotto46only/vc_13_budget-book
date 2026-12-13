import { describe, expect, it } from 'vitest'
import { defaultCategories } from '../storage/defaults'
import type { Transaction } from '../storage/types'
import {
  categoryBreakdown,
  formatCompactKRW,
  formatRatio,
  monthSummary,
  monthlyTrend,
  niceTicks,
} from './stats'

const now = '2026-12-01T00:00:00.000Z'
const categories = defaultCategories(now)
let seq = 0
const tx = (type: Transaction['type'], amount: number, date: string, categoryId: string): Transaction => ({
  id: `txn_${++seq}`,
  type,
  amount,
  date,
  categoryId,
  memo: '',
  createdAt: now,
  updatedAt: now,
})

const sample: Transaction[] = [
  tx('income', 3_200_000, '2026-12-10', 'cat_salary'),
  tx('income', 50_000, '2026-12-20', 'cat_allowance'),
  tx('expense', 12_500, '2026-12-01', 'cat_food'),
  tx('expense', 8_900, '2026-12-02', 'cat_food'),
  tx('expense', 4_500, '2026-12-03', 'cat_cafe'),
  tx('expense', 650_000, '2026-12-25', 'cat_housing'),
  tx('expense', 1_250, '2026-12-31', 'cat_transport'),
  tx('expense', 30_000, '2026-11-30', 'cat_food'),
  tx('income', 3_000_000, '2026-11-10', 'cat_salary'),
  tx('expense', 99_999, '2026-07-01', 'cat_leisure'),
  tx('expense', 77_777, '2026-06-30', 'cat_leisure'),
  tx('expense', 11_111, '2027-01-01', 'cat_food'),
]

describe('monthSummary', () => {
  it('샘플 데이터 합계가 수기 계산과 1원도 다르지 않다', () => {
    // 수입 3,200,000 + 50,000 = 3,250,000
    // 지출 12,500 + 8,900 + 4,500 + 650,000 + 1,250 = 677,150
    expect(monthSummary(sample, '2026-12')).toEqual({
      income: 3_250_000,
      expense: 677_150,
      balance: 2_572_850,
      count: 7,
    })
  })

  it('월 경계(말일·다음 달 1일)를 정확히 나눈다', () => {
    expect(monthSummary(sample, '2026-11')).toEqual({ income: 3_000_000, expense: 30_000, balance: 2_970_000, count: 2 })
    expect(monthSummary(sample, '2027-01').expense).toBe(11_111)
  })

  it('지출이 더 크면 잔액은 음수, 거래가 없으면 모두 0', () => {
    expect(monthSummary(sample, '2026-07').balance).toBe(-99_999)
    expect(monthSummary(sample, '2026-01')).toEqual({ income: 0, expense: 0, balance: 0, count: 0 })
  })

  it('큰 금액도 정수로 정확히 더한다', () => {
    const big = [tx('income', 999_999_999_999, '2026-12-01', 'cat_salary'), tx('income', 999_999_999_999, '2026-12-02', 'cat_salary')]
    expect(monthSummary(big, '2026-12').income).toBe(1_999_999_999_998)
  })
})

describe('categoryBreakdown', () => {
  it('카테고리별 지출 합계를 금액 큰 순으로, 합계는 월 지출과 같다', () => {
    const rows = categoryBreakdown(sample, categories, '2026-12')
    expect(rows.map((r) => [r.name, r.amount, r.count])).toEqual([
      ['주거·통신', 650_000, 1],
      ['식비', 21_400, 2],
      ['카페·간식', 4_500, 1],
      ['교통', 1_250, 1],
    ])
    expect(rows.reduce((s, r) => s + r.amount, 0)).toBe(677_150)
    expect(rows.reduce((s, r) => s + r.ratio, 0)).toBeCloseTo(1)
  })

  it('수입도 같은 방식으로 계산한다', () => {
    expect(categoryBreakdown(sample, categories, '2026-12', 'income').map((r) => r.name)).toEqual(['급여', '용돈'])
  })

  it('금액이 같으면 카테고리 순서대로, 보관·삭제된 카테고리도 표시한다', () => {
    const cats = categories.map((c) => (c.id === 'cat_cafe' ? { ...c, archived: true } : c))
    const rows = categoryBreakdown(
      [tx('expense', 100, '2026-05-01', 'cat_cafe'), tx('expense', 100, '2026-05-01', 'cat_food'), tx('expense', 100, '2026-05-01', 'cat_gone')],
      cats,
      '2026-05',
    )
    expect(rows.map((r) => [r.name, r.archived])).toEqual([
      ['식비', false],
      ['카페·간식', true],
      ['알 수 없는 카테고리', false],
    ])
  })

  it('거래가 없으면 빈 배열', () => {
    expect(categoryBreakdown(sample, categories, '2026-01')).toEqual([])
  })
})

describe('formatRatio', () => {
  it('소수 첫째 자리까지 보여 준다', () => {
    expect(formatRatio(650_000 / 677_150)).toBe('96.0%')
    expect(formatRatio(1)).toBe('100.0%')
    expect(formatRatio(0)).toBe('0.0%')
    expect(formatRatio(0.0004)).toBe('0.1% 미만')
  })
})

describe('monthlyTrend', () => {
  it('선택한 달까지 6개월을 오래된 달부터, 연도를 넘어 계산한다', () => {
    expect(monthlyTrend(sample, '2026-12')).toEqual([
      { month: '2026-07', income: 0, expense: 99_999 },
      { month: '2026-08', income: 0, expense: 0 },
      { month: '2026-09', income: 0, expense: 0 },
      { month: '2026-10', income: 0, expense: 0 },
      { month: '2026-11', income: 3_000_000, expense: 30_000 },
      { month: '2026-12', income: 3_250_000, expense: 677_150 },
    ])
    expect(monthlyTrend(sample, '2027-02', 3).map((r) => r.month)).toEqual(['2026-12', '2027-01', '2027-02'])
  })
})

describe('niceTicks / formatCompactKRW', () => {
  it('최댓값을 덮는 1·2·5 간격 눈금', () => {
    expect(niceTicks(3_250_000)).toEqual([0, 1_000_000, 2_000_000, 3_000_000, 4_000_000])
    expect(niceTicks(0)).toEqual([0, 5_000, 10_000])
    expect(niceTicks(677_150).at(-1)).toBeGreaterThanOrEqual(677_150)
  })

  it('축 레이블은 만·억 단위로 짧게', () => {
    expect(formatCompactKRW(0)).toBe('0')
    expect(formatCompactKRW(5_000)).toBe('5,000')
    expect(formatCompactKRW(1_200_000)).toBe('120만')
    expect(formatCompactKRW(2_500_000)).toBe('250만')
    expect(formatCompactKRW(150_000_000)).toBe('1.5억')
  })
})
