import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Category, Transaction } from '../storage/types'
import { CategoryBadge } from './Icon'
import SummaryCard from './SummaryCard'
import TransactionList from './TransactionList'

const summary = (expense: number, income = 0) => ({ income, expense, balance: income - expense, count: 1 })

describe('SummaryCard (시안 A)', () => {
  it('hero: 지출을 크게 보여 주고 지난달보다 더 쓴 금액을 알려 준다', () => {
    render(<SummaryCard month="2026-12" summary={summary(150000, 300000)} previous={summary(100000)} variant="hero" />)
    const region = screen.getByRole('region', { name: '2026년 12월 요약' })
    expect(within(region).getByText('12월 지출')).toBeInTheDocument()
    expect(region).toHaveTextContent('지난달보다 ₩50,000 더 썼어요')
    expect(region).toHaveTextContent('남은 돈₩150,000')
  })

  it('덜 썼으면 "덜", 지난달 지출이 없거나 같으면 비교 문구를 숨긴다', () => {
    const { rerender } = render(
      <SummaryCard month="2026-12" summary={summary(80000)} previous={summary(100000)} variant="hero" />,
    )
    expect(screen.getByText(/덜 썼어요/)).toBeInTheDocument()
    rerender(<SummaryCard month="2026-12" summary={summary(80000)} previous={summary(0)} variant="hero" />)
    expect(screen.queryByText(/지난달보다/)).not.toBeInTheDocument()
    rerender(<SummaryCard month="2026-12" summary={summary(80000)} previous={summary(80000)} />)
    expect(screen.queryByText(/지난달보다/)).not.toBeInTheDocument()
  })
})

describe('TransactionList (시안 A)', () => {
  const cat = (id: string, name: string, type: 'income' | 'expense'): Category => ({
    id,
    type,
    name,
    color: '#F97316',
    order: 0,
    archived: false,
    createdAt: '',
    updatedAt: '',
  })
  const tx = (id: string, type: 'income' | 'expense', amount: number, categoryId: string, memo = ''): Transaction => ({
    id,
    type,
    amount,
    date: '2026-12-13',
    categoryId,
    memo,
    createdAt: '',
    updatedAt: '',
  })

  it('날짜마다 수입·지출을 더한 합계를 보여 준다', () => {
    render(
      <TransactionList
        transactions={[tx('a', 'expense', 12000, 'cat_food', '점심'), tx('b', 'income', 2000, 'cat_salary')]}
        categories={[cat('cat_food', '식비', 'expense'), cat('cat_salary', '급여', 'income')]}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    )
    expect(screen.getByText('합계 -₩10,000')).toBeInTheDocument()
    expect(screen.getByText('점심')).toBeInTheDocument()
    expect(screen.getByText('-₩12,000')).toBeInTheDocument()
    expect(screen.getByText('+₩2,000')).toBeInTheDocument()
  })
})

describe('CategoryBadge', () => {
  it('기본 카테고리는 아이콘, 직접 만든 카테고리는 이름 첫 글자를 보여 준다', () => {
    const { container, rerender } = render(<CategoryBadge id="cat_food" name="식비" color="#F97316" />)
    expect(container.querySelector('svg')).not.toBeNull()
    rerender(<CategoryBadge id="cat_custom" name="반려동물" color="#F97316" />)
    expect(container.querySelector('svg')).toBeNull()
    expect(container).toHaveTextContent('반')
  })
})
