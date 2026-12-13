import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import {
  categoryBudgetStatuses,
  removeBudget,
  setBudget,
  totalBudgetStatus,
  validateBudgetAmount,
  type BudgetScope,
  type BudgetStatus,
} from '../lib/budgets'
import { formatMonthLabel } from '../lib/date'
import { formatKRW } from '../lib/money'
import type { BudgetBookData } from '../storage/types'
import AmountInput from './AmountInput'
import BudgetMeter from './BudgetMeter'

interface Props {
  data: BudgetBookData
  month: string
  commit: (next: BudgetBookData) => string | null
  onStatus: (message: string) => void
}

interface Target {
  categoryId: string | null
  name: string
}

/** 예산 금액과 적용 범위(매달/이 달만) 입력 폼 */
function BudgetForm({
  title,
  month,
  initialAmount,
  initialScope,
  onSubmit,
  onCancel,
}: {
  title: string
  month: string
  initialAmount: number | null
  initialScope: BudgetScope
  onSubmit: (amount: number, scope: BudgetScope) => string | null
  onCancel: () => void
}) {
  const uid = useId()
  const [amount, setAmount] = useState(initialAmount)
  const [scope, setScope] = useState<BudgetScope>(initialScope)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    document.getElementById(`${uid}-amount`)?.focus()
  }, [uid])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const found = validateBudgetAmount(amount) ?? onSubmit(amount as number, scope)
    setError(found)
    if (found) document.getElementById(`${uid}-amount`)?.focus()
  }

  return (
    <form className="budget-form" onSubmit={submit} noValidate aria-label={title}>
      <div className="field">
        <label htmlFor={`${uid}-amount`}>예산 금액</label>
        <AmountInput
          id={`${uid}-amount`}
          value={amount}
          onChange={(v) => {
            setAmount(v)
            setError(null)
          }}
          invalid={!!error}
          describedBy={error ? `${uid}-error` : undefined}
        />
        {error && (
          <p id={`${uid}-error`} className="field-error" role="alert">
            {error}
          </p>
        )}
      </div>
      <fieldset className="type-toggle scope-toggle">
        <legend>적용 기간</legend>
        {(
          [
            ['default', '매달 (기본 예산)'],
            ['month', `${formatMonthLabel(month)}만`],
          ] as const
        ).map(([value, label]) => (
          <label key={value} className={scope === value ? 'on' : undefined}>
            <input
              type="radio"
              name={`${uid}-scope`}
              value={value}
              checked={scope === value}
              onChange={() => setScope(value)}
            />
            {label}
          </label>
        ))}
      </fieldset>
      <div className="form-actions">
        <button type="button" className="btn" onClick={onCancel}>
          취소
        </button>
        <button type="submit" className="btn primary">
          예산 저장
        </button>
      </div>
    </form>
  )
}

/** 예산 화면: 월 전체 예산과 지출 카테고리별 예산을 설정하고 사용률을 본다. 달을 바꾸면 key로 새로 그린다. */
export default function BudgetView({ data, month, commit, onStatus }: Props) {
  const [editing, setEditing] = useState<string | null | undefined>(undefined)
  const [actionError, setActionError] = useState<string | null>(null)
  const returnFocus = useRef<string | null>(null)

  useEffect(() => {
    if (editing === undefined && returnFocus.current) {
      document.getElementById(returnFocus.current)?.focus()
      returnFocus.current = null
    }
  }, [editing])

  const total = totalBudgetStatus(data, month)
  const statuses = new Map(categoryBudgetStatuses(data, month).map((s) => [s.categoryId, s]))
  const categories = data.categories
    .filter((c) => c.type === 'expense' && (!c.archived || statuses.has(c.id)))
    .sort((a, b) => Number(a.archived) - Number(b.archived) || a.order - b.order)

  const editButtonId = (categoryId: string | null) => `budget-edit-${categoryId ?? 'total'}`
  const baseBudget = (categoryId: string | null) =>
    data.budgets.find((b) => b.categoryId === categoryId && b.month === null)

  const run = (make: () => BudgetBookData, message: string): string | null => {
    let next: BudgetBookData
    try {
      next = make()
    } catch (e) {
      return e instanceof Error ? e.message : '처리하지 못했습니다.'
    }
    const error = commit(next)
    setActionError(error)
    if (!error) onStatus(message)
    return error
  }

  const close = (categoryId: string | null) => {
    returnFocus.current = editButtonId(categoryId)
    setEditing(undefined)
  }

  const remove = (t: Target, status: BudgetStatus) => {
    const monthKey = status.scope === 'month' ? month : null
    const fallback = status.scope === 'month' ? baseBudget(t.categoryId) : undefined
    const message = fallback
      ? `${formatMonthLabel(month)} '${t.name}' 예산을 지웠어요. 기본 예산 ${formatKRW(fallback.amount)}이 적용돼요.`
      : `'${t.name}' 예산을 지웠어요.`
    run(() => removeBudget(data, t.categoryId, monthKey), message)
  }

  const renderItem = (t: Target, status: BudgetStatus | undefined, archived = false) => {
    if (editing === t.categoryId) {
      return (
        <BudgetForm
          title={`${t.name} 예산 설정`}
          month={month}
          initialAmount={status?.amount ?? null}
          initialScope={status?.scope ?? 'default'}
          onCancel={() => close(t.categoryId)}
          onSubmit={(amount, scope) => {
            const error = run(
              () => setBudget(data, { categoryId: t.categoryId, month: scope === 'month' ? month : null, amount }),
              scope === 'month'
                ? `${formatMonthLabel(month)} '${t.name}' 예산을 ${formatKRW(amount)}으로 정했어요.`
                : `'${t.name}' 기본 예산을 ${formatKRW(amount)}으로 정했어요.`,
            )
            if (!error) close(t.categoryId)
            return error
          }}
        />
      )
    }
    const base = status?.scope === 'month' ? baseBudget(t.categoryId) : undefined
    return (
      <div className={status ? 'budget-item' : 'budget-item empty'}>
        {status ? (
          <BudgetMeter status={status} showName={t.categoryId !== null} />
        ) : (
          <div className="budget-head">
            {t.categoryId !== null && (
              <span className="budget-name">
                <span className="dot" style={{ background: data.categories.find((c) => c.id === t.categoryId)?.color }} aria-hidden="true" />
                {t.name}
              </span>
            )}
            <span className="budget-none">예산 없음</span>
          </div>
        )}
        {base && <p className="hint">기본 예산 {formatKRW(base.amount)} 대신 이 달 예산을 적용하고 있어요.</p>}
        <div className="budget-actions">
          {!archived && (
            <button
              id={editButtonId(t.categoryId)}
              type="button"
              className="btn small"
              onClick={() => {
                setActionError(null)
                setEditing(t.categoryId)
              }}
              aria-label={`${t.name} 예산 ${status ? '수정' : '설정'}`}
            >
              {status ? '수정' : '설정'}
            </button>
          )}
          {status && (
            <button
              type="button"
              className="btn small danger"
              onClick={() => remove(t, status)}
              aria-label={`${t.name} ${status.scope === 'month' ? '이 달 ' : ''}예산 지우기`}
            >
              {status.scope === 'month' ? '이 달 예산 지우기' : '지우기'}
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <>
      {actionError && (
        <p className="field-error action-error" role="alert">
          {actionError}
        </p>
      )}
      <section className="card" aria-labelledby="budget-total-title">
        <h2 id="budget-total-title" className="section-title">
          {formatMonthLabel(month)} 전체 예산
        </h2>
        {renderItem({ categoryId: null, name: '월 전체' }, total ?? undefined)}
      </section>

      <section className="card" aria-labelledby="budget-cat-title">
        <h2 id="budget-cat-title" className="section-title">
          카테고리별 예산
        </h2>
        <p className="hint">지출 카테고리마다 예산을 정할 수 있어요. 80% 이상 쓰면 주의, 넘으면 초과로 알려 드려요.</p>
        <ul className="budget-list" aria-label="카테고리별 예산 목록">
          {categories.map((c) => (
            <li key={c.id}>{renderItem({ categoryId: c.id, name: c.name }, statuses.get(c.id), c.archived)}</li>
          ))}
        </ul>
      </section>
    </>
  )
}
