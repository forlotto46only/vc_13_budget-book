/** 선 아이콘 모음(24×24, stroke). 장식용이라 항상 aria-hidden. */
const PATHS = {
  food: 'M7 3v8M5 3v4a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 1-3 3-3 6v4h3v8',
  cafe: 'M4 8h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 9h2a2 2 0 0 1 0 4h-2M8 3v2M12 3v2',
  transport: 'M6 3h12a2 2 0 0 1 2 2v11H4V5a2 2 0 0 1 2-2zM4 11h16M7 16v3M17 16v3',
  housing: 'M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6',
  living: 'M3 9h18l-2 11H5zM8 9l4-6 4 6',
  health: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z',
  leisure: 'M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4zM14 7v10',
  education: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5',
  events: 'M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-2-4-6-3-5 0M12 7c2-4 6-3 5 0',
  etc: 'M6 12h.01M12 12h.01M18 12h.01',
  salary: 'M3 7h16a2 2 0 0 1 2 2v9H3zM3 7l12-3v3M16 13h2',
  allowance: 'M12 3v18M17 7H9.5a2.5 2.5 0 0 0 0 5h5a2.5 2.5 0 0 1 0 5H6',
  side: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  interest: 'M19 5L5 19M7 7h.01M17 17h.01',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  stats: 'M12 3a9 9 0 1 0 9 9h-9zM15 2.6A9 9 0 0 1 21.4 9H15z',
  budget: 'M21 12a9 9 0 1 1-9-9M12 12l6-6M17 12a5 5 0 1 1-5-5',
  tag: 'M3 12V4h8l10 10-8 8zM7.5 7.5h.01',
  backup: 'M12 3v12M7 10l5 5 5-5M4 19h16',
  plus: 'M12 5v14M5 12h14',
  left: 'M15 6l-6 6 6 6',
  right: 'M9 6l6 6-6 6',
  up: 'M7 14l5-5 5 5',
  down: 'M7 10l5 5 5-5',
  alert: 'M12 3l10 18H2zM12 10v4M12 17h.01',
  check: 'M5 12l5 5 9-10',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  moon: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
  monitor: 'M3 4h18v12H3zM8 20h8M12 16v4',
} as const

export type IconName = keyof typeof PATHS

export default function Icon({ name, className = 'icon' }: { name: IconName; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={PATHS[name]} />
    </svg>
  )
}

/** 기본 카테고리 id → 아이콘. 사용자가 만든 카테고리는 없음(이름 첫 글자를 대신 보여 준다). */
const CATEGORY_ICONS: Record<string, IconName> = {
  cat_food: 'food',
  cat_cafe: 'cafe',
  cat_transport: 'transport',
  cat_housing: 'housing',
  cat_living: 'living',
  cat_health: 'health',
  cat_leisure: 'leisure',
  cat_education: 'education',
  cat_events: 'events',
  cat_expense_etc: 'etc',
  cat_salary: 'salary',
  cat_allowance: 'allowance',
  cat_side: 'side',
  cat_interest: 'interest',
  cat_income_etc: 'etc',
}

/** 카테고리 색을 옅게 깐 둥근 사각형 안에 아이콘(또는 첫 글자) */
export function CategoryBadge({ id, name, color }: { id?: string; name: string; color: string }) {
  const icon = id ? CATEGORY_ICONS[id] : undefined
  return (
    <span
      className="cat-badge"
      style={{ color, background: `color-mix(in srgb, ${color} 15%, transparent)` }}
      aria-hidden="true"
    >
      {icon ? <Icon name={icon} /> : <span className="cat-initial">{[...name][0] ?? '?'}</span>}
    </span>
  )
}
