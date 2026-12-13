import { useCallback, useEffect, useRef, useState } from 'react'
import BudgetMeter from './components/BudgetMeter'
import BudgetToasts from './components/BudgetToasts'
import BudgetView from './components/BudgetView'
import CategoryManager from './components/CategoryManager'
import DataView from './components/DataView'
import Icon from './components/Icon'
import MonthNav from './components/MonthNav'
import StatsView from './components/StatsView'
import SummaryCard from './components/SummaryCard'
import TransactionForm from './components/TransactionForm'
import TransactionList from './components/TransactionList'
import { useBudgetBook } from './hooks/useBudgetBook'
import { useTheme } from './hooks/useTheme'
import { budgetAlerts, totalBudgetStatus, type BudgetAlert } from './lib/budgets'
import { monthOf, shiftMonth, todayString } from './lib/date'
import { formatKRW } from './lib/money'
import { monthSummary } from './lib/stats'
import {
  addTransaction,
  deleteTransaction,
  transactionsInMonth,
  updateTransaction,
  type TransactionInput,
} from './lib/transactions'
import type { Transaction } from './storage/types'

const THEME_LABEL = { system: '기기 설정', light: '라이트', dark: '다크' } as const
const THEME_ICON = { system: 'monitor', light: 'sun', dark: 'moon' } as const

type FormState = { mode: 'new' } | { mode: 'edit'; tx: Transaction } | null
type View = 'transactions' | 'stats' | 'budgets' | 'categories' | 'data'

export default function App() {
  const { data, commit, restore, reset } = useBudgetBook()
  const theme = useTheme()
  const [thisMonth] = useState(() => monthOf(new Date()))
  const [month, setMonth] = useState(thisMonth)
  const [form, setForm] = useState<FormState>(null)
  const [pendingDelete, setPendingDelete] = useState<Transaction | null>(null)
  const [status, setStatus] = useState('')
  const [view, setView] = useState<View>('transactions')
  const [alerts, setAlerts] = useState<BudgetAlert[]>([])
  const dismissAlerts = useCallback(() => setAlerts([]), [])
  const addButton = useRef<HTMLButtonElement>(null)
  const confirmCancel = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (pendingDelete) confirmCancel.current?.focus()
  }, [pendingDelete])

  const monthTx = transactionsInMonth(data.transactions, month)
  const summary = monthSummary(data.transactions, month)
  const prevSummary = monthSummary(data.transactions, shiftMonth(month, -1))
  const isCurrentMonth = month === thisMonth
  const totalBudget = totalBudgetStatus(data, month)

  const closeForm = () => {
    setForm(null)
    addButton.current?.focus()
  }

  const handleSubmit = (input: TransactionInput): string | null => {
    const next = form?.mode === 'edit' ? updateTransaction(data, form.tx.id, input) : addTransaction(data, input)
    const error = commit(next)
    if (error) return error
    setAlerts(budgetAlerts(data, next, monthOf(input.date)))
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

  const VIEWS = [
    ['transactions', '거래 내역', 'list'],
    ['stats', '통계', 'stats'],
    ['budgets', '예산', 'budget'],
    ['categories', '카테고리', 'tag'],
    ['data', '백업', 'backup'],
  ] as const
  const viewLabel = VIEWS.find(([value]) => value === view)?.[1]
  const hasMonth = view === 'transactions' || view === 'stats' || view === 'budgets'

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <h1 className="logo">
          <span className="logo-mark" aria-hidden="true">
            <Icon name="budget" />
          </span>
          <span className="logo-text">가계부</span>
        </h1>
        <nav className="view-tabs" aria-label="화면 선택">
          {VIEWS.map(([value, label, icon]) => (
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
              <Icon name={icon} />
              <span className="tab-label">{label}</span>
            </button>
          ))}
        </nav>
        <p className="side-note">데이터는 이 브라우저에만 저장돼요. ‘백업’에서 파일로 보관해 두세요.</p>
      </aside>

      <main className="main">
        <header className="topbar">
          <h2 className="page-title">{viewLabel}</h2>
          {hasMonth && <MonthNav month={month} thisMonth={thisMonth} onChange={setMonth} />}
          <button
            type="button"
            className="btn theme-btn"
            onClick={theme.cycle}
            aria-label={`화면 테마: ${THEME_LABEL[theme.pref]}. 누르면 ${THEME_LABEL[theme.next]}(으)로 바꿔요`}
            title={`누르면 ${THEME_LABEL[theme.next]}`}
          >
            <Icon name={THEME_ICON[theme.pref]} />
            <span className="theme-label">{THEME_LABEL[theme.pref]}</span>
          </button>
          {view === 'transactions' && (
            <button
              ref={addButton}
              type="button"
              className="btn primary add-btn"
              onClick={() => {
                setPendingDelete(null)
                setForm({ mode: 'new' })
              }}
              disabled={form !== null}
            >
              <Icon name="plus" className="icon fab-icon" />
              <span className="add-label">+ 거래 추가</span>
            </button>
          )}
        </header>

        {view === 'budgets' && (
          <>
            <BudgetView key={month} data={data} month={month} commit={commit} onStatus={setStatus} />
          </>
        )}

        {view === 'categories' && <CategoryManager data={data} commit={commit} onStatus={setStatus} />}

        {view === 'data' && <DataView data={data} restore={restore} reset={reset} onStatus={setStatus} />}

        {view === 'stats' && <StatsView data={data} month={month} onSelectMonth={setMonth} />}

        {view === 'transactions' && (
          <>
            <div className="overview">
              <SummaryCard month={month} summary={summary} previous={prevSummary} variant="hero" />

              {totalBudget && (
                <section className="card budget-card" aria-label="이번 달 예산 사용률">
                  <div className="section-head">
                    <h2 className="section-title">월 예산</h2>
                    <button type="button" className="btn small" onClick={() => setView('budgets')}>
                      예산 보기
                    </button>
                  </div>
                  <BudgetMeter status={totalBudget} showName={false} />
                </section>
              )}
            </div>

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

        <BudgetToasts alerts={alerts} onDismiss={dismissAlerts} />

        <p className="sr-only" role="status">
          {status}
        </p>
        <p className="note mobile-only">데이터는 이 브라우저에만 저장돼요.</p>
      </main>
    </div>
  )
}
