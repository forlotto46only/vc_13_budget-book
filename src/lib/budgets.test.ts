import { describe, expect, it } from 'vitest'
import { createEmptyData } from '../storage/defaults'
import type { BudgetBookData, Transaction } from '../storage/types'
import { validateData } from '../storage/validate'
import {
  budgetAlerts,
  budgetLevel,
  budgetPercent,
  categoryBudgetStatuses,
  findAppliedBudget,
  removeBudget,
  setBudget,
  totalBudgetStatus,
  validateBudgetAmount,
} from './budgets'

const now = '2026-12-01T00:00:00.000Z'
let seq = 0
const tx = (amount: number, date: string, categoryId = 'cat_food', type: Transaction['type'] = 'expense'): Transaction => ({
  id: `txn_${++seq}`,
  type,
  amount,
  date,
  categoryId,
  memo: '',
  createdAt: now,
  updatedAt: now,
})

const base = (): BudgetBookData => createEmptyData()
const withTx = (data: BudgetBookData, ...list: Transaction[]): BudgetBookData => ({
  ...data,
  transactions: [...data.transactions, ...list],
})

describe('적용 예산 찾기', () => {
  it('해당 월 예산이 기본 예산보다 우선하고, 없으면 기본 예산, 그것도 없으면 null', () => {
    let d = setBudget(base(), { categoryId: 'cat_food', month: null, amount: 300_000 }, 'b1')
    d = setBudget(d, { categoryId: 'cat_food', month: '2026-12', amount: 500_000 }, 'b2')
    expect(findAppliedBudget(d.budgets, 'cat_food', '2026-12')).toMatchObject({ scope: 'month', budget: { id: 'b2' } })
    expect(findAppliedBudget(d.budgets, 'cat_food', '2026-11')).toMatchObject({ scope: 'default', budget: { id: 'b1' } })
    expect(findAppliedBudget(d.budgets, 'cat_cafe', '2026-12')).toBeNull()
    expect(findAppliedBudget(d.budgets, null, '2026-12')).toBeNull()
  })
})

describe('사용률 단계', () => {
  it('완료 기준: 예산 10,000원에 8,000원이면 주의, 10,000원은 주의, 10,001원이면 초과', () => {
    expect(budgetLevel(7_999, 10_000)).toBe('ok')
    expect(budgetLevel(8_000, 10_000)).toBe('warning')
    expect(budgetLevel(10_000, 10_000)).toBe('warning')
    expect(budgetLevel(10_001, 10_000)).toBe('over')
  })

  it('80% 경계를 정수 곱셈으로 비교해 오차가 없다', () => {
    // 3원의 80% = 2.4원 → 2원은 미만, 3원은 이상
    expect(budgetLevel(2, 3)).toBe('ok')
    expect(budgetLevel(3, 3)).toBe('warning')
    // 최대 금액의 80% = 799,999,999,999.2원
    expect(budgetLevel(799_999_999_999, 999_999_999_999)).toBe('ok')
    expect(budgetLevel(800_000_000_000, 999_999_999_999)).toBe('warning')
  })

  it('표시용 퍼센트는 내림한 정수', () => {
    expect(budgetPercent(7_999, 10_000)).toBe(79)
    expect(budgetPercent(10_001, 10_000)).toBe(100)
    expect(budgetPercent(25_000, 10_000)).toBe(250)
  })
})

describe('예산 상태 계산', () => {
  it('월 전체는 모든 지출, 카테고리는 해당 카테고리 지출만 더하고 수입·다른 달은 뺀다', () => {
    let d = setBudget(base(), { categoryId: null, month: null, amount: 100_000 })
    d = setBudget(d, { categoryId: 'cat_food', month: null, amount: 50_000 })
    d = withTx(
      d,
      tx(30_000, '2026-12-01'),
      tx(15_000, '2026-12-31', 'cat_cafe'),
      tx(99_999, '2026-11-30'),
      tx(3_000_000, '2026-12-10', 'cat_salary', 'income'),
    )
    expect(totalBudgetStatus(d, '2026-12')).toMatchObject({ spent: 45_000, remaining: 55_000, percent: 45, level: 'ok', scope: 'default' })
    expect(categoryBudgetStatuses(d, '2026-12')).toEqual([
      expect.objectContaining({ categoryId: 'cat_food', name: '식비', spent: 30_000, remaining: 20_000, percent: 60 }),
    ])
  })

  it('초과하면 남은 금액이 음수이고, 보관된 카테고리도 예산이 있으면 보인다', () => {
    let d = setBudget(base(), { categoryId: 'cat_cafe', month: '2026-12', amount: 10_000 })
    d = withTx(d, tx(12_345, '2026-12-05', 'cat_cafe'))
    d = { ...d, categories: d.categories.map((c) => (c.id === 'cat_cafe' ? { ...c, archived: true } : c)) }
    expect(categoryBudgetStatuses(d, '2026-12')[0]).toMatchObject({
      archived: true,
      level: 'over',
      remaining: -2_345,
      scope: 'month',
    })
    expect(categoryBudgetStatuses(d, '2027-01')).toEqual([])
  })
})

describe('예산 설정·삭제', () => {
  it('같은 카테고리·월이면 금액만 바꾸고, 결과는 스키마 검증을 통과한다', () => {
    let d = setBudget(base(), { categoryId: 'cat_food', month: null, amount: 1 }, 'b1')
    d = setBudget(d, { categoryId: 'cat_food', month: null, amount: 2_000 }, 'b2')
    expect(d.budgets).toEqual([{ id: 'b1', categoryId: 'cat_food', month: null, amount: 2_000 }])
    d = setBudget(d, { categoryId: null, month: '2026-12', amount: 900_000 })
    expect(d.budgets).toHaveLength(2)
    expect(validateData(JSON.parse(JSON.stringify(d))).ok).toBe(true)
  })

  it('잘못된 금액·수입 카테고리·없는 카테고리는 거부한다', () => {
    expect(validateBudgetAmount(null)).toBe('예산 금액을 입력해 주세요.')
    expect(() => setBudget(base(), { categoryId: null, month: null, amount: 0 })).toThrow('1원부터')
    expect(() => setBudget(base(), { categoryId: 'cat_salary', month: null, amount: 1_000 })).toThrow('지출 카테고리')
    expect(() => setBudget(base(), { categoryId: 'cat_nope', month: null, amount: 1_000 })).toThrow('찾을 수 없습니다')
  })

  it('이 달 예산을 지우면 기본 예산으로 돌아간다', () => {
    let d = setBudget(base(), { categoryId: null, month: null, amount: 1_000_000 })
    d = setBudget(d, { categoryId: null, month: '2026-12', amount: 2_000_000 })
    d = removeBudget(d, null, '2026-12')
    expect(totalBudgetStatus(d, '2026-12')).toMatchObject({ amount: 1_000_000, scope: 'default' })
    expect(totalBudgetStatus(removeBudget(d, null, null), '2026-12')).toBeNull()
  })
})

describe('초과·임박 알림', () => {
  const budgeted = () => setBudget(base(), { categoryId: 'cat_food', month: null, amount: 10_000 })

  it('80%를 처음 넘으면 주의, 100%를 처음 넘으면 초과 알림', () => {
    const d0 = budgeted()
    const d1 = withTx(d0, tx(8_000, '2026-12-01'))
    expect(budgetAlerts(d0, d1, '2026-12')).toEqual([
      { categoryId: 'cat_food', level: 'warning', message: "'식비' 예산의 80%를 썼어요. (₩8,000 / ₩10,000)" },
    ])
    const d2 = withTx(d1, tx(1_000, '2026-12-02'))
    expect(budgetAlerts(d1, d2, '2026-12')).toEqual([])
    const d3 = withTx(d2, tx(1_001, '2026-12-03'))
    expect(budgetAlerts(d2, d3, '2026-12')).toEqual([
      { categoryId: 'cat_food', level: 'over', message: "'식비' 예산을 ₩1 초과했어요. (₩10,001 / ₩10,000)" },
    ])
    expect(budgetAlerts(d3, withTx(d3, tx(5_000, '2026-12-04')), '2026-12')).toEqual([])
  })

  it('한 번에 0%에서 초과로 가면 초과 알림 하나만, 카테고리 알림이 월 전체보다 먼저', () => {
    const d0 = setBudget(budgeted(), { categoryId: null, month: null, amount: 20_000 })
    const d1 = withTx(d0, tx(16_000, '2026-12-01'))
    expect(budgetAlerts(d0, d1, '2026-12').map((a) => [a.categoryId, a.level])).toEqual([
      ['cat_food', 'over'],
      [null, 'warning'],
    ])
    expect(budgetAlerts(d0, d1, '2026-12')[1].message).toBe('이번 달 전체 예산의 80%를 썼어요. (₩16,000 / ₩20,000)')
  })

  it('예산이 없거나 다른 달·수입 거래면 알리지 않는다', () => {
    const d0 = base()
    expect(budgetAlerts(d0, withTx(d0, tx(1_000_000, '2026-12-01')), '2026-12')).toEqual([])
    const d1 = budgeted()
    expect(budgetAlerts(d1, withTx(d1, tx(9_000, '2026-11-01')), '2026-12')).toEqual([])
    expect(budgetAlerts(d1, withTx(d1, tx(9_000, '2026-12-01', 'cat_salary', 'income')), '2026-12')).toEqual([])
  })
})
