// 2026년 테스트용 가상 가계부 데이터 생성기 (실제 데이터 아님)
// 실행: node scripts/generate-sample-2026.mjs
// 결과: samples/sample-2026.json — 앱 '백업' 탭의 복원으로 불러올 수 있다.
// 고정 시드를 쓰므로 실행할 때마다 같은 파일이 나온다.
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const YEAR = 2026
const CREATED = '2026-01-01T00:00:00.000Z'

// 결정적 난수(mulberry32)
let seed = 0
function rand() {
  seed = (seed + 0x6d2b79f5) | 0
  let t = seed
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const pick = (arr) => arr[Math.floor(rand() * arr.length)]
/** min~max 사이 금액을 step 원 단위로 맞춘다(원 단위 정수) */
const amount = (min, max, step = 100) =>
  Math.max(step, Math.round((min + rand() * (max - min)) / step) * step)
const pad = (n) => String(n).padStart(2, '0')
const daysIn = (m) => new Date(Date.UTC(YEAR, m, 0)).getUTCDate()
const uuid = () =>
  'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(rand() * 16).toString(16))

// 앱 기본 카테고리와 같은 ID·이름·색 (src/storage/defaults.ts)
const CATEGORIES = [
  ['expense', 'cat_food', '식비', '#F97316'],
  ['expense', 'cat_cafe', '카페·간식', '#A16207'],
  ['expense', 'cat_transport', '교통', '#3B82F6'],
  ['expense', 'cat_housing', '주거·통신', '#6366F1'],
  ['expense', 'cat_living', '생활용품', '#14B8A6'],
  ['expense', 'cat_health', '의료·건강', '#EF4444'],
  ['expense', 'cat_leisure', '문화·여가', '#EC4899'],
  ['expense', 'cat_education', '교육', '#8B5CF6'],
  ['expense', 'cat_events', '경조사', '#F59E0B'],
  ['expense', 'cat_expense_etc', '기타', '#6B7280'],
  ['income', 'cat_salary', '급여', '#10B981'],
  ['income', 'cat_allowance', '용돈', '#22C55E'],
  ['income', 'cat_side', '부수입', '#84CC16'],
  ['income', 'cat_interest', '이자·배당', '#0EA5E9'],
  ['income', 'cat_income_etc', '기타', '#6B7280'],
]

// 변동 지출: 카테고리별 [한 달 건수, [메모, 최소, 최대, 단위]]. 건수 합계 96 + 고정비 4 = 100
const VARIABLE = {
  cat_food: [33, [
    ['점심 김치찌개', 8000, 11000], ['점심 백반', 8000, 10000], ['저녁 외식', 15000, 35000],
    ['마트 장보기', 15000, 50000], ['배달 치킨', 20000, 28000], ['편의점 도시락', 4500, 7000],
    ['동료와 점심', 9000, 15000], ['주말 장보기', 30000, 70000],
  ]],
  cat_cafe: [20, [
    ['아메리카노', 2000, 5000], ['라떼', 4500, 6500], ['빵집', 4000, 15000],
    ['편의점 간식', 1500, 6000], ['디저트', 6000, 12000],
  ]],
  cat_transport: [16, [
    ['버스', 1500, 1500, 50], ['지하철', 1400, 1550, 50], ['택시', 6000, 22000],
    ['주유', 40000, 60000, 1000], ['주차비', 2000, 10000, 500],
  ]],
  cat_living: [8, [
    ['생활용품 구매', 8000, 35000], ['세제·휴지', 10000, 30000], ['다이소', 3000, 15000, 1000],
    ['주방용품', 10000, 40000],
  ]],
  cat_health: [5, [
    ['약국', 3000, 15000], ['병원 진료', 5000, 30000], ['헬스장 이용권', 60000, 60000, 1000],
    ['영양제', 20000, 45000],
  ]],
  cat_leisure: [7, [
    ['영화', 14000, 30000, 1000], ['OTT 구독', 13500, 17000], ['도서 구입', 15000, 35000],
    ['전시 관람', 15000, 25000, 1000], ['취미 용품', 20000, 70000],
  ]],
  cat_education: [2, [
    ['온라인 강의', 30000, 120000, 1000], ['자격증 교재', 20000, 40000],
  ]],
  cat_events: [2, [
    ['결혼식 축의금', 50000, 100000, 50000], ['생일 선물', 20000, 60000, 1000],
    ['조의금', 50000, 100000, 50000],
  ]],
  cat_expense_etc: [3, [
    ['송금 수수료', 500, 3000], ['기부', 10000, 30000, 10000], ['기타 지출', 5000, 30000],
  ]],
}

export function generateSample2026() {
  seed = 20260101
  const order = { income: 0, expense: 0 }
  const categories = CATEGORIES.map(([type, id, name, color]) => ({
    id, type, name, color,
    order: order[type]++,
    archived: false, createdAt: CREATED, updatedAt: CREATED,
  }))

  const transactions = []
  const add = (type, date, categoryId, amt, memo) => {
    const at = `${date}T${pad(Math.floor(rand() * 14))}:${pad(Math.floor(rand() * 60))}:00.000Z`
    transactions.push({
      id: `txn_${uuid()}`, type, amount: amt, date, categoryId, memo, createdAt: at, updatedAt: at,
    })
  }

  for (let m = 1; m <= 12; m++) {
    const ym = `${YEAR}-${pad(m)}`
    const day = () => `${ym}-${pad(1 + Math.floor(rand() * daysIn(m)))}`
    // 연말 모임(12월)·여름 휴가(7~8월)엔 식비·문화·여가를 더 쓴다
    const peak = m === 12 || m === 7 || m === 8

    // 고정비 4건
    add('expense', `${ym}-01`, 'cat_housing', 550000, '월세')
    add('expense', `${ym}-15`, 'cat_housing', amount(90000, 160000), '관리비')
    add('expense', `${ym}-20`, 'cat_housing', 55000, '휴대폰 요금')
    add('expense', `${ym}-20`, 'cat_housing', 33000, '인터넷 요금')

    // 변동 지출 96건
    for (const [cat, [count, items]] of Object.entries(VARIABLE)) {
      for (let i = 0; i < count; i++) {
        const [memo, min, max, step] = pick(items)
        let amt = amount(min, max, step)
        if (peak && (cat === 'cat_food' || cat === 'cat_leisure')) amt = Math.round((amt * 1.4) / 100) * 100
        add('expense', day(), cat, amt, memo)
      }
    }

    // 수입
    add('income', `${ym}-25`, 'cat_salary', 3500000, `${m}월 급여`)
    if (m === 1 || m === 7) add('income', `${ym}-25`, 'cat_salary', 1600000, '상여금')
    if (m % 2 === 0) add('income', day(), 'cat_side', amount(100000, 400000, 10000), '외주 작업')
    if (m % 3 === 0) add('income', `${ym}-28`, 'cat_interest', amount(20000, 60000, 10), '예금 이자')
    if (m === 2) add('income', day(), 'cat_allowance', 200000, '설 용돈')
    if (m === 9) add('income', day(), 'cat_allowance', 200000, '추석 용돈')
  }
  transactions.sort((a, b) => a.createdAt.localeCompare(b.createdAt))

  const budgets = [
    { id: 'bud_total_default', categoryId: null, month: null, amount: 2500000 },
    { id: 'bud_food_default', categoryId: 'cat_food', month: null, amount: 700000 },
    { id: 'bud_cafe_default', categoryId: 'cat_cafe', month: null, amount: 120000 },
    { id: 'bud_transport_default', categoryId: 'cat_transport', month: null, amount: 250000 },
    { id: 'bud_leisure_default', categoryId: 'cat_leisure', month: null, amount: 200000 },
    { id: 'bud_total_2026-12', categoryId: null, month: '2026-12', amount: 2800000 },
  ]

  return {
    schemaVersion: 1,
    app: 'budget-book',
    exportedAt: '2026-12-13T00:00:00.000Z',
    settings: { currency: 'KRW', weekStartsOn: 0 },
    categories,
    transactions,
    budgets,
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = new URL('../samples/sample-2026.json', import.meta.url)
  writeFileSync(out, JSON.stringify(generateSample2026(), null, 2) + '\n')
  console.log(`생성 완료: ${fileURLToPath(out)}`)
}
