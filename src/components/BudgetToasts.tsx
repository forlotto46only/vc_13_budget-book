import { useEffect } from 'react'
import type { BudgetAlert } from '../lib/budgets'

export const TOAST_MS = 8000

interface Props {
  alerts: BudgetAlert[]
  onDismiss: () => void
}

/** 거래 저장 직후 예산 경고·초과를 알리는 화면 안 알림. 일정 시간 뒤 사라지고, 닫기 버튼으로 바로 닫을 수 있다. */
export default function BudgetToasts({ alerts, onDismiss }: Props) {
  useEffect(() => {
    if (alerts.length === 0) return
    const timer = setTimeout(onDismiss, TOAST_MS)
    return () => clearTimeout(timer)
  }, [alerts, onDismiss])

  if (alerts.length === 0) return null
  return (
    <div className="toast-stack" role="alert" aria-label="예산 알림">
      {alerts.map((a) => (
        <p key={`${a.categoryId}-${a.level}`} className={`toast ${a.level}`}>
          <strong>{a.level === 'over' ? '예산 초과' : '예산 주의'}</strong>
          <span>{a.message}</span>
        </p>
      ))}
      <button type="button" className="btn small toast-close" onClick={onDismiss}>
        닫기
      </button>
    </div>
  )
}
