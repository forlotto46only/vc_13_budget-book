import { describe, expect, it } from 'vitest'
import { createEmptyData } from '../storage/defaults'
import type { BudgetBookData } from '../storage/types'
import { validateData } from '../storage/validate'
import {
  addCategory,
  categoriesOfType,
  categoryUsage,
  deleteCategory,
  moveCategory,
  setCategoryArchived,
  updateCategory,
  validateCategoryName,
} from './categories'
import { addTransaction } from './transactions'

const NOW = '2026-12-13T10:00:00.000Z'
const LATER = '2026-12-14T10:00:00.000Z'
const fresh = () => createEmptyData(NOW)
const names = (d: BudgetBookData, type: 'income' | 'expense', all = true) =>
  categoriesOfType(d.categories, type, all).map((c) => c.name)
const withFoodTx = () =>
  addTransaction(fresh(), { type: 'expense', amount: 9000, date: '2026-12-13', categoryId: 'cat_food', memo: '' }, NOW)

/** 바뀐 데이터도 스키마 검증(가져오기 규칙)을 통과해야 한다 */
const expectValid = (d: BudgetBookData) => expect(validateData(JSON.parse(JSON.stringify(d))).ok).toBe(true)

describe('validateCategoryName', () => {
  const cats = fresh().categories
  it('빈 이름, 21자 이상은 거부한다', () => {
    expect(validateCategoryName(cats, 'expense', '   ')).toBe('이름을 입력해 주세요.')
    expect(validateCategoryName(cats, 'expense', 'ㄱ'.repeat(20))).toBeNull()
    expect(validateCategoryName(cats, 'expense', 'ㄱ'.repeat(21))).toMatch('20자 이하')
  })
  it('같은 유형 안에서만 중복을 막고, 앞뒤 공백은 무시한다', () => {
    expect(validateCategoryName(cats, 'expense', ' 식비 ')).toMatch('이미 있어요')
    expect(validateCategoryName(cats, 'income', '식비')).toBeNull()
    expect(validateCategoryName(cats, 'expense', '기타')).toMatch('이미 있어요')
  })
  it('자기 자신의 이름은 중복으로 보지 않는다', () => {
    expect(validateCategoryName(cats, 'expense', '식비', 'cat_food')).toBeNull()
  })
  it('보관함에 같은 이름이 있으면 복원하라고 알려 준다', () => {
    const d = setCategoryArchived(fresh(), 'cat_food', true, NOW)
    expect(validateCategoryName(d.categories, 'expense', '식비')).toMatch('보관함')
  })
})

describe('addCategory', () => {
  it('유형의 맨 끝 순서로 추가하고 이름 앞뒤 공백을 지운다', () => {
    const d = addCategory(fresh(), { type: 'expense', name: ' 반려동물 ', color: '#EC4899' }, NOW, 'cat_pet')
    const pet = d.categories.find((c) => c.id === 'cat_pet')
    expect(pet).toMatchObject({ name: '반려동물', type: 'expense', order: 10, archived: false, createdAt: NOW })
    expect(names(d, 'expense').at(-1)).toBe('반려동물')
    expectValid(d)
  })
  it('중복 이름이나 잘못된 색상은 오류', () => {
    expect(() => addCategory(fresh(), { type: 'expense', name: '교통', color: '#000000' })).toThrow('이미 있어요')
    expect(() => addCategory(fresh(), { type: 'expense', name: '새것', color: 'red' })).toThrow('색상')
  })
  it('원본 데이터는 바꾸지 않는다', () => {
    const d = fresh()
    addCategory(d, { type: 'income', name: '상여금', color: '#10B981' })
    expect(d.categories).toHaveLength(15)
  })
})

describe('updateCategory', () => {
  it('이름과 색상을 바꾸고, 연결된 거래는 그대로 같은 카테고리를 가리킨다', () => {
    const d = updateCategory(withFoodTx(), 'cat_food', { name: '밥값', color: '#EF4444' }, LATER)
    expect(d.categories.find((c) => c.id === 'cat_food')).toMatchObject({
      name: '밥값',
      color: '#EF4444',
      updatedAt: LATER,
    })
    expect(d.transactions[0].categoryId).toBe('cat_food')
    expectValid(d)
  })
  it('다른 카테고리와 같은 이름으로는 바꿀 수 없다', () => {
    expect(() => updateCategory(fresh(), 'cat_food', { name: '교통', color: '#F97316' })).toThrow('이미 있어요')
  })
  it('없는 카테고리는 오류', () => {
    expect(() => updateCategory(fresh(), 'nope', { name: 'x', color: '#F97316' })).toThrow('찾을 수 없습니다')
  })
})

describe('moveCategory', () => {
  it('한 칸씩 위아래로 옮기고 order를 0부터 다시 매긴다', () => {
    let d = moveCategory(fresh(), 'cat_cafe', -1, LATER)
    expect(names(d, 'expense').slice(0, 3)).toEqual(['카페·간식', '식비', '교통'])
    d = moveCategory(d, 'cat_cafe', 1, LATER)
    expect(names(d, 'expense').slice(0, 3)).toEqual(['식비', '카페·간식', '교통'])
    expect(categoriesOfType(d.categories, 'expense').map((c) => c.order)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
    expectValid(d)
  })
  it('맨 위에서 위로, 맨 아래에서 아래로는 그대로', () => {
    const d = fresh()
    expect(moveCategory(d, 'cat_food', -1)).toBe(d)
    expect(moveCategory(d, 'cat_expense_etc', 1)).toBe(d)
  })
  it('다른 유형의 순서는 건드리지 않는다', () => {
    const d = moveCategory(fresh(), 'cat_cafe', -1, LATER)
    expect(names(d, 'income')).toEqual(names(fresh(), 'income'))
  })
})

describe('setCategoryArchived', () => {
  it('보관하면 입력 목록에서 빠지고, 거래는 남는다. 복원하면 돌아온다', () => {
    let d = setCategoryArchived(withFoodTx(), 'cat_food', true, LATER)
    expect(names(d, 'expense', false)).not.toContain('식비')
    expect(d.transactions).toHaveLength(1)
    expectValid(d)
    d = setCategoryArchived(d, 'cat_food', false, LATER)
    expect(names(d, 'expense', false)).toContain('식비')
  })
  it('유형별 마지막 사용 가능 카테고리는 보관할 수 없다', () => {
    let d = fresh()
    for (const id of ['cat_salary', 'cat_allowance', 'cat_side', 'cat_interest']) d = setCategoryArchived(d, id, true)
    expect(() => setCategoryArchived(d, 'cat_income_etc', true)).toThrow('최소 1개')
  })
  it('같은 이름의 새 카테고리가 생겼으면 복원할 수 없다', () => {
    let d = setCategoryArchived(fresh(), 'cat_food', true)
    d = { ...d, categories: d.categories.map((c) => (c.id === 'cat_cafe' ? { ...c, name: '식비' } : c)) }
    expect(() => setCategoryArchived(d, 'cat_food', false)).toThrow('이미 있어요')
  })
})

describe('deleteCategory', () => {
  it('쓰지 않는 카테고리는 지우고 순서를 다시 매긴다', () => {
    const d = deleteCategory(fresh(), 'cat_cafe', LATER)
    expect(d.categories.some((c) => c.id === 'cat_cafe')).toBe(false)
    expect(categoriesOfType(d.categories, 'expense').map((c) => c.order)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8])
    expectValid(d)
  })
  it('거래가 연결된 카테고리는 지우지 않는다(보관 안내)', () => {
    expect(() => deleteCategory(withFoodTx(), 'cat_food')).toThrow('대신 보관')
  })
  it('예산이 연결된 카테고리도 지우지 않는다', () => {
    const d: BudgetBookData = {
      ...fresh(),
      budgets: [{ id: 'bud_1', categoryId: 'cat_cafe', month: null, amount: 50000 }],
    }
    expect(categoryUsage(d, 'cat_cafe')).toEqual({ transactions: 0, budgets: 1 })
    expect(() => deleteCategory(d, 'cat_cafe')).toThrow('대신 보관')
  })
  it('유형별 마지막 사용 가능 카테고리는 지울 수 없지만, 보관된 것은 지울 수 있다', () => {
    let d = fresh()
    for (const id of ['cat_salary', 'cat_allowance', 'cat_side', 'cat_interest']) d = setCategoryArchived(d, id, true)
    expect(() => deleteCategory(d, 'cat_income_etc')).toThrow('최소 1개')
    expect(deleteCategory(d, 'cat_salary').categories.some((c) => c.id === 'cat_salary')).toBe(false)
  })
})
