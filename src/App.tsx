import { useMemo } from 'react'
import { formatKRW, sumAmounts } from './lib/money'
import { loadData } from './storage/storage'

function currentMonth(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

export default function App() {
  const data = useMemo(() => loadData(), [])
  const month = currentMonth()
  const monthTx = data.transactions.filter((t) => t.date.startsWith(month))
  const income = sumAmounts(monthTx.filter((t) => t.type === 'income').map((t) => t.amount))
  const expense = sumAmounts(monthTx.filter((t) => t.type === 'expense').map((t) => t.amount))

  return (
    <main className="app">
      <h1>가계부</h1>
      <section aria-label="이번 달 요약" className="summary">
        <h2>{month.replace('-', '년 ')}월 요약</h2>
        <dl>
          <div><dt>수입</dt><dd className="income">{formatKRW(income)}</dd></div>
          <div><dt>지출</dt><dd className="expense">{formatKRW(expense)}</dd></div>
          <div><dt>잔액</dt><dd>{formatKRW(income - expense)}</dd></div>
        </dl>
      </section>
      <p className="note">기능을 하나씩 만들고 있어요. 데이터는 이 브라우저에만 저장됩니다.</p>
    </main>
  )
}
