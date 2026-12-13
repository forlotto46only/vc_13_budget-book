# 데이터 스키마 (v1)

> 담당 역할: 데이터 개발자 · 검토: 프론트엔드, QA
> 상태: 초안

## 1. 저장 방식

- 브라우저 localStorage에 JSON 문자열로 저장한다.
- 모든 접근은 저장소 모듈(`storage`)을 통해서만 한다. 나중에 IndexedDB 등으로 바꿔도 화면 코드는 그대로 둔다.

| localStorage 키 | 내용 |
| --- | --- |
| `budget-book:data` | 전체 데이터 문서(아래 `BudgetBookData`) |
| `budget-book:backup:before-import` | 복원(가져오기)·전체 삭제 직전 자동 백업본 1개 (새로 만들 때마다 덮어씀) |

> 단일 키에 전체 문서를 저장한다. 쓰기는 "전체 문서 직렬화 → 한 번에 저장"이므로 일부만 저장되는 일이 없다.

## 2. 최상위 구조 `BudgetBookData`

```json
{
  "schemaVersion": 1,
  "app": "budget-book",
  "exportedAt": "2026-12-13T06:00:00.000Z",
  "settings": { "currency": "KRW", "weekStartsOn": 0 },
  "categories": [],
  "transactions": [],
  "budgets": []
}
```

| 필드 | 타입 | 필수 | 설명 |
| --- | --- | --- | --- |
| `schemaVersion` | 정수 | O | 스키마 버전. 현재 `1`. 구조가 바뀔 때마다 1씩 올린다. |
| `app` | 문자열 | O | 항상 `"budget-book"`. 다른 앱 파일을 잘못 가져오는 것을 막는다. |
| `exportedAt` | ISO 8601 문자열 | 백업 파일만 | 내보낸 시각(UTC). |
| `settings` | 객체 | O | 앱 설정. |
| `categories` | 배열 | O | `Category[]` |
| `transactions` | 배열 | O | `Transaction[]` |
| `budgets` | 배열 | O | `Budget[]` |

## 3. `Category`

```json
{
  "id": "cat_food",
  "type": "expense",
  "name": "식비",
  "color": "#F97316",
  "order": 0,
  "archived": false,
  "createdAt": "2026-12-13T06:00:00.000Z",
  "updatedAt": "2026-12-13T06:00:00.000Z"
}
```

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| `id` | 문자열 | 고유. 기본 카테고리는 `cat_` 접두어 고정 ID, 사용자 생성은 `cat_` + UUID. |
| `type` | `"income"` \| `"expense"` | 필수 |
| `name` | 문자열 | 1~20자, 같은 `type` 안에서 중복 불가(앞뒤 공백 제거 후 비교) |
| `color` | 문자열 | `#RRGGBB` |
| `order` | 정수 | 표시 순서(0부터) |
| `archived` | 불리언 | `true`면 입력 목록에서 숨김. 과거 거래 표시는 유지. |
| `createdAt`, `updatedAt` | ISO 8601 | |

## 4. `Transaction`

```json
{
  "id": "txn_3f6c1c2e-8a1b-4c55-9d0e-2b7a5f0c9e11",
  "type": "expense",
  "amount": 12500,
  "date": "2026-12-13",
  "categoryId": "cat_food",
  "memo": "점심 김치찌개",
  "createdAt": "2026-12-13T06:00:00.000Z",
  "updatedAt": "2026-12-13T06:00:00.000Z"
}
```

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| `id` | 문자열 | `txn_` + UUID, 고유 |
| `type` | `"income"` \| `"expense"` | 연결된 카테고리의 `type`과 같아야 함 |
| `amount` | 정수 | **원 단위 양의 정수**(1 이상, 999,999,999,999 이하). 부호는 `type`으로 구분하며 음수 금지. 소수점 금지. |
| `date` | `"YYYY-MM-DD"` | 사용자가 고른 날짜(현지 날짜). 시간대 문제를 피하려고 시각 없이 저장. |
| `categoryId` | 문자열 | `categories`에 존재하는 ID |
| `memo` | 문자열 | 0~200자. 없으면 `""` |
| `createdAt`, `updatedAt` | ISO 8601 | |

## 5. `Budget`

```json
{
  "id": "bud_total_default",
  "categoryId": null,
  "month": null,
  "amount": 1500000
}
```

| 필드 | 타입 | 규칙 |
| --- | --- | --- |
| `id` | 문자열 | 고유 |
| `categoryId` | 문자열 \| `null` | `null`이면 월 전체 예산. 값이 있으면 지출 카테고리 ID. |
| `month` | `"YYYY-MM"` \| `null` | `null`이면 매달 적용하는 기본 예산. 값이 있으면 그 달에만 적용(기본 예산보다 우선). |
| `amount` | 정수 | 원 단위, 1 이상 |

- `(categoryId, month)` 조합은 중복될 수 없다.
- 적용 예산 찾기: 해당 월 예산 → 없으면 기본 예산 → 없으면 예산 없음.

## 6. 가져오기(복원) 검증 규칙

순서대로 검사하고, 하나라도 실패하면 기존 데이터를 건드리지 않고 한국어 오류를 보여 준다.

1. JSON 파싱 가능 여부 → "올바른 JSON 파일이 아닙니다."
2. `app === "budget-book"` → "가계부 백업 파일이 아닙니다."
3. `schemaVersion`이 정수이고 현재 버전 이하 → 더 크면 "더 새로운 버전의 앱에서 만든 파일입니다. 앱을 업데이트해 주세요."
4. 현재 버전보다 낮으면 마이그레이션 함수를 차례로 적용(v1→v2→…).
5. 필드 타입·범위 검사(위 표의 규칙). 금액이 정수가 아니면 거부.
6. 참조 무결성: 모든 `categoryId`가 존재, 거래 유형과 카테고리 유형 일치, ID 중복 없음.
7. 통과하면: 기존 데이터를 `budget-book:backup:before-import`에 저장 → 새 데이터로 교체.

## 7. 버전 관리와 마이그레이션

- 구조 변경 시 `schemaVersion`을 올리고 `migrations[n]`(v n → v n+1) 함수를 추가한다.
- 앱 시작 시 저장된 데이터의 버전이 낮으면 자동 마이그레이션 후 저장한다(마이그레이션 전 자동 백업).
- 마이그레이션마다 테스트를 작성한다.

## 8. CSV 내보내기 형식

- 인코딩 UTF-8 + BOM, 줄바꿈 CRLF, 쉼표 구분, 필요 시 큰따옴표로 감쌈.
- 헤더: `날짜,유형,카테고리,금액,메모`
- 예: `2026-12-13,지출,식비,12500,점심 김치찌개`
- 수식 주입 방지: 메모가 `= + - @`로 시작하면 앞에 `'`를 붙인다.

## 9. 샘플 데이터

`samples/sample-data.json`에 가상의 샘플 데이터가 있다. 실제 가계부 데이터는 저장소에 커밋하지 않는다.

- `samples/sample-2026.json`: 테스트용 2026년 가상 데이터. 1~12월 매달 지출 100건(총 1,200건, 기본 지출 카테고리 10개 모두 사용), 수입 26건(급여·상여·부수입·이자·용돈), 예산 6개(월 전체 기본 250만 원, 12월 280만 원, 식비·카페·교통·문화 카테고리 예산). 몇몇 달은 예산을 넘도록 만들어 초과 알림도 확인할 수 있다.
- 다시 만들기: `node scripts/generate-sample-2026.mjs` (고정 시드라 항상 같은 결과)
- 쓰는 법: 앱 '백업' 탭 → 백업에서 복원 → 파일 선택 → 복원하기. 복원 직전 데이터는 자동 백업본으로 남는다.
