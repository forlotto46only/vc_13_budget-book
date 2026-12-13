import { describe, expect, it } from 'vitest'
import { createEmptyData } from '../storage/defaults'
import type { BudgetBookData, Transaction } from '../storage/types'
import { CSV_BOM, csvFileName, transactionsInRange, transactionsToCSV } from './csv'

const T = '2026-01-01T00:00:00.000Z'
function tx(id: string, date: string, over: Partial<Transaction> = {}): Transaction {
  return { id, type: 'expense', amount: 1000, date, categoryId: 'cat_food', memo: '', createdAt: T, updatedAt: T, ...over }
}
function withTx(...transactions: Transaction[]): BudgetBookData {
  return { ...createEmptyData(T), transactions }
}
const lines = (csv: string) => csv.slice(1).split('\r\n')

describe('transactionsToCSV', () => {
  it('BOM·헤더·CRLF로 만들고 금액은 구분 기호 없는 정수', () => {
    const csv = transactionsToCSV(
      withTx(
        tx('a', '2026-12-13', { amount: 12500, memo: '점심 김치찌개' }),
        tx('b', '2026-12-10', { type: 'income', categoryId: 'cat_salary', amount: 3000000 }),
      ),
    )
    expect(csv.startsWith(CSV_BOM)).toBe(true)
    expect(csv.endsWith('\r\n')).toBe(true)
    expect(lines(csv)).toEqual([
      '날짜,유형,카테고리,금액,메모',
      '2026-12-10,수입,급여,3000000,',
      '2026-12-13,지출,식비,12500,점심 김치찌개',
      '',
    ])
  })

  it('쉼표·큰따옴표·줄바꿈이 있으면 큰따옴표로 감싼다', () => {
    const csv = transactionsToCSV(withTx(tx('a', '2026-12-01', { memo: '친구와 "치킨", 맥주\n2차' })))
    expect(csv).toContain('2026-12-01,지출,식비,1000,"친구와 ""치킨"", 맥주\n2차"\r\n')
  })

  it.each(['=SUM(A1)', '+82', '-1', '@cmd'])('수식처럼 시작하는 메모(%s)는 앞에 작은따옴표를 붙인다', (memo) => {
    const csv = transactionsToCSV(withTx(tx('a', '2026-12-01', { memo })))
    expect(lines(csv)[1]).toBe(`2026-12-01,지출,식비,1000,'${memo}`)
  })

  it('거래가 없으면 헤더만', () => {
    expect(transactionsToCSV(withTx())).toBe(`${CSV_BOM}날짜,유형,카테고리,금액,메모\r\n`)
  })

  it('기간(월, 양 끝 포함)으로 거른다', () => {
    const data = withTx(tx('a', '2026-10-31'), tx('b', '2026-11-01'), tx('c', '2026-12-31'), tx('d', '2027-01-01'))
    expect(transactionsInRange(data.transactions, { from: '2026-11', to: '2026-12' }).map((t) => t.id)).toEqual(['b', 'c'])
    expect(transactionsInRange(data.transactions, { from: null, to: null })).toHaveLength(4)
    expect(lines(transactionsToCSV(data, { from: '2026-12', to: '2026-12' }))).toHaveLength(3)
  })
})

describe('csvFileName', () => {
  it('기간에 따라 이름을 붙인다', () => {
    expect(csvFileName({ from: null, to: null })).toBe('budget-book-transactions-all.csv')
    expect(csvFileName({ from: '2026-11', to: '2026-12' })).toBe('budget-book-transactions-202611-202612.csv')
    expect(csvFileName({ from: '2026-12', to: '2026-12' })).toBe('budget-book-transactions-202612.csv')
  })
})
