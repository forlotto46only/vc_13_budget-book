import { formatDateLabel } from '../lib/date'
import { formatKRW } from '../lib/money'
import { groupByDate } from '../lib/transactions'
import type { Category, Transaction } from '../storage/types'

interface Props {
  transactions: Transaction[]
  categories: Category[]
  onEdit: (tx: Transaction) => void
  onDelete: (tx: Transaction) => void
}

export default function TransactionList({ transactions, categories, onEdit, onDelete }: Props) {
  if (transactions.length === 0) {
    return <p className="empty">이 달에는 기록한 거래가 없어요. ‘거래 추가’ 버튼으로 첫 거래를 기록해 보세요.</p>
  }
  const byId = new Map(categories.map((c) => [c.id, c]))

  return (
    <div className="tx-list">
      {groupByDate(transactions).map(([date, items]) => (
        <section key={date} aria-label={formatDateLabel(date)}>
          <h3>{formatDateLabel(date)}</h3>
          <ul>
            {items.map((t) => {
              const cat = byId.get(t.categoryId)
              const typeLabel = t.type === 'income' ? '수입' : '지출'
              return (
                <li key={t.id}>
                  <span className="dot" style={{ background: cat?.color ?? '#9CA3AF' }} aria-hidden="true" />
                  <div className="tx-main">
                    <span className="tx-cat">{cat?.name ?? '알 수 없음'}</span>
                    {t.memo && <span className="tx-memo">{t.memo}</span>}
                  </div>
                  <span className={`tx-amount ${t.type}`}>
                    <span className="sr-only">{typeLabel} </span>
                    {t.type === 'income' ? '+' : '-'}
                    {formatKRW(t.amount)}
                  </span>
                  <div className="tx-actions">
                    <button
                      type="button"
                      className="btn small"
                      onClick={() => onEdit(t)}
                      aria-label={`${cat?.name ?? ''} ${formatKRW(t.amount)} 수정`}
                    >
                      수정
                    </button>
                    <button
                      type="button"
                      className="btn small danger"
                      onClick={() => onDelete(t)}
                      aria-label={`${cat?.name ?? ''} ${formatKRW(t.amount)} 삭제`}
                    >
                      삭제
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
