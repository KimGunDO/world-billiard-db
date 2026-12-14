# 월드당구장 웹 응용프로그램과 데이터베이스

데이터베이스 과제 제출용 전체 소스코드입니다. 작성자: 김군도.

**현재 배포본의 소스는 `coursework/`입니다.** 루트의 `app/`, `lib/`, `worker/` 등은 초기 Sites/Cloudflare 개발본이며 함께 보존했습니다. 현재 버전을 실행하려면 루트가 아닌 `coursework`에서 시작하세요.

- 시연 사이트: https://gptzzangzzang.vercel.app
- 관리자 및 태블릿은 인증 후 접근합니다. 공개 소스 저장소가 매장 데이터 접근 권한을 제공하지 않습니다.
- 제출본은 2026-12-09 기준 소스 스냅샷입니다. 운영 연결값을 환경변수로 바꾸었으며 기존 운영 서비스는 변경하지 않았습니다. 제출 안내는 2026-12-14에 정리했습니다.

## 교수님께 드리는 확인 안내

1. 화면 시연은 위 시연 사이트를 이용합니다. 관리자 화면은 지정된 계정 인증이 필요합니다.
2. 최신 웹앱은 `coursework/src/`, 서버 업무 로직은 `coursework/functions/billiard/`, PostgreSQL 설계는 `coursework/database/`에서 확인합니다.
3. 직접 실행하려면 아래 설정을 완료해야 합니다. 운영 비밀값과 실제 회원·거래 데이터는 제출하지 않았습니다.
4. 루트의 `app/`, `lib/`, `worker/`, `drizzle/`와 루트 `package.json`은 초기 개발본입니다. 루트에서 웹앱을 실행하지 말고 `coursework/`를 사용하세요. 초기 개발본은 과거 구현과 테스트 의존성을 보존한 참고 자료입니다.

## 네 가지 업무 기능

| 기능 | 주요 테이블 |
|---|---|
| 당구대 이용·점수 관리 | BilliardTable, PlaySession, Game, ScoreEvent |
| 회원 관리 | Member, PlaySession |
| 상품·주문 관리 | Product, ProductOrder, OrderItem |
| 정산·외상 관리 | Payment, CreditAccount, CreditRepayment, PlaySession |

업무 간 이용·회원 정보를 공유하지만 전체 테이블·컬럼 집합은 서로 다릅니다.

## 코드 구성

| 위치 | 내용 |
|---|---|
| `coursework/src/` | React 관리자·회원·태블릿 화면 |
| `coursework/functions/billiard/` | Supabase Edge Function, 인증·권한·업무 처리 |
| `coursework/database/schema.sql` | PostgreSQL 업무 테이블, PK/FK, 제약조건, RLS |
| `coursework/database/runtime.sql` | 기기 연결, 관리자 권한, 실시간 알림, 트리거 |
| `tests/` | 업무·권한·충돌·요금·완납 표시 자동 테스트 |
| `drizzle/` | 초기 SQLite 구조 및 테스트 DB 구성 |
| `README-legacy.md` | 초기 개발 환경 설명 |
| `SECURITY.md` | 공개 범위와 인증·보안 설명 |

## 실행 방법

Node.js 22.13 이상과 npm을 사용합니다. DB가 필요한 기능은 본인의 Supabase 프로젝트를 설정해야 합니다.

```sh
cd coursework
npm ci
# .env.example을 .env.local로 복사한 뒤 본인 프로젝트의 값을 입력
npm run dev
```

로컬 실행 주소: http://127.0.0.1:5174

이 주소는 인터넷에 공개된 시연 주소가 아닙니다. `127.0.0.1`은 접속하는 사람 자신의 PC를 뜻하므로, 설정 후 `npm run dev`를 실행한 PC에서만 열립니다. 포트가 사용 중이면 실행 화면에 표시된 실제 주소를 확인하세요. 설치 없이 확인하려면 위 시연 사이트를 이용합니다.

```sh
npm run build
```

`VITE_` 변수는 브라우저에 공개됩니다. `VITE_SUPABASE_PUBLISHABLE_KEY`에는 공개용 키만 사용하고, service_role/secret 키는 절대 넣지 마세요. `VITE_ADMIN_EMAIL`은 화면 안내용이며 실제 권한은 서버의 AdminAccess와 이메일 확인 상태로 검증합니다.

## Supabase 구성

1. 새 Supabase 프로젝트에서 `coursework/database/schema.sql`을 실행합니다.
2. `runtime.sql`의 `admin@example.com`을 본인이 수신할 수 있는 관리자 이메일(소문자)로 바꾼 뒤 실행합니다. `.env.local`의 `VITE_ADMIN_EMAIL`에도 동일한 이메일을 입력합니다. `admin@example.com`은 예시이며 실제 로그인 계정이 아닙니다.
3. `schema.sql`에는 기본요금과 주문 상태 변경이 이미 포함되어 있습니다. `base-fee.sql`, `order-processing.sql`은 이전 버전용 변경 파일이므로 새 DB에 중복 적용하지 않습니다.
4. `coursework/functions/billiard/`를 Supabase 프로젝트의 `supabase/functions/billiard/`로 복사하여 배포합니다. 함수는 요청 JWT를 직접 검증하므로 배포 시 `--no-verify-jwt`를 사용합니다. 이 옵션만 보고 인증 검증 코드를 제거하면 안 됩니다.
5. Supabase가 Edge Function에 제공하는 `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`를 서버에서 사용합니다. 실제 값을 저장소에 넣지 않습니다.
6. Auth의 Site URL 및 Redirect URLs에 개발/배포 주소를 등록하고 관리자 이메일로 로그인합니다. 기본 발송 서비스에는 시간당 제한이 있으므로 연속 요청을 피하세요.
7. 태블릿은 관리자에서 발급한 10분 유효 일회용 코드로 연결합니다. 관리자와 태블릿은 서로 다른 브라우저 프로필이나 기기를 사용하세요.

## 요금 및 정산

- 국제식 대대 5대: 10분당 1,400원
- 일반 4구 5대: 10분당 1,200원
- 기본요금 3,000원 + 완료된 10분마다 추가(내림)
- 대대: 시작 3,000원 → 10분 4,400원 → 20분 5,800원 → 65분 11,400원
- 게임 종료 시 과금 시간을 멈추고 관리자 정산 후 이용을 마감합니다.
- 외상은 회원만 가능하며 부분 상환·완납을 지원합니다. 이용내역에는 현재 잔액에서 계산한 상환 상태를 표시합니다.
- 카드 결제는 현장 수금 기록이며 실제 카드 승인/온라인 결제 기능은 아닙니다.

## 테스트

저장소 루트에서 실행합니다. 메모리 DB를 사용하므로 운영 데이터가 바뀌지 않습니다.

```sh
node --test tests/*.test.mjs
```

28개 테스트: 요금 경계, 회원·외상·상환, 중복 요청, 동시 처리, 태블릿 권한, 주문 상태, 점수 초기화, 공 충돌, 연결 코드, 완납 표시 등을 확인합니다. 일부 초기 개발본 테스트는 기본요금이 없는 과거 정책의 회귀 테스트이며 현재 요금은 위 정책을 따릅니다.

## 공개 범위

전체 애플리케이션 소스와 DB 구조, 테스트, 의존성 잠금 파일을 포함합니다. 실제 DB 행, 회원 연락처, 로그인 토큰, 비밀 키, .env.local, 의존성 설치 폴더, 빌드 결과물과 작업 도구 상태는 포함하지 않습니다. 과거 로컬 Git 이력 대신 점검한 현재 스냅샷으로 새 저장소를 만들었습니다.

## 알려진 제한

인터넷 연결이 필요합니다. 실시간 알림 실패 시 15초 주기 조회를 병행합니다. 자동 득점 판정, 조명 제어, 환불·분할 결제와 오프라인 동작은 구현 범위 밖입니다. 프로젝트는 학습·비상업 시연 목적입니다.

## 초기 개발본 주의

루트의 초기 개발본은 보존 자료입니다. 의존성 검사에서 치명적 3건을 포함한 35건이 발견되어 실행·배포를 권장하지 않습니다. 현재 앱인 `coursework/`의 2026-12-14 의존성 재검사 결과는 0건입니다. 자세한 공개 범위와 검사 결과는 [SECURITY.md](SECURITY.md)를 참고하세요.
