import { useEffect, useRef, useState } from 'react'
import CategoryManager from './components/CategoryManager'
import TransactionForm from './components/TransactionForm'
import TransactionList from './components/TransactionList'
import { useBudgetBook } from './hooks/useBudgetBook'
import { formatMonthLabel, monthOf, shiftMonth, todayString } from './lib/date'
import { formatKRW, sumAmounts } from './lib/money'
import {
  addTransaction,
  deleteTransaction,
  transactionsInMonth,
  updateTransaction,
  type TransactionInput,
} from './lib/transactions'
import type { Transaction } from './storage/types'

type FormState = { mode: 'new' } | { mode: 'edit'; tx: Transaction } | null
type View = 'transactions' | 'categories'

export default function App() {
  const { data, commit } = useBudgetBook()
  const [thisMonth] = useState(() => monthOf(new Date()))
  const [month, setMonth] = useState(thisMonth)
  const [form, setForm] = useState<FormState>(null)
  const [pendingDelete, setPendingDelete] = useState<Transaction | null>(null)
  const [status, setStatus] = useState('')
  const [view, setView] = useState<View>('transactions')
  const addButton = useRef<HTMLButtonElement>(null)
  const confirmCancel = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (pendingDelete) confirmCancel.current?.focus()
  }, [pendingDelete])

  const monthTx = transactionsInMonth(data.transactions, month)
  const income = sumAmounts(monthTx.filter((t) => t.type === 'income').map((t) => t.amount))
  const expense = sumAmounts(monthTx.filter((t) => t.type === 'expense').map((t) => t.amount))
  const isCurrentMonth = month === thisMonth

  const closeForm = () => {
    setForm(null)
    addButton.current?.focus()
  }

  const handleSubmit = (input: TransactionInput): string | null => {
    const next = form?.mode === 'edit' ? updateTransaction(data, form.tx.id, input) : addTransaction(data, input)
    const error = commit(next)
    if (error) return error
    setStatus(form?.mode === 'edit' ? '거래를 수정했어요.' : '거래를 저장했어요.')
    setMonth(monthOf(input.date))
    closeForm()
    return null
  }

  const confirmDelete = () => {
    if (!pendingDelete) return
    const error = commit(deleteTransaction(data, pendingDelete.id))
    setStatus(error ?? '거래를 삭제했어요.')
    setPendingDelete(null)
    addButton.current?.focus()
  }

  return (
    <main className="app">
      <header className="app-header">
        <h1>가계부</h1>
        {view === 'transactions' && (
          <button
            ref={addButton}
            type="button"
            className="btn primary"
            onClick={() => {
              setPendingDelete(null)
              setForm({ mode: 'new' })
            }}
            disabled={form !== null}
          >
            + 거래 추가
          </button>
        )}
      </header>

      <nav className="view-tabs" aria-label="화면 선택">
        {(
          [
            ['transactions', '거래 내역'],
            ['categories', '카테고리'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={view === value ? 'tab on' : 'tab'}
            aria-current={view === value ? 'page' : undefined}
            onClick={() => {
              setForm(null)
              setPendingDelete(null)
              setView(value)
            }}
          >
            {label}
          </button>
        ))}
      </nav>

      {view === 'categories' ? (
        <CategoryManager data={data} commit={commit} onStatus={setStatus} />
      ) : (
        <>
          <nav className="month-nav" aria-label="월 이동">
            <button
              type="button"
              className="btn"
              onClick={() => setMonth((m) => shiftMonth(m, -1))}
              aria-label="이전 달"
            >
              ‹
            </button>
            <strong aria-live="polite">{formatMonthLabel(month)}</strong>
            <button
              type="button"
              className="btn"
              onClick={() => setMonth((m) => shiftMonth(m, 1))}
              aria-label="다음 달"
            >
              ›
            </button>
            {!isCurrentMonth && (
              <button type="button" className="btn small" onClick={() => setMonth(thisMonth)}>
                이번 달
              </button>
            )}
          </nav>

          <section aria-label={`${formatMonthLabel(month)} 요약`} className="card summary">
            <dl>
              <div>
                <dt>수입</dt>
                <dd className="income">{formatKRW(income)}</dd>
              </div>
              <div>
                <dt>지출</dt>
                <dd className="expense">{formatKRW(expense)}</dd>
              </div>
              <div>
                <dt>잔액</dt>
                <dd>{formatKRW(income - expense)}</dd>
              </div>
            </dl>
          </section>

          {form && (
            <div className="card">
              <TransactionForm
                key={form.mode === 'edit' ? form.tx.id : 'new'}
                categories={data.categories}
                editing={form.mode === 'edit' ? form.tx : undefined}
                defaultDate={isCurrentMonth ? todayString() : `${month}-01`}
                onSubmit={handleSubmit}
                onCancel={closeForm}
              />
            </div>
          )}

          {pendingDelete && (
            <div
              className="card confirm"
              role="alertdialog"
              aria-labelledby="confirm-title"
              aria-describedby="confirm-desc"
            >
              <p id="confirm-title">
                <strong>이 거래를 삭제할까요?</strong>
              </p>
              <p id="confirm-desc">
                {pendingDelete.date} · {formatKRW(pendingDelete.amount)}
                {pendingDelete.memo && ` · ${pendingDelete.memo}`} — 삭제하면 되돌릴 수 없어요.
              </p>
              <div className="form-actions">
                <button ref={confirmCancel} type="button" className="btn" onClick={() => setPendingDelete(null)}>
                  취소
                </button>
                <button type="button" className="btn danger-solid" onClick={confirmDelete}>
                  삭제
                </button>
              </div>
            </div>
          )}

          <section className="card" aria-labelledby="list-title">
            <h2 id="list-title" className="section-title">
              거래 내역 <span className="count">{monthTx.length}건</span>
            </h2>
            <TransactionList
              transactions={monthTx}
              categories={data.categories}
              onEdit={(tx) => {
                setPendingDelete(null)
                setForm({ mode: 'edit', tx })
              }}
              onDelete={(tx) => {
                setForm(null)
                setPendingDelete(tx)
              }}
            />
          </section>
        </>
      )}

      <p className="sr-only" role="status">
        {status}
      </p>
      <p className="note">데이터는 이 브라우저에만 저장됩니다.</p>
    </main>
  )
}
