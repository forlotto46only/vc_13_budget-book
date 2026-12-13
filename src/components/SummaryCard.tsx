import { formatMonthLabel } from '../lib/date'
import { formatKRW } from '../lib/money'
import type { MonthSummary } from '../lib/stats'
import Icon from './Icon'

interface Props {
  month: string
  summary: MonthSummary
  /** 지난달 요약. 있으면 지출 증감을 보여 준다. */
  previous?: MonthSummary
  /** hero: 지출을 크게(거래 내역 화면) · tiles: 세 칸 타일(통계 화면) */
  variant?: 'hero' | 'tiles'
}

/** 지난달보다 얼마나 더/덜 썼는지. 비교할 지난달 지출이 없거나 같으면 표시하지 않는다. */
function ExpenseDelta({ summary, previous }: { summary: MonthSummary; previous?: MonthSummary }) {
  if (!previous || previous.expense === 0) return null
  const diff = summary.expense - previous.expense
  if (diff === 0) return null
  return (
    <span className={`delta ${diff > 0 ? 'up' : 'down'}`}>
      <Icon name={diff > 0 ? 'up' : 'down'} />
      지난달보다 <b className="num">{formatKRW(Math.abs(diff))}</b> {diff > 0 ? '더' : '덜'} 썼어요
    </span>
  )
}

/** 해당 월 수입·지출·남은 돈 */
export default function SummaryCard({ month, summary, previous, variant = 'tiles' }: Props) {
  const monthNo = Number(month.slice(5))

  if (variant === 'hero') {
    return (
      <section aria-label={`${formatMonthLabel(month)} 요약`} className="card summary-hero">
        <p className="label">{monthNo}월 지출</p>
        <p className="hero-amount num">{formatKRW(summary.expense)}</p>
        <ExpenseDelta summary={summary} previous={previous} />
        <dl className="hero-mini">
          <div>
            <dt>수입</dt>
            <dd className="num income">{formatKRW(summary.income)}</dd>
          </div>
          <div>
            <dt>남은 돈</dt>
            <dd className="num">{formatKRW(summary.balance)}</dd>
          </div>
          <div>
            <dt>거래</dt>
            <dd className="num">{summary.count}건</dd>
          </div>
        </dl>
      </section>
    )
  }

  return (
    <section aria-label={`${formatMonthLabel(month)} 요약`} className="summary-tiles">
      <dl>
        <div className="card">
          <dt>수입</dt>
          <dd className="num income">{formatKRW(summary.income)}</dd>
        </div>
        <div className="card">
          <dt>지출</dt>
          <dd className="num">{formatKRW(summary.expense)}</dd>
          {previous && previous.expense > 0 && previous.expense !== summary.expense && (
            <dd>
              <ExpenseDelta summary={summary} previous={previous} />
            </dd>
          )}
        </div>
        <div className="card">
          <dt>남은 돈</dt>
          <dd className="num">{formatKRW(summary.balance)}</dd>
        </div>
      </dl>
    </section>
  )
}
