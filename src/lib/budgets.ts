/**
 * 예산 계산·설정 순수 함수. 금액은 모두 원 단위 정수로 계산하고, 비율 비교도 정수 곱셈으로 한다.
 * 적용 예산 찾기: 해당 월 예산 → 없으면 기본 예산(month: null) → 없으면 예산 없음.
 */
import { formatKRW, isValidAmount, MAX_AMOUNT } from './money'
import type { Budget, BudgetBookData, Category } from '../storage/types'

/** 경고(주황) 기준: 예산의 80% 이상 */
export const WARNING_PERCENT = 80

/** ok: 80% 미만, warning: 80% 이상 100% 이하, over: 예산 초과 */
export type BudgetLevel = 'ok' | 'warning' | 'over'
export type BudgetScope = 'default' | 'month'

export interface AppliedBudget {
  budget: Budget
  /** default: 매달 적용하는 기본 예산, month: 그 달에만 적용하는 예산 */
  scope: BudgetScope
}

export interface BudgetStatus {
  /** null이면 월 전체 예산 */
  categoryId: string | null
  name: string
  color: string
  archived: boolean
  amount: number
  scope: BudgetScope
  spent: number
  /** 예산 - 지출 (초과하면 음수) */
  remaining: number
  /** 표시용 정수 퍼센트(내림). 막대 길이와 문구에만 쓴다. */
  percent: number
  level: BudgetLevel
}

export function newBudgetId(): string {
  return `bud_${crypto.randomUUID()}`
}

/** 해당 월에 적용되는 예산 */
export function findAppliedBudget(budgets: Budget[], categoryId: string | null, month: string): AppliedBudget | null {
  const monthly = budgets.find((b) => b.categoryId === categoryId && b.month === month)
  if (monthly) return { budget: monthly, scope: 'month' }
  const base = budgets.find((b) => b.categoryId === categoryId && b.month === null)
  return base ? { budget: base, scope: 'default' } : null
}

export function budgetLevel(spent: number, amount: number): BudgetLevel {
  if (spent > amount) return 'over'
  if (spent * 100 >= amount * WARNING_PERCENT) return 'warning'
  return 'ok'
}

export function budgetPercent(spent: number, amount: number): number {
  return Math.floor((spent * 100) / amount)
}

/** 해당 월 지출 합계: categoryId가 null이면 전체 지출 */
export function spentInMonth(data: BudgetBookData, categoryId: string | null, month: string): number {
  let sum = 0
  for (const t of data.transactions) {
    if (t.type !== 'expense' || !t.date.startsWith(month)) continue
    if (categoryId === null || t.categoryId === categoryId) sum += t.amount
  }
  return sum
}

function makeStatus(data: BudgetBookData, applied: AppliedBudget, month: string, category?: Category): BudgetStatus {
  const { amount, categoryId } = applied.budget
  const spent = spentInMonth(data, categoryId, month)
  return {
    categoryId,
    name: categoryId === null ? '월 전체' : (category?.name ?? '알 수 없는 카테고리'),
    color: category?.color ?? '#6b7280',
    archived: category?.archived ?? false,
    amount,
    scope: applied.scope,
    spent,
    remaining: amount - spent,
    percent: budgetPercent(spent, amount),
    level: budgetLevel(spent, amount),
  }
}

/** 월 전체 예산 상태. 예산이 없으면 null */
export function totalBudgetStatus(data: BudgetBookData, month: string): BudgetStatus | null {
  const applied = findAppliedBudget(data.budgets, null, month)
  return applied ? makeStatus(data, applied, month) : null
}

/** 예산이 있는 지출 카테고리의 상태(카테고리 순서대로). 보관된 카테고리도 예산이 있으면 포함한다. */
export function categoryBudgetStatuses(data: BudgetBookData, month: string): BudgetStatus[] {
  return data.categories
    .filter((c) => c.type === 'expense')
    .sort((a, b) => a.order - b.order)
    .flatMap((c) => {
      const applied = findAppliedBudget(data.budgets, c.id, month)
      return applied ? [makeStatus(data, applied, month, c)] : []
    })
}

export function validateBudgetAmount(amount: number | null): string | null {
  if (amount === null) return '예산 금액을 입력해 주세요.'
  if (!isValidAmount(amount)) return `예산은 1원부터 ${MAX_AMOUNT.toLocaleString('ko-KR')}원까지 입력할 수 있습니다.`
  return null
}

export interface BudgetInput {
  categoryId: string | null
  /** null이면 기본 예산(매달) */
  month: string | null
  amount: number | null
}

/** 같은 (카테고리, 월) 예산이 있으면 금액을 바꾸고, 없으면 새로 만든다. */
export function setBudget(data: BudgetBookData, input: BudgetInput, id = newBudgetId()): BudgetBookData {
  const error = validateBudgetAmount(input.amount)
  if (error) throw new Error(error)
  if (input.categoryId !== null) {
    const c = data.categories.find((x) => x.id === input.categoryId)
    if (!c) throw new Error('카테고리를 찾을 수 없습니다.')
    if (c.type !== 'expense') throw new Error('예산은 지출 카테고리에만 설정할 수 있습니다.')
  }
  const amount = input.amount as number
  const existing = data.budgets.find((b) => b.categoryId === input.categoryId && b.month === input.month)
  if (existing) {
    return { ...data, budgets: data.budgets.map((b) => (b === existing ? { ...b, amount } : b)) }
  }
  return { ...data, budgets: [...data.budgets, { id, categoryId: input.categoryId, month: input.month, amount }] }
}

export function removeBudget(data: BudgetBookData, categoryId: string | null, month: string | null): BudgetBookData {
  return { ...data, budgets: data.budgets.filter((b) => !(b.categoryId === categoryId && b.month === month)) }
}

export interface BudgetAlert {
  categoryId: string | null
  level: Exclude<BudgetLevel, 'ok'>
  message: string
}

const LEVEL_RANK: Record<BudgetLevel, number> = { ok: 0, warning: 1, over: 2 }

function alertMessage(s: BudgetStatus): string {
  const label = s.categoryId === null ? '이번 달 전체 예산' : `'${s.name}' 예산`
  const used = `${formatKRW(s.spent)} / ${formatKRW(s.amount)}`
  if (s.level === 'over') return `${label}을 ${formatKRW(-s.remaining)} 초과했어요. (${used})`
  return `${label}의 ${s.percent}%를 썼어요. (${used})`
}

/**
 * 거래 저장 전후를 비교해, 해당 월 예산이 80%·100%를 처음 넘은 경우의 알림을 만든다.
 * 이미 같은 단계였거나 단계가 내려간 경우에는 알리지 않는다.
 */
export function budgetAlerts(before: BudgetBookData, after: BudgetBookData, month: string): BudgetAlert[] {
  const prevLevel = new Map<string | null, BudgetLevel>()
  const prevTotal = totalBudgetStatus(before, month)
  if (prevTotal) prevLevel.set(null, prevTotal.level)
  for (const s of categoryBudgetStatuses(before, month)) prevLevel.set(s.categoryId, s.level)

  const next = [totalBudgetStatus(after, month), ...categoryBudgetStatuses(after, month)]
  const alerts: BudgetAlert[] = []
  for (const s of next) {
    if (!s || s.level === 'ok') continue
    const prev = prevLevel.get(s.categoryId) ?? 'ok'
    if (LEVEL_RANK[s.level] > LEVEL_RANK[prev]) {
      alerts.push({ categoryId: s.categoryId, level: s.level, message: alertMessage(s) })
    }
  }
  // 카테고리 알림을 먼저, 월 전체는 마지막에
  return alerts.sort((a, b) => Number(a.categoryId === null) - Number(b.categoryId === null))
}
