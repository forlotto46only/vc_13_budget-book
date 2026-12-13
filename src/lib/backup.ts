import type { BudgetBookData } from '../storage/types'

export interface DataSummary {
  transactions: number
  categories: number
  budgets: number
  /** 가장 이른·늦은 거래 날짜. 거래가 없으면 null */
  firstDate: string | null
  lastDate: string | null
  exportedAt: string | null
}

/** 복원 미리보기·현재 데이터 안내에 쓰는 요약 */
export function summarizeData(data: BudgetBookData): DataSummary {
  const dates = data.transactions.map((t) => t.date).sort()
  return {
    transactions: data.transactions.length,
    categories: data.categories.length,
    budgets: data.budgets.length,
    firstDate: dates[0] ?? null,
    lastDate: dates[dates.length - 1] ?? null,
    exportedAt: data.exportedAt ?? null,
  }
}

/** 거래가 있는 달 목록(오름차순) */
export function monthsWithTransactions(data: BudgetBookData): string[] {
  return [...new Set(data.transactions.map((t) => t.date.slice(0, 7)))].sort()
}

/** "2026-12-13T01:02:03.000Z" → 현지 시각 "2026-12-13 10:02" */
export function formatDateTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}
