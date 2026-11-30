# Vercel + Railway + Cloudflare R2 배포

프런트엔드는 Vercel, Kotlin Spring 서버와 PostgreSQL은 Railway, 이미지는 Cloudflare R2에 두는 구성을 권장합니다. React 정적 호스팅과 JVM 서버를 각각 지원하는 서비스에 배치하고, 이미지가 서버 재배포 후에도 유지되도록 구성했습니다.

## 1. Cloudflare R2 이미지 버킷

1. R2 버킷 `monthly-shine`을 생성합니다.
2. 해당 버킷만 읽고 쓸 수 있는 S3 API 자격 증명을 발급합니다.
3. 프로덕션용 이미지 도메인(예: `images.example.org`)을 버킷에 연결하고 공개 읽기를 활성화합니다.
4. S3 endpoint, access key, secret key, bucket, public URL을 준비합니다.

브라우저는 이미지 URL로 직접 읽고, 업로드는 인증된 Spring API를 통해 처리합니다. 따라서 브라우저에 R2 쓰기 키를 전달하거나 프런트엔드 환경변수에 넣지 않습니다. 이미지 표시에는 `<img>`를 사용하므로 현재 기능에 별도 R2 CORS 설정은 필요하지 않습니다.

R2는 공개 이미지 저장소로 사용합니다. 임시저장 매거진은 공개 목록과 상세 API에서 숨겨지지만, 이미 업로드한 이미지 주소 자체는 공개 읽기 URL입니다.

공식 문서: [R2 시작하기](https://developers.cloudflare.com/r2/get-started/), [공개 버킷·사용자 도메인](https://developers.cloudflare.com/r2/buckets/public-buckets/), [R2 요금](https://developers.cloudflare.com/r2/pricing/).

## 2. Railway에 PostgreSQL과 백엔드 배포

1. 저장소를 GitHub 등에 올린 뒤 Railway 프로젝트를 만들고 PostgreSQL 서비스를 추가합니다.
2. 같은 프로젝트에 저장소 기반 백엔드 서비스를 만듭니다.
3. 백엔드 **Root Directory를 `/backend`**로 설정합니다. Railway Config File이 자동 감지되지 않으면 `/backend/railway.json`을 지정합니다. Dockerfile은 선택된 root의 `Dockerfile`입니다.
4. 아래 환경변수를 설정합니다.

| 변수 | 값 |
| --- | --- |
| `ADMIN_PASSWORD` | 직접 만든 12~72바이트의 긴 비밀번호 |
| `ADMIN_PASSWORD_HASH` | 선택: bcrypt 해시. 설정하면 `ADMIN_PASSWORD`보다 우선 |
| `DATABASE_URL` | `jdbc:postgresql://${{Postgres.PGHOST}}:${{Postgres.PGPORT}}/${{Postgres.PGDATABASE}}` |
| `DATABASE_USERNAME` | `${{Postgres.PGUSER}}` |
| `DATABASE_PASSWORD` | `${{Postgres.PGPASSWORD}}` |
| `STORAGE_MODE` | `s3` |
| `S3_ENDPOINT` | `https://<ACCOUNT_ID>.r2.cloudflarestorage.com` |
| `S3_REGION` | `auto` |
| `S3_BUCKET` | `monthly-shine` |
| `S3_ACCESS_KEY` | R2 access key |
| `S3_SECRET_KEY` | R2 secret key |
| `S3_PUBLIC_URL` | `https://images.example.org` |
| `SEED_SAMPLE` | 운영은 `false`, 샘플을 확인하려면 첫 실행에만 `true` |

`Postgres`는 실제 Railway DB 서비스 이름으로 바꾸세요. Railway가 제공하는 `postgres://...` 형식 URL을 JDBC 설정에 그대로 넣지 마세요. 비밀번호는 URL에 끼워 넣지 않고 `DATABASE_PASSWORD`로 전달합니다. `PORT`는 Railway가 주입하며 서버가 이를 사용합니다.

5. 배포 후 Railway 백엔드 도메인을 생성하고 `/actuator/health`가 `UP`인지 확인합니다.
6. 스키마는 Flyway가 적용하고 JPA가 검증합니다. 데이터가 들어간 마이그레이션 파일을 수정하지 말고 다음 버전 SQL을 추가하세요.

Docker 이미지의 빌드 단계는 통합 테스트와 실행 JAR 생성을 수행합니다. 실제 Railway·R2 계정에 연결하는 검증은 배포 시 별도로 진행해야 합니다.

공식 문서: [Railway Spring Boot 배포](https://railway.com/guides/spring-boot), [Railway 데이터·스토리지](https://docs.railway.com/data-storage).

## 3. Vercel에 React 배포

1. `frontend/vercel.json`의 두 `https://YOUR-BACKEND.up.railway.app`를 실제 백엔드 주소로 바꾸고 커밋합니다.
2. Vercel에서 저장소를 Import합니다.
3. Root Directory: **`frontend`**
4. Framework Preset: **Vite**
5. Build Command: `npm run build`, Output Directory: `dist`, Install Command: `npm ci`
6. Node.js 24 또는 지원되는 22.12 이상을 선택합니다.
7. `VITE_DEMO_MODE`는 지정하지 않거나 `false`로 설정합니다. `true`이면 실제 등록 데이터 대신 샘플만 보여 줍니다.
8. 배포 후 `/`, `/issues/<공개 매거진 ID>`, `/admin`을 확인합니다. 상세·관리 주소 새로고침도 동작해야 합니다.

`/api/*`, `/media/*` 요청을 Vercel이 Railway에 전달합니다. 브라우저와 API 호출이 같은 출처를 사용하므로 백엔드 CORS를 열 필요가 없습니다. API Bearer 인증 헤더도 함께 전달됩니다. 원본 이미지는 R2 사용자 도메인에서 직접 제공됩니다. SPA 경로는 `index.html`로 연결합니다.

관리자 로그인 → 이미지 여러 장 업로드 → 순서 변경 → 카드 설명·링크 추가 → 임시저장 → 공개를 차례로 확인하세요. Vercel 프리뷰도 같은 백엔드 주소를 사용하므로 별도 개발 DB가 필요하면 프리뷰용 설정을 분리하세요.

공식 문서: [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite), [외부 출처로 Rewrite](https://vercel.com/docs/routing/rewrites).

## 운영과 비용

- Railway는 JVM 서버와 PostgreSQL을 함께 관리하기 쉬운 선택입니다. Hobby는 월 $5부터이며 포함 사용량을 넘는 서버·DB 리소스 비용이 추가됩니다. **전체 구성이 월 $5 고정이라는 뜻은 아닙니다.** [Railway 요금](https://docs.railway.com/pricing)
- R2는 무료 포함 사용량이 있으며 저장량과 요청량에 따라 과금합니다. 이미지 전송 요금 구조가 카드뉴스 서비스에 적합합니다. [R2 요금](https://developers.cloudflare.com/r2/pricing/)
- Vercel 요금제의 사용 조건·트래픽 범위를 확인해 선택하세요. [Vercel 요금](https://vercel.com/pricing)
- 운영 PostgreSQL은 정기 백업을 설정하세요. 이미지는 R2에 보관하며, 매거진·카드·설명·링크 메타데이터는 PostgreSQL에 보관합니다. 둘 다 있어야 복원할 수 있습니다.
- 로컬 파일 저장을 그대로 Railway에서 쓰려면 `UPLOAD_DIR`에 영구 volume을 연결해야 합니다. 기본 컨테이너 파일시스템만 사용하면 재배포 때 업로드 파일을 잃을 수 있습니다. 권장 운영 경로는 R2입니다. [Railway 영구 스토리지](https://docs.railway.com/volumes/reference)
- 현재 관리자 세션과 로그인 시도 제한은 서버 메모리에 있습니다. **백엔드 1개 replica**로 운영하며, 재시작·재배포 후 관리자는 다시 로그인합니다. 공유 세션 저장소를 도입한 뒤 다중 replica로 확장하세요.
- 로그인은 `remoteAddr` 기준 15분에 잘못된 비밀번호 8회를 제한합니다. 프록시 경유 요청은 같은 주소로 보일 수 있으므로 운영 트래픽이 늘면 신뢰할 프록시 설정과 별도 WAF 제한을 추가하는 편이 좋습니다.
- 삭제한 매거진의 업로드 파일은 자동 제거하지 않습니다. 미참조 이미지 정리는 백업 후 `image_assets`와 `cards.asset_id`의 참조 관계를 기준으로 진행하세요.

2026-11-30에 공식 문서를 확인했습니다. 실제 비용은 배포 지역, 메모리, 상시 실행 시간, 이미지 크기와 조회 수에 따라 달라집니다.
