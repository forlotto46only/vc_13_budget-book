import { formatMonthLabel } from '../lib/date'
import { formatKRW } from '../lib/money'
import type { MonthSummary } from '../lib/stats'

interface Props {
  month: string
  summary: MonthSummary
}

/** 해당 월 수입·지출·잔액 */
export default function SummaryCard({ month, summary }: Props) {
  return (
    <section aria-label={`${formatMonthLabel(month)} 요약`} className="card summary">
      <dl>
        <div>
          <dt>수입</dt>
          <dd className="income">{formatKRW(summary.income)}</dd>
        </div>
        <div>
          <dt>지출</dt>
          <dd className="expense">{formatKRW(summary.expense)}</dd>
        </div>
        <div>
          <dt>잔액</dt>
          <dd>{formatKRW(summary.balance)}</dd>
        </div>
      </dl>
    </section>
  )
}
