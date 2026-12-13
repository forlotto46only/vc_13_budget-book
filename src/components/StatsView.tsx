import { formatMonthLabel, shiftMonth } from '../lib/date'
import { monthSummary, monthlyTrend } from '../lib/stats'
import type { BudgetBookData } from '../storage/types'
import CategoryBreakdown from './CategoryBreakdown'
import SummaryCard from './SummaryCard'
import TrendChart from './TrendChart'

interface Props {
  data: BudgetBookData
  month: string
  onSelectMonth: (month: string) => void
}

export const TREND_MONTHS = 6

/** 통계 화면: 월 요약, 카테고리별 비율, 최근 6개월 추이 */
export default function StatsView({ data, month, onSelectMonth }: Props) {
  const summary = monthSummary(data.transactions, month)
  const trend = monthlyTrend(data.transactions, month, TREND_MONTHS)
  const hasTrend = trend.some((r) => r.income > 0 || r.expense > 0)

  return (
    <>
      <SummaryCard month={month} summary={summary} previous={monthSummary(data.transactions, shiftMonth(month, -1))} />
      <div className="stats-grid">
        {summary.count === 0 && (
          <p className="card empty">
            {formatMonthLabel(month)}에는 기록한 거래가 없어요. ‘거래 내역’ 탭에서 거래를 추가하면 통계가 나타나요.
          </p>
        )}
        {summary.count > 0 && (
          <CategoryBreakdown transactions={data.transactions} categories={data.categories} month={month} />
        )}
        <section className="card" aria-labelledby="trend-title">
          <h2 id="trend-title" className="section-title">
            최근 {TREND_MONTHS}개월 추이
          </h2>
          {hasTrend ? (
            <TrendChart rows={trend} selected={month} onSelect={onSelectMonth} />
          ) : (
            <p className="empty">최근 {TREND_MONTHS}개월 동안 기록한 거래가 없어요.</p>
          )}
        </section>
      </div>
    </>
  )
}
