/** 거래 추가·수정·삭제 순수 함수. 저장은 하지 않고 새 데이터를 돌려준다. */
import { isRealDate } from './date'
import { MAX_AMOUNT, isValidAmount } from './money'
import type { BudgetBookData, Category, Transaction, TxType } from '../storage/types'

export const MEMO_MAX = 200

export interface TransactionInput {
  type: TxType
  amount: number | null
  date: string
  categoryId: string
  memo: string
}

export type InputErrors = Partial<Record<keyof TransactionInput, string>>

export function newTransactionId(): string {
  return `txn_${crypto.randomUUID()}`
}

/** 입력값을 검사한다. 문제가 없으면 빈 객체. */
export function validateTransactionInput(input: TransactionInput, categories: Category[]): InputErrors {
  const errors: InputErrors = {}
  if (input.amount === null) errors.amount = '금액을 입력해 주세요.'
  else if (!isValidAmount(input.amount)) {
    errors.amount = `금액은 1원부터 ${MAX_AMOUNT.toLocaleString('ko-KR')}원까지 입력할 수 있습니다.`
  }
  if (!isRealDate(input.date)) errors.date = '올바른 날짜를 선택해 주세요.'
  const category = categories.find((c) => c.id === input.categoryId)
  if (!category) errors.categoryId = '카테고리를 선택해 주세요.'
  else if (category.type !== input.type) errors.categoryId = '거래 유형에 맞는 카테고리를 선택해 주세요.'
  if (input.memo.length > MEMO_MAX) errors.memo = `메모는 ${MEMO_MAX}자 이하로 입력해 주세요.`
  return errors
}

function assertValid(data: BudgetBookData, input: TransactionInput) {
  const errors = validateTransactionInput(input, data.categories)
  const first = Object.values(errors)[0]
  if (first) throw new Error(first)
}

export function addTransaction(
  data: BudgetBookData,
  input: TransactionInput,
  now = new Date().toISOString(),
  id = newTransactionId(),
): BudgetBookData {
  assertValid(data, input)
  const tx: Transaction = {
    id,
    type: input.type,
    amount: input.amount as number,
    date: input.date,
    categoryId: input.categoryId,
    memo: input.memo.trim(),
    createdAt: now,
    updatedAt: now,
  }
  return { ...data, transactions: [...data.transactions, tx] }
}

export function updateTransaction(
  data: BudgetBookData,
  id: string,
  input: TransactionInput,
  now = new Date().toISOString(),
): BudgetBookData {
  if (!data.transactions.some((t) => t.id === id)) throw new Error('수정할 거래를 찾을 수 없습니다.')
  assertValid(data, input)
  return {
    ...data,
    transactions: data.transactions.map((t) =>
      t.id === id
        ? {
            ...t,
            type: input.type,
            amount: input.amount as number,
            date: input.date,
            categoryId: input.categoryId,
            memo: input.memo.trim(),
            updatedAt: now,
          }
        : t,
    ),
  }
}

export function deleteTransaction(data: BudgetBookData, id: string): BudgetBookData {
  return { ...data, transactions: data.transactions.filter((t) => t.id !== id) }
}

/** 해당 월 거래를 날짜 내림차순(같은 날은 나중에 입력한 것 먼저)으로 */
export function transactionsInMonth(transactions: Transaction[], month: string): Transaction[] {
  return transactions
    .filter((t) => t.date.startsWith(month))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
}

/** 날짜별로 묶는다(입력 순서 유지) */
export function groupByDate(transactions: Transaction[]): Array<[string, Transaction[]]> {
  const groups = new Map<string, Transaction[]>()
  for (const t of transactions) {
    const list = groups.get(t.date)
    if (list) list.push(t)
    else groups.set(t.date, [t])
  }
  return [...groups]
}

/** 입력 목록에 보여 줄 카테고리: 해당 유형, 보관 안 된 것, 순서대로. 수정 중인 거래의 카테고리는 보관돼도 포함. */
export function selectableCategories(categories: Category[], type: TxType, keepId?: string): Category[] {
  return categories
    .filter((c) => c.type === type && (!c.archived || c.id === keepId))
    .sort((a, b) => a.order - b.order)
}
