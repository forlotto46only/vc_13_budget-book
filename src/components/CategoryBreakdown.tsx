import { useState } from 'react'
import { formatKRW } from '../lib/money'
import { categoryBreakdown, formatRatio, type CategoryShare } from '../lib/stats'
import type { Category, Transaction, TxType } from '../storage/types'

interface Props {
  transactions: Transaction[]
  categories: Category[]
  month: string
}

const LABEL: Record<TxType, string> = { expense: '지출', income: '수입' }
const DONUT_MAX = 6

/** 비율 도넛. 6개를 넘으면 상위 5개 + '그 외'로 묶는다(옆 목록에는 전부 나온다). */
function Donut({ rows }: { rows: CategoryShare[] }) {
  const size = 168
  const stroke = 22
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const shown: Array<Pick<CategoryShare, 'categoryId' | 'color' | 'ratio'>> =
    rows.length > DONUT_MAX
      ? [
          ...rows.slice(0, DONUT_MAX - 1),
          {
            categoryId: '__rest',
            color: 'var(--donut-rest)',
            ratio: rows.slice(DONUT_MAX - 1).reduce((s, x) => s + x.ratio, 0),
          },
        ]
      : rows
  // 각 조각이 시작하는 위치(앞 조각 길이의 누적)
  const starts = shown.map((_, i) => shown.slice(0, i).reduce((sum, x) => sum + x.ratio * c, 0))
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={stroke} />
      {shown.map((x, i) => {
        const len = x.ratio * c
        const gap = shown.length > 1 ? Math.min(2, len / 2) : 0
        return (
          <circle
            key={x.categoryId}
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={x.color}
            strokeWidth={stroke}
            strokeDasharray={`${Math.max(len - gap, 0)} ${c}`}
            strokeDashoffset={-starts[i]}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        )
      })}
    </svg>
  )
}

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
          <div className="breakdown-body">
            <div className="donut">
              <Donut rows={rows} />
              <p className="donut-center">
                <span>{LABEL[type]} 합계</span>
                <strong className="num">{formatKRW(total)}</strong>
              </p>
            </div>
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
          </div>
        </>
      )}
    </section>
  )
}
