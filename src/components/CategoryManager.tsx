import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import {
  CATEGORY_COLORS,
  CATEGORY_NAME_MAX,
  addCategory,
  categoriesOfType,
  categoryUsage,
  deleteCategory,
  moveCategory,
  setCategoryArchived,
  updateCategory,
  validateCategoryName,
} from '../lib/categories'
import type { BudgetBookData, Category, TxType } from '../storage/types'

interface Props {
  data: BudgetBookData
  /** 저장하고, 실패하면 오류 메시지를 돌려준다 */
  commit: (next: BudgetBookData) => string | null
  onStatus: (message: string) => void
}

const TYPE_LABEL: Record<TxType, string> = { expense: '지출', income: '수입' }

function ColorPicker({ value, onChange, label }: { value: string; onChange: (c: string) => void; label: string }) {
  const name = useId()
  return (
    <fieldset className="color-picker">
      <legend>{label}</legend>
      {CATEGORY_COLORS.map((c) => (
        <label key={c} className={value === c ? 'on' : undefined} style={{ background: c }}>
          <input
            type="radio"
            name={name}
            value={c}
            checked={value === c}
            onChange={() => onChange(c)}
            aria-label={`색상 ${c}`}
          />
        </label>
      ))}
    </fieldset>
  )
}

/** 이름·색상 입력 폼(추가와 수정에 같이 쓴다) */
function CategoryFields({
  initialName,
  initialColor,
  submitLabel,
  title,
  validate,
  onSubmit,
  onCancel,
}: {
  initialName: string
  initialColor: string
  submitLabel: string
  title: string
  validate: (name: string) => string | null
  onSubmit: (name: string, color: string) => string | null
  onCancel?: () => void
}) {
  const uid = useId()
  const [name, setName] = useState(initialName)
  const [color, setColor] = useState(initialColor)
  const [error, setError] = useState<string | null>(null)
  const nameRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (onCancel) nameRef.current?.focus()
  }, [onCancel])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const found = validate(name) ?? onSubmit(name, color)
    setError(found)
    if (found) nameRef.current?.focus()
    else if (!onCancel) {
      setName('')
      nameRef.current?.focus()
    }
  }

  return (
    <form className="cat-form" onSubmit={submit} noValidate aria-label={title}>
      <div className="field">
        <label htmlFor={`${uid}-name`}>{onCancel ? '이름' : '새 카테고리 이름'}</label>
        <input
          ref={nameRef}
          id={`${uid}-name`}
          type="text"
          value={name}
          maxLength={CATEGORY_NAME_MAX}
          placeholder="예: 반려동물"
          onChange={(e) => {
            setName(e.target.value)
            setError(null)
          }}
          aria-invalid={!!error || undefined}
          aria-describedby={error ? `${uid}-error` : undefined}
        />
        {error && (
          <p id={`${uid}-error`} className="field-error" role="alert">
            {error}
          </p>
        )}
      </div>
      <ColorPicker value={color} onChange={setColor} label="색상" />
      <div className="form-actions">
        {onCancel && (
          <button type="button" className="btn" onClick={onCancel}>
            취소
          </button>
        )}
        <button type="submit" className="btn primary">
          {submitLabel}
        </button>
      </div>
    </form>
  )
}

export default function CategoryManager({ data, commit, onStatus }: Props) {
  const [type, setType] = useState<TxType>('expense')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Category | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const confirmCancel = useRef<HTMLButtonElement>(null)
  const uid = useId()

  useEffect(() => {
    if (pendingDelete) confirmCancel.current?.focus()
  }, [pendingDelete])

  const all = categoriesOfType(data.categories, type)
  const active = all.filter((c) => !c.archived)
  const archived = all.filter((c) => c.archived)

  /** 순수 함수를 실행하고 저장한다. 규칙 위반이나 저장 실패는 오류로 보여 준다. */
  const run = (make: () => BudgetBookData, message: string): string | null => {
    let next: BudgetBookData
    try {
      next = make()
    } catch (e) {
      const msg = e instanceof Error ? e.message : '처리하지 못했습니다.'
      setActionError(msg)
      return msg
    }
    const error = commit(next)
    setActionError(error)
    if (!error) onStatus(message)
    return error
  }

  const switchType = (t: TxType) => {
    setType(t)
    setEditingId(null)
    setPendingDelete(null)
    setActionError(null)
  }

  const usageOf = (c: Category) => categoryUsage(data, c.id)

  const confirmDelete = () => {
    if (!pendingDelete) return
    const c = pendingDelete
    const u = usageOf(c)
    if (u.transactions > 0 || u.budgets > 0) {
      run(() => setCategoryArchived(data, c.id, true), `'${c.name}' 카테고리를 보관했어요.`)
    } else {
      run(() => deleteCategory(data, c.id), `'${c.name}' 카테고리를 삭제했어요.`)
    }
    setPendingDelete(null)
  }

  const renderRow = (c: Category, index: number, list: Category[]) => {
    const u = usageOf(c)
    if (editingId === c.id) {
      return (
        <li key={c.id} className="cat-row editing">
          <CategoryFields
            title={`'${c.name}' 수정`}
            initialName={c.name}
            initialColor={c.color}
            submitLabel="변경 저장"
            validate={(name) => validateCategoryName(data.categories, c.type, name, c.id)}
            onSubmit={(name, color) => {
              const error = run(() => updateCategory(data, c.id, { name, color }), '카테고리를 변경했어요.')
              if (!error) setEditingId(null)
              return error
            }}
            onCancel={() => setEditingId(null)}
          />
        </li>
      )
    }
    return (
      <li key={c.id} className={c.archived ? 'cat-row archived' : 'cat-row'}>
        <span className="dot" style={{ background: c.color }} aria-hidden="true" />
        <div className="cat-main">
          <span className="cat-name">{c.name}</span>
          <span className="cat-usage">{u.transactions > 0 ? `거래 ${u.transactions}건` : '사용 안 함'}</span>
        </div>
        <div className="cat-actions">
          {!c.archived && (
            <>
              <button
                type="button"
                className="btn small"
                onClick={() => run(() => moveCategory(data, c.id, -1), `'${c.name}'을(를) 위로 옮겼어요.`)}
                disabled={index === 0}
                aria-label={`${c.name} 위로`}
              >
                ↑
              </button>
              <button
                type="button"
                className="btn small"
                onClick={() => run(() => moveCategory(data, c.id, 1), `'${c.name}'을(를) 아래로 옮겼어요.`)}
                disabled={index === list.length - 1}
                aria-label={`${c.name} 아래로`}
              >
                ↓
              </button>
              <button
                type="button"
                className="btn small"
                onClick={() => {
                  setPendingDelete(null)
                  setActionError(null)
                  setEditingId(c.id)
                }}
                aria-label={`${c.name} 수정`}
              >
                수정
              </button>
            </>
          )}
          <button
            type="button"
            className="btn small"
            onClick={() =>
              run(
                () => setCategoryArchived(data, c.id, !c.archived),
                c.archived ? `'${c.name}' 카테고리를 복원했어요.` : `'${c.name}' 카테고리를 보관했어요.`,
              )
            }
            aria-label={`${c.name} ${c.archived ? '복원' : '보관'}`}
          >
            {c.archived ? '복원' : '보관'}
          </button>
          <button
            type="button"
            className="btn small danger"
            onClick={() => {
              setEditingId(null)
              setActionError(null)
              setPendingDelete(c)
            }}
            aria-label={`${c.name} 삭제`}
          >
            삭제
          </button>
        </div>
      </li>
    )
  }

  const pendingUsage = pendingDelete ? usageOf(pendingDelete) : null
  const pendingInUse = !!pendingUsage && (pendingUsage.transactions > 0 || pendingUsage.budgets > 0)

  return (
    <section className="card" aria-labelledby={`${uid}-title`}>
      <h2 id={`${uid}-title`} className="section-title">
        카테고리 관리
      </h2>

      <fieldset className="type-toggle">
        <legend>유형</legend>
        {(['expense', 'income'] as const).map((value) => (
          <label key={value} className={type === value ? `on ${value}` : undefined}>
            <input
              type="radio"
              name={`${uid}-type`}
              value={value}
              checked={type === value}
              onChange={() => switchType(value)}
            />
            {TYPE_LABEL[value]}
          </label>
        ))}
      </fieldset>

      <CategoryFields
        key={type}
        title={`${TYPE_LABEL[type]} 카테고리 추가`}
        initialName=""
        initialColor={CATEGORY_COLORS[all.length % CATEGORY_COLORS.length]}
        submitLabel="추가"
        validate={(name) => validateCategoryName(data.categories, type, name)}
        onSubmit={(name, color) =>
          run(() => addCategory(data, { type, name, color }), `'${name.trim()}' 카테고리를 추가했어요.`)
        }
      />

      {actionError && (
        <p role="alert" className="field-error action-error">
          {actionError}
        </p>
      )}

      {pendingDelete && (
        <div
          className="cat-confirm confirm"
          role="alertdialog"
          aria-labelledby={`${uid}-confirm`}
          aria-describedby={`${uid}-desc`}
        >
          <p id={`${uid}-confirm`}>
            <strong>
              {pendingInUse
                ? `'${pendingDelete.name}'은(는) 삭제할 수 없어요`
                : `'${pendingDelete.name}'을(를) 삭제할까요?`}
            </strong>
          </p>
          <p id={`${uid}-desc`}>
            {pendingInUse
              ? `${pendingUsage!.transactions > 0 ? `거래 ${pendingUsage!.transactions}건` : '예산'}에서 쓰고 있어요. 대신 보관하면 입력 목록에서는 사라지고, 지난 거래에는 그대로 표시돼요.`
              : '아직 쓰지 않은 카테고리예요. 삭제하면 되돌릴 수 없어요.'}
          </p>
          <div className="form-actions">
            <button ref={confirmCancel} type="button" className="btn" onClick={() => setPendingDelete(null)}>
              취소
            </button>
            {pendingInUse ? (
              pendingDelete.archived ? null : (
                <button type="button" className="btn primary" onClick={confirmDelete}>
                  보관하기
                </button>
              )
            ) : (
              <button type="button" className="btn danger-solid" onClick={confirmDelete}>
                삭제
              </button>
            )}
          </div>
        </div>
      )}

      <h3 className="cat-subtitle">
        사용 중 <span className="count">{active.length}개</span>
      </h3>
      <ul className="cat-list" aria-label={`사용 중인 ${TYPE_LABEL[type]} 카테고리`}>
        {active.map((c, i) => renderRow(c, i, active))}
      </ul>

      {archived.length > 0 && (
        <>
          <h3 className="cat-subtitle">
            보관함 <span className="count">{archived.length}개</span>
          </h3>
          <p className="hint">보관한 카테고리는 거래 입력 목록에 나오지 않지만, 지난 거래에는 그대로 표시돼요.</p>
          <ul className="cat-list" aria-label={`보관한 ${TYPE_LABEL[type]} 카테고리`}>
            {archived.map((c, i) => renderRow(c, i, archived))}
          </ul>
        </>
      )}
    </section>
  )
}
