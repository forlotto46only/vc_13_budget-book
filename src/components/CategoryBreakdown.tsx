import { useState } from 'react'
import { formatKRW } from '../lib/money'
import { categoryBreakdown, formatRatio } from '../lib/stats'
import type { Category, Transaction, TxType } from '../storage/types'

interface Props {
  transactions: Transaction[]
  categories: Category[]
  month: string
}

const LABEL: Record<TxType, string> = { expense: '지출', income: '수입' }

/** 카테고리별 합계와 비율(가로 막대). 막대 길이는 해당 유형 월 합계 대비 비율. */
export default function CategoryBreakdown({ transactions, categories, month }: Props) {
  const [type, setType] = useState<TxType>('expense')
  const rows = categoryBreakdown(transactions, categories, month, type)
  const total = rows.reduce((s, r) => s + r.amount, 0)

  return (
    <section className="card" aria-labelledby="breakdown-title">
      <div className="section-head">
        <h2 id="breakdown-title" className="section-title">
          카테고리별 {LABEL[type]}
        </h2>
        <div className="segmented" role="group" aria-label="유형 선택">
          {(['expense', 'income'] as const).map((t) => (
            <button
              key={t}
              type="button"
              className={type === t ? 'on' : ''}
              aria-pressed={type === t}
              onClick={() => setType(t)}
            >
              {LABEL[t]}
            </button>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="empty">이 달에는 {LABEL[type]} 기록이 없어요.</p>
      ) : (
        <>
          <p className="hint">
            합계 <strong className="num">{formatKRW(total)}</strong> · {rows.length}개 카테고리
          </p>
          <ul className="share-list">
            {rows.map((r) => (
              <li key={r.categoryId}>
                <div className="share-head">
                  <span className="dot" style={{ background: r.color }} aria-hidden="true" />
                  <span className="share-name">
                    {r.name}
                    {r.archived && <span className="tag">보관됨</span>}
                    <span className="share-count">{r.count}건</span>
                  </span>
                  <span className="share-amount num">{formatKRW(r.amount)}</span>
                  <span className="share-ratio num">{formatRatio(r.ratio)}</span>
                </div>
                <div className="share-track" aria-hidden="true">
                  <div
                    className="share-fill"
                    style={{ width: `${Math.max(r.ratio * 100, 0.5)}%`, background: r.color }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
