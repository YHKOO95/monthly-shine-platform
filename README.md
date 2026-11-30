# 월간샤인 · Monthly Shine

온누리교회 여호수아 공동체 샤인그룹의 월간 카드뉴스 매거진 플랫폼입니다. `sample.zip`의 2026년 12월호 이미지 3장과 `logo/logo.png`를 사용했습니다.

## 구현한 기능

- React + TypeScript + Vite 반응형 웹
- 월별 표지 갤러리, 최신호, 연도 필터, 제목·소개 검색
- 카드 한 장당 한 페이지인 캐로셀: 스와이프, 이전·다음 버튼, 페이지 선택, 키보드 좌우 이동
- 매거진 소개, 카드별 설명과 외부 링크 버튼, 주소 복사
- `/admin`: 비밀번호 로그인, 신규 등록·수정·삭제, 임시저장·공개 전환
- 여러 이미지 업로드, 파일명 자연 정렬, 표지·페이지 순서 변경, 제목 제안
- Kotlin + Spring Boot API, JPA, Flyway DB 마이그레이션
- 로컬 H2 또는 PostgreSQL, 로컬 파일 또는 S3 호환 스토리지(Cloudflare R2)

## 로컬 실행

macOS / Linux에서 Node.js 22.12 이상만 준비한 뒤, 프로젝트 루트에서 실행하세요.

```sh
./dev.sh
```

스크립트가 패키지 설치, JDK 21 확인·다운로드, 백엔드 빌드와 실행, 프런트엔드 실행을 한 번에 처리합니다. JDK가 없으면 체크섬을 검증한 Eclipse Temurin JDK를 프로젝트의 `.local/jdk-21/`에 설치하며, 시스템 Java 설정은 변경하지 않습니다. 최초 실행에는 인터넷 연결이 필요합니다.

관리자 비밀번호는 최초 실행 시 자동 생성되어 루트의 **`.env.local`**에 저장됩니다. 파일을 열어 확인하거나 원하는 12~72바이트 비밀번호로 바꾸세요. 이 파일과 `.local/`은 Git에서 제외됩니다. `.env.local`의 설정보다 셸 환경변수가 우선하며, `ADMIN_PASSWORD_HASH`를 지정할 수도 있습니다.

- 웹: <http://127.0.0.1:5173>
- 관리자: <http://127.0.0.1:5173/admin>
- 로그: `.local/logs/backend.log`, `.local/logs/frontend.log`
- 종료: **Ctrl+C** — 함께 실행한 서버도 종료합니다.

샘플 데이터는 기본으로 등록됩니다. 빈 상태로 시작하려면 첫 실행에 `SEED_SAMPLE=false ./dev.sh`를 사용하세요. 사용 중인 포트는 자동으로 점유하지 않으며, 다른 포트가 필요하면 `PORT=8082 FRONTEND_PORT=5174 ./dev.sh`처럼 지정할 수 있습니다. 다른 디렉터리에서 스크립트의 경로를 지정해 실행해도 동작합니다.

### 직접 실행하기

각 서버를 따로 실행하려면 Node.js 22.12 이상과 JDK 21이 필요합니다. Gradle은 wrapper에 포함되어 있습니다.

터미널 1 — 백엔드:

```sh
cd backend
export ADMIN_PASSWORD='직접-정한-충분히-긴-비밀번호'
export SEED_SAMPLE=true
./gradlew bootRun
```

비밀번호는 UTF-8 기준 **12~72바이트**여야 합니다. 공용 기본 비밀번호는 없습니다. 샘플은 `SEED_SAMPLE=true`로 실행한 첫 초기화에만 등록됩니다. 이후 샘플을 삭제해도 다시 생성되지 않습니다.

터미널 2 — 프런트엔드:

```sh
cd frontend
npm ci
npm run dev
```

- 웹: <http://127.0.0.1:5173>
- 관리자: <http://127.0.0.1:5173/admin>
- API 상태: <http://localhost:8080/actuator/health>

Vite가 `/api`와 `/media`를 Spring으로 프록시합니다. 로컬 DB와 이미지는 `backend/data/`에 남습니다. `.env.example`은 설정 예시이며 Spring Boot가 `.env`를 자동으로 읽지는 않습니다. 통합 실행 스크립트는 루트 `.env.local`을 읽지만, 각 서버를 직접 실행할 때는 셸에서 변수를 export하거나 dotenv 실행기를 사용해 주세요.

백엔드 없이 화면만 확인하려면 다음처럼 **명시적인 샘플 모드**를 사용할 수 있습니다. 이 모드에서 저장·관리 기능에는 여전히 백엔드가 필요합니다.

```sh
cd frontend
VITE_DEMO_MODE=true npm run dev
```

## Docker로 PostgreSQL + 백엔드 실행

Docker Desktop을 실행한 뒤 프로젝트 루트에서 실행합니다. 비밀번호는 직접 설정하세요.

```sh
export ADMIN_PASSWORD='직접-정한-충분히-긴-비밀번호'
export POSTGRES_PASSWORD='직접-정한-데이터베이스-비밀번호'
docker compose up --build
```

별도 터미널에서 프런트엔드의 `npm run dev`를 실행합니다. PostgreSQL과 업로드 파일은 각각 named volume에 보관됩니다. 볼륨을 삭제하면 해당 데이터도 지워집니다.

## 검증

```sh
cd backend
./gradlew test bootJar
```

실제 HTTP 서버를 띄워 인증 차단, 이미지 업로드, 임시저장 숨김, 공개·수정·페이지 순서·삭제·로그아웃, 입력 검증, 로그인 시도 제한을 확인합니다. 테스트는 외부 DB 없이 H2 PostgreSQL 호환 모드를 사용합니다.

```sh
cd frontend
npm run build
# Google Chrome과 샘플 데이터가 있는 개발 백엔드를 켜 둔 상태
SHINE_E2E_PASSWORD='개발-백엔드에-설정한-비밀번호' npm run test:e2e
```

Playwright가 데스크톱과 모바일에서 읽기와 관리자 전체 흐름을 검사합니다. 관리자 테스트는 독립적인 테스트 매거진을 만들고 마지막에 삭제하므로 개발 환경에서 실행하세요. 관리자 비밀번호를 생략하면 관리자 테스트는 건너뜁니다. 스크린샷은 `frontend/test-results/`에 생성됩니다.

로컬에서 프런트엔드 빌드, 백엔드 통합 테스트 4개, 데스크톱·모바일 브라우저 테스트 4개를 통과했습니다. 실행 JAR의 첫 초기화와 재시작 후 데이터 유지도 확인했습니다. Docker 데몬과 외부 서비스 계정 연결이 없어 Docker 이미지 실행·실제 PostgreSQL·R2 연동 검증은 수행하지 않았습니다.

## 배포

**Vercel(React) + Railway(Spring Boot·PostgreSQL) + Cloudflare R2(이미지)** 구성을 권장합니다. 설정 절차와 운영 시 주의점은 [배포 가이드](docs/deployment.md)를 확인하세요.

`frontend/vercel.json`, `backend/Dockerfile`, `backend/railway.json`, `compose.yaml`, 각 디렉터리의 `.env.example`을 포함했습니다. Vercel 설정의 `YOUR-BACKEND`를 실제 Railway 도메인으로 바꾼 뒤 배포하세요. 외부 서비스 배포와 계정 연결은 아직 실행하지 않았습니다.

## API

| 메서드 | 경로 | 기능 |
| --- | --- | --- |
| GET | `/api/issues` | 공개 매거진 목록, 발행 연월 내림차순 |
| GET | `/api/issues/{id}` | 공개 매거진 상세 |
| POST | `/api/auth/login` | 비밀번호 확인, 8시간 Bearer 토큰 발급 |
| POST | `/api/admin/logout` | 현재 토큰 폐기 |
| GET | `/api/admin/issues` | 임시저장 포함 목록 |
| GET | `/api/admin/issues/{id}` | 관리자 상세 |
| POST | `/api/admin/issues` | 매거진 생성 |
| PUT | `/api/admin/issues/{id}` | 매거진 전체 수정 |
| DELETE | `/api/admin/issues/{id}` | 매거진 삭제 |
| POST | `/api/admin/assets` | multipart `file` 이미지 업로드 |

관리 API에는 `Authorization: Bearer <token>`이 필요합니다. 토큰은 브라우저 sessionStorage에 보관되며 서버에는 토큰의 SHA-256 해시만 저장됩니다. 쿠키 인증을 사용하지 않습니다. 서버 재시작 시 기존 토큰이 폐기됩니다. 운영은 단일 백엔드 인스턴스를 기준으로 하며, 다중 인스턴스로 확장하려면 세션·로그인 제한 상태를 Redis 등 공유 저장소로 옮겨야 합니다.

이미지는 JPG·PNG만 허용하며 파일당 15MB, 2,500만 픽셀 이하, 매거진당 최대 30장입니다. 공개 매거진은 이미지가 1장 이상 필요합니다. 카드마다 링크는 최대 5개이며 http(s) 주소만 저장할 수 있습니다. 이미지 교체·매거진 삭제 시 이미 업로드된 파일은 다른 편집 작업을 보호하기 위해 자동 삭제하지 않습니다. 스토리지 정리 시 DB의 참조 여부를 확인해야 합니다.

## 화면 미리보기

- [데스크톱 갤러리](docs/screenshots/gallery-desktop.png)
- [모바일 상세 보기](docs/screenshots/reader-mobile.png)
