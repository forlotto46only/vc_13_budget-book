# 가계부 (budget-book)

서버 없이 브라우저만으로 동작하는 개인 가계부 웹 앱입니다. 데이터는 브라우저(localStorage)에 JSON으로 저장되며, JSON 백업/복원과 CSV 내보내기를 제공합니다.

- 기술: Vite + React + TypeScript, 테스트는 Vitest + Testing Library
- 금액은 모두 원 단위 정수로 저장·계산합니다.

## 실행

```bash
npm install
npm run dev      # 개발 서버 (http://localhost:5173/vc_13_budget-book/)
npm test         # 테스트
npm run build    # 배포용 빌드 (dist/)
npm run lint     # 린트
```

## 배포 (GitHub Pages)

main 브랜치에 병합되면 GitHub Actions(`.github/workflows/deploy.yml`)가 테스트·린트·빌드 후 자동으로 배포합니다.

- 주소: https://forlotto46only.github.io/vc_13_budget-book/
- 처음 한 번 저장소 **Settings → Pages → Build and deployment → Source**를 **GitHub Actions**로 설정해야 합니다.
- 데이터는 방문한 브라우저의 localStorage에만 저장되며 서버로 전송되지 않습니다.

## 폴더 구조

```
src/
  lib/money.ts         금액 표시·입력·검사 (정수 원 단위)
  storage/types.ts     데이터 스키마 v1 타입
  storage/defaults.ts  기본 카테고리
  storage/validate.ts  가져오기 검증·마이그레이션
  storage/storage.ts   저장소 모듈 (화면은 이 모듈만 사용)
docs/                  기획·스키마 문서
samples/               가상 샘플 데이터
```

## 문서

- [MVP 기능 명세](docs/mvp-spec.md)
- [데이터 스키마 (v1)](docs/data-schema.md)
- [샘플 데이터](samples/sample-data.json) — 가상 데이터만 커밋합니다.
