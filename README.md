# Interior Shopping

인테리어 이미지의 핫스팟과 실제 상품 구매 링크를 연결하는 Next.js 기반 큐레이션 서비스입니다.

## 로컬 실행

```bash
pnpm install
pnpm dev
```

관리자 화면은 `/admin`에서 접근합니다.

## 환경 변수

`.env.example`을 `.env.local`로 복사한 뒤 실제 값을 입력합니다.

```env
ADMIN_ID=admin
ADMIN_PASSWORD=replace-with-a-strong-password
SESSION_SECRET=replace-with-a-long-random-secret
NEXT_PUBLIC_SITE_URL=https://your-domain.example
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-server-only-service-role-key
SUPABASE_STORAGE_BUCKET=cms-assets
```

`SESSION_SECRET`은 충분히 긴 무작위 문자열을 사용해야 합니다. `.env.local`은 Git에 포함되지 않습니다.

## Netlify 무료 배포

1. Netlify 팀의 Usage & billing에서 **Free**를 확인합니다. 유료 체험과 업그레이드 없이 배포합니다.
2. GitHub 저장소를 가져옵니다. 검토 브랜치로 시범 운영하는 동안 배포 브랜치는 `codex/roomview-conversion-stats`를 선택합니다. 빌드 설정은 `netlify.toml`을 사용합니다.
3. 기존 룸뷰 Supabase 프로젝트의 연결 정보와 관리자 환경 변수를 Netlify 프로젝트의 환경 변수에 등록합니다. `SUPABASE_SERVICE_ROLE_KEY`에는 Netlify용 Supabase 서버 키(`sb_secret_…`)를 비밀 변수로 저장합니다. `SUPABASE_STORAGE_BUCKET`은 기존 버킷이 기본값인 `cms-assets`와 다를 때 지정합니다. `NEXT_PUBLIC_SITE_URL`을 지정할 경우 새 운영 주소를 사용합니다.
4. 기존 Supabase 프로젝트에서 전환 통계 마이그레이션을 적용한 뒤 배포합니다. 새 주소에서 기존 공개 콘텐츠와 이미지, 관리자 로그인, 구매 링크 클릭 및 전환 통계를 확인합니다.

두 서비스 모두 무료 플랜이면 추가 구독 없이 운영할 수 있습니다. Netlify Free의 월간 한도와 Supabase Free의 전송량·저장량은 각각 집계됩니다.

## 기존 Vercel 배포 설정

1. Vercel에서 이 GitHub 저장소를 Import합니다.
2. Framework Preset은 `Next.js`, Package Manager는 `pnpm`을 사용합니다.
3. 위 일곱 개의 환경 변수를 Production, Preview, Development 환경에 등록합니다.
4. 배포 후 `NEXT_PUBLIC_SITE_URL`을 실제 Production 도메인으로 갱신하고 다시 배포합니다.

### Supabase CMS 영구 저장소

Supabase 환경변수가 있으면 CMS 데이터는 Supabase Postgres, 업로드 이미지는 `cms-assets` Storage 버킷에 영구 저장됩니다. 환경변수가 없는 로컬 개발 환경에서는 기존 JSON 저장 방식을 그대로 사용할 수 있습니다.

새 Supabase 프로젝트의 SQL Editor에서 다음 마이그레이션을 한 번 실행합니다.

```text
supabase/migrations/20260820000100_cms.sql
```

마이그레이션은 `categories`, `projects`, `project_images`, `hotspots`, `site_settings` 테이블, 원자적 저장 함수 `cms_replace`, 공개 이미지 버킷을 생성하고 현재 샘플 콘텐츠를 넣습니다.

Netlify와 Vercel에서는 Supabase 연결이 빠지면 저장과 공개 데이터 API가 연결 오류를 반환합니다.

### 권장 영구 저장 구조

- Supabase Postgres: `categories`, `projects`, `project_images`, `hotspots`, `site_settings`
- Supabase Storage: 원본 이미지, 로고, 파비콘, OG 이미지
- DB에는 이미지 바이너리 대신 Storage의 공개 URL과 파일 메타데이터만 저장
- 프로젝트·이미지·핫스팟 순서는 각각 `sort_order` 정수 컬럼으로 관리
- 관리자 계정은 배포 호스트의 환경 변수 `ADMIN_ID`, `ADMIN_PASSWORD`에서 관리
- Supabase Service Role Key는 서버 Route Handler에서만 사용하고 `NEXT_PUBLIC_` 접두사를 사용하지 않음

### 관리자 전환 통계

기존 Supabase 프로젝트의 SQL Editor에서 `supabase/migrations/20261201000100_roomview_analytics.sql`을 한 번 실행합니다. 기존 CMS 마이그레이션은 다시 실행할 필요가 없습니다. 기존 서버용 Supabase 환경 변수를 사용합니다.

관리자로 로그인해 **전환 통계**를 열면 한국 시간 기준 최근 7일·30일의 방문 세션, 공간 열기, 상품 팝업 열기, 구매 링크 클릭을 볼 수 있습니다. 일반 상품 목록에서 구매 링크로 바로 이동하는 경우도 집계합니다. 외부 캠페인에서 룸뷰로 들어오는 링크에는 `utm_source=youtube&utm_campaign=moa-video-01`처럼 채널과 캠페인 코드를 붙일 수 있습니다. 최근 방문 흐름은 브라우저 탭에서 생성한 세션을 기준으로 표시합니다.

직접 연결된 스마트스토어 상품 URL에 유입 태그가 설정되어 있지 않으면 `nt_source=roomview`, `nt_medium=website`, `nt_detail=<핫스팟 ID>`를 추가합니다. 실제 주문과 판매 성과는 스마트스토어 방문 리포트에서 확인합니다.

이름·연락처·검색어·전체 방문 URL은 이벤트에 넣지 않습니다. 하루 5,000개, 세션당 120개까지 저장합니다. 최근 30일보다 오래된 기록은 다음 날 이후 첫 수집 시 정리합니다. Netlify와 Vercel 미리보기의 방문은 집계하지 않습니다. 별도 분석 서비스를 구독할 필요는 없으며, 운영 호스팅 요금제와 기존 저장소 사용량은 배포 전에 확인합니다.

## 배포 전 체크리스트

- [x] Next.js App Router 프로덕션 빌드 통과
- [x] `/admin` 서버 세션 검사 및 비로그인 로그인 화면
- [x] 관리자 API와 이미지 업로드 API의 401 보호
- [x] HttpOnly, SameSite=Strict, Production Secure 세션 쿠키
- [x] 관리자 ID·비밀번호·세션 키 환경변수 필수화
- [x] `.env` 및 CMS 런타임 데이터 Git 제외
- [x] Vercel용 pnpm/Sharp 설치 설정
- [x] `vercel.json`의 Next.js build/install 명령 확인
- [x] Supabase DB 저장 계층 및 스키마 구현
- [x] Supabase Storage 업로드 계층 구현
- [ ] Production 환경변수 등록
- [ ] 실제 도메인으로 `NEXT_PUBLIC_SITE_URL` 설정
- [ ] Preview 배포에서 로그인·저장·업로드 통합 테스트

## 검증

```bash
pnpm build
```
