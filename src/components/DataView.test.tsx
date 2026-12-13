import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import sample from '../../samples/sample-data.json'
import App from '../App'
import { createEmptyData } from '../storage/defaults'
import { BACKUP_KEY, DATA_KEY, loadData, saveData } from '../storage/storage'
import type { BudgetBookData } from '../storage/types'

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v))
let downloads: Array<{ name: string; blob: Blob }> = []

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 13, 10, 0, 0))
  downloads = []
  let last: Blob | null = null
  URL.createObjectURL = vi.fn((b: Blob) => {
    last = b
    return 'blob:test'
  })
  URL.revokeObjectURL = vi.fn()
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    downloads.push({ name: this.download, blob: last! })
  })
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function openDataTab() {
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: '백업' }))
}
const section = (name: string) => screen.getByRole('region', { name })

async function chooseFile(text: string, name = 'backup.json') {
  const input = screen.getByLabelText(/백업 파일 선택/)
  const file = new File([text], name, { type: 'application/json' })
  await act(async () => {
    fireEvent.change(input, { target: { files: [file] } })
  })
}

describe('백업 화면', () => {
  it('JSON 백업 파일을 내려받는다', async () => {
    saveData(clone(sample) as BudgetBookData)
    openDataTab()
    expect(within(section('JSON 백업')).getByText('3건')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '백업 파일 내려받기' }))
    expect(downloads).toHaveLength(1)
    expect(downloads[0].name).toBe('budget-book-backup-20261213-100000.json')
    const json = JSON.parse(await downloads[0].blob.text())
    expect(json.transactions).toEqual(sample.transactions)
    expect(json.exportedAt).toBeTruthy()
  })

  it('잘못된 파일은 이유를 보여 주고 기존 데이터를 그대로 둔다', async () => {
    saveData(clone(sample) as BudgetBookData)
    const before = localStorage.getItem(DATA_KEY)
    openDataTab()
    await chooseFile('{"app":"other"}')
    expect(screen.getByRole('alert')).toHaveTextContent('이 파일은 복원할 수 없어요')
    expect(screen.getByRole('alert')).toHaveTextContent('가계부 백업 파일이 아닙니다.')
    expect(screen.queryByRole('button', { name: '복원하기' })).not.toBeInTheDocument()
    expect(localStorage.getItem(DATA_KEY)).toBe(before)
  })

  it('미리보기 확인 후 복원하면 데이터가 바뀌고 직전 데이터는 자동 백업본에 남는다', async () => {
    saveData(createEmptyData())
    openDataTab()
    await chooseFile(JSON.stringify(sample), 'my-backup.json')
    const preview = screen.getByRole('group', { name: /my-backup.json/ })
    expect(preview).toHaveTextContent('2026-12-10 ~ 2026-12-13')
    expect(within(preview).getByText('3건')).toBeInTheDocument()
    // 아직 반영 전
    expect(loadData().transactions).toEqual([])

    fireEvent.click(screen.getByRole('button', { name: '복원하기' }))
    expect(loadData().transactions).toEqual(sample.transactions)
    expect(screen.getByRole('status')).toHaveTextContent('백업 파일에서 복원했어요. 거래 3건')
    expect(localStorage.getItem(BACKUP_KEY)).not.toBeNull()
    expect(screen.getByRole('button', { name: '자동 백업본 내려받기' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '거래 내역' }))
    expect(screen.getByText('12월 급여(샘플)')).toBeInTheDocument()
  })

  it('복원 미리보기에서 취소하면 아무것도 바뀌지 않는다', async () => {
    openDataTab()
    await chooseFile(JSON.stringify(sample))
    fireEvent.click(screen.getByRole('button', { name: '지금 데이터 먼저 내려받기' }))
    expect(downloads[0].name).toMatch(/^before-restore-budget-book-backup-/)
    fireEvent.click(screen.getByRole('button', { name: '취소' }))
    expect(screen.queryByRole('button', { name: '복원하기' })).not.toBeInTheDocument()
    expect(loadData().transactions).toEqual([])
  })

  it('CSV를 BOM 포함으로 내려받고, 기간을 고를 수 있다', async () => {
    const data = clone(sample) as BudgetBookData
    data.transactions.push({ ...data.transactions[0], id: 'tx_old', date: '2026-11-05', memo: '지난달' })
    saveData(data)
    openDataTab()
    const csv = section('CSV 내보내기')
    expect(within(csv).getByText('거래 4건')).toBeInTheDocument()

    fireEvent.click(within(csv).getByLabelText('기간 선택'))
    fireEvent.change(within(csv).getByLabelText('시작 월'), { target: { value: '2026-12' } })
    expect(within(csv).getByText('거래 3건')).toBeInTheDocument()
    fireEvent.click(within(csv).getByRole('button', { name: 'CSV 내려받기' }))

    expect(downloads[0].name).toBe('budget-book-transactions-202612.csv')
    const bytes = new Uint8Array(await downloads[0].blob.arrayBuffer())
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
    const text = new TextDecoder().decode(bytes.slice(3))
    expect(text.split('\r\n')[0]).toBe('날짜,유형,카테고리,금액,메모')
    expect(text).not.toContain('지난달')
  })

  it('거래가 없으면 CSV 버튼이 꺼져 있다', () => {
    openDataTab()
    expect(within(section('CSV 내보내기')).getByRole('button', { name: 'CSV 내려받기' })).toBeDisabled()
  })

  it('전체 데이터 삭제는 확인 후 진행하고, 백업 → 삭제 → 복원하면 같아진다', async () => {
    saveData(clone(sample) as BudgetBookData)
    const before = loadData()
    openDataTab()
    fireEvent.click(screen.getByRole('button', { name: '백업 파일 내려받기' }))
    const backupText = await downloads[0].blob.text()

    fireEvent.click(screen.getByRole('button', { name: '전체 데이터 삭제…' }))
    const dialog = screen.getByRole('alertdialog')
    expect(dialog).toHaveTextContent('거래 3건이 지워져요')
    expect(within(dialog).getByRole('button', { name: '취소' })).toHaveFocus()
    fireEvent.click(within(dialog).getByRole('button', { name: '전체 삭제' }))
    expect(loadData().transactions).toEqual([])
    expect(screen.getByRole('status')).toHaveTextContent('전체 데이터를 삭제했어요')

    await chooseFile(backupText)
    fireEvent.click(screen.getByRole('button', { name: '복원하기' }))
    expect(loadData()).toEqual(before)
  })
})
