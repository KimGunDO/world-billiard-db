# 월드당구장 — 데이터세트론 과제

비상업 과제 시연용. 실제 고객 개인정보와 영업 데이터를 입력하지 않습니다.

## 구성

- Vercel: React/Vite 반응형 웹 배포. 관리자 화면과 태블릿 화면을 제공.
- Supabase PostgreSQL: 회원·당구대·이용·상품·외상·점수·기기 등록 저장.
- Supabase Auth: 관리자 이메일 로그인, 페어링된 태블릿별 계정.
- Supabase Edge Function `billiard`: 서버 시각/권한 검증/요금 계산/업무 처리.
- Supabase Realtime: `LiveRevision` 변경 알림 후 권한에 맞는 최신 상태 조회.
- Git: 소스·DB 구조·시험 이력 버전 관리. 배포는 Vercel API로 수행하며 Git 자동 배포 연결은 별도입니다.

```mermaid
flowchart LR
 A[관리자 웹] --> E[인증·권한 확인 / Edge Function]
 T[당구대 태블릿] --> E
 E --> P[(PostgreSQL)]
 P --> R[Realtime 변경 알림]
 R --> A
 R --> T
```

## 최종 4개 업무 기능

| 기능 | 주요 테이블 | 고유 데이터 |
|---|---|---|
| 당구대 이용·점수 관리 | BilliardTable, PlaySession, Game, ScoreEvent | 이용 시각, 적용 요금, 선수 점수, 목표, 이닝 |
| 회원 관리 | Member | 이름, 연락처, 가입일, 회원 상태 |
| 상품·주문 관리 | Product, ProductOrder, OrderItem | 상품명, 가격, 주문 수량, 제공 상태 |
| 정산·외상 관리 | Payment, CreditAccount, CreditRepayment, PlaySession | 결제 수단, 외상 금액, 상환 금액 |

업무 간 회원/이용 ID는 공유하지만 전체 테이블·컬럼 집합은 일치하지 않습니다. ShopSettings, AuditEvent, AdminAccess, TabletDevice, PairCode, LiveRevision은 공통 운영·인증용 데이터입니다.

```mermaid
erDiagram
 BilliardTable ||--o{ PlaySession : uses
 Member o|--o{ PlaySession : representative
 PlaySession ||--o| Game : scoreboard
 Game ||--o{ ScoreEvent : scores
 PlaySession ||--o{ ProductOrder : orders
 ProductOrder ||--|{ OrderItem : contains
 Product ||--o{ OrderItem : item
 PlaySession ||--o| Payment : paid
 PlaySession ||--o| CreditAccount : credit
 Member ||--o{ CreditAccount : debtor
 CreditAccount ||--o{ CreditRepayment : repayments
 BilliardTable ||--o{ TabletDevice : assigned
```

상세 PK/FK/컬럼은 `database/schema.sql`, 접근 권한·트리거·기기 테이블은 `database/runtime.sql`에 있습니다.

## 시연 순서

1. 관리자는 설정한 관리자 이메일로 로그인합니다. `admin@example.com`은 예시이므로 `database/runtime.sql`과 `.env.local`의 `VITE_ADMIN_EMAIL`을 본인이 수신할 수 있는 동일한 이메일로 변경해야 합니다.
2. 관리자 화면의 ‘태블릿 관리’에서 당구대를 골라 10분 유효 일회용 코드를 발급합니다.
3. 별도 태블릿/별도 브라우저 프로필의 로그인 화면에서 코드를 입력합니다. 동일 브라우저 프로필은 로그인 저장소를 공유하므로 관리자와 태블릿을 분리하세요.
4. 태블릿에서 1~4명, 이름, 목표 점수를 입력하고 게임 시작. 서버에 이용이 생성되고 관리자에게 표시됩니다.
5. 점수 추가/빼기·선수별 점수 초기화를 시연합니다. 목표 도달은 자동 종료가 아닙니다.
6. 게임 종료 확정: 요금이 멈추고 관리자 화면에 정산 대기 표시. 실제 카드 승인 기능은 아닙니다.
7. 관리자가 즉시결제 또는 정상 회원의 외상으로 정산합니다. 정산 후 태블릿에서 다음 게임을 시작할 수 있습니다.
8. 외상 일부 상환 후 잔액, 이용 내역, 백업 파일을 확인합니다.

대대 1~5번 1,400원/10분, 4구 6~10번 1,200원/10분. 10분 단위 내림. 기본요금 3,000원에 완료된 10분마다 추가합니다. 대대 65분은 11,400원, 10분 미만은 3,000원입니다.

## 접근 제어

모든 업무 테이블에 RLS를 적용하고 브라우저 역할의 직접 조회·쓰기를 취소했습니다. 업무 처리는 인증을 확인한 Edge Function을 거칩니다. SQL 어댑터 RPC는 서버 service_role만 실행할 수 있습니다. 함수 본문에서 사용자 JWT를 검증하므로 게이트웨이의 legacy JWT 검사는 비활성입니다. 인증 없이 가능한 요청은 만료·일회용·64비트 난수로 보호된 기기 페어링뿐입니다.

태블릿 계정은 DB의 활성 기기 등록을 매 요청마다 확인하며 특정 당구대 작업만 가능합니다. 해제된 기기는 액세스 토큰이 남아 있어도 거절됩니다. 실시간 채널은 개인 정보가 없는 revision 숫자만 전달하며 등록된 사용자만 구독합니다. 브라우저에는 공개용 publishable key만 포함됩니다.

## 제한과 테스트

무료 한도를 고려한 과제용 구현입니다. 네트워크가 끊긴 상태의 점수 입력은 지원하지 않습니다. 실시간 실패 시 15초 조회로 복구합니다. 점수 충돌은 버전 검사로 거절하며 새 상태에서 다시 입력합니다. 복잡한 4구 파울/자동 판정, 자동 카메라 득점, 조명 제어, 분할 결제/환불은 범위에 포함하지 않습니다.

전체 28개 자동 테스트: 시간 경계·요금 보존, 회원 외상·상환, 중복 요청, 동시 시작·상환, 태블릿 시작·점수·종료·정산, 음수 점수·인원 검증, 응답 정보 분리. PostgreSQL 권한·트리거 검증과 배포 후 화면 확인을 별도로 수행합니다.

## 개발

저장소 루트의 [설치 및 DB 구성 안내](../README.md)를 먼저 따릅니다. `coursework/`에서 `npm ci` 후 `.env.example`을 `.env.local`로 복사하고 본인 프로젝트의 값과 관리자 이메일을 설정합니다. 개발 서버는 `npm run dev`, 빌드는 `npm run build`입니다. `http://127.0.0.1:5174`는 개발 서버를 실행한 PC에서만 열리는 주소입니다. 패키지는 버전과 lockfile을 고정합니다. DB 스키마 변경은 연결된 프로젝트에 마이그레이션으로 적용합니다. Edge Function은 `functions/billiard/` 파일을 함께 배포합니다. 서비스 키나 실데이터를 Git에 넣지 않습니다.

Supabase 이메일 로그인을 위해 Auth의 Site URL과 Redirect URLs에 최종 Vercel 주소를 등록해야 합니다. 기본 메일 발송은 제한이 있으며 무료 프로젝트는 장기간 미사용 시 일시 정지될 수 있습니다. 자동 백업은 Free에 포함되지 않아 시연 전 JSON 백업을 권합니다.
