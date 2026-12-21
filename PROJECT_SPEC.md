# SUGARFREEHOUSE 프로젝트 마스터 설계도 & 개발 계획서

아래 내용은 전체 아키텍처, 구현 완료된 OS 기능, 신규 1·2층 평면도, 대형 아카이브 팝업 규격, 실시간 상태·위치 연동, 터치 이동 사양, 3D 최적화 규칙, 단계별 개발 순서까지 대화에서 논의된 모든 요구사항을 통합 정리한 최종 마스터 스펙입니다.

---

## 0. 현재 진행 현황 & 다음 할 일 *(매 기능 완료 · 커밋 시 최상단 갱신)*

> **마지막 업데이트**: 2026.12.21 (KST) · **현재 단계**: **1단계 — 내부 대형 아카이브 UI 제작 (3 / 9 완료)** · **저장 방식**: 로컬 `localStorage` 임시 운영 (UUID · 쓰기 실패 롤백 · `Merge` JSON 백업/복구 적용)

### ✅ 완료된 작업
- **0단계 · 메인 OS 데스크톱 뼈대 & 위젯**
  - [x] 글래스모피즘 OS 레이아웃(`DesktopBackground`, `TopBar`, `BottomTaskbar`), EN/KO/JP 통일 폰트 스택, Safari 호환성
  - [x] `About me` (`Online · Kr` 슬롯), `Calendar · Weather` (서울 Open-Meteo 실시간 날씨 + 공개/비공개 일정 분리), `Guestbook` (파란 유리 사과 + 대댓글 + 관리자 단독 삭제), `Updates` (로컬 Git 실시간 로그 + `+5` 더보기), `Music` (MP3 6곡 HTML5 플레이어)
  - [x] `Owner Mode` 자물쇠 뼈대 + `Export JSON` / 안전 병합(`Merge`) `Import JSON` 백업·복구 + 용량 초과 경고 토스트
- **1단계 · 내부 대형 아카이브 UI (완료 3종)**
  - [x] `1F Lounge · TV` — **영화 감상 기록 (`Cinema Archive`)** (`Watched`/`Watchlist`, 연도·무드 태그, 재관람 `↻ ×N`, 상세 주얼케이스 포스터 `object-contain`)
  - [x] `2F Study · Bookshelf` — **독서 기록 (`Reading Archive`)** (`Finished`/`Reading`/`To Read`, `Index`↔`Shelf` 유리 책등 뷰, 밑줄 인용구, 재독, 원클릭 상태 전환)
  - [x] `1F Dining · DiningTable` — **먹은 거 · 카페 (`Dining Archive`)** (`Visited`/`Want to Try`, `Cards`↔`Index` 뷰, 카테고리·지도 링크·재방문)
- **보안 · 안정성 사전 보강 (1호점 1·2차 교차검증 반영)**
  - [x] `localStorage` 쓰기 실패 시 상태 롤백 & `Import JSON` 스냅샷 원자 롤백 + `id` 기준 중복 방지 `Merge`
  - [x] 이미지 업로드 SVG/URL 차단, 10MB 제한, EXIF 제거, 투명 PNG 흰 배경 보정, 인라인 에러 표시, 깨진 이미지 `onError` 폴백
  - [x] `next 16.5.3` / `react 19.3.1` (`npm audit` 취약점 0건), Git `noreply` 공식 이메일 설정 완료

### 🔜 다음에 할 일 (순서대로)
1. **1단계 · 남은 내부 아카이브 UI 제작 (6종)**
   - [ ] **`1F KitchenBar` — 내 레시피 북 (`My Recipes`)** *(다음 진행 예정)*: 재료 체크리스트 + 단계별 레시피 + 조리시간/완성 사진
   - [ ] `1F PowderVanity` — **뷰티 · 향수 & 루틴 (`Beauty & Scent`)**
   - [ ] `2F WorkDesk / Monitor` — **작업물 · 스크랩북 (`Scrapbook / Works`)**
   - [ ] `2F Closet / DressMirror` — **위시리스트 & 룩북 (`Wishlist & Lookbook`)**
   - [ ] `2F Bed` — **짧은 일기 · 꿈 기록 (`Night Notes`)**
   - [ ] `1F/2F Central Hall` — **통합 아카이브 디렉토리 런처 (`Central Hall Directory`)**
2. **2단계 · 메인 화면 비주얼 완성** *(병행 가능)*
   - [ ] 실제 배경 이미지, 상단 `SUGARFREEHOUSE` 로고 이미지, `About me` 프사 이미지 교체
3. **3단계 · Three.js 3D 뷰어 · 터치 이동 · 블렌더 `.glb` 연동**
   - [ ] `src/config/houseConfig.ts` 분리 세팅, 1인칭 포인트 이동, 가구 클릭 시 3D 좌상단 미니 창 축소 + 렌더링 일시 정지, `PoolWater` 셰이더 & 360° Skybox
4. **4단계 · 1호점 실배포 (Vercel `icn1` + Supabase `ap-northeast-2` + Cloudflare R2 일원화)**
   - [ ] Supabase Auth + RLS + 전 아카이브 DB 이관(시드 UUID 정규화) + 실시간 `Online · Kr/Jp` Heartbeat + 방문자 RPC + 방명록 Turnstile/Rate Limit
   - [ ] MP3·GLB·아카이브 이미지 전부 R2 이관(`1080px` WebP, Magic Bytes 검증, \$1 청구 알림) + Private GitHub PAT/CDN 캐싱/본문 필터링 + `next.config.ts` 보안 헤더
5. **5단계 · 2호점 (`my-cyworld-chat`) & 2F `SecretPortal` 연결**
   - [ ] 별도 폴더·저장소·Vercel·Supabase 프로젝트로 비밀 AI 채팅방 분리 구축

---

## 1. 프로젝트 개요 및 시스템 아키텍처

프루티거 에어로(Frutiger Aero) + Y2K 데스크톱 OS(`SUGARFREE OS`) + 현대 애플 글래스모피즘 감성의 2층 곡선형 유리 비치 빌라를 웹 3D로 구현하고, 보안을 위해 공개 아카이브(1호점)와 비밀 AI 채팅방(2호점)을 완전히 분리해 운영하는 2-사이트 구조입니다.

### 비주얼 & 타이포그래피 원칙
- **컬러 밸런스**: 투명 유리/화이트 중심 + 맑은 하늘·아쿠아 블루 + 연두·그린 포인트, 초투명 에지투에지 상하단 바
- **UI 언어**: 전체 UI 텍스트 **100% 영어** 유지 *(단, 음악 트랙 원제·아티스트는 일본어 곡의 경우 원제/원곡가수 일본어 표기)*
- **다국어(영어·한글·일본어) 통일 폰트 규칙 *(필수 엄수)***:
  - 모든 폰트 스택은 **영어(Latin) · 한글(KO) · 일본어(JP) 3개 언어 모두 통일된 톤으로 렌더링**되도록 구성한다.
  - 디스플레이/타이틀/큰 숫자: `Instrument Serif` (로컬 셀프 호스팅) + **`Noto Serif KR` / `Noto Serif JP`** (400)
  - 본문 UI: `DM Sans` (로컬 셀프 호스팅, Light 300 중심) + **`IBM Plex Sans KR` / `IBM Plex Sans JP`** (300/400/500)
  - 고정폭/주소란/시계/태그: `IBM Plex Mono` (로컬 셀프 호스팅, Light 300 중심) + **`IBM Plex Sans KR` / `IBM Plex Sans JP`**
- **이미지 비율 보존 규칙 *(필수 엄수)***:
  - 포스터·스크랩 등 업로드 이미지가 프레임 비율과 맞지 않을 때 임의로 늘리거나 잘라내지 않고 **`object-contain`으로 원본 비율을 그대로 유지**하며 여백(상하/좌우 유리 프레임 여백)을 둔다.

### 기술 스택 및 6종 파이프라인

| 구역 | 도구 | 역할 및 연동 방식 |
| --- | --- | --- |
| **로컬 (MacBook)** | **Blender** | 2층 빌라·수영장·가구 3D 모델링 후 단일 `.glb` 파일로 내보내기 |
| **로컬 (MacBook)** | **Antigravity** | Next.js 16 (App Router) + Tailwind CSS v4 + Three.js 프론트엔드/백엔드 및 인터랙션 구현 |
| **클라우드 (코드)** | **GitHub** | 비공개(Private) 저장소 2개 운영 (`realtimeotome/sugarfreehouse` 등), 코드 백업 및 버전 관리 |
| **클라우드 (배포)** | **Vercel** | GitHub 연동 자동 배포(1분 내 반영), 리전 **`icn1` (Seoul)** 고정, 국가 코드 헤더(`x-vercel-ip-country`), 서버 전용 환경변수 보관 |
| **클라우드 (DB/Auth)** | **Supabase** | **1호점·2호점 별도 프로젝트 2개 완전 분리**(무료 2개 한도 활용, 리전 **`ap-northeast-2` Seoul** 고정), 신형 키(`sb_publishable_*` / `sb_secret_*`), 관리자 Auth + RLS |
| **클라우드 (에셋)** | **Cloudflare R2** | **4단계부터 MP3(30.7MB)·`.glb`·아카이브 이미지 전용 저장소**로 사용 (무료 10GB, Egress 0원 → Vercel 100GB·Git 용량 보호) |

### 2개 사이트 완전 분리 규칙

* **1호점 — 공개 아카이브 (`SUGARFREEHOUSE`)**
  * 현재 로컬 웹 폴더 그대로 유지 (`GitHub Repo 1 → Vercel URL 1`)
  * 누구나 접속해 바탕화면·3D 집 구경·아카이브 열람 및 방명록 작성 가능
  * 아카이브 글쓰기·수정·삭제·즐겨찾기·재관람 기록은 **관리자 로그인(`Admin Mode`) 시에만 노출 및 활성화**
  * 관리자 로그인 상태일 때만 집 안 지정 위치(또는 비밀 오브젝트)에 **2호점으로 이동하는 비밀 포털 버튼** 노출
* **2호점 — 비밀 AI 채팅방 (`my-cyworld-chat`)**
  * 별도 로컬 폴더 유지 (`GitHub Repo 2 → Vercel URL 2`, 1호점 폴더와 절대 혼합 금지)
  * 접속 즉시 비밀번호 잠금 화면 표시, 인증 통과 시에만 채팅방과 대화 로그 접근 가능
  * 입장 비밀번호와 AI API 키(LinkAPI, OpenRouter 등)는 `.env.local`과 Vercel 환경변수에만 저장(GitHub 업로드 금지)

---

## 2. 메인 OS 데스크톱 (`SUGARFREE OS / Desktop`) 기능 사양

### 구현 완료된 기본 위젯 & 크롬
- **배경 (`DesktopBackground`)**: 커서 따라오는 은은한 글로우(유휴 시 rAF 자동 정지) + 실제 배경 이미지 연결 시 임시 안개 블러 자동 해제 구조
- **상단바 (`TopBar`)**: `SUGARFREE OS / Desktop`, 방문자 수(`VISITOR 0000x` → 추후 Supabase 실제 집계 전환), 관리자 로그인 자물쇠(`🔒`/`🔓`), `X` 월페이퍼 감상 모드 토글
- **하단 작업표시줄 (`BottomTaskbar`)**: Safari 호환 광택 초록 `Start!` 버튼 | 주소란(`C:\SugarFreeHouse\Main` ↔ `\House`) | 실시간 시계(`HH:MM`)
- **좌측 위젯**:
  - `About me`: 네모 프사 슬롯 + 소개 문구 + 실시간 **`Online · Kr` ↔ `Offline`** 상태 표시
  - `Calendar · Weather`: 서울 실시간 날씨(Open-Meteo API) + 팝업 내 캘린더↔날씨 슬라이드 전환 + 날짜별 24시간제 일정 등록 (**공개/비공개 일정 분리**: 비공개 일정 및 추가/삭제는 관리자 로그인 시에만 표시)
  - `Guestbook`: 파란 유리 사과 PNG 아이콘(아이폰 세로 화면에서는 네모 위젯 하단 배치) + 방명록 & 대댓글 (**삭제는 관리자 단독 권한**)
- **우측 위젯**:
  - `Updates`: Git/GitHub 실제 커밋 내역(KST `YYYY.MM.DD HH:MM`), 5개 초기 표시 + `+5` 더보기
  - `Music`: HTML5 MP3 6곡 플레이어(`preload="none"`, 시크바, 볼륨, 이퀄라이저 애니메이션)

### 실시간 온라인/오프라인 중계 & 국가 위치 자동 연동 (Supabase + Vercel 단계에서 적용)
- **실시간 온라인/오프라인 중계 (세션별 60초 Heartbeat + 90초 만료)**:
  - 관리자 인증이 검증된 서버 API(`/api/presence/heartbeat`)에서만 `owner_presence` 테이블의 내 `session_id` 행을 60초마다 갱신 (`document.hidden` 시 백그라운드 전송 정지)
  - 여러 기기/탭 중 하나를 닫아도 나머지 활성 세션이 있으면 `Online` 유지, 모든 탭이 닫히거나 강제 종료되면 **90초 후 자동 `Offline`** 전환
  - 방문자는 60초 폴링(또는 단일 구독)으로 부하 없이 실시간 상태 확인 (일반 방문자의 상태 위조 원천 차단)
- **접속 국가 자동 표시 (`Kr`, `Jp`, `Us` 등 — 항상 표시)**:
  - GPS 권한 팝업 없이 서버 API가 Vercel 요청 헤더 `x-vercel-ip-country`(2글자 국가 코드)를 직접 읽어 저장
  - 일본에서 로그인·접속하면 **`Online · Jp`**, 한국에서는 **`Online · Kr`**로 모든 방문자 화면에 자동 반영 (정확한 주소 미저장)

---

## 3. 최종 확정 건축 설계도 (신규 1F · 2F 평면도 기준)

새 평면도를 기준으로 **1층 왼쪽 보조 계단이 제거**되고 그 자리에 **욕실·파우더룸**이 배치되었으며, 1층 오른쪽 위 칸막이 방들은 탁 트인 **부엌·다이닝**으로 통합되었습니다. 1·2층 이동은 오른쪽 원통형 **나선형 계단** 하나로 통일되며, 2층 천장 유리창(유리 천창)은 **서재·작업실 상부**에 위치합니다.

### 구역별 공간 구성 및 아카이브 매핑 기준

| 층 | 구역명 | 건축 구조 (평면도 기준) | 연결할 아카이브 / 기능 |
| --- | --- | --- | --- |
| **야외** | **인피니티 풀 · 선큰 라운지 · 징검다리** | 빌라 전면 곡선형 수영장, 수면 위 원형 선큰 라운지, 징검다리 입구, 썬베드 | **1인칭 첫 스폰 지점**, 야외 전경 감상 및 1층 현관 진입 동선 |
| **1F** | **중앙 홀 · 현관 · 카운터** | 전면 양개 유리 현관문, 중앙 곡선형 카운터 | 진입 로비 + **통합 아카이브 디렉토리 런처** (`CentralCounter` — 집 안 모든 아카이브 팝업을 리스트로 띄워 바로 열기) |
| **1F** | **라운지 (거실)** | 좌측 전면 곡선 통창, 곡선형 소파, 원형 테이블, 벽면 TV | **영화 · 영상 감상 기록 (`Cinema Archive`)** (`TV`, `LoungeSofa`) — *1차 구현 완료* |
| **1F** | **욕실 · 파우더룸** | 좌측 상단 불투명 내벽 + 유리 파티션/슬라이딩 도어, 샤워부스, 세면대 | **뷰티 · 향수 & 루틴 (`Beauty & Scent`)** (`PowderVanity`) |
| **1F** | **부엌 · 다이닝** | 우측 상단 곡선형 주방 카운터(인덕션·싱크대), L자형 다이닝 테이블, 우측 곡선 창 | **먹은 거 · 카페 (`Dining Archive`)** (`DiningTable`, *1차 구현 완료*) + **내 레시피 북 (`My Recipes`)** (`KitchenBar`) |
| **1F↔2F** | **나선형 계단 타워** | 우측 하단 1~2층 관통 원통형 유리 타워 + 내부 나선형 계단 + 1층 유리 출입문 | **층간 이동 트리거** (`SpiralStairs`) |
| **2F** | **서재 · 작업실** | 좌측 곡선 책상·모니터, 창가 곡선 소파, 책장, **상부 원형 유리 천창** | **독서 기록 (`Reading Archive`)** (`Bookshelf`, *1차 구현 완료*) + **작업물 · 스크랩북 (`Scrapbook / Works`)** (`WorkDesk`, `Monitor`) |
| **2F** | **드레스룸** | 좌측 상단 불투명 외벽 + 유리 슬라이딩 도어, 곡선형 행거·수납장, 화장대 | **위시리스트 & 룩북 (`Wishlist & Lookbook`)** (`Closet`, `DressMirror`) |
| **2F** | **중앙 홀 · 라운지** | 2층 중앙 오픈 라운지, 원형 러그·테이블, 곡선형 소파, 남측 창가 플랜터 | **통합 아카이브 디렉토리 런처** + 기존 **방명록(`GuestbookObj`) · 음악(`CDPlayer`)** 재사용 |
| **2F** | **침실 · 휴식 공간** | 우측 상단 곡선 유리 파티션·슬라이딩 도어, 침대, 협탁, 암체어, 벽면 모니터 | **짧은 일기 · 꿈 기록 (`Night Notes`)** (`Bed`) + **관리자 전용 2호점 비밀 포털** (`SecretPortal`) |
| **2F** | **유리 테라스** | 2층 외곽 전체를 감싸는 곡선형 유리 난간 테라스, 좌우 야외 라운지 체어 | 야외 바다·수평선 파노라마 뷰 포인트 |

---

## 4. 내부 대형 아카이브 팝업 공통 규격

가구/오브젝트 클릭 시 화면을 거의 채우는 대형 글래스 창(`max-w-[1020px] h-[90dvh]`)으로 열리며, 메인 데스크톱 팝업보다 선명한 밝은 유리 블러(`bg-sky-50/32 backdrop-blur-[10px]`)를 사용합니다.

### 공통 원칙
- **권한 분리**: 비로그인 방문자는 열람·필터·정렬·검색만 가능 (`READ-ONLY ARCHIVE`), 관리자 로그인 시에만 `+ Log / Edit / Delete / Favorite / Rewatch` 등 쓰기 컨트롤 노출
- **일관된 무드 & 반응형 규칙**:
  - Y2K 카탈로그 인덱스 + 근미래 유리창, 부드러운 열기/닫기 애니메이션, 모든 드롭다운(정렬·포맷·카테고리·별점)은 네이티브 `<select>` 대신 커스텀 글래스 드롭다운 사용
  - 상단 타이틀바 우측(`X` 옆)에 보기 전환 아이콘 토글(`Index ↔ Shelf`, `Cards ↔ Index`) 배치
  - `YEAR` + `TAG(MOOD)` 필터 리본은 넓은 화면에서 1줄 좌·우 정렬, 가로폭이 좁아져 2줄이 되거나 `+N more` 펼침 시 자동으로 **2줄 + 좌측 정렬** 전환 (`useRibbonSingleLine`)
  - 업로드 이미지는 원본 비율 그대로 `object-contain` 표시(긴 변 최대 `540px` 경량 압축, 왜곡·강제 크롭 금지)

### 1차 아카이브: 영화 감상 기록 (`Cinema Archive` · `1F Lounge · TV`)
- **목록 구분**: `Watched`(본 영화) / `Watchlist`(보고 싶은 영화) 2개 탭, 두 탭 모두 **연도별 분류** 지원
- **포스터 노출 규칙**: 초기 목록에서는 무드를 해치지 않게 포스터를 띄우지 않고 깔끔한 텍스트 인덱스로 표시, **개별 영화 클릭 시에만** 왼쪽 유리 주얼케이스 포스터(`object-contain`) + 오른쪽 긴 감상 줄글 표시
- **필터 & 정렬**: 본 순서순(최신/오래된순) · 별점순(높은/낮은순) 정렬, 즐겨찾기(`Favorites`) 필터, 검색창, **무드/분위기 태그**(기본 10종 + 사용자 커스텀 태그 영구 저장 + 접기/펼치기 필터)
- **재관람 기록**: 2회 이상 관람 시 `↻ ×2`, `↻ ×3` 뱃지 표시 및 원클릭 `+1 Rewatch`

### 2차 아카이브: 독서 기록 (`Reading Archive` · `2F Study · Bookshelf`)
- **목록 구분**: `Finished`(완독) / `Reading`(지금 읽는 중) / `To Read`(읽고 싶은 책) **3개 탭**, 연도별 자동 분류
- **2가지 뷰 모드 (`Index` ↔ `Shelf`)**:
  - `Index`: 표지 없이 깔끔한 Y2K 도서관 목록
  - `Shelf`: **쪽수(`pages`)에 비례해 책등 두께가 달라지는 반투명 유리 책장 뷰** (10종 Frutiger Aero 유리 톤 스마트 랜덤 자동 배정, 즐겨찾기 `★` 표시, 각 책등 클릭 시 바로 상세 기록 오픈)
- **기록 항목**: 제목*(유일 필수), 저자, 출판사, 쪽수, 읽은 형태(`Paper` / `e-Book` / `Audio` / `Library Loan`), 별점(선택), 재독(`↻ ×N` + 원클릭 `+1 Reread`), 즐겨찾기, 태그(기본 10종 + 영구 커스텀 태그 + 접기/펼치기), **밑줄 문장(`Favorite Quote`)** 세리프 유리 인용구 박스, 표지(`object-contain`), 긴 감상 줄글
- **원클릭 상태 전환 (관리자 전용)**: `Start Reading`, `Finish Book` 버튼으로 상태 즉시 이동
- **우상단 헤더 뷰 전환**: `Index` ↔ `Shelf` 전환 버튼을 상단 타이틀바 `X` 옆 아이콘 세그먼트로 배치

### 3차 아카이브: 먹은 거 · 카페 (`Dining Archive` · `1F Dining · DiningTable`)
- **목록 구분**: `Visited`(방문·먹은 기록) / `Want to Try`(가보고 싶은 곳) 2개 탭, 연도별 자동 분류
- **2가지 뷰 모드 (우상단 헤더 `Cards` 기본 ↔ `Index`)**:
  - `Cards` *(기본)*: `object-contain` 유리 사진 프레임 + 이름만 간결히 띄우는 미니멀 카드 그리드
  - `Index`: 사진 없이 깔끔한 메뉴판 리스트 (카테고리·재방문·별점·날짜)
- **기록 항목**: 메뉴/이름*(유일 필수), 가게명, 동네/지역, 카테고리(`Cafe`/`Meal`/`Dessert`/`Drink`/`Snack`), **지도 링크(`Open Map ↗`, 네이버/구글맵 URL)**, 별점(선택), 재방문(`↻ ×N` + 원클릭 `+1 Revisit`), 즐겨찾기, 영구 커스텀 태그, 사진(`object-contain`), 메모/감상

### 예정 아카이브 & 중앙 홀 통합 디렉토리
- **내 레시피 북 (`My Recipes`, `1F KitchenBar`)**: 재료 체크리스트 + 단계별 레시피 + 조리시간/완성 사진
- **뷰티 · 향수 (`Beauty & Scent`, `1F PowderVanity`)**: 향수·화장품·애정템 기록
- **작업물 · 스크랩북 (`Scrapbook / Works`, `2F WorkDesk / Monitor`)**: 그림·사진·영감 스크랩 갤러리
- **위시리스트 & 룩북 (`Wishlist & Lookbook`, `2F Closet / DressMirror`)**: 사고 싶은 아이템(링크·가격·구매완료) + **코디 룩북**
- **짧은 일기 · 꿈 기록 (`Night Notes`, `2F Bed`)**: 새벽 짧은 글·꿈 메모
- **중앙 홀 통합 디렉토리 (`Central Hall Directory`)**: 1F/2F 중앙 홀에서 집 안 모든 아카이브 팝업을 리스트로 한눈에 띄워 아무거나 즉시 꺼내볼 수 있는 퀵 런처

---

## 5. UI/UX 및 3D 터치·클릭 이동 사양

### 화면 전환 및 인터랙션
- **초기 진입 (`SUGARFREE OS / Desktop`)**: 중앙 빈 공간에 3D 빌라 모델 외관 전체 뷰 배치(가볍게 회전 감상 가능)
- **1인칭 탐험 진입**: 중앙 3D 빌라 또는 `Start!` 클릭 시 데스크톱 위젯이 숨겨지며 수영장·징검다리 눈높이(1인칭)로 스폰, 언제든 메인 데스크톱 복귀 가능
- **가구 인터랙션**: 터치 가능한 가구 위에 은은한 글로우/인터랙션 표시 → 클릭/터치 시 **3D 뷰포트가 화면 왼쪽 위 미니 창으로 부드럽게 축소**되고 해당 대형 아카이브 팝업 오픈

### 포인트 앤 클릭 / 터치 이동 스펙 (`src/config/houseConfig.ts` 분리)
- **시점 회전**: PC 마우스 드래그 / 모바일 한 손가락 터치 드래그 360° 둘러보기
- **공간 이동**: 바닥 반투명 물방울/링 핫스팟(Waypoint), 슬라이딩 도어, 나선형 계단, 2층 테라스 포인트 클릭/터치 이동
- **분리 설정 상수**: `CAMERA_CONFIG`(`moveDuration`, `moveEasing`, `rotateSensitivity`, `enableHeadBob`), `waypoints`, `INTERACTIVE_OBJECTS`(블렌더 영어 이름 ↔ 아카이브 팝업 매핑표)

---

## 6. 블렌더 → 웹(`.glb`) 제작 및 M1 Air · iPad Air 성능 최적화 규칙

- **단일 `.glb` 통합 & 용량 목표**: `sugarfree_house.v{N}.glb` (파일명 버전/해시로 브라우저 캐시 갱신, **8~15MB 이하** 목표, 4단계부터 **Cloudflare R2** 서빙)
- **압축 파이프라인 분리**: **Draco**는 3D 메시만 압축하고 텍스처는 압축하지 않으므로, 텍스처는 반드시 **KTX2(Basis Universal) 또는 1K 이하 WebP**로 별도 최적화. Draco/KTX2 WASM 디코더는 외부 CDN 장애 방지를 위해 `public/draco/`에 셀프 호스팅
- **영어 네이밍 & 자동 검증**: 클릭 대상 오브젝트(`PoolWater`, `Glass_1F`, `SpiralStairs`, `Bookshelf`, `TV`, `DiningTable`, `KitchenBar` 등)는 `Ctrl+J` 병합에서 제외하고 영문 PascalCase 유지. 빌드 전 `.glb` 내부 노드명을 `houseConfig.ts`와 대조하는 자동 검증 스크립트(`scripts/check-glb-nodes.mjs`) 운영
- **유리 재질 & 셰이더**: Z-fighting 방지 안쪽 오프셋 + 가벼운 `Alpha + Blended` 반투명 유리(무거운 실시간 굴절 `transmission` 금지), `PoolWater` 평면 1장 셰이더, 360° Skybox(2K Equirectangular 1장)
- **M1 MacBook Air 8GB · iPad Air Safari 최적화**:
  - 전체 삼각형 **15만~25만 이하**, Draw Call **50~80 이하**
  - `dpr` 상한 **`[1, 1.5]`** + FPS 저하 시 자동 `1.0` 하향(`PerformanceMonitor`)
  - **대형 아카이브 팝업 오픈 시 WebGL 3D 렌더링 일시 정지(`frameloop="demand"`)** — 25곳 이상 유리 `backdrop-blur`와 WebGL 동시 부하 원천 방지
  - 3D 캔버스 지연 로딩(`next/dynamic(..., { ssr: false })`), 언마운트 시 `geometry/material/texture.dispose()` 정리 및 `webglcontextlost` 복구 처리

---

## 7. 단계별 전체 개발 로드맵 (현재 진행 순서)

| 단계 | 작업 파트 | 세부 구현 내용 | 상태 |
| --- | --- | --- | --- |
| **0단계** | **메인 OS 데스크톱 뼈대 & 핵심 위젯** | 글래스모피즘 OS 레이아웃, 로컬 폰트 3종, 서울 날씨·캘린더 일정, 파란 사과 방명록·답글, 실시간 Git 업데이트, MP3 6곡 플레이어, 관리자 자물쇠 뼈대, Safari 호환성 | **완료** |
| **1단계** | **내부 대형 아카이브 UI 제작** *(진행 중)* | • 완료: `1F TV` 영화(`Cinema Archive`), `2F Bookshelf` 독서(`Reading Archive`), `1F DiningTable` 먹은 거·카페(`Dining Archive`)<br>• 예정: `1F KitchenBar` 내 레시피, `1F PowderVanity` 뷰티·향수, `2F WorkDesk` 스크랩북, `2F Closet` 위시리스트·룩북, `2F Bed` 짧은 일기, **중앙 홀 통합 디렉토리 런처**<br>• 임시 `House` 화면에서 인터랙티브 버튼으로 즉시 테스트 *(3D `.glb` 연결 시 임시 버튼 제거)* | **진행 중** *(영화·독서·먹은거 완료)* |
| **2단계** | **메인 화면 비주얼 완성** *(병행 가능)* | • 실제 배경 이미지 적용 (`DesktopBackground`)<br>• 상단 `SUGARFREEHOUSE` 텍스트 → 로고 이미지 교체<br>• `About me` 네모 프사 이미지 교체 | 예정 |
| **3단계** | **Three.js 3D 뷰어 · 터치 이동 · `.glb` 연동** | • `src/config/houseConfig.ts` 분리 세팅 & Placeholder 3D 뷰어 구축<br>• 1인칭 포인트 이동, 가구 터치 가능 표시, 클릭 시 3D 좌상단 미니 창 축소 + 1단계 아카이브 팝업 연결<br>• 블렌더 `.glb` 뼈대 → `PoolWater` 물 셰이더 & 360° Skybox → 가구 완성본 덮어쓰기 | 예정 |
| **4단계** | **Vercel 배포 & Supabase·R2 통합 연결 (1호점 완성)** | • **Supabase 1호점 프로젝트(`ap-northeast-2` Seoul)** + **Vercel(`icn1` Seoul)** + **Cloudflare R2(MP3·GLB·이미지)** 연결<br>• 신형 키(`sb_publishable_*` / `sb_secret_*`) 적용, 회원가입 비활성화 + `app_admins` UUID 검증 + TOTP MFA + 전 테이블 RLS(`USING`+`WITH CHECK`)<br>• 실시간 `Online · Kr / Jp` ↔ `Offline` 세션별 Heartbeat 중계<br>• 방명록 Cloudflare Turnstile + IP 해시 Rate Limit, 방문자 수 서버 RPC + 24시간 쿠키<br>• Private GitHub `Updates` 위젯용 최소권한 읽기 토큰 + 커밋 본문 필터링<br>• `next.config.ts` 보안 헤더(CSP·HSTS·nosniff·DENY), 파비콘, OG 썸네일, M1 Air·iPad Air Safari 최종 검수 | 예정 |
| **5단계** | **2호점(`my-cyworld-chat`) & 비밀 포털** | • **별도 폴더(`port 3001`, `cyworld_*` 쿠키) + 별도 GitHub + 별도 Vercel + 별도 Supabase 프로젝트(`ap-northeast-2`)**<br>• 서버 비밀번호 해시(`scrypt`/`Argon2`) 검증 + `HttpOnly/Secure/SameSite` 쿠키 + 로그인 시도 제한 + 전 API 세션 검증 + `noindex`<br>• AI API(OpenRouter ZDR 또는 공식 1차 API 권장) 호출 제한·`max_tokens`·동시요청 제한 + 업체 월간 달러 하드캡 + 킬스위치<br>• 1호점 관리자 로그인 시에만 2F `SecretPortal` 노출 (2호점 직접 URL 접속 시에도 독립 인증 필수) | 예정 |

---

## 8. 현재 UI 단계에서 보류 · 추후 백엔드/3D 단계에서 연결할 항목

현재 1단계(프론트엔드 아카이브 UI 우선 제작)에서는 브라우저 로컬 저장소(`localStorage` / `sessionStorage`) 기반으로 동작하며, UUID·쓰기 실패 시 상태 롤백·`QuotaExceededError` 경고·안전 병합(`Merge`) JSON 백업/복구(스냅샷 원복)·SVG/URL 차단·투명 PNG 흰 배경 보정·`onError` 이미지 폴백으로 사전 안전장치를 적용해 두었습니다. **앞으로 추가하는 모든 신규 아카이브 키는 반드시 `LOCAL_BACKUP_KEYS`에 등록**합니다.

| 보류 항목 | 현재 임시 처리 방식 | 추후 적용 단계 및 구현 방식 |
| --- | --- | --- |
| **영화·독서·음식·커스텀 태그·방명록·캘린더 다중 기기 동기화** | 현재 브라우저 `localStorage` 저장 (UUID + 쓰기 실패 시 상태 롤백 + `QuotaExceededError` 알림 + 안전 병합 JSON 백업/복구) | **4단계 (Supabase DB)**: `movies`, `movie_tags`, `books`, `book_tags`, `foods`, `food_tags`, `guestbook`, `guestbook_replies`, `calendar_events` 테이블로 이관 → 폰·PC·방문자 실시간 공유. *(이관 시 시드 ID `*-seed-*`는 제외하거나 새 UUID로 정규화)* |
| **포스터·표지·음식 사진·MP3·GLB 저장** | 이미지는 긴 변 540px 경량 JPEG(투명 PNG 흰 배경 보정, EXIF 제거, SVG/URL 차단, 10MB 제한, `onError` 폴백) base64, MP3는 임시 `public/audio/` | **4단계 (Cloudflare R2 일원화 — 방식 C 확정)**: MP3·GLB·**모든 아카이브 이미지를 R2 단일 저장소**(`/audio`, `/models`, `/images/...`)로 관리하고 Supabase DB에는 URL만 저장. 이미지 상한 **`1080px` WebP(품질 0.82)** 상향(MacBook Air M1·iPad Air Retina 2x 최적화) + 서버 **Magic Bytes** 검증 + 커스텀 도메인(`media.*`) `immutable` 장기 캐시 + DB 삭제 연계 고아 파일 정리 + **Cloudflare \$1 청구 알림 & 일일 업로드 제한** |
| **진짜 관리자 인증 & 서버 측 쓰기 차단** | `sessionStorage` 임시 로그인으로 UI 노출 분기 (방명록 삭제·캘린더 비공개/편집·아카이브 쓰기 잠금) | **4단계 (Supabase Auth + RLS)**: 회원가입 차단, 내 UUID(`app_admins`) + MFA, `user_metadata` 미사용, Route Handler·Server Action·RLS 3중 검증 |
| **실시간 `Online · Kr / Jp` ↔ `Offline` & 국가 자동 감지** | `About me`에 `Online · Kr` 고정 표시 | **4단계 (Vercel + Supabase)**: 관리자 인증 `/api/presence/heartbeat` (60초 갱신, 90초 만료, 멀티탭 안전) + `x-vercel-ip-country` 서버 판별 |
| **진짜 전체 방문자 수 집계** | 브라우저 세션별 로컬 카운터 (`localStorage`) | **4단계 (Supabase RPC)**: `anon` 직접 `UPDATE` 차단, `/api/visit` 24시간 `HttpOnly` 중복 방지 쿠키 + 서버 `increment_visitor_count()` RPC 호출 |
| **Private GitHub `Updates` 위젯** | 로컬 `.git` 캐싱 + 공개 GitHub API 폴백 | **4단계 (Vercel 환경변수)**: 저장소 1개 `Contents: Read-only` Fine-grained PAT(`GITHUB_UPDATES_TOKEN`) 서버 호출 + **커밋 제목만 노출(본문 `detail` 비노출, `[private]`·이메일 패턴 필터링)** + `revalidate: 300` & `s-maxage=300, stale-while-revalidate=600` CDN 캐싱 + 프로덕션 30초 폴링 제거(진입 1회 + 수동 `Refresh`) |
| **3D 가구 클릭 → 3D 좌상단 미니 창 축소 연동** | 임시 `House` 화면의 `Cinema Archive` / `Reading Archive` / `Dining Archive` 버튼으로 오픈 | **3단계 (Three.js + `.glb`)**: 블렌더 `TV`·`Bookshelf`·`DiningTable` 등 영어 명명 오브젝트 클릭 시 3D 뷰 좌상단 축소 + 렌더링 일시 정지 |
| **영화 메타데이터 자동 검색 *(선택 확장)*** | 제목·감독·연도·포스터 직접 입력/업로드 | **4단계 이후 선택**: 무료 TMDB API 연동 시 제목 검색만으로 포스터·감독·개봉연도 자동 입력 가능 |

---

## 9. 보안 · 안정성 · 비용 마스터 체크리스트 (교차검증 확정본)

### A. 권한 및 RLS 정책 기준 (4단계 Supabase 생성 시 즉시 적용)
- **공개 아카이브** (`movies`, `books`, `foods`, 태그, 위시리스트, 레시피, 뷰티, 스크랩북): `SELECT` 전체 허용 / `INSERT·UPDATE·DELETE`는 `public.is_owner()`(고정 UUID)만 허용 (`UPDATE`에 `USING` + `WITH CHECK` 모두 명시, 최소 `GRANT` 적용).
- **캘린더 (`calendar_events`) — 공개/비공개 분리**: `is_public boolean not null default true` 컬럼으로 분리해 `SELECT`는 `is_public = true OR public.is_owner()`, 쓰기(`INSERT·UPDATE·DELETE`)는 `public.is_owner()`만 허용.
- **방명록 (`guestbook`, `guestbook_replies`)**: `SELECT` 전체 허용 / `INSERT`는 Cloudflare Turnstile + IP 해시 Rate Limit + DB 글자 수 제약을 거친 서버 API 경유 / `DELETE`는 **관리자(`public.is_owner()`) 단독 권한** (공개 테이블에 IP·이메일 저장 금지).
- **완전 비공개 테이블** (`diary`, 2호점 별도 프로젝트 `ai_chat_logs`): `SELECT·INSERT·UPDATE·DELETE` 전부 관리자만 허용.

### B. 보안 헤더 & 공급망 & 로컬 개발 안전 수칙
- **Next.js / React 버전**: `next 16.5.3` / `react 19.3.1` 유지 (2026.12.15 RSC·App Router 보안 패치 반영). Middleware/Proxy 단독 권한 검사 금지(각 API·Server Action·RLS 개별 검증).
- **`next.config.ts` 보안 헤더 (4단계 배포 전 추가)**: `Content-Security-Policy`(`wasm-unsafe-eval` Draco 허용, R2/Supabase/Open-Meteo/Google Fonts 화이트리스트), `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`. 2호점은 `robots: { index: false, follow: false }` 추가.
- **환경변수 & 비밀 키 보호**: `.env*`·`.vercel` Git 제외, 비밀 키는 에이전트 채팅에 붙여넣지 않고 사용자가 `.env.local`/Vercel 대시보드에 직접 입력. 1호점(`3000`, `sfh_*` 쿠키)과 2호점(`3001`, `cyworld_*` 쿠키) 포트·쿠키·워크스페이스 완전 분리.
- **계정 & 백업**: GitHub 2FA/패스키 + Dependabot 활성화 + `noreply` 커밋 이메일 사용, iCloud 비동기화 로컬 폴더에서 개발, 무료 플랜 자동 백업 부재 대비 월 1회 JSON/DB 백업 + `.blend` 원본 외장/클라우드 별도 백업.

### C. 무료 플랜 기준 한도 및 월 고정 비용 (2026~2027 공식 요금 기준)
- **예상 고정 서버비: 월 \$0**
  - **Vercel Hobby**: Fast Data Transfer **100GB/월** + Fast Origin Transfer **10GB/월** (초과 시 자동 과금 대신 프로젝트 일시정지, Pro \$20~).
  - **Supabase Free**: 프로젝트 2개, 각 DB **500MB** / Storage **1GB** / Egress **5GB(비캐시) + 5GB(캐시)** / 7일 미활동 자동 절전 (Pro \$25~).
  - **Cloudflare R2 (Standard)**: 매월 저장 **10GB** + Class A(쓰기) **100만 회** + Class B(읽기) **1,000만 회** 무료, **Egress 영구 \$0**. *(무료 티어도 카드 등록 필수 및 초과 시 종량 과금: 저장 \$0.0185/GB·월 [2027.01 신규 기준], Class A \$4.50/100만, Class B \$0.36/100만 → **월 \$1 청구 알림 필수 설정**)*
  - **Cloudflare Turnstile**: 무료.
- **권장 소액 지출(월 1만 원 이하):** 개인 도메인 1개(월 ~1,200원, R2 커스텀 도메인 `media.*` 연결 겸용) + 2호점 본인 AI API 사용료(업체 월간 달러 하드캡 설정).

