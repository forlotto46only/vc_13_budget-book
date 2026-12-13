/** 데이터 스키마 v1 — docs/data-schema.md 참고 */
export const SCHEMA_VERSION = 1
export const APP_ID = 'budget-book'

export type TxType = 'income' | 'expense'

export interface Category {
  id: string
  type: TxType
  name: string
  color: string
  order: number
  archived: boolean
  createdAt: string
  updatedAt: string
}

export interface Transaction {
  id: string
  type: TxType
  /** 원 단위 양의 정수 */
  amount: number
  /** YYYY-MM-DD */
  date: string
  categoryId: string
  memo: string
  createdAt: string
  updatedAt: string
}

export interface Budget {
  id: string
  /** null이면 월 전체 예산 */
  categoryId: string | null
  /** YYYY-MM, null이면 매달 적용하는 기본 예산 */
  month: string | null
  amount: number
}

export interface Settings {
  currency: 'KRW'
  weekStartsOn: 0 | 1
}

export interface BudgetBookData {
  schemaVersion: number
  app: typeof APP_ID
  exportedAt?: string
  settings: Settings
  categories: Category[]
  transactions: Transaction[]
  budgets: Budget[]
}
