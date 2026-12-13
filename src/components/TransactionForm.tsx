import { useId, useState, type FormEvent } from 'react'
import AmountInput from './AmountInput'
import { todayString } from '../lib/date'
import {
  MEMO_MAX,
  selectableCategories,
  validateTransactionInput,
  type InputErrors,
  type TransactionInput,
} from '../lib/transactions'
import type { Category, Transaction, TxType } from '../storage/types'

interface Props {
  categories: Category[]
  /** 있으면 수정, 없으면 새 거래 */
  editing?: Transaction
  defaultDate?: string
  onSubmit: (input: TransactionInput) => string | null
  onCancel: () => void
}

function initialInput(categories: Category[], editing?: Transaction, defaultDate?: string): TransactionInput {
  if (editing) {
    const { type, amount, date, categoryId, memo } = editing
    return { type, amount, date, categoryId, memo }
  }
  const type: TxType = 'expense'
  return {
    type,
    amount: null,
    date: defaultDate ?? todayString(),
    categoryId: selectableCategories(categories, type)[0]?.id ?? '',
    memo: '',
  }
}

export default function TransactionForm({ categories, editing, defaultDate, onSubmit, onCancel }: Props) {
  const uid = useId()
  const [input, setInput] = useState<TransactionInput>(() => initialInput(categories, editing, defaultDate))
  const [errors, setErrors] = useState<InputErrors>({})
  const [saveError, setSaveError] = useState<string | null>(null)
  const options = selectableCategories(categories, input.type, editing?.categoryId)

  const set = <K extends keyof TransactionInput>(key: K, value: TransactionInput[K]) => {
    setInput((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => ({ ...prev, [key]: undefined }))
  }

  const changeType = (type: TxType) => {
    setInput((prev) => ({
      ...prev,
      type,
      categoryId: selectableCategories(categories, type, editing?.categoryId)[0]?.id ?? '',
    }))
    setErrors((prev) => ({ ...prev, categoryId: undefined }))
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const found = validateTransactionInput(input, categories)
    setErrors(found)
    if (Object.keys(found).length > 0) {
      const firstKey = (['amount', 'date', 'categoryId', 'memo'] as const).find((k) => found[k])
      if (firstKey) document.getElementById(`${uid}-${firstKey}`)?.focus()
      return
    }
    setSaveError(onSubmit(input))
  }

  const errorId = (key: keyof TransactionInput) => (errors[key] ? `${uid}-${key}-error` : undefined)
  const errorText = (key: keyof TransactionInput) =>
    errors[key] ? (
      <p id={`${uid}-${key}-error`} className="field-error">
        {errors[key]}
      </p>
    ) : null

  return (
    <form className="tx-form" onSubmit={submit} noValidate aria-labelledby={`${uid}-title`}>
      <h2 id={`${uid}-title`}>{editing ? '거래 수정' : '거래 추가'}</h2>

      <fieldset className="type-toggle">
        <legend>유형</legend>
        {(
          [
            ['expense', '지출'],
            ['income', '수입'],
          ] as const
        ).map(([value, label]) => (
          <label key={value} className={input.type === value ? `on ${value}` : undefined}>
            <input
              type="radio"
              name={`${uid}-type`}
              value={value}
              checked={input.type === value}
              onChange={() => changeType(value)}
            />
            {label}
          </label>
        ))}
      </fieldset>

      <div className="field">
        <label htmlFor={`${uid}-amount`}>금액</label>
        <AmountInput
          id={`${uid}-amount`}
          value={input.amount}
          onChange={(v) => set('amount', v)}
          invalid={!!errors.amount}
          describedBy={errorId('amount')}
        />
        {errorText('amount')}
      </div>

      <div className="field">
        <label htmlFor={`${uid}-date`}>날짜</label>
        <input
          id={`${uid}-date`}
          type="date"
          value={input.date}
          onChange={(e) => set('date', e.target.value)}
          aria-invalid={!!errors.date || undefined}
          aria-describedby={errorId('date')}
        />
        {errorText('date')}
      </div>

      <div className="field">
        <label htmlFor={`${uid}-categoryId`}>카테고리</label>
        <select
          id={`${uid}-categoryId`}
          value={input.categoryId}
          onChange={(e) => set('categoryId', e.target.value)}
          aria-invalid={!!errors.categoryId || undefined}
          aria-describedby={errorId('categoryId')}
        >
          {options.length === 0 && <option value="">카테고리가 없습니다</option>}
          {options.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
              {c.archived ? ' (보관됨)' : ''}
            </option>
          ))}
        </select>
        {errorText('categoryId')}
      </div>

      <div className="field">
        <label htmlFor={`${uid}-memo`}>
          메모 <span className="optional">(선택)</span>
        </label>
        <input
          id={`${uid}-memo`}
          type="text"
          value={input.memo}
          maxLength={MEMO_MAX}
          placeholder="예: 점심 김치찌개"
          onChange={(e) => set('memo', e.target.value)}
          aria-invalid={!!errors.memo || undefined}
          aria-describedby={errorId('memo')}
        />
        {errorText('memo')}
      </div>

      {saveError && (
        <p role="alert" className="field-error">
          {saveError}
        </p>
      )}

      <div className="form-actions">
        <button type="button" className="btn" onClick={onCancel}>
          취소
        </button>
        <button type="submit" className="btn primary">
          {editing ? '수정 저장' : '저장'}
        </button>
      </div>
    </form>
  )
}
