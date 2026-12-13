import { describe, expect, it } from 'vitest'
import sample from '../../samples/sample-data.json'
import { createEmptyData } from '../storage/defaults'
import type { BudgetBookData } from '../storage/types'
import { formatDateTime, monthsWithTransactions, summarizeData } from './backup'

describe('summarizeData', () => {
  it('거래 수·기간·카테고리·예산 수를 센다', () => {
    const s = summarizeData(sample as BudgetBookData)
    expect(s.transactions).toBe(sample.transactions.length)
    expect(s.categories).toBe(sample.categories.length)
    expect(s.budgets).toBe(sample.budgets.length)
    expect(s.firstDate).toBe('2026-12-10')
    expect(s.lastDate).toBe('2026-12-13')
    expect(s.exportedAt).toBe('2026-12-13T06:00:00.000Z')
  })

  it('거래가 없으면 기간은 null', () => {
    const s = summarizeData(createEmptyData())
    expect(s).toMatchObject({ transactions: 0, firstDate: null, lastDate: null, exportedAt: null })
  })
})

it('monthsWithTransactions는 거래가 있는 달을 오름차순으로', () => {
  const data = createEmptyData()
  const base = { type: 'expense' as const, amount: 1, categoryId: 'cat_food', memo: '', createdAt: '', updatedAt: '' }
  data.transactions = [
    { ...base, id: 'a', date: '2026-12-01' },
    { ...base, id: 'b', date: '2026-10-05' },
    { ...base, id: 'c', date: '2026-12-20' },
  ]
  expect(monthsWithTransactions(data)).toEqual(['2026-10', '2026-12'])
})

it('formatDateTime은 현지 시각으로, 잘못된 값은 그대로', () => {
  expect(formatDateTime(new Date(2026, 11, 13, 9, 5).toISOString())).toBe('2026-12-13 09:05')
  expect(formatDateTime('nope')).toBe('nope')
})
