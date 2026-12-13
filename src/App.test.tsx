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

describe('카테고리 관리', () => {
  const goCategories = () => fireEvent.click(screen.getByRole('button', { name: '카테고리' }))
  const goTransactions = () => fireEvent.click(screen.getByRole('button', { name: '거래 내역' }))
  const activeList = () => screen.getByRole('list', { name: /사용 중인/ })
  const addForm = () => screen.getByRole('form', { name: /카테고리 추가/ })

  it('기본 카테고리가 보이고, 새 카테고리를 추가하면 거래 입력에 쓸 수 있다', () => {
    render(<App />)
    goCategories()
    expect(within(activeList()).getAllByRole('listitem')).toHaveLength(10)
    fireEvent.change(within(addForm()).getByLabelText('새 카테고리 이름'), { target: { value: '반려동물' } })
    fireEvent.click(within(addForm()).getByRole('button', { name: '추가' }))
    expect(within(activeList()).getByText('반려동물')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent("'반려동물' 카테고리를 추가했어요.")

    goTransactions()
    openForm()
    const options = within(within(form()).getByLabelText('카테고리')).getAllByRole('option')
    expect(options.map((o) => o.textContent)).toContain('반려동물')
  })

  it('중복 이름은 오류를 보여 주고 추가하지 않는다', () => {
    render(<App />)
    goCategories()
    fireEvent.change(within(addForm()).getByLabelText('새 카테고리 이름'), { target: { value: '식비' } })
    fireEvent.click(within(addForm()).getByRole('button', { name: '추가' }))
    expect(within(addForm()).getByRole('alert')).toHaveTextContent("'식비' 카테고리가 이미 있어요.")
    expect(loadData().categories).toHaveLength(15)
  })

  it('이름을 바꾸면 거래 목록에도 바뀐 이름이 보인다', () => {
    render(<App />)
    openForm()
    fill('7000', '점심')
    fireEvent.click(within(form()).getByRole('button', { name: '저장' }))
    goCategories()
    fireEvent.click(screen.getByRole('button', { name: '식비 수정' }))
    const edit = screen.getByRole('form', { name: "'식비' 수정" })
    fireEvent.change(within(edit).getByLabelText('이름'), { target: { value: '밥값' } })
    fireEvent.click(within(edit).getByRole('button', { name: '변경 저장' }))
    goTransactions()
    expect(within(list()).getByText('밥값')).toBeInTheDocument()
  })

  it('순서를 바꾸면 거래 입력 목록 순서도 바뀐다', () => {
    render(<App />)
    goCategories()
    fireEvent.click(screen.getByRole('button', { name: '카페·간식 위로' }))
    goTransactions()
    openForm()
    const options = within(within(form()).getByLabelText('카테고리')).getAllByRole('option')
    expect(options.slice(0, 2).map((o) => o.textContent)).toEqual(['카페·간식', '식비'])
  })

  it('거래가 있는 카테고리는 삭제 대신 보관되고, 지난 거래에는 그대로 표시된다', () => {
    render(<App />)
    openForm()
    fill('7000', '점심')
    fireEvent.click(within(form()).getByRole('button', { name: '저장' }))
    goCategories()
    fireEvent.click(screen.getByRole('button', { name: '식비 삭제' }))
    const dialog = screen.getByRole('alertdialog')
    expect(dialog).toHaveTextContent("'식비'은(는) 삭제할 수 없어요")
    expect(dialog).toHaveTextContent('거래 1건에서 쓰고 있어요')
    fireEvent.click(within(dialog).getByRole('button', { name: '보관하기' }))

    expect(within(activeList()).queryByText('식비')).not.toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: /보관한/ })).getByText('식비')).toBeInTheDocument()
    expect(loadData().categories.find((c) => c.id === 'cat_food')?.archived).toBe(true)

    goTransactions()
    expect(within(list()).getByText('식비')).toBeInTheDocument()
    openForm()
    const options = within(within(form()).getByLabelText('카테고리')).getAllByRole('option')
    expect(options.map((o) => o.textContent)).not.toContain('식비')
  })

  it('쓰지 않는 카테고리는 확인 후 삭제된다', () => {
    render(<App />)
    goCategories()
    fireEvent.click(screen.getByRole('button', { name: '교육 삭제' }))
    const dialog = screen.getByRole('alertdialog')
    expect(dialog).toHaveTextContent("'교육'을(를) 삭제할까요?")
    fireEvent.click(within(dialog).getByRole('button', { name: '삭제' }))
    expect(within(activeList()).queryByText('교육')).not.toBeInTheDocument()
    expect(loadData().categories.some((c) => c.id === 'cat_education')).toBe(false)
  })

  it('수입 탭으로 바꾸면 수입 카테고리를 관리한다', () => {
    render(<App />)
    goCategories()
    fireEvent.click(screen.getByLabelText('수입'))
    expect(
      within(activeList())
        .getAllByRole('listitem')
        .map((li) => li.querySelector('.cat-name')?.textContent),
    ).toEqual(['급여', '용돈', '부수입', '이자·배당', '기타'])
  })
})

describe('통계 화면', () => {
  const seed = (rows: Array<[string, number, string, string]>) => {
    const data = loadData()
    data.transactions = rows.map(([type, amount, date, categoryId], i) => ({
      id: `txn_${i}`,
      type: type as 'income' | 'expense',
      amount,
      date,
      categoryId,
      memo: '',
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    }))
    localStorage.setItem(DATA_KEY, JSON.stringify(data))
  }
  const openStats = () => fireEvent.click(screen.getByRole('button', { name: '통계' }))

  it('월 요약, 카테고리별 지출 비율, 6개월 추이를 보여 준다', () => {
    seed([
      ['income', 3_000_000, '2026-12-10', 'cat_salary'],
      ['expense', 600_000, '2026-12-25', 'cat_housing'],
      ['expense', 300_000, '2026-12-01', 'cat_food'],
      ['expense', 100_000, '2026-12-02', 'cat_food'],
      ['expense', 50_000, '2026-11-15', 'cat_food'],
    ])
    render(<App />)
    openStats()

    const summary = screen.getByRole('region', { name: '2026년 12월 요약' })
    expect(within(summary).getByText('₩3,000,000')).toBeInTheDocument()
    expect(within(summary).getByText('₩1,000,000')).toBeInTheDocument()
    expect(within(summary).getByText('₩2,000,000')).toBeInTheDocument()

    const breakdown = screen.getByRole('region', { name: '카테고리별 지출' })
    const items = within(breakdown).getAllByRole('listitem')
    expect(items.map((li) => li.textContent)).toEqual([
      '주거·통신1건₩600,00060.0%',
      '식비2건₩400,00040.0%',
    ])

    fireEvent.click(within(breakdown).getByRole('button', { name: '수입' }))
    expect(screen.getByRole('region', { name: '카테고리별 수입' })).toHaveTextContent('급여1건₩3,000,000100.0%')

    const trend = screen.getByRole('region', { name: '최근 6개월 추이' })
    expect(within(trend).getAllByRole('button', { name: /^2026년 (7|8|9|10|11|12)월:/ })).toHaveLength(6)
    expect(within(trend).getByRole('button', { name: /2026년 12월: 수입 ₩3,000,000, 지출 ₩1,000,000 \(선택됨\)/ })).toBeInTheDocument()
    const rows = within(within(trend).getByRole('table')).getAllByRole('row')
    expect(rows.at(-2)?.textContent).toBe('2026년 11월₩0₩50,000-₩50,000')
  })

  it('추이 차트의 달을 누르면 그 달 통계로 이동한다', () => {
    seed([['expense', 50_000, '2026-11-15', 'cat_food']])
    render(<App />)
    openStats()
    expect(screen.getByText(/2026년 12월에는 기록한 거래가 없어요/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /^2026년 11월:/ }))
    expect(screen.getByRole('region', { name: '2026년 11월 요약' })).toHaveTextContent('₩50,000')
    expect(screen.getByRole('region', { name: '카테고리별 지출' })).toHaveTextContent('식비1건₩50,000100.0%')
  })

  it('거래가 전혀 없으면 빈 상태 안내를 보여 준다', () => {
    render(<App />)
    openStats()
    expect(screen.getByText(/2026년 12월에는 기록한 거래가 없어요/)).toBeInTheDocument()
    expect(screen.getByText('최근 6개월 동안 기록한 거래가 없어요.')).toBeInTheDocument()
  })
})

describe('예산 설정과 초과 알림', () => {
  const goBudgets = () => fireEvent.click(screen.getByRole('button', { name: '예산' }))
  const goTransactions = () => fireEvent.click(screen.getByRole('button', { name: '거래 내역' }))
  const budgetForm = () => screen.getByRole('form', { name: /예산 설정/ })

  function setBudgetVia(buttonName: string, amount: string, scope?: RegExp) {
    fireEvent.click(screen.getByRole('button', { name: buttonName }))
    const f = within(budgetForm())
    fireEvent.change(f.getByLabelText('예산 금액'), { target: { value: amount } })
    if (scope) fireEvent.click(f.getByLabelText(scope))
    fireEvent.click(f.getByRole('button', { name: '예산 저장' }))
  }

  function addExpense(amount: string) {
    openForm()
    fill(amount)
    fireEvent.click(within(form()).getByRole('button', { name: '저장' }))
  }

  it('완료 기준: 식비 예산 10,000원에 8,000원 지출 시 주의, 10,001원 누적 시 초과 알림', () => {
    render(<App />)
    goBudgets()
    setBudgetVia('식비 예산 설정', '10000')
    expect(screen.getByRole('status')).toHaveTextContent("'식비' 기본 예산을 ₩10,000으로 정했어요.")
    expect(loadData().budgets).toMatchObject([{ categoryId: 'cat_food', month: null, amount: 10000 }])

    goTransactions()
    addExpense('8000')
    expect(screen.getByRole('alert', { name: '예산 알림' })).toHaveTextContent("'식비' 예산의 80%를 썼어요. (₩8,000 / ₩10,000)")
    fireEvent.click(screen.getByRole('button', { name: '닫기' }))
    expect(screen.queryByRole('alert', { name: '예산 알림' })).not.toBeInTheDocument()

    addExpense('2000')
    expect(screen.queryByRole('alert', { name: '예산 알림' })).not.toBeInTheDocument()

    addExpense('1')
    expect(screen.getByRole('alert', { name: '예산 알림' })).toHaveTextContent("'식비' 예산을 ₩1 초과했어요.")

    goBudgets()
    const meter = screen.getByRole('progressbar', { name: '식비 예산 사용률' })
    expect(meter).toHaveAttribute('aria-valuenow', '100')
    expect(meter).toHaveAttribute('aria-valuetext', '100%, 초과')
    expect(screen.getByText('₩1 초과')).toBeInTheDocument()
  })

  it('월 전체 예산은 거래 내역 탭에도 사용률로 보이고, 이 달만 예산이 기본 예산보다 우선한다', () => {
    render(<App />)
    goBudgets()
    setBudgetVia('월 전체 예산 설정', '1000000')
    setBudgetVia('월 전체 예산 수정', '500000', /2026년 12월만/)
    expect(screen.getByText(/기본 예산 ₩1,000,000 대신/)).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: '월 전체 예산 사용률' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '다음 달' }))
    expect(screen.getByText('남은 예산 ₩1,000,000')).toBeInTheDocument()
    expect(screen.getByText('매달 기본 예산')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '이번 달' }))

    goTransactions()
    addExpense('400000')
    expect(screen.getByRole('alert', { name: '예산 알림' })).toHaveTextContent('이번 달 전체 예산의 80%를 썼어요.')
    const card = screen.getByRole('region', { name: '이번 달 예산 사용률' })
    expect(within(card).getByText('남은 예산 ₩100,000')).toBeInTheDocument()
    expect(within(card).getByText('주의')).toBeInTheDocument()

    fireEvent.click(within(card).getByRole('button', { name: '예산 보기' }))
    fireEvent.click(screen.getByRole('button', { name: '월 전체 이 달 예산 지우기' }))
    expect(screen.getByRole('status')).toHaveTextContent('기본 예산 ₩1,000,000이 적용돼요.')
    expect(loadData().budgets).toMatchObject([{ categoryId: null, month: null, amount: 1000000 }])
  })

  it('금액 없이 저장하면 오류를 보여 주고 저장하지 않는다', () => {
    render(<App />)
    goBudgets()
    fireEvent.click(screen.getByRole('button', { name: '교통 예산 설정' }))
    fireEvent.click(within(budgetForm()).getByRole('button', { name: '예산 저장' }))
    expect(screen.getByText('예산 금액을 입력해 주세요.')).toBeInTheDocument()
    fireEvent.click(within(budgetForm()).getByRole('button', { name: '취소' }))
    expect(screen.getByRole('button', { name: '교통 예산 설정' })).toHaveFocus()
    expect(localStorage.getItem(DATA_KEY)).toBeNull()
  })

  it('예산이 있는 카테고리는 삭제 대신 보관을 권하고, 보관해도 예산 화면에 남는다', () => {
    render(<App />)
    goBudgets()
    setBudgetVia('카페·간식 예산 설정', '50000')
    fireEvent.click(screen.getByRole('button', { name: '카테고리' }))
    fireEvent.click(screen.getByRole('button', { name: '카페·간식 삭제' }))
    expect(screen.getByText(/예산에서 쓰고 있어요/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '보관하기' }))
    goBudgets()
    const list = screen.getByRole('list', { name: '카테고리별 예산 목록' })
    expect(within(list).getByText('보관됨')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '카페·간식 예산 수정' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '카페·간식 예산 지우기' })).toBeInTheDocument()
  })
})
