import { APP_ID, SCHEMA_VERSION, type BudgetBookData, type Category, type TxType } from './types'

const DEFAULTS: Array<[TxType, string, string, string]> = [
  ['expense', 'cat_food', '식비', '#F97316'],
  ['expense', 'cat_cafe', '카페·간식', '#A16207'],
  ['expense', 'cat_transport', '교통', '#3B82F6'],
  ['expense', 'cat_housing', '주거·통신', '#6366F1'],
  ['expense', 'cat_living', '생활용품', '#14B8A6'],
  ['expense', 'cat_health', '의료·건강', '#EF4444'],
  ['expense', 'cat_leisure', '문화·여가', '#EC4899'],
  ['expense', 'cat_education', '교육', '#8B5CF6'],
  ['expense', 'cat_events', '경조사', '#F59E0B'],
  ['expense', 'cat_expense_etc', '기타', '#6B7280'],
  ['income', 'cat_salary', '급여', '#10B981'],
  ['income', 'cat_allowance', '용돈', '#22C55E'],
  ['income', 'cat_side', '부수입', '#84CC16'],
  ['income', 'cat_interest', '이자·배당', '#0EA5E9'],
  ['income', 'cat_income_etc', '기타', '#6B7280'],
]

export function defaultCategories(now: string): Category[] {
  const order: Record<TxType, number> = { income: 0, expense: 0 }
  return DEFAULTS.map(([type, id, name, color]) => ({
    id,
    type,
    name,
    color,
    order: order[type]++,
    archived: false,
    createdAt: now,
    updatedAt: now,
  }))
}

export function createEmptyData(now = new Date().toISOString()): BudgetBookData {
  return {
    schemaVersion: SCHEMA_VERSION,
    app: APP_ID,
    settings: { currency: 'KRW', weekStartsOn: 0 },
    categories: defaultCategories(now),
    transactions: [],
    budgets: [],
  }
}
