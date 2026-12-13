import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import App from './App'

it('이번 달 요약을 원화 형식으로 보여 준다', () => {
  render(<App />)
  expect(screen.getByRole('heading', { name: '가계부' })).toBeInTheDocument()
  expect(screen.getAllByText('₩0')).toHaveLength(3)
})
