import { useCallback, useState } from 'react'
import { loadData, saveData } from '../storage/storage'
import type { BudgetBookData } from '../storage/types'

/**
 * 가계부 데이터 상태. 바꿀 때마다 저장소 모듈로 즉시 저장한다.
 * 저장에 실패하면 화면 상태도 바꾸지 않고 오류 메시지를 돌려준다.
 */
export function useBudgetBook() {
  const [data, setData] = useState<BudgetBookData>(() => loadData())

  const commit = useCallback((next: BudgetBookData): string | null => {
    try {
      saveData(next)
    } catch (e) {
      return e instanceof Error ? e.message : '저장하지 못했습니다.'
    }
    setData(next)
    return null
  }, [])

  return { data, commit }
}
