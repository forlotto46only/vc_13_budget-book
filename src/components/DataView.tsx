import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react'
import { formatDateTime, monthsWithTransactions, summarizeData, type DataSummary } from '../lib/backup'
import { csvFileName, transactionsInRange, transactionsToCSV, type MonthRange } from '../lib/csv'
import { formatMonthLabel } from '../lib/date'
import { downloadText } from '../lib/download'
import { backupFileName, exportJSON, loadAutoBackup, previewImport } from '../storage/storage'
import type { BudgetBookData } from '../storage/types'

interface Props {
  data: BudgetBookData
  restore: (next: BudgetBookData) => string | null
  reset: () => string | null
  onStatus: (message: string) => void
}

type Pending = { fileName: string; data: BudgetBookData; summary: DataSummary }

function downloadBackup(data: BudgetBookData, prefix = '') {
  const now = new Date()
  downloadText(`${prefix}${backupFileName(now)}`, exportJSON(data, now), 'application/json')
}

function SummaryList({ summary }: { summary: DataSummary }) {
  return (
    <ul className="data-summary">
      <li>
        거래 <strong className="num">{summary.transactions.toLocaleString('ko-KR')}건</strong>
        {summary.firstDate && (
          <span className="hint-inline">
            {' '}
            ({summary.firstDate} ~ {summary.lastDate})
          </span>
        )}
      </li>
      <li>
        카테고리 <strong className="num">{summary.categories}개</strong>
      </li>
      <li>
        예산 <strong className="num">{summary.budgets}개</strong>
      </li>
    </ul>
  )
}

/** JSON 백업/복원, CSV 내보내기, 전체 데이터 삭제 */
export default function DataView({ data, restore, reset, onStatus }: Props) {
  const uid = useId()
  const current = summarizeData(data)
  const autoBackup = loadAutoBackup()
  const months = monthsWithTransactions(data)

  const fileInput = useRef<HTMLInputElement>(null)
  const restoreButton = useRef<HTMLButtonElement>(null)
  const resetCancel = useRef<HTMLButtonElement>(null)
  const [pending, setPending] = useState<Pending | null>(null)
  const [importErrors, setImportErrors] = useState<string[] | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)

  const [rangeMode, setRangeMode] = useState<'all' | 'range'>('all')
  const [from, setFrom] = useState(months[0] ?? '')
  const [to, setTo] = useState(months[months.length - 1] ?? '')
  // 복원·삭제로 달 목록이 바뀌어도 목록 안의 값만 쓴다
  const fromM = months.includes(from) ? from : (months[0] ?? '')
  const toM = months.includes(to) ? to : (months[months.length - 1] ?? '')
  const range: MonthRange =
    rangeMode === 'all' || months.length === 0
      ? { from: null, to: null }
      : { from: fromM <= toM ? fromM : toM, to: fromM <= toM ? toM : fromM }
  const csvCount = transactionsInRange(data.transactions, range).length

  useEffect(() => {
    if (pending) restoreButton.current?.focus()
  }, [pending])
  useEffect(() => {
    if (confirmReset) resetCancel.current?.focus()
  }, [confirmReset])

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    setPending(null)
    setImportErrors(null)
    setActionError(null)
    if (!file) return
    let text: string
    try {
      text = await file.text()
    } catch {
      setImportErrors(['파일을 읽지 못했습니다.'])
      return
    }
    const result = previewImport(text)
    if (result.ok) setPending({ fileName: file.name, data: result.data, summary: summarizeData(result.data) })
    else setImportErrors(result.errors)
  }

  const clearFile = () => {
    setPending(null)
    if (fileInput.current) fileInput.current.value = ''
  }

  const doRestore = () => {
    if (!pending) return
    const error = restore(pending.data)
    if (error) return setActionError(error)
    clearFile()
    onStatus(`백업 파일에서 복원했어요. 거래 ${pending.summary.transactions}건을 불러왔어요.`)
  }

  const doReset = () => {
    const error = reset()
    if (error) return setActionError(error)
    setConfirmReset(false)
    clearFile()
    onStatus('전체 데이터를 삭제했어요. 삭제 직전 데이터는 자동 백업본으로 남아 있어요.')
  }

  const exportCSV = () => {
    downloadText(csvFileName(range), transactionsToCSV(data, range), 'text/csv;charset=utf-8')
    onStatus(`거래 ${csvCount}건을 CSV 파일로 내려받았어요.`)
  }

  return (
    <div className="data-view">
      <section className="card" aria-labelledby={`${uid}-backup`}>
        <h2 id={`${uid}-backup`} className="section-title">
          JSON 백업
        </h2>
        <p className="hint">모든 거래·카테고리·예산을 파일 하나로 내려받아요. 다른 기기로 옮기거나 복원할 때 써요.</p>
        <SummaryList summary={current} />
        <div className="form-actions start">
          <button
            type="button"
            className="btn primary"
            onClick={() => {
              downloadBackup(data)
              onStatus('백업 파일을 내려받았어요.')
            }}
          >
            백업 파일 내려받기
          </button>
        </div>
      </section>

      <section className="card" aria-labelledby={`${uid}-restore`}>
        <h2 id={`${uid}-restore`} className="section-title">
          백업에서 복원
        </h2>
        <p className="hint">백업 파일을 고르면 먼저 내용을 확인하고, 복원하기를 눌러야 반영돼요.</p>
        <div className="field">
          <label htmlFor={`${uid}-file`}>백업 파일 선택 (.json)</label>
          <input
            ref={fileInput}
            id={`${uid}-file`}
            type="file"
            accept=".json,application/json"
            onChange={onFile}
          />
        </div>

        {importErrors && (
          <div className="import-errors" role="alert">
            <p>
              <strong>이 파일은 복원할 수 없어요.</strong> 지금 데이터는 그대로예요.
            </p>
            <ul>
              {importErrors.slice(0, 10).map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
            {importErrors.length > 10 && <p className="hint">외 {importErrors.length - 10}개 문제가 더 있어요.</p>}
          </div>
        )}

        {pending && (
          <div className="restore-preview" role="group" aria-labelledby={`${uid}-preview`}>
            <p id={`${uid}-preview`}>
              <strong>{pending.fileName}</strong>
              {pending.summary.exportedAt && (
                <span className="hint-inline"> · {formatDateTime(pending.summary.exportedAt)} 백업</span>
              )}
            </p>
            <SummaryList summary={pending.summary} />
            <p className="warn-text">
              복원하면 지금 데이터(거래 {current.transactions}건)가 이 파일 내용으로 바뀌어요. 복원 직전 데이터는
              브라우저에 자동 백업본으로 남고, 아래 버튼으로 파일로도 받아 둘 수 있어요.
            </p>
            {actionError && (
              <p className="field-error action-error" role="alert">
                {actionError}
              </p>
            )}
            <div className="form-actions wrap">
              <button
                type="button"
                className="btn"
                onClick={() => {
                  downloadBackup(data, 'before-restore-')
                  onStatus('지금 데이터를 백업 파일로 내려받았어요.')
                }}
              >
                지금 데이터 먼저 내려받기
              </button>
              <button type="button" className="btn" onClick={clearFile}>
                취소
              </button>
              <button ref={restoreButton} type="button" className="btn primary" onClick={doRestore}>
                복원하기
              </button>
            </div>
          </div>
        )}

        {autoBackup && (
          <div className="auto-backup">
            <p className="hint">
              자동 백업본: 마지막 복원·전체 삭제 직전 데이터(거래 {autoBackup.transactions.length}건)가 이 브라우저에
              1개 보관돼 있어요.
            </p>
            <button
              type="button"
              className="btn small"
              onClick={() => {
                downloadBackup(autoBackup, 'auto-backup-')
                onStatus('자동 백업본을 내려받았어요.')
              }}
            >
              자동 백업본 내려받기
            </button>
          </div>
        )}
      </section>

      <section className="card" aria-labelledby={`${uid}-csv`}>
        <h2 id={`${uid}-csv`} className="section-title">
          CSV 내보내기
        </h2>
        <p className="hint">엑셀이나 스프레드시트에서 열 수 있는 거래 목록이에요(날짜, 유형, 카테고리, 금액, 메모).</p>
        <fieldset className="type-toggle scope-toggle">
          <legend>기간</legend>
          {(
            [
              ['all', '전체'],
              ['range', '기간 선택'],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className={rangeMode === value ? 'on' : undefined}>
              <input
                type="radio"
                name={`${uid}-range`}
                value={value}
                checked={rangeMode === value}
                onChange={() => setRangeMode(value)}
                disabled={value === 'range' && months.length === 0}
              />
              {label}
            </label>
          ))}
        </fieldset>
        {rangeMode === 'range' && months.length > 0 && (
          <div className="range-fields">
            <div className="field">
              <label htmlFor={`${uid}-from`}>시작 월</label>
              <select id={`${uid}-from`} value={fromM} onChange={(e) => setFrom(e.target.value)}>
                {months.map((m) => (
                  <option key={m} value={m}>
                    {formatMonthLabel(m)}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor={`${uid}-to`}>끝 월</label>
              <select id={`${uid}-to`} value={toM} onChange={(e) => setTo(e.target.value)}>
                {months.map((m) => (
                  <option key={m} value={m}>
                    {formatMonthLabel(m)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
        <div className="form-actions between">
          <span className="hint-inline">
            {csvCount === 0 ? '내보낼 거래가 없어요.' : `거래 ${csvCount.toLocaleString('ko-KR')}건`}
          </span>
          <button type="button" className="btn primary" onClick={exportCSV} disabled={csvCount === 0}>
            CSV 내려받기
          </button>
        </div>
      </section>

      <section className="card danger-zone" aria-labelledby={`${uid}-reset`}>
        <h2 id={`${uid}-reset`} className="section-title">
          전체 데이터 삭제
        </h2>
        <p className="hint">모든 거래·카테고리·예산을 지우고 처음 상태(기본 카테고리)로 돌아가요.</p>
        {!confirmReset ? (
          <div className="form-actions start">
            <button type="button" className="btn danger" onClick={() => setConfirmReset(true)}>
              전체 데이터 삭제…
            </button>
          </div>
        ) : (
          <div className="cat-confirm" role="alertdialog" aria-labelledby={`${uid}-reset-q`}>
            <p id={`${uid}-reset-q`}>
              <strong>정말 전체 데이터를 삭제할까요?</strong> 거래 {current.transactions}건이 지워져요. 삭제 직전
              데이터는 자동 백업본으로 1개 남지만, 백업 파일을 먼저 받아 두는 것을 권해요.
            </p>
            {actionError && (
              <p className="field-error action-error" role="alert">
                {actionError}
              </p>
            )}
            <div className="form-actions wrap">
              <button
                type="button"
                className="btn"
                onClick={() => {
                  downloadBackup(data)
                  onStatus('백업 파일을 내려받았어요.')
                }}
              >
                백업 먼저 내려받기
              </button>
              <button ref={resetCancel} type="button" className="btn" onClick={() => setConfirmReset(false)}>
                취소
              </button>
              <button type="button" className="btn danger-solid" onClick={doReset}>
                전체 삭제
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
