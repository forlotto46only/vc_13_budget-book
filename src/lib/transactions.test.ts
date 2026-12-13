import { describe, expect, it } from 'vitest'
import sample from '../../samples/sample-data.json'
import type { BudgetBookData } from '../storage/types'
import { validateData } from '../storage/validate'
import {
  addTransaction,
  deleteTransaction,
  groupByDate,
  selectableCategories,
  transactionsInMonth,
  updateTransaction,
  validateTransactionInput,
  type TransactionInput,
} from './transactions'

const data = () => JSON.parse(JSON.stringify(sample)) as BudgetBookData
const NOW = '2026-12-13T10:00:00.000Z'
const input = (over: Partial<TransactionInput> = {}): TransactionInput => ({
  type: 'expense',
  amount: 8000,
  date: '2026-12-13',
  categoryId: 'cat_food',
  memo: ' 저녁 ',
  ...over,
})

describe('validateTransactionInput', () => {
  const cats = data().categories
  it('올바른 입력은 오류가 없다', () => {
    expect(validateTransactionInput(input(), cats)).toEqual({})
  })
  it.each([
    ['금액 없음', { amount: null }, 'amount'],
    ['0원', { amount: 0 }, 'amount'],
    ['최대 초과', { amount: 1_000_000_000_000 }, 'amount'],
    ['소수점', { amount: 10.5 }, 'amount'],
    ['없는 날짜', { date: '2026-02-30' }, 'date'],
    ['없는 카테고리', { categoryId: 'cat_x' }, 'categoryId'],
    ['유형 불일치', { type: 'income' as const }, 'categoryId'],
    ['메모 201자', { memo: 'a'.repeat(201) }, 'memo'],
  ])('%s → 오류', (_n, over, key) => {
    expect(validateTransactionInput(input(over), cats)).toHaveProperty(key)
  })
  it('경계값 1원과 최대 금액은 허용', () => {
    expect(validateTransactionInput(input({ amount: 1 }), cats)).toEqual({})
    expect(validateTransactionInput(input({ amount: 999_999_999_999 }), cats)).toEqual({})
  })
})

describe('거래 추가·수정·삭제', () => {
  it('추가하면 메모 공백을 정리하고 스키마 검증을 통과한다', () => {
    const next = addTransaction(data(), input(), NOW, 'txn_new')
    const tx = next.transactions.find((t) => t.id === 'txn_new')
    expect(tx).toMatchObject({ amount: 8000, memo: '저녁', createdAt: NOW, updatedAt: NOW })
    expect(validateData(next).ok).toBe(true)
  })
  it('원본 데이터는 바꾸지 않는다', () => {
    const before = data()
    addTransaction(before, input(), NOW, 'txn_new')
    expect(before.transactions).toHaveLength(3)
  })
  it('잘못된 입력은 예외', () => {
    expect(() => addTransaction(data(), input({ amount: 0 }))).toThrow()
  })
  it('수정하면 updatedAt만 바뀌고 createdAt은 유지', () => {
    const next = updateTransaction(data(), 'txn_sample-0002', input({ amount: 13000 }), NOW)
    const tx = next.transactions.find((t) => t.id === 'txn_sample-0002')!
    expect(tx).toMatchObject({ amount: 13000, createdAt: '2026-12-12T03:30:00.000Z', updatedAt: NOW })
  })
  it('유형을 바꿔 수정할 수 있다', () => {
    const next = updateTransaction(data(), 'txn_sample-0002', input({ type: 'income', categoryId: 'cat_salary' }), NOW)
    expect(next.transactions.find((t) => t.id === 'txn_sample-0002')?.type).toBe('income')
    expect(validateData(next).ok).toBe(true)
  })
  it('없는 거래 수정은 예외', () => {
    expect(() => updateTransaction(data(), 'nope', input())).toThrow('찾을 수 없습니다')
  })
  it('삭제', () => {
    const next = deleteTransaction(data(), 'txn_sample-0001')
    expect(next.transactions.map((t) => t.id)).toEqual(['txn_sample-0002', 'txn_sample-0003'])
  })
})

describe('목록', () => {
  it('해당 월만 날짜 내림차순, 같은 날은 나중 입력 먼저', () => {
    let d = data()
    d = addTransaction(d, input({ date: '2026-12-13' }), '2026-12-13T12:00:00.000Z', 'txn_late')
    d = addTransaction(d, input({ date: '2026-11-30' }), NOW, 'txn_nov')
    const ids = transactionsInMonth(d.transactions, '2026-12').map((t) => t.id)
    expect(ids).toEqual(['txn_late', 'txn_sample-0003', 'txn_sample-0002', 'txn_sample-0001'])
  })
  it('날짜별로 묶는다', () => {
    const groups = groupByDate(transactionsInMonth(data().transactions, '2026-12'))
    expect(groups.map(([date, items]) => [date, items.length])).toEqual([
      ['2026-12-13', 1],
      ['2026-12-12', 1],
      ['2026-12-10', 1],
    ])
  })
  it('선택 목록은 보관된 카테고리를 빼되, 수정 중인 거래의 것은 남긴다', () => {
    const cats = data().categories.map((c) => (c.id === 'cat_food' ? { ...c, archived: true } : c))
    expect(selectableCategories(cats, 'expense').map((c) => c.id)).toEqual(['cat_transport'])
    expect(selectableCategories(cats, 'expense', 'cat_food').map((c) => c.id)).toEqual(['cat_food', 'cat_transport'])
  })
})
