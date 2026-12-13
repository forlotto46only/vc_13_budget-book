import { MAX_AMOUNT, parseAmountInput } from '../lib/money'

const MAX_DIGITS = String(MAX_AMOUNT).length

interface Props {
  id: string
  value: number | null
  onChange: (value: number | null) => void
  invalid?: boolean
  describedBy?: string
}

/** 입력 중에도 천 단위 구분 기호를 보여 주는 금액 칸. 숫자 외 문자는 무시한다. */
export default function AmountInput({ id, value, onChange, invalid, describedBy }: Props) {
  return (
    <div className="amount-input">
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="0"
        value={value === null ? '' : value.toLocaleString('ko-KR')}
        onChange={(e) => onChange(parseAmountInput(e.target.value.replace(/\D/g, '').slice(0, MAX_DIGITS)))}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
      />
      <span aria-hidden="true">원</span>
    </div>
  )
}
