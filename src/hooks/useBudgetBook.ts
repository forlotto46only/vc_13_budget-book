import { useCallback, useState } from 'react'
import { applyImport, loadData, resetData, saveData } from '../storage/storage'
import type { BudgetBookData } from '../storage/types'

const message = (e: unknown) => (e instanceof Error ? e.message : '저장하지 못했습니다.')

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
      return message(e)
    }
    setData(next)
    return null
  }, [])

  /** 검증을 마친 백업 데이터로 교체(직전 데이터는 자동 백업) */
  const restore = useCallback((next: BudgetBookData): string | null => {
    try {
      applyImport(next)
      setData(loadData())
    } catch (e) {
      return message(e)
    }
    return null
  }, [])

  /** 전체 삭제 후 처음 상태로(직전 데이터는 자동 백업) */
  const reset = useCallback((): string | null => {
    try {
      setData(resetData())
    } catch (e) {
      return message(e)
    }
    return null
  }, [])

  return { data, commit, restore, reset }
}
