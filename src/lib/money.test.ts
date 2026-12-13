import { describe, expect, it } from 'vitest'
import { formatKRW, isValidAmount, MAX_AMOUNT, parseAmountInput, sumAmounts } from './money'

describe('money', () => {
  it('원화 형식으로 표시한다', () => {
    expect(formatKRW(0)).toBe('₩0')
    expect(formatKRW(12345)).toBe('₩12,345')
    expect(formatKRW(-1500000)).toBe('-₩1,500,000')
  })

  it('정수가 아닌 금액은 표시하지 않는다', () => {
    expect(() => formatKRW(10.5)).toThrow()
  })

  it('입력 문자열에서 숫자만 읽는다', () => {
    expect(parseAmountInput('12,345원')).toBe(12345)
    expect(parseAmountInput('abc')).toBeNull()
  })

  it('금액 범위를 검사한다', () => {
    expect(isValidAmount(1)).toBe(true)
    expect(isValidAmount(MAX_AMOUNT)).toBe(true)
    expect(isValidAmount(0)).toBe(false)
    expect(isValidAmount(-1)).toBe(false)
    expect(isValidAmount(0.1)).toBe(false)
    expect(isValidAmount(MAX_AMOUNT + 1)).toBe(false)
    expect(isValidAmount('100')).toBe(false)
  })

  it('정수 합계에 부동소수점 오차가 없다', () => {
    expect(sumAmounts([1100, 2200, 3300])).toBe(6600)
  })
})
