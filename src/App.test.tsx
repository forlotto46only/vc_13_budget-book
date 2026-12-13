import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { DATA_KEY, loadData } from './storage/storage'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 13, 10, 0, 0))
})
afterEach(() => vi.useRealTimers())

const openForm = () => fireEvent.click(screen.getByRole('button', { name: '+ 거래 추가' }))
const list = () => screen.getByRole('region', { name: /거래 내역/ })
const form = () => screen.getByRole('form', { name: /거래 (추가|수정)/ })

function fill(amount: string, memo = '') {
  const f = within(form())
  fireEvent.change(f.getByLabelText('금액'), { target: { value: amount } })
  if (memo) fireEvent.change(f.getByLabelText(/메모/), { target: { value: memo } })
}

describe('App', () => {
  it('처음에는 이번 달 요약이 0원이고 빈 목록 안내가 나온다', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: '가계부' })).toBeInTheDocument()
    expect(screen.getByText('2026년 12월')).toBeInTheDocument()
    expect(screen.getAllByText('₩0')).toHaveLength(3)
    expect(screen.getByText(/기록한 거래가 없어요/)).toBeInTheDocument()
  })

  it('금액 칸은 입력 중 천 단위 구분 기호를 보여 주고 숫자 외 문자는 무시한다', () => {
    render(<App />)
    openForm()
    fill('12a345원')
    expect(within(form()).getByLabelText('금액')).toHaveValue('12,345')
  })

  it('지출을 추가하면 목록·요약에 나오고 저장소에 남는다', () => {
    render(<App />)
    openForm()
    expect(within(form()).getByLabelText('날짜')).toHaveValue('2026-12-13')
    fill('12500', '점심')
    fireEvent.click(within(form()).getByRole('button', { name: '저장' }))

    expect(screen.queryByRole('form')).not.toBeInTheDocument()
    expect(screen.getByText('점심')).toBeInTheDocument()
    expect(screen.getByText('식비')).toBeInTheDocument()
    expect(screen.getAllByText('₩12,500').length).toBeGreaterThan(0)
    expect(within(list()).getByText('-₩12,500')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('거래를 저장했어요.')
    expect(loadData().transactions).toMatchObject([{ amount: 12500, memo: '점심', categoryId: 'cat_food' }])
  })

  it('수입으로 바꾸면 수입 카테고리만 보인다', () => {
    render(<App />)
    openForm()
    fireEvent.click(within(form()).getByLabelText('수입'))
    const options = within(within(form()).getByLabelText('카테고리')).getAllByRole('option')
    expect(options.map((o) => o.textContent)).toEqual(['급여', '용돈', '부수입', '이자·배당', '기타'])
  })

  it('금액 없이 저장하면 오류를 보여 주고 저장하지 않는다', () => {
    render(<App />)
    openForm()
    fireEvent.click(within(form()).getByRole('button', { name: '저장' }))
    expect(screen.getByText('금액을 입력해 주세요.')).toBeInTheDocument()
    expect(within(form()).getByLabelText('금액')).toHaveAttribute('aria-invalid', 'true')
    expect(localStorage.getItem(DATA_KEY)).toBeNull()
  })

  it('새로고침(다시 렌더링)해도 거래가 남아 있고, 수정·삭제할 수 있다', () => {
    const { unmount } = render(<App />)
    openForm()
    fill('5000', '커피')
    fireEvent.click(within(form()).getByRole('button', { name: '저장' }))
    unmount()

    render(<App />)
    expect(screen.getByText('커피')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /수정$/ }))
    expect(within(form()).getByLabelText('금액')).toHaveValue('5,000')
    fill('6000')
    fireEvent.click(within(form()).getByRole('button', { name: '수정 저장' }))
    expect(within(list()).getByText('-₩6,000')).toBeInTheDocument()
    expect(loadData().transactions[0].amount).toBe(6000)

    fireEvent.click(screen.getByRole('button', { name: /삭제$/ }))
    const dialog = screen.getByRole('alertdialog')
    expect(dialog).toHaveTextContent('이 거래를 삭제할까요?')
    fireEvent.click(within(dialog).getByRole('button', { name: '취소' }))
    expect(loadData().transactions).toHaveLength(1)

    fireEvent.click(screen.getByRole('button', { name: /삭제$/ }))
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: '삭제' }))
    expect(loadData().transactions).toHaveLength(0)
    expect(screen.getByText(/기록한 거래가 없어요/)).toBeInTheDocument()
  })

  it('다른 달 날짜로 저장하면 그 달로 이동해 보여 준다', () => {
    render(<App />)
    openForm()
    fill('3000', '지난달')
    fireEvent.change(within(form()).getByLabelText('날짜'), { target: { value: '2026-11-20' } })
    fireEvent.click(within(form()).getByRole('button', { name: '저장' }))
    expect(screen.getByText('2026년 11월')).toBeInTheDocument()
    expect(screen.getByText('지난달')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '이번 달' }))
    expect(screen.queryByText('지난달')).not.toBeInTheDocument()
  })

  it('저장 공간이 가득 차면 오류를 보여 주고 화면 상태를 바꾸지 않는다', () => {
    render(<App />)
    openForm()
    fill('1000')
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    act(() => {
      fireEvent.click(within(form()).getByRole('button', { name: '저장' }))
    })
    spy.mockRestore()
    expect(screen.getByRole('alert')).toHaveTextContent('저장 공간이 부족합니다')
    expect(screen.getByText(/기록한 거래가 없어요/)).toBeInTheDocument()
  })
})
