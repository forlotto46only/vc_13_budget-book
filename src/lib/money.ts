/** 금액은 항상 원 단위 정수로 다룬다. */
export const MAX_AMOUNT = 999_999_999_999

export function isValidAmount(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 1 && (value as number) <= MAX_AMOUNT
}

/** 12345 → "₩12,345" (음수는 "-₩12,345") */
export function formatKRW(amount: number): string {
  if (!Number.isSafeInteger(amount)) throw new Error('금액은 정수여야 합니다.')
  const sign = amount < 0 ? '-' : ''
  return `${sign}₩${Math.abs(amount).toLocaleString('ko-KR')}`
}

/** 사용자 입력 "12,345원" → 12345. 숫자가 없으면 null. */
export function parseAmountInput(input: string): number | null {
  const digits = input.replace(/[^0-9]/g, '')
  if (digits === '') return null
  const n = Number(digits)
  return Number.isSafeInteger(n) ? n : null
}

export function sumAmounts(amounts: number[]): number {
  return amounts.reduce((acc, n) => acc + n, 0)
}
