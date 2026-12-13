/** 거래 CSV 내보내기 — docs/data-schema.md 8장 형식 */
import type { BudgetBookData, Transaction } from '../storage/types'

export const CSV_BOM = '﻿'
export const CSV_HEADER = ['날짜', '유형', '카테고리', '금액', '메모'] as const

/** 내보낼 기간(YYYY-MM, 양 끝 포함). null이면 그쪽 끝 제한 없음 */
export interface MonthRange {
  from: string | null
  to: string | null
}

/** 엑셀 수식 주입 방지: = + - @ 탭 CR로 시작하는 글자는 앞에 '를 붙인다 */
function neutralize(text: string): string {
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
}

/** 쉼표·큰따옴표·줄바꿈이 있으면 큰따옴표로 감싼다 */
function quote(text: string): string {
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

const cell = (text: string) => quote(neutralize(text))

export function transactionsInRange(transactions: Transaction[], range: MonthRange): Transaction[] {
  return transactions
    .filter((t) => {
      const m = t.date.slice(0, 7)
      return (range.from === null || m >= range.from) && (range.to === null || m <= range.to)
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
}

/** BOM + CRLF로 끝나는 CSV 문자열. 금액은 구분 기호 없는 정수 */
export function transactionsToCSV(data: BudgetBookData, range: MonthRange = { from: null, to: null }): string {
  const names = new Map(data.categories.map((c) => [c.id, c.name]))
  const rows = transactionsInRange(data.transactions, range).map((t) =>
    [
      t.date,
      t.type === 'income' ? '수입' : '지출',
      cell(names.get(t.categoryId) ?? ''),
      String(t.amount),
      cell(t.memo),
    ].join(','),
  )
  return CSV_BOM + [CSV_HEADER.join(','), ...rows].map((line) => `${line}\r\n`).join('')
}

export function csvFileName(range: MonthRange): string {
  const part = (m: string) => m.replace('-', '')
  if (range.from === null && range.to === null) return 'budget-book-transactions-all.csv'
  const from = range.from ? part(range.from) : 'start'
  const to = range.to ? part(range.to) : 'end'
  return `budget-book-transactions-${from === to ? from : `${from}-${to}`}.csv`
}
