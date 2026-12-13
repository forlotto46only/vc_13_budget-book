import { useLayoutEffect, useRef, useState } from 'react'
import { formatMonthLabel } from '../lib/date'
import { formatKRW } from '../lib/money'
import { formatCompactKRW, niceTicks, type MonthTotals } from '../lib/stats'

interface Props {
  rows: MonthTotals[]
  selected: string
  onSelect: (month: string) => void
}

const COLORS = { income: 'var(--chart-income)', expense: 'var(--chart-expense)' } as const
const HEIGHT = 220
const M = { top: 12, right: 8, bottom: 28, left: 44 }

/** 위쪽 모서리만 둥근 막대(바닥에 붙음) */
function barPath(x: number, y: number, w: number, h: number): string {
  const r = Math.min(4, w / 2, h)
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`
}

const shortMonth = (month: string) => `${Number(month.slice(5))}월`

/** 최근 몇 개월 수입·지출 묶음 막대 차트. 막대 묶음을 누르면 그 달로 이동한다. */
export default function TrendChart({ rows, selected, onSelect }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(640)
  const [active, setActive] = useState<number | null>(null)

  useLayoutEffect(() => {
    const el = box.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.round(entry.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const max = Math.max(0, ...rows.flatMap((r) => [r.income, r.expense]))
  const ticks = niceTicks(max)
  const top = ticks[ticks.length - 1]
  const plotW = width - M.left - M.right
  const plotH = HEIGHT - M.top - M.bottom
  const groupW = plotW / rows.length
  const barW = Math.min(28, (groupW * 0.62 - 2) / 2)
  const y = (v: number) => M.top + plotH - (v / top) * plotH
  const activeRow = active === null ? null : rows[active]

  return (
    <div className="trend" ref={box}>
      <div className="legend" aria-hidden="true">
        <span>
          <i style={{ background: COLORS.income }} />
          수입
        </span>
        <span>
          <i style={{ background: COLORS.expense }} />
          지출
        </span>
      </div>
      <svg
        width={width}
        height={HEIGHT}
        role="group"
        aria-label={`최근 ${rows.length}개월 수입·지출 막대 차트`}
        onMouseLeave={() => setActive(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={M.left} x2={width - M.right} y1={y(t)} y2={y(t)} className={t === 0 ? 'axis' : 'grid'} />
            <text x={M.left - 6} y={y(t)} dy="0.32em" textAnchor="end" className="tick">
              {formatCompactKRW(t)}
            </text>
          </g>
        ))}
        {rows.map((r, i) => {
          const gx = M.left + i * groupW
          const cx = gx + groupW / 2
          const isSel = r.month === selected
          const label = `${formatMonthLabel(r.month)}: 수입 ${formatKRW(r.income)}, 지출 ${formatKRW(r.expense)}${isSel ? ' (선택됨)' : ''}`
          return (
            <g
              key={r.month}
              role="button"
              tabIndex={0}
              aria-label={label}
              aria-pressed={isSel}
              className={`bar-group${isSel ? ' selected' : ''}${active === i ? ' active' : ''}`}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              onClick={() => onSelect(r.month)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onSelect(r.month)
                }
              }}
            >
              <rect x={gx + 2} y={M.top} width={groupW - 4} height={plotH} rx={6} className="hit" />
              {(['income', 'expense'] as const).map((k, j) => {
                const v = r[k]
                if (v <= 0) return null
                const h = Math.max(1, plotH * (v / top))
                const x = cx - barW - 1 + j * (barW + 2)
                return <path key={k} d={barPath(x, M.top + plotH - h, barW, h)} fill={COLORS[k]} className="bar" />
              })}
              <text x={cx} y={HEIGHT - 8} textAnchor="middle" className="xlabel">
                {shortMonth(r.month)}
              </text>
            </g>
          )
        })}
      </svg>
      {activeRow && active !== null && (
        <div
          className="tooltip"
          role="presentation"
          style={{
            left: Math.min(Math.max(M.left + (active + 0.5) * groupW, 90), width - 90),
          }}
        >
          <strong>{formatMonthLabel(activeRow.month)}</strong>
          <span>
            <i style={{ background: COLORS.income }} />
            수입 <b className="num">{formatKRW(activeRow.income)}</b>
          </span>
          <span>
            <i style={{ background: COLORS.expense }} />
            지출 <b className="num">{formatKRW(activeRow.expense)}</b>
          </span>
          <span>
            잔액 <b className="num">{formatKRW(activeRow.income - activeRow.expense)}</b>
          </span>
        </div>
      )}
      <details className="table-view">
        <summary>표로 보기</summary>
        <table>
          <caption className="sr-only">월별 수입·지출</caption>
          <thead>
            <tr>
              <th scope="col">월</th>
              <th scope="col">수입</th>
              <th scope="col">지출</th>
              <th scope="col">잔액</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.month}>
                <th scope="row">{formatMonthLabel(r.month)}</th>
                <td>{formatKRW(r.income)}</td>
                <td>{formatKRW(r.expense)}</td>
                <td>{formatKRW(r.income - r.expense)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  )
}
