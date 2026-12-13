import { formatDateLabel } from '../lib/date'
import { formatKRW } from '../lib/money'
import { groupByDate } from '../lib/transactions'
import type { Category, Transaction } from '../storage/types'
import { CategoryBadge } from './Icon'

interface Props {
  transactions: Transaction[]
  categories: Category[]
  onEdit: (tx: Transaction) => void
  onDelete: (tx: Transaction) => void
}

/** 날짜별 합계. 항목 금액과 같은 글자가 되지 않도록 '합계'를 붙인다. */
function dayTotalLabel(items: Transaction[]): string {
  const net = items.reduce((sum, t) => sum + (t.type === 'income' ? t.amount : -t.amount), 0)
  return `합계 ${net > 0 ? '+' : ''}${formatKRW(net)}`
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
          <h3>
            <span>{formatDateLabel(date)}</span>
            <span className="day-total num">{dayTotalLabel(items)}</span>
          </h3>
          <ul>
            {items.map((t) => {
              const cat = byId.get(t.categoryId)
              const typeLabel = t.type === 'income' ? '수입' : '지출'
              return (
                <li key={t.id}>
                  <CategoryBadge id={cat?.id} name={cat?.name ?? '?'} color={cat?.color ?? '#9CA3AF'} />
                  <div className="tx-main">
                    {t.memo && <span className="tx-memo">{t.memo}</span>}
                    <span className="tx-cat">{cat?.name ?? '알 수 없음'}</span>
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
