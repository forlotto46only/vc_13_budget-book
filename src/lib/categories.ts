/**
 * 카테고리 추가·변경·순서 변경·보관·삭제 순수 함수.
 * 저장은 하지 않고 새 데이터를 돌려준다. 규칙은 docs/mvp-spec.md F2, docs/data-schema.md §3 참고.
 */
import type { BudgetBookData, Category, TxType } from '../storage/types'

export const CATEGORY_NAME_MAX = 20

/** 새 카테고리에 고를 수 있는 색상(흰 배경에서 구분되는 색) */
export const CATEGORY_COLORS = [
  '#EF4444',
  '#F97316',
  '#F59E0B',
  '#A16207',
  '#84CC16',
  '#10B981',
  '#14B8A6',
  '#0EA5E9',
  '#3B82F6',
  '#6366F1',
  '#8B5CF6',
  '#EC4899',
  '#6B7280',
] as const

const COLOR_RE = /^#[0-9A-Fa-f]{6}$/

export function newCategoryId(): string {
  return `cat_${crypto.randomUUID()}`
}

/** 해당 유형의 카테고리를 표시 순서대로. includeArchived가 false면 보관한 것은 뺀다. */
export function categoriesOfType(categories: Category[], type: TxType, includeArchived = true): Category[] {
  return categories.filter((c) => c.type === type && (includeArchived || !c.archived)).sort((a, b) => a.order - b.order)
}

/** 이 카테고리를 쓰는 거래 수와 예산 수 */
export function categoryUsage(data: BudgetBookData, id: string): { transactions: number; budgets: number } {
  return {
    transactions: data.transactions.filter((t) => t.categoryId === id).length,
    budgets: data.budgets.filter((b) => b.categoryId === id).length,
  }
}

export function isCategoryInUse(data: BudgetBookData, id: string): boolean {
  const u = categoryUsage(data, id)
  return u.transactions > 0 || u.budgets > 0
}

/** 이름 검사. 문제가 없으면 null. exceptId는 이름을 바꾸는 카테고리 자신(중복 검사에서 제외). */
export function validateCategoryName(
  categories: Category[],
  type: TxType,
  name: string,
  exceptId?: string,
): string | null {
  const trimmed = name.trim()
  if (trimmed.length === 0) return '이름을 입력해 주세요.'
  if (trimmed.length > CATEGORY_NAME_MAX) return `이름은 ${CATEGORY_NAME_MAX}자 이하로 입력해 주세요.`
  const dup = categories.find((c) => c.type === type && c.id !== exceptId && c.name.trim() === trimmed)
  if (dup) {
    return dup.archived
      ? `'${trimmed}' 카테고리가 보관함에 있어요. 보관함에서 복원해 주세요.`
      : `'${trimmed}' 카테고리가 이미 있어요.`
  }
  return null
}

function assertColor(color: string) {
  if (!COLOR_RE.test(color)) throw new Error('색상 형식이 올바르지 않습니다.')
}

function find(data: BudgetBookData, id: string): Category {
  const c = data.categories.find((x) => x.id === id)
  if (!c) throw new Error('카테고리를 찾을 수 없습니다.')
  return c
}

/** 같은 유형 카테고리의 order를 주어진 순서대로 0부터 다시 매긴다. */
function reorder(categories: Category[], type: TxType, ordered: Category[], now: string): Category[] {
  const pos = new Map(ordered.map((c, i) => [c.id, i]))
  return categories.map((c) => {
    if (c.type !== type) return c
    const order = pos.get(c.id) ?? c.order
    return order === c.order ? c : { ...c, order, updatedAt: now }
  })
}

export interface CategoryInput {
  type: TxType
  name: string
  color: string
}

export function addCategory(
  data: BudgetBookData,
  input: CategoryInput,
  now = new Date().toISOString(),
  id = newCategoryId(),
): BudgetBookData {
  const error = validateCategoryName(data.categories, input.type, input.name)
  if (error) throw new Error(error)
  assertColor(input.color)
  const sameType = data.categories.filter((c) => c.type === input.type)
  const category: Category = {
    id,
    type: input.type,
    name: input.name.trim(),
    color: input.color,
    order: sameType.length === 0 ? 0 : Math.max(...sameType.map((c) => c.order)) + 1,
    archived: false,
    createdAt: now,
    updatedAt: now,
  }
  return { ...data, categories: [...data.categories, category] }
}

/** 이름·색상 변경. 유형은 바꿀 수 없다(연결된 거래와 유형이 어긋나므로). */
export function updateCategory(
  data: BudgetBookData,
  id: string,
  changes: { name: string; color: string },
  now = new Date().toISOString(),
): BudgetBookData {
  const target = find(data, id)
  const error = validateCategoryName(data.categories, target.type, changes.name, id)
  if (error) throw new Error(error)
  assertColor(changes.color)
  return {
    ...data,
    categories: data.categories.map((c) =>
      c.id === id ? { ...c, name: changes.name.trim(), color: changes.color, updatedAt: now } : c,
    ),
  }
}

/** 같은 유형 안에서 한 칸 위(-1) 또는 아래(+1)로 옮긴다. 끝에서는 그대로. */
export function moveCategory(
  data: BudgetBookData,
  id: string,
  direction: -1 | 1,
  now = new Date().toISOString(),
): BudgetBookData {
  const target = find(data, id)
  const list = categoriesOfType(data.categories, target.type)
  const from = list.findIndex((c) => c.id === id)
  const to = from + direction
  if (to < 0 || to >= list.length) return data
  const ordered = [...list]
  ;[ordered[from], ordered[to]] = [ordered[to], ordered[from]]
  return { ...data, categories: reorder(data.categories, target.type, ordered, now) }
}

/**
 * 보관(숨김) 또는 복원. 보관하면 입력 목록에서 빠지지만 과거 거래에는 그대로 표시된다.
 * 입력할 카테고리가 하나도 없어지지 않도록, 유형별 마지막 사용 가능 카테고리는 보관할 수 없다.
 */
export function setCategoryArchived(
  data: BudgetBookData,
  id: string,
  archived: boolean,
  now = new Date().toISOString(),
): BudgetBookData {
  const target = find(data, id)
  if (target.archived === archived) return data
  if (archived && categoriesOfType(data.categories, target.type, false).length <= 1) {
    throw new Error('입력할 수 있는 카테고리가 최소 1개는 있어야 해요.')
  }
  if (!archived) {
    const error = validateCategoryName(data.categories, target.type, target.name, id)
    if (error) throw new Error(error)
  }
  return {
    ...data,
    categories: data.categories.map((c) => (c.id === id ? { ...c, archived, updatedAt: now } : c)),
  }
}

/**
 * 삭제. 거래나 예산이 연결된 카테고리는 지우지 않는다(과거 기록이 깨지므로) — 대신 보관해야 한다.
 * 유형별 마지막 사용 가능 카테고리도 지울 수 없다.
 */
export function deleteCategory(data: BudgetBookData, id: string, now = new Date().toISOString()): BudgetBookData {
  const target = find(data, id)
  if (isCategoryInUse(data, id)) {
    throw new Error('거래나 예산에서 쓰고 있는 카테고리는 삭제할 수 없어요. 대신 보관해 주세요.')
  }
  if (!target.archived && categoriesOfType(data.categories, target.type, false).length <= 1) {
    throw new Error('입력할 수 있는 카테고리가 최소 1개는 있어야 해요.')
  }
  const rest = data.categories.filter((c) => c.id !== id)
  return { ...data, categories: reorder(rest, target.type, categoriesOfType(rest, target.type), now) }
}
