import { isValidAmount } from '../lib/money'
import { APP_ID, SCHEMA_VERSION, type BudgetBookData } from './types'

export type ValidationResult =
  | { ok: true; data: BudgetBookData }
  | { ok: false; errors: string[] }

type Migration = (data: Record<string, unknown>) => Record<string, unknown>
/** migrations[n]: v n → v n+1. 스키마를 바꿀 때 여기에 추가한다. */
export const migrations: Record<number, Migration> = {}

const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/
const COLOR_RE = /^#[0-9A-Fa-f]{6}$/

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
const isStr = (v: unknown): v is string => typeof v === 'string'
const isType = (v: unknown) => v === 'income' || v === 'expense'

/** 문자열(JSON) 또는 이미 파싱된 값을 검증하고, 필요하면 마이그레이션한다. */
export function validateData(input: unknown): ValidationResult {
  let raw = input
  if (isStr(input)) {
    try {
      raw = JSON.parse(input)
    } catch {
      return { ok: false, errors: ['올바른 JSON 파일이 아닙니다.'] }
    }
  }
  if (!isObj(raw) || raw.app !== APP_ID) {
    return { ok: false, errors: ['가계부 백업 파일이 아닙니다.'] }
  }
  const version = raw.schemaVersion
  if (!Number.isInteger(version) || (version as number) < 1) {
    return { ok: false, errors: ['스키마 버전(schemaVersion)이 올바르지 않습니다.'] }
  }
  if ((version as number) > SCHEMA_VERSION) {
    return {
      ok: false,
      errors: ['더 새로운 버전의 앱에서 만든 파일입니다. 앱을 업데이트해 주세요.'],
    }
  }

  let data: Record<string, unknown> = raw
  for (let v = version as number; v < SCHEMA_VERSION; v++) {
    const migrate = migrations[v]
    if (!migrate) return { ok: false, errors: [`v${v} 데이터를 변환할 수 없습니다.`] }
    data = { ...migrate(data), schemaVersion: v + 1 }
  }

  const errors: string[] = []
  const { categories, transactions, budgets, settings } = data
  if (!isObj(settings)) errors.push('설정(settings) 항목이 없습니다.')
  if (!Array.isArray(categories)) errors.push('카테고리(categories) 목록이 없습니다.')
  if (!Array.isArray(transactions)) errors.push('거래(transactions) 목록이 없습니다.')
  if (!Array.isArray(budgets)) errors.push('예산(budgets) 목록이 없습니다.')
  if (errors.length) return { ok: false, errors }

  const ids = new Set<string>()
  const checkId = (id: unknown, label: string) => {
    if (!isStr(id) || id === '') errors.push(`${label}: ID가 없습니다.`)
    else if (ids.has(id)) errors.push(`${label}: ID가 중복됩니다 (${id}).`)
    else ids.add(id)
  }

  const catTypes = new Map<string, string>()
  const catNames = new Set<string>()
  ;(categories as unknown[]).forEach((c, i) => {
    const label = `카테고리 ${i + 1}번`
    if (!isObj(c)) return errors.push(`${label}: 형식이 올바르지 않습니다.`)
    checkId(c.id, label)
    if (!isType(c.type)) errors.push(`${label}: 유형이 올바르지 않습니다.`)
    const name = isStr(c.name) ? c.name.trim() : ''
    if (name.length < 1 || name.length > 20) errors.push(`${label}: 이름은 1~20자여야 합니다.`)
    else if (catNames.has(`${c.type}:${name}`)) errors.push(`${label}: 이름 '${name}'이(가) 중복됩니다.`)
    catNames.add(`${c.type}:${name}`)
    if (!isStr(c.color) || !COLOR_RE.test(c.color)) errors.push(`${label}: 색상 형식이 올바르지 않습니다.`)
    if (!Number.isInteger(c.order)) errors.push(`${label}: 순서(order)가 올바르지 않습니다.`)
    if (typeof c.archived !== 'boolean') errors.push(`${label}: 보관 여부가 올바르지 않습니다.`)
    if (isStr(c.id)) catTypes.set(c.id, String(c.type))
  })

  ;(transactions as unknown[]).forEach((t, i) => {
    const label = `거래 ${i + 1}번`
    if (!isObj(t)) return errors.push(`${label}: 형식이 올바르지 않습니다.`)
    checkId(t.id, label)
    if (!isType(t.type)) errors.push(`${label}: 유형이 올바르지 않습니다.`)
    if (!isValidAmount(t.amount)) errors.push(`${label}: 금액은 1원 이상의 정수여야 합니다.`)
    if (!isStr(t.date) || !DATE_RE.test(t.date)) errors.push(`${label}: 날짜 형식(YYYY-MM-DD)이 올바르지 않습니다.`)
    if (!isStr(t.memo) || t.memo.length > 200) errors.push(`${label}: 메모는 200자 이하여야 합니다.`)
    const catType = isStr(t.categoryId) ? catTypes.get(t.categoryId) : undefined
    if (!catType) errors.push(`${label}: 존재하지 않는 카테고리입니다.`)
    else if (catType !== t.type) errors.push(`${label}: 거래 유형과 카테고리 유형이 다릅니다.`)
  })

  const budgetKeys = new Set<string>()
  ;(budgets as unknown[]).forEach((b, i) => {
    const label = `예산 ${i + 1}번`
    if (!isObj(b)) return errors.push(`${label}: 형식이 올바르지 않습니다.`)
    checkId(b.id, label)
    if (!isValidAmount(b.amount)) errors.push(`${label}: 금액은 1원 이상의 정수여야 합니다.`)
    if (b.categoryId !== null && catTypes.get(String(b.categoryId)) !== 'expense') {
      errors.push(`${label}: 예산은 지출 카테고리에만 설정할 수 있습니다.`)
    }
    if (b.month !== null && (!isStr(b.month) || !MONTH_RE.test(b.month))) {
      errors.push(`${label}: 월 형식(YYYY-MM)이 올바르지 않습니다.`)
    }
    const key = `${b.categoryId}|${b.month}`
    if (budgetKeys.has(key)) errors.push(`${label}: 같은 카테고리·월의 예산이 이미 있습니다.`)
    budgetKeys.add(key)
  })

  if (errors.length) return { ok: false, errors }
  return { ok: true, data: data as unknown as BudgetBookData }
}
