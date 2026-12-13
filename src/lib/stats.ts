/** 월별 요약·통계 계산 순수 함수. 금액은 모두 원 단위 정수로 계산한다. */
import { shiftMonth } from './date'
import type { Category, Transaction, TxType } from '../storage/types'

export interface MonthSummary {
  income: number
  expense: number
  /** 수입 - 지출 (음수 가능) */
  balance: number
  count: number
}

export function monthSummary(transactions: Transaction[], month: string): MonthSummary {
  let income = 0
  let expense = 0
  let count = 0
  for (const t of transactions) {
    if (!t.date.startsWith(month)) continue
    count++
    if (t.type === 'income') income += t.amount
    else expense += t.amount
  }
  return { income, expense, balance: income - expense, count }
}

export interface CategoryShare {
  categoryId: string
  name: string
  color: string
  archived: boolean
  amount: number
  count: number
  /** 표시용 비율(0~1). 합계 계산에는 쓰지 않는다. */
  ratio: number
}

const UNKNOWN_COLOR = '#9CA3AF'

/** 해당 월·유형의 카테고리별 합계. 금액 큰 순, 같으면 카테고리 순서대로. */
export function categoryBreakdown(
  transactions: Transaction[],
  categories: Category[],
  month: string,
  type: TxType = 'expense',
): CategoryShare[] {
  const sums = new Map<string, { amount: number; count: number }>()
  let total = 0
  for (const t of transactions) {
    if (t.type !== type || !t.date.startsWith(month)) continue
    const s = sums.get(t.categoryId) ?? { amount: 0, count: 0 }
    s.amount += t.amount
    s.count++
    sums.set(t.categoryId, s)
    total += t.amount
  }
  const byId = new Map(categories.map((c) => [c.id, c]))
  return [...sums]
    .map(([categoryId, s]) => {
      const c = byId.get(categoryId)
      return {
        categoryId,
        name: c?.name ?? '알 수 없는 카테고리',
        color: c?.color ?? UNKNOWN_COLOR,
        archived: c?.archived ?? false,
        amount: s.amount,
        count: s.count,
        ratio: total === 0 ? 0 : s.amount / total,
        order: c?.order ?? Number.MAX_SAFE_INTEGER,
      }
    })
    .sort((a, b) => b.amount - a.amount || a.order - b.order)
    .map(({ order: _order, ...rest }) => rest)
}

/** 0.1234 → "12.3%". 0보다 크지만 0.1% 미만이면 "0.1% 미만". */
export function formatRatio(ratio: number): string {
  if (ratio > 0 && ratio < 0.001) return '0.1% 미만'
  return `${(Math.round(ratio * 1000) / 10).toFixed(1)}%`
}

export interface MonthTotals {
  month: string
  income: number
  expense: number
}

/** endMonth를 포함해 과거 count개월의 수입·지출 합계(오래된 달부터). */
export function monthlyTrend(transactions: Transaction[], endMonth: string, count = 6): MonthTotals[] {
  const months = Array.from({ length: count }, (_, i) => shiftMonth(endMonth, i - count + 1))
  const totals = new Map(months.map((m) => [m, { month: m, income: 0, expense: 0 }]))
  for (const t of transactions) {
    const row = totals.get(t.date.slice(0, 7))
    if (!row) continue
    if (t.type === 'income') row.income += t.amount
    else row.expense += t.amount
  }
  return months.map((m) => totals.get(m)!)
}

/** 차트 눈금: 0부터 max 이상까지 1·2·5×10ⁿ 간격으로 나눈 정수 눈금 (최소 ₩10,000). */
export function niceTicks(max: number, target = 4): number[] {
  const top = Math.max(max, 10_000)
  const raw = top / target
  const pow = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 5, 10].map((f) => f * pow).find((s) => s >= raw)!
  const ticks: number[] = []
  for (let v = 0; v < top + step; v += step) ticks.push(v)
  return ticks
}

/** 축 레이블용 짧은 금액: 1,200,000 → "120만", 150,000,000 → "1.5억", 5,000 → "5,000" */
export function formatCompactKRW(amount: number): string {
  const abs = Math.abs(amount)
  const sign = amount < 0 ? '-' : ''
  const trim = (n: number) => String(Math.round(n * 10) / 10)
  if (abs >= 100_000_000) return `${sign}${trim(abs / 100_000_000)}억`
  if (abs >= 10_000) return `${sign}${trim(abs / 10_000)}만`
  return `${sign}${abs.toLocaleString('ko-KR')}`
}
