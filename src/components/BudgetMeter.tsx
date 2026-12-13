import type { BudgetStatus } from '../lib/budgets'
import { formatKRW } from '../lib/money'

const LEVEL_LABEL = { ok: '', warning: '주의', over: '초과' } as const

interface Props {
  status: BudgetStatus
  /** 막대 위에 이름을 보여 줄지 */
  showName?: boolean
}

/** 예산 사용률 막대. 색과 함께 '주의/초과' 글자로도 상태를 알려 준다. */
export default function BudgetMeter({ status: s, showName = true }: Props) {
  const label = s.categoryId === null ? '월 전체 예산' : `${s.name} 예산`
  return (
    <div className={`budget-meter ${s.level}`}>
      <div className="budget-head">
        {showName && (
          <span className="budget-name">
            {s.categoryId !== null && <span className="dot" style={{ background: s.color }} aria-hidden="true" />}
            {s.name}
            {s.archived && <span className="tag">보관됨</span>}
          </span>
        )}
        <span className="budget-amounts num">
          {formatKRW(s.spent)} <span className="of">/ {formatKRW(s.amount)}</span>
        </span>
      </div>
      <div
        className="budget-track"
        role="progressbar"
        aria-label={`${label} 사용률`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(s.percent, 100)}
        aria-valuetext={`${s.percent}%${LEVEL_LABEL[s.level] ? `, ${LEVEL_LABEL[s.level]}` : ''}`}
      >
        <div className="budget-fill" style={{ width: `${Math.min(s.percent, 100)}%` }} />
      </div>
      <p className="budget-foot">
        {LEVEL_LABEL[s.level] && <strong className="budget-badge">{LEVEL_LABEL[s.level]}</strong>}
        <span className="num">{s.percent}% 사용</span>
        <span className="num">
          {s.remaining >= 0 ? `남은 예산 ${formatKRW(s.remaining)}` : `${formatKRW(-s.remaining)} 초과`}
        </span>
        <span className="budget-scope">{s.scope === 'month' ? '이 달만 적용' : '매달 기본 예산'}</span>
      </p>
    </div>
  )
}
