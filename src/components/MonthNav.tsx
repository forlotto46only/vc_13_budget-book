import { formatMonthLabel, shiftMonth } from '../lib/date'
import Icon from './Icon'

interface Props {
  month: string
  thisMonth: string
  onChange: (month: string) => void
}

/** 이전/다음 달 이동과 '이번 달' 바로가기 */
export default function MonthNav({ month, thisMonth, onChange }: Props) {
  return (
    <nav className="month-nav" aria-label="월 이동">
      <div className="month-pill">
        <button type="button" className="icon-btn" onClick={() => onChange(shiftMonth(month, -1))} aria-label="이전 달">
          <Icon name="left" />
        </button>
        <strong aria-live="polite">{formatMonthLabel(month)}</strong>
        <button type="button" className="icon-btn" onClick={() => onChange(shiftMonth(month, 1))} aria-label="다음 달">
          <Icon name="right" />
        </button>
      </div>
      {month !== thisMonth && (
        <button type="button" className="btn small this-month" onClick={() => onChange(thisMonth)}>
          이번 달
        </button>
      )}
    </nav>
  )
}
