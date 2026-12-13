import { describe, expect, it } from 'vitest'
import sample from '../../samples/sample-2026.json'
import { defaultCategories } from './defaults'
import { DATA_KEY, importJSON, loadData } from './storage'
import { validateData } from './validate'

// samples/sample-2026.json: scripts/generate-sample-2026.mjs로 만든 2026년 가상 데이터
describe('2026년 가상 샘플 데이터', () => {
  it('복원 검증을 통과한다', () => {
    const result = validateData(JSON.stringify(sample))
    if (!result.ok) throw new Error(result.errors.slice(0, 5).join('\n'))
    expect(result.ok).toBe(true)
  })

  it('2026년 1~12월 각 달에 지출이 정확히 100건씩 있다', () => {
    const counts: Record<string, number> = {}
    for (const t of sample.transactions) {
      if (t.type === 'expense') counts[t.date.slice(0, 7)] = (counts[t.date.slice(0, 7)] ?? 0) + 1
    }
    expect(Object.keys(counts)).toHaveLength(12)
    for (let m = 1; m <= 12; m++) {
      expect(counts[`2026-${String(m).padStart(2, '0')}`]).toBe(100)
    }
  })

  it('매달 모든 지출 기본 카테고리가 쓰인다', () => {
    const expenseCats = defaultCategories('').filter((c) => c.type === 'expense').map((c) => c.id)
    for (let m = 1; m <= 12; m++) {
      const ym = `2026-${String(m).padStart(2, '0')}`
      const used = new Set(
        sample.transactions.filter((t) => t.type === 'expense' && t.date.startsWith(ym)).map((t) => t.categoryId),
      )
      expect([...used].sort()).toEqual([...expenseCats].sort())
    }
  })

  it('카테고리는 앱 기본 카테고리와 같다', () => {
    const strip = (c: { id: string; type: string; name: string; color: string; order: number }) =>
      [c.id, c.type, c.name, c.color, c.order]
    expect(sample.categories.map(strip)).toEqual(defaultCategories('').map(strip))
  })

  it('금액은 모두 원 단위 양의 정수다', () => {
    for (const t of sample.transactions) {
      expect(Number.isInteger(t.amount) && t.amount > 0).toBe(true)
    }
  })

  it('수입과 예산이 함께 들어 있다', () => {
    expect(sample.transactions.some((t) => t.type === 'income')).toBe(true)
    expect(sample.budgets.length).toBeGreaterThan(0)
  })

  it('백업 탭 복원(importJSON)으로 저장소에 들어간다', () => {
    localStorage.removeItem(DATA_KEY)
    const result = importJSON(JSON.stringify(sample))
    expect(result.ok).toBe(true)
    expect(loadData().transactions).toHaveLength(sample.transactions.length)
  })
})
