# SUGARFREEHOUSE 프로젝트 마스터 설계도 & 개발 계획서

아래 내용은 전체 아키텍처, 구현 완료된 OS 기능, 신규 1·2층 평면도, 대형 아카이브 팝업 규격, 실시간 상태·위치 연동, 터치 이동 사양, 3D 최적화 규칙, 단계별 개발 순서까지 대화에서 논의된 모든 요구사항을 통합 정리한 최종 마스터 스펙입니다.

---

## 0. 현재 진행 현황 & 다음 할 일 *(매 기능 완료 · 커밋 시 최상단 갱신)*

> **마지막 업데이트**: 2026.12.26 (KST) · **현재 단계**: **1단계(11/11) · 4단계 인프라(4a Supabase · 4b R2 · 4c Vercel) + 2차 보안·백업 점검 보강 완료 🎉 → 다음: 3단계 Three.js 3D 빌라 또는 패스키 로그인** · **운영 환경**: **Vercel (`icn1` Seoul)** + **Supabase Postgres (`ap-northeast-2` Seoul)** + **Cloudflare R2 (공개/비공개 버킷 완전 분리 · 무료 10GB · Egress \$0)**

### 서비스 성격과 보안 수준 *(기준 전제)*
- **운영 목적**: 개인 백업 및 자기만족용 아카이브. 소수 지인(인스타그램 맞팔 등)에게만 공유하며 검색 노출은 원하지 않음(`noindex` 적용).
- **보안 가정 & 원칙**: 링크는 비밀이 아니므로 "누구든 주소를 알 수 있다"고 가정하되, 운영자가 직접 유지할 수 없을 정도로 복잡해지는 것을 가장 큰 위험으로 보고 대규모 공개 서비스용 장치는 `[단순화]`·`[보류]`한다.
- **재검토 트리거**: ① 링크를 인스타그램 공개 프로필·불특정 커뮤니티에 게시할 때, ② 방문자·트래픽이 눈에 띄게 증가할 때, ③ 방명록 스팸·저작권·프라이버시 문제가 발생할 때 → `[단순화]`·`[보류]` 항목을 즉시 되돌려 강화한다.

### ✅ 완료된 작업
- **0단계 · 메인 OS 데스크톱 뼈대 & 위젯**
  - [x] 글래스모피즘 OS 레이아웃(`DesktopBackground`, `TopBar`, `BottomTaskbar`), EN/KO/JP 확정 폰트 체계(디스플레이 `Instrument Serif`·`야르체`·`白光明朝` / 본문 `에스코어드림`·`Pretendard JP` / 고정폭·라벨 `감다살체 120%` · Google Fonts 제거), Safari 호환성
  - [x] 프루티거 에어로 투명 유리 커서 2종(`aero-arrow.svg` 화살표 + `aero-pointer.svg` 유리 손가락, 입력창 `I` 커서 유지·터치 자동 비활성화), 클릭 아쿠아 물결 링, 일부 핵심 오브제 전용 반투명 OS 유리 툴팁(`DesktopCursorEffects`, `data-tooltip` 기반 · 3D 오브제 재사용 가능)
  - [x] `About me` (`Online · Kr` 슬롯), `Calendar · Weather` (서울 Open-Meteo 실시간 날씨 + 공개/비공개 일정 분리, **기본값 `private`**), `MEMO.TXT` (좌클릭/터치 드래그 자유 이동·위치 기억 오로라 비눗방울 `bubble-iridescent-orb.webp` 자유 메모장 · `Pin` 고정 · 카테고리 5종 · `⌘+Enter` 즉시 저장 · **기본값 `private`** · `LOCAL_BACKUP_KEYS` 등록), `Guestbook` (좌클릭/터치 드래그 자유 이동·위치 기억 파란 유리 사과 + 대댓글 + 관리자 단독 삭제), `Updates` (로컬 Git 실시간 로그 + `+5` 더보기), `Music` (MP3 6곡 HTML5 플레이어)
  - [x] `Owner Mode` 자물쇠 뼈대 + `Export JSON` / 안전 병합(`Merge`) `Import JSON` 백업·복구 + 용량 초과 경고 토스트
  - [x] 메인 화면 일본 잡지 스타일 사용설명서 (`SUGARFREE ZINE` · `ManualModal` · `ManualIcon` + 상단바 `?` 버튼): 2쪽 펼침면 반투명 유리종이 + 뒤 페이지 비침(`透け感`) + 경량 투명 WebP 누끼 15종(`public/images/manual/`, 238KB) + 로컬 `야르체(Yareu 400)` 한글 디스플레이 + 잡지 본문 `에스코어드림 Light(300)` + 가짜 볼드 완전 제거(`500` 이하) + `P.02` 점선 리더 인쇄물 목차 + 하단 맑은 파랑 유리 알약 통일 · 독자본(`P.04` 유리 말풍선 안내, `P.05` `되는 것/안 되는 것`·보그체 `HOUSE WHISPER` 숨은 팁 8종, `P.06` 아이팟 라이브 재생, `P.07` 아쿠아 유리 취향 3문항 홀로그램 입주증) & 편집장 교정지 LV.99(`P.05` 눈금 투명 유리관 항목별 스택 용량 게이지·원클릭 JSON 백업·마지막 백업 시각, `P.07–08` 실배포 체크리스트·퀵 콘솔) 분리
  - [x] 공용 경량 WebP 사진 누끼 소재 창고 구축 (`public/images/cutouts/` 142종 `3.82MB` + `public/images/manual/` 15종 `238KB` = 총 157종 `4.05MB`, `public/images/cutouts/INDEX.md`) + 디자인 무드 레퍼런스 보관고 구축 (`docs/references/` 총 52종 `~2.65MB` — 1호점 42종 + 2호점 `chat-ref-01~10` 10종, `public/` 외부 격리)
- **1단계 · 내부 대형 아카이브 UI (전종 11 / 11 완료 🎉)**
  - [x] `1F Lounge · TV` — **영화 감상 기록 (`Cinema Archive`)** (`Watched`/`Watchlist`, 연도·무드 태그, 재관람 `↻ ×N`, 상세 주얼케이스 포스터 `object-contain`)
  - [x] `2F Study · Bookshelf` — **독서 기록 (`Reading Archive`)** (`Finished`/`Reading`/`To Read`, **기본 연속 단일 유리 책장 `Shelf`**↔연도별 `Index`, 밑줄 인용구, 재독, 원클릭 상태 전환)
  - [x] `1F Dining · DiningTable` — **먹은 거 · 카페 (`Dining Archive`)** (`Visited`/`Want to Try`, `Cards`↔`Index` 뷰, 카테고리·지도 링크 `noopener noreferrer nofollow`·재방문)
  - [x] `1F Kitchen · KitchenBar` — **내 레시피 북 (`My Recipes`)** (`My Kitchen`/`Want to Cook`, `Cards`↔`Index` 뷰, 인터랙티브 재료 체크리스트·단계별 하이라이트·`My Twist`·줄바꿈 복붙 입력·`+1 Cooked`·`noopener noreferrer nofollow` 출처 링크·`LOCAL_BACKUP_KEYS` 등록)
  - [x] `1F PowderVanity` — **뷰티 · 향수 아카이브 (`Beauty & Scent`)** (`On Shelf`/`Empties`/`Wishlist` 3탭, `Perfume`/`Skincare`/`Makeup`/`Body & Hair`/`Etc`, 심플 향 기록 `Scent`, 재구매 판정·공병 카운트 `↻ ×N`, `Cards`↔`Index` 뷰, `LOCAL_BACKUP_KEYS` 등록)
  - [x] `1F VanityMirror` — **데일리 루틴 거울 (`Daily Routine`)** (`Mirror Split` 2단 보드, `AM`/`PM`/`Daily`/`Weekly`·카테고리 분류·`Public`/`Private`(기본 `Private`) 분리, 연속 스트릭, 요일 반복, 월간 물방울 캘린더, 컨디션 1줄, `Skip` 휴식일, 인라인 카운트다운 타이머, 일회성 투두 자동 이월 + `+1d`/특정일자 직접 이동, `LOCAL_BACKUP_KEYS` 4종 등록)
  - [x] `2F WorkDesk / Monitor` — **스크랩북 (`Scrapbook`)** (**핀터레스트 `Masonry` 기본** ↔ **Are.na `Blocks` 전환**, 원본 비율 `object-contain` 무크롭, 840px 정지화상 + 1.2MB 이하 애니메이션 `GIF` Magic Bytes 검증 보존, 드래그앤드롭·`⌘V` 붙여넣기 업로드, `←`/`→` 라이트박스·`Focus View` 클린 감상, `Public`/`Private` 잠금, `LOCAL_BACKUP_KEYS` 등록)
  - [x] `2F Bed` — **밤 일기 · 꿈 기록 (`Night Notes`)** (`Diary`/`Dream`/`Thought` 3분류, **기본 `Private` 안전 잠금**, 월별 2단 리더, 밤 무드 5종, 사진 첨부 `object-contain`, 글자 수 카운트, `LOCAL_BACKUP_KEYS` 등록 · 자유 메모는 메인 데스크톱 `MEMO.TXT`로 분리)
  - [x] `2F Closet` — **옷장 · 패션 위시리스트 (`Wardrobe & Wishlist`)** (`Owned` 기본/`Wishlist` 2탭, 패션 전용 8개 카테고리, **1:1 정사각형(`aspect-square`) 옷 사진 카드 + 카드 위 원클릭 `+ Photo` / 폼 드래그앤드롭·`⌘V` 등록**, 가격·컬러/사이즈·쇼핑 링크 `nofollow`, `Cards`↔`Index` 뷰, 1클릭 구매완료 이동, `Public`/`Private` 개별 공개 전환, `LOCAL_BACKUP_KEYS` 등록)
  - [x] `2F DressMirror` — **전신 거울 룩북 (`Lookbook`)** (**사진만 딱 뜨는 순수 핀터레스트 `Masonry` 기본** ↔ `Gallery` 전환, 계절 필터, `Wearing` 줄바꿈 착용 아이템 목록, 드래그앤드롭·`⌘V` **1080px 거울샷** `object-contain` 업로드, `←`/`→` 라이트박스·`Focus View`, **새 룩 기본 `Private` 잠금 + 언제든 `Public` 공개 전환**, `LOCAL_BACKUP_KEYS` 등록)
  - [x] `1F/2F Central Hall` — **중앙 홀 통합 파일 탐색기 (`Central Hall Directory`)** (Y2K 반투명 유리 파일 탐색기 2단 구성, `C:\SugarFreeHouse\` 주소줄·`↑ Up`·검색 필터, `1F_Ground`/`2F_Upper`/`Desktop_OS` 폴더 트리 + 좌하단 실시간 미리보기 카드 + 전체 14개 위치 1클릭 순간이동)
- **4a단계 · Supabase DB · 진짜 관리자 인증 · RLS 연결 (완료 🎉)**
  - [x] `supabase/migrations/001_initial_schema.sql` 작성 및 서울(`ap-northeast-2`) Supabase DB 적용 완료 (`public.is_owner()` 단일화, 전 테이블 RLS `USING`+`WITH CHECK`, 회원가입 차단 완료 · `002_grant_service_role.sql` 서버 전용 권한 보강 패치 추가)
  - [x] 진짜 관리자 로그인(`/api/auth/session`, HTTP-only `@supabase/ssr` 쿠키 + `SUPABASE_OWNER_UID` 이중 검증), 60초 Heartbeat 실시간 `Online · Kr / Jp` ↔ `Offline`(`/api/presence`, `/api/presence/heartbeat`), 24시간 쿠키 방문자 카운터(`/api/visit`, 서버 전용 `service_role` RPC), 방명록 즉시 공개 + 서버 검증(`/api/guestbook`, 관리자 단독 삭제), 캘린더(`is_public default false`, `/api/calendar`)
  - [x] 전체 11개 아카이브 + `MEMO.TXT` 클라우드 실시간 동기화(`/api/archives/[archive]`, 쿠키 기반 RLS 직접 적용) + 자물쇠 창 1클릭 로컬→클라우드 이관(`/api/migrate-local`)
  - [x] `.env.local` Git 제외 검증 완료 + `.env.example` 템플릿 추가
- **4b단계 · Cloudflare R2 사진 · 음원 · 3D 에셋 창고 연결 (완료 🎉)**
  - [x] Cloudflare R2 버킷 2종 분리 생성(`sugarfreehouse-public` 공개용 + `sugarfreehouse-private` 완전 비공개 격리용) 및 버킷 한정 `Object Read & Write` API 토큰 발급 + 월 \$1 청구 알림 설정
  - [x] 서버 전용 R2 클라이언트(`src/lib/r2/client.ts`), 관리자 전용 업로드 API(`/api/upload`, Magic Bytes 검증 + WebP/Safari `blob.type` JPEG 폴백 1080px + 정지 ~1MB/GIF 3.5MB 상한), 비공개 사진 10분 Presigned Redirect(`/api/media/private`, 비로그인 `401` 검증 완료) 구축
  - [x] 전체 9개 사진 아카이브 모달 폴더·공개범위별 직통 업로드 연동 + 아카이브 저장/삭제 시 고아 R2 파일 자동 삭제 & `Private ↔ Public` 전환 시 버킷 간 자동 이동(`syncR2ObjectVisibility`) 적용
  - [x] MP3 6곡(30.68MB) `sugarfreehouse-public/audio/` R2 업로드 & 스트리밍 재생 검증 완료 + `.env.local` 및 Vercel 환경변수 4종 등록·재배포 완료
- **4c단계 · Vercel 첫 실배포 & Private GitHub `Updates` 연동 (완료 🎉)**
  - [x] `vercel.json` 서울 리전(`icn1`) 고정 설정
  - [x] `Updates` API(`/api/updates`) 비공개 GitHub 읽기 전용 토큰(`GITHUB_UPDATES_TOKEN`, `Contents: Read-only` 단일 저장소 스코프) 연동, 커밋 본문(`detail`) 비노출, `[private]` 커밋·이메일 자동 필터링, 5분 CDN/메모리 캐시(`s-maxage=300`) 및 프로덕션 30초 폴링 중단 적용
  - [x] Vercel 계정 연동 · 서버 환경변수 5종 등록 · 첫 프로덕션 실배포 완료 (`Updates`, 관리자 로그인, `Online · Kr` 실시간 전환, 아카이브 클라우드 동기화, 방문자 카운터 모두 정상 동작 확인)
- **보안 · 안정성 사전 보강 (1호점 1·2차 교차검증 반영 완료 🎉)**
  - [x] **2차 검증 필수 보강 (2026.12.26)**:
    - R2 아카이브 이미지 컬럼명(`photo_url`/`media_url`) 정합성 수정 + 삭제 전 다중 참조 검사 + 공개 R2 `Cache-Control: public, max-age=3600` 단축 + 공개↔비공개 버킷 이동 직후 클라이언트 URL 즉시 동기화
    - 관리자 전용 **Supabase 최신 클라우드 전체 백업 API(`/api/backup/export`)** 구축(맥북·아이패드 어디서나 최신 기록·비공개·캘린더·방명록·태그 일괄 JSON 다운로드) + 안전 병합 복구(`ignoreDuplicates: true`로 기존 최신 클라우드 기록 덮어쓰기 차단 + 실패 테이블 명시 보고)
    - 관리자 세션 쿠키 `httpOnly: true · sameSite: lax · secure(prod)` 강제 + `POST`/`DELETE` API `Origin`/`sec-fetch-site` CSRF 출처 검증 + 전 비공개/인증 API `Cache-Control: private, no-store` 명시 + `server-only` 빌드 가드 적용
    - 비공개 가능 아카이브(`diary`/`lookbook`/`closet`/`works`)의 커스텀 태그 비로그인 비노출 + 로그아웃 시 메모리 태그 초기화 + `GET`/`DELETE /api/guestbook` 쿠키 인증 클라이언트 전환 + 루틴 클라우드 저장 실패 토스트 알림 추가
  - [x] `localStorage` 쓰기 실패 롤백 + `Import JSON` 스냅샷 원자 롤백 + `id` 기준 `Merge` + 내부 URL/길이 검증
  - [x] 이미지 업로드 SVG/URL 차단, EXIF 제거, 투명 PNG 흰 배경 보정, 변환 후 결과 형식 확인 & ~1MB 상한, 인라인 에러, `onError` 폴백
  - [x] `metadata.robots` (`noindex, nofollow`) + `next.config.ts` 기본 보안 헤더(`X-Robots-Tag`, `nosniff`, `Referrer-Policy`, `X-Frame-Options: DENY`) 적용
  - [x] `.gitignore`에 `*.blend`, `*.blend1` 추가, `next 16.5.3` / `react 19.3.1` (`npm audit` 0건), 공식 Git `noreply` 이메일 설정 완료

### 🔜 다음에 할 일 (순서대로)
1. **3단계 · Three.js 3D 뷰어 · 터치 이동 · 블렌더 `.glb` 연동**
   - [ ] `src/config/houseConfig.ts` 분리 세팅, `scripts/check-glb-nodes.mjs`, 1인칭 포인트 이동, 가구 클릭 시 3D 좌상단 미니 창 축소 + 렌더링 일시 정지, `PoolWater` 셰이더 & 360° Skybox
2. **선택 편의 기능 · Touch ID / Face ID 패스키 로그인 & 개인 도메인 연결**
   - [ ] WebAuthn 패스키(`@simplewebauthn`) 추가(이메일/비번 비상 열쇠 유지, 1호점 관리자 로그인 & 2호점 입장 잠금 연동) + 원할 때 개인 도메인 Vercel 연결 + 로컬 `public/audio/` 중복 MP3 정리
3. **2단계 · 메인 화면 비주얼 마무리** *(3D 완성 후 진행 — 본인 결정)*
   - [ ] 3D 빌라 완성 후 직접 촬영한 이미지로 배경(`DesktopBackground`) 적용, `SUGARFREEHOUSE` 텍스트 로고 유지, `About me` 프사는 맨 마지막에 교체
4. **5단계 · 2호점 (`zerosugarchat`) & 2F `SecretPortal` 연결** *(상세 명세: 아래 10번 섹션)*
   - [ ] 별도 폴더(`/Users/hsuuu/Projects/zerosugarchat`)·비공개 GitHub·Vercel·Supabase 프로젝트로 완전 분리 구축 (1호점 로그인 시에만 포털 표시 + 2호점 진입 시 로그인·패스키 필수 인증, 유리 질감 배제 2001 Apple Aqua × Wii × 클래식 OS 포털, 커스텀 채팅 테마 스튜디오, Marinara 롤플레잉 핵심 독자 구현)

---

## 1. 프로젝트 개요 및 시스템 아키텍처

프루티거 에어로(Frutiger Aero) + Y2K 데스크톱 OS(`SUGARFREE OS`) + 현대 애플 글래스모피즘 감성의 2층 곡선형 유리 비치 빌라를 웹 3D로 구현하고, 보안을 위해 공개 아카이브(1호점)와 비밀 AI 채팅방(2호점)을 완전히 분리해 운영하는 2-사이트 구조입니다.

### 비주얼 & 타이포그래피 원칙
- **컬러 밸런스**: 투명 유리/화이트 중심 + 맑은 하늘·아쿠아 블루 + 연두·그린 포인트, 초투명 에지투에지 상하단 바
- **UI 언어**: 전체 UI 텍스트 **100% 영어** 유지 *(단, 음악 트랙 원제·아티스트는 일본어 곡의 경우 원제/원곡가수 일본어 표기)*
- **다국어(영어·한글·일본어) 통일 폰트 규칙 *(필수 엄수)***:
  - 모든 폰트 스택은 **영어(Latin) · 한글(KO) · 일본어(JP) 3개 언어 모두 통일된 톤으로 렌더링**되도록 구성한다.
  - 디스플레이/타이틀/큰 숫자: `Instrument Serif` (로컬 셀프 호스팅) + **`야르체(Yareu)`** (로컬 `src/app/fonts/yareu-400.woff2`, SIL OFL) + **`白光明朝(Hakkou Mincho)`** (로컬 `src/app/fonts/hakkou-mincho-400.woff2`, `3.0MB`, SIL OFL 1.1, `preload: false` 온디맨드 로드)
  - 본문 UI: **`에스코어드림(S-Core Dream)`** (EN/KO, 로컬 `public/fonts/s-core-dream-300~600.woff`, `unicode-range`로 영어·한글 전용 지정) + **`Pretendard JP`** (JP, `cdn.jsdelivr.net` 공식 동적 서브셋)
  - 고정폭/주소란/시계/태그/라벨: **`감다살체(Gamdasal)`** (EN/KO, 로컬 `public/fonts/gamdasal-400.woff2`, SIL OFL 1.1, `@font-face` `size-adjust: 120%` 광학 보정) + **`Pretendard JP`** (JP)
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
  * 접속 즉시 인증 잠금 화면 표시(**Supabase Auth MFA** 또는 **Vercel Authentication** 우선 검토 — *확인 필요: Vercel Authentication이 Hobby 프로덕션 주소까지 막는지 직접 확인*), 인증 통과 시에만 채팅방과 대화 로그 접근 가능
  * AI API는 **OpenRouter ZDR(Zero Data Retention)** 또는 공식 1차 API로 통일(환경변수 전용 저장, GitHub 업로드 금지). ZDR 사용 시 일부 모델 제한 및 웹검색·플러그인·도구는 ZDR 보호 밖이며 요청 메타데이터가 남을 수 있으므로 **도구·웹검색 기능은 끈다**. 대화 로그 보관 기간·전체 삭제 기능, AI 응답 안전 표시(이스케이프/sanitize), 세션 쿠키 서명·만료·로그아웃 시 서버 무효화를 적용한다.

---

## 2. 메인 OS 데스크톱 (`SUGARFREE OS / Desktop`) 기능 사양

### 구현 완료된 기본 위젯 & 크롬
- **배경 (`DesktopBackground`)**: 커서 따라오는 은은한 글로우(유휴 시 rAF 자동 정지) + 실제 배경 이미지 연결 시 임시 안개 블러 자동 해제 구조
- **상단바 (`TopBar`)**: `SUGARFREE OS / Desktop`, 방문자 수(`VISITOR 0000x` → 추후 Supabase 실제 집계 전환), 사용설명서(`?`), 관리자 로그인 자물쇠(`🔒`/`🔓`), `X` 월페이퍼 감상 모드 토글
- **하단 작업표시줄 (`BottomTaskbar`)**: Safari 호환 광택 초록 `Start!` 버튼 | 주소란(`C:\SugarFreeHouse\Main` ↔ `\House`) | 실시간 시계(`HH:MM`)
- **좌측 위젯**:
  - `About me`: 네모 프사 슬롯 + 소개 문구 + 실시간 **`Online · Kr` ↔ `Offline`** 상태 표시
  - `Calendar · Weather`: 서울 실시간 날씨(Open-Meteo API) + 팝업 내 캘린더↔날씨 슬라이드 전환 + 날짜별 24시간제 일정 등록 (**공개/비공개 일정 분리**: 비공개 일정 및 추가/삭제는 관리자 로그인 시에만 표시)
  - `Guestbook` & `Manual`: 파란 유리 사과 PNG 아이콘(방명록·대댓글, 삭제는 관리자 단독) + 유리 CD-ROM 설명서 아이콘(`SUGARFREE ZINE` · `ManualModal`)
- **우측 위젯**:
  - `Updates`: Git/GitHub 실제 커밋 내역(KST `YYYY.MM.DD HH:MM`), 5개 초기 표시 + `+5` 더보기
  - `Music`: HTML5 MP3 6곡 플레이어(`preload="none"`, 시크바, 볼륨, 이퀄라이저 애니메이션)

### 메인 화면 사용설명서 (`SUGARFREE ZINE` · `ManualModal`) 사양
- **진입점**: 바탕화면 유리 CD 아이콘(`ManualIcon`) + 상단바 `?` 버튼. 관리자 로그인 시 `편집장 교정지 · LV.99`로 자동 열리며 상단 `독자용 보기` ↔ `교정지 복귀` 토글 지원.
- **비주얼 규칙**: 2쪽 펼침면 반투명 유리종이 + 뒤 페이지 비침(`透け感`) + 중앙 제본 그림자 + 로컬 `야르체(Yareu 400)` 한글 타이틀 + `에스코어드림 Light(300)` 본문 + `감다살체(120%)` 라벨 + 하단 페이지 알약·취향 선택 버튼은 **맑은 파랑 유리질감**으로 통일(가짜 볼드 `600`/`700` 배제).
- **8페이지 구성**:
  - **`P.01–P.02` (표지 & 목차)**: 혼합 타이포 표지 + `( WebP )` 누끼 목차 + 모드별 파일 드롭다운(독자용 `POCKET_FILES.EXE` vs 관리자용 `DEV_BUILD_INDEX.EXE`).
  - **`P.03–P.04` (사물 카탈로그 & 공간 안내)**: 2000년대 원형 오브제 4종 카탈로그 + 2층 빌라 방 목록 + 투명 유리 말풍선(`ROOM GUIDE`, 친절한 안내 문구). *새 아카이브 추가 시 `P.04` `roomItems` 필수 동시 갱신.*
  - **`P.05–P.06` (독자본)**: 레트로 PC 말풍선 + `이 집에서 되는 것 ○ / 안 되는 것 ×` + 보그체 숨은 기능 꿀팁 8종(`HOUSE WHISPER`) + 3세대 아이팟 라이브 6곡 클릭 재생.
  - **`P.05–P.06` (관리자 교정지)**: `0%–100%` 눈금 투명 유리관 항목별 컬러 스택 용량 게이지(소수점 `%` 정밀 표시) + `LAST BACKUP` 시각 + 원클릭 `Export JSON 바로 저장 ↓` + 보안·데이터 요약표.
  - **`P.07–P.08` (독자본)**: 취향 3문항(`DRINK` / `TIME` / `ROOM`) 아쿠아 유리 선택 → 서리 걷히는 홀로그램 입주증 및 확대 팝업 + 뒷표지 가디언 참.
  - **`P.07–P.08` (관리자 교정지)**: 1~5단계 실배포 체크리스트 + 주인장 바로가기 콘솔(`Export JSON`, `Owner 복구·잠금`, `3D 빌라`, `방명록 청소`).

### 실시간 온라인/오프라인 중계 & 국가 위치 자동 연동 (Supabase + Vercel 단계에서 적용)
- **실시간 온라인/오프라인 중계 (세션별 60초 Heartbeat + 90초 만료)**:
  - 관리자 인증이 검증된 서버 API(`/api/presence/heartbeat`)에서만 `owner_presence` 테이블의 내 `session_id` 행을 60초마다 갱신 (`document.hidden` 시 백그라운드 전송 정지)
  - 여러 기기/탭 중 하나를 닫아도 나머지 활성 세션이 있으면 `Online` 유지, 모든 탭이 닫히거나 강제 종료되면 **90초 후 자동 `Offline`** 전환
  - 방문자용 API는 **`{ online, country }`만 반환**(세션 행·시각 기록 비공개)하고, 방문자 화면은 **60초 단일 폴링**으로 통일 (실시간 구독 미사용, 상태 위조 원천 차단)
- **접속 국가 자동 표시 (`Kr`, `Jp`, `Us` 등 — 항상 표시, *본인 결정*)**:
  - GPS 권한 팝업 없이 서버 API가 Vercel 요청 헤더 `x-vercel-ip-country`(2글자 국가 코드)를 직접 읽어 저장 *(로컬 개발 환경에서는 해당 헤더가 비어 있으므로 폴백 값 사용)*
  - 일본에서 로그인·접속하면 **`Online · Jp`**, 한국에서는 **`Online · Kr`**로 모든 방문자 화면에 자동 반영 (정확한 주소 미저장)

---

## 3. 최종 확정 건축 설계도 (신규 1F · 2F 평면도 기준)

> **확정 평면도 보관 파일**: [`docs/floorplans/1f-plan.jpg`](docs/floorplans/1f-plan.jpg) · [`docs/floorplans/2f-plan.jpg`](docs/floorplans/2f-plan.jpg)

새 평면도를 기준으로 **1층 왼쪽 보조 계단이 제거**되고 그 자리에 **욕실·파우더룸**이 배치되었으며, 1층 오른쪽 위 칸막이 방들은 탁 트인 **부엌·다이닝**으로 통합되었습니다. 1·2층 이동은 오른쪽 원통형 **나선형 계단** 하나로 통일되며, 2층 천장 유리창(유리 천창)은 **서재·작업실 상부**에 위치합니다.

### 1·2층 최종 공간 구성 및 아카이브 매핑 기준

| 층 | 구역 | 위치 | 파티션 · 문 구성 | 핵심 가구 · 포인트 | 연결할 아카이브 / 기능 |
| --- | --- | --- | --- | --- | --- |
| **야외** | **인피니티 풀 · 선큰 라운지** | 빌라 전면 | 곡선형 수영장, 징검다리 입구 | 수면 위 원형 선큰 라운지, 썬베드 | **1인칭 첫 스폰 지점**, 야외 전경 감상 및 1층 현관 진입 동선 |
| **1F** | **거실 · 라운지** | 왼쪽 큰 원형 | 개방형 (짧은 가벽 1면) | 곡선 소파, 유리 테이블, 러그, 벽면 TV | **영화 · 영상 감상 기록 (`Cinema Archive`)** (`TV`, `LoungeSofa`) — *완료* |
| **1F** | **욕실 · 파우더룸** | 왼쪽 위 오목부 | 불투명 내벽 + 반투명 간유리 문 | 세면대, 거울, 샤워/욕조 파티션 | **뷰티 · 향수 아카이브 (`Beauty & Scent`)** (`PowderVanity`, *완료*) + **데일리 루틴 거울 (`Daily Routine`)** (`VanityMirror`, *완료* · 거울 클릭 시 별도 오픈) |
| **1F** | **중앙 홀** | 가운데 통로 | 현관 유리 양개문 + 곡선 카운터 | 진입 동선, 허리 높이 바 카운터 | 진입 로비 + **중앙 홀 통합 파일 탐색기 (`Central Hall Directory`)** (`CentralCounter`, *완료*) |
| **1F** | **부엌 · 다이닝** | 오른쪽 위 | 개방형 (뒤쪽 짧은 가벽) | 곡선 주방 아일랜드(인덕션·싱크대), L자형 다이닝 테이블·체어 | **먹은 거 · 카페 (`Dining Archive`)** (`DiningTable`, *완료*) + **내 레시피 북 (`My Recipes`)** (`KitchenBar`, *완료*) |
| **1F↔2F** | **나선형 계단** | 오른쪽 아래 | 유리 원통 외벽 + 1층 유리 출입문 | 1↔2층 수직 동선 | **층간 이동 트리거** (`SpiralStairs`) |
| **2F** | **서재 · 작업실** | 왼쪽 큰 원형 | 불투명 벽 + 유리 슬라이딩 도어 | 상부 유리 천창, 곡선 데스크, PC, 독서 체어, 창가 곡선 소파, 책장 | **독서 기록 (`Reading Archive`)** (`Bookshelf`, *완료*) + **스크랩북 (`Scrapbook`)** (`WorkDesk`, `Monitor`, *완료*) |
| **2F** | **드레스룸** | 왼쪽 위 오목부 | 불투명 내벽 + 반투명 유리 문 | 곡선 붙박이장, 전신 거울, 화장대 | **옷장 · 패션 위시리스트 (`Wardrobe & Wishlist`)** (`Closet`, *완료*) + **전신 거울 룩북 (`Lookbook`)** (`DressMirror`, *완료*) |
| **2F** | **중앙 홀 · 라운지** | 가운데 허브 | 개방형 + 테라스 슬라이딩 도어 | 원형 러그, 미니 곡선 소파, 천장 매립등, 남측 창가 플랜터 | **중앙 홀 통합 파일 탐색기 (`Central Hall Directory`, *완료*)** + 기존 **방명록(`GuestbookObj`) · 음악(`CDPlayer`)** 재사용 |
| **2F** | **침실 · 휴식 공간** | 오른쪽 위 | 반투명 곡선 유리 파티션 + 문 | 침대, 협탁, 1인 라운지 체어, 벽면 모니터 | **밤 일기 · 꿈 기록 (`Night Notes`)** (`Bed`, *완료*) + **관리자 전용 2호점 비밀 포털** (`SecretPortal`) |
| **2F** | **유리 테라스** | 외곽 둘레 | 기존 곡선 유리 난간 | 야외 테이블, 선베드/체어 | 야외 바다·수평선 파노라마 뷰 포인트 |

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
- **기록 항목**: 메뉴/이름*(유일 필수), 가게명, 동네/지역, 카테고리(`Cafe`/`Meal`/`Dessert`/`Drink`/`Snack`), **지도 링크(`Open Map ↗`, `http/https` 전용 + `rel="noopener noreferrer nofollow"`)**, 별점(선택), 재방문(`↻ ×N` + 원클릭 `+1 Revisit`), 즐겨찾기, 영구 커스텀 태그, 사진(`object-contain`), 메모/감상 *(4a단계 이후 동네·지도 링크·정확한 날짜는 항목별 공개 여부 선택지 — 월 단위 날짜 / 동네·지도 링크 관리자만 보기 — 지원 예정)*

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

- **단일 `.glb` 통합 & 파일 이름 규칙**: `sugarfree-house-v{N}.glb` (**8~15MB 이하** 목표, 4b단계부터 **Cloudflare R2** 서빙). 모든 에셋 파일명과 R2 경로는 **영문 소문자-하이픈**만 사용하고(한글/일본어 곡 제목·표기는 JSON 메타데이터에만 기재), 첫 Vercel Preview 빌드를 Linux 환경 대소문자·파일명 검증으로 활용한다.
- **압축 파이프라인 분리**: **Draco**는 3D 메시만 압축하고 텍스처는 압축하지 않는다. **WebP 텍스처는 다운로드 용량만 줄이고 GPU 메모리를 실제로 줄이는 것은 KTX2(Basis Universal)뿐**이다. Draco(`public/draco/`)와 별개로 KTX2 변환기(`basis`) 디코더 파일도 셀프 호스팅 폴더에 둔다.
- **영어 네이밍 & 자동 검증**: 클릭 대상 오브젝트(`PoolWater`, `Glass_1F`, `SpiralStairs`, `Bookshelf`, `TV`, `DiningTable`, `KitchenBar` 등)는 `Ctrl+J` 병합에서 제외하고, 이름에 **점(`.`), 공백, 콜론(`:`), 슬래시(`/`), 대괄호(`[ ]`) 사용을 금지**한다. 빌드 전 `.glb` 내부 노드명을 `houseConfig.ts`와 대조하고 금지 문자 포함 시 실패 처리하는 검증 스크립트(`scripts/check-glb-nodes.mjs`, *현재 코드 기준 미구현*)를 3단계에 도입한다.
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
| **1단계** | **내부 대형 아카이브 UI 제작** | • 전종 완료: `1F TV` 영화(`Cinema Archive`), `2F Bookshelf` 독서(`Reading Archive`), `1F DiningTable` 먹은 거·카페(`Dining Archive`), `1F KitchenBar` 내 레시피(`My Recipes`), `1F PowderVanity` 뷰티·향수(`Beauty & Scent`), `1F VanityMirror` 데일리 루틴 거울(`Daily Routine`), `2F WorkDesk` 스크랩북(`Scrapbook`), `2F Bed` 밤 일기·꿈 기록(`Night Notes`) + 메인 `MEMO.TXT`, `2F Closet` 패션 옷장·위시리스트(`Wardrobe & Wishlist`), `2F DressMirror` 전신 거울 룩북(`Lookbook`), **`1F/2F Central Hall` Y2K 통합 파일 탐색기 (`Central Hall Directory`)**<br>• 임시 `House` 화면에서 인터랙티브 버튼으로 즉시 테스트 *(3D `.glb` 연결 시 임시 버튼 제거)* | **완료** *(11 / 11)* |
| **2단계** | **메인 화면 비주얼 마무리** *(3D 완성 후)* | • 3D 빌라 완성 후 직접 촬영한 배경 이미지 적용 (`DesktopBackground`)<br>• 상단 `SUGARFREEHOUSE` 텍스트 로고 유지 *(본인 결정)*<br>• `About me` 네모 프사 이미지 맨 마지막에 교체 | 예정 *(3D 후)* |
| **3단계** | **Three.js 3D 뷰어 · 터치 이동 · `.glb` 연동** | • `src/config/houseConfig.ts` 분리 세팅 & Placeholder 3D 뷰어 구축<br>• 1인칭 포인트 이동, 가구 터치 가능 표시, 클릭 시 3D 좌상단 미니 창 축소 + 1단계 아카이브 팝업 연결<br>• 블렌더 `.glb` 뼈대 → `PoolWater` 물 셰이더 & 360° Skybox → 가구 완성본 덮어쓰기 | 예정 |
| **4a단계** | **Supabase 스키마 · RLS · 인증 (로컬 먼저)** | • Supabase 1호점 프로젝트(`ap-northeast-2` Seoul), 신형 키(`sb_publishable_*` / `sb_secret_*`) 연결 완료<br>• 관리자 계정 생성 후 회원가입 비활성화, **`public.is_owner()` 단일화** 완료<br>• 전 테이블 RLS(`USING`+`WITH CHECK`), 캘린더 `is_public default false`, 방명록 **즉시 공개(본인 결정)** + 서버 API 경유, 방문자 서버 전용 카운터, `{ online, country }` Heartbeat, 전 아카이브 실시간 동기화 & 1클릭 로컬 이관 완료 | **완료** |
| **4b단계** | **Cloudflare R2 업로드 & 에셋 이전** | • 버킷 전용·서버 전용 R2 키 발급, 월 \$1 청구 알림 설정<br>• 이미지 `1080px` WebP(Safari 미지원 대비 `blob.type` 확인 후 JPEG 대체) + **변환 후 ~1MB 상한**(Vercel 4.5MB 요청 한도 준수) + 서버 Magic Bytes 검증, 비공개 이미지는 `sugarfreehouse-private` 격리 + 공개↔비공개 자동 버킷 이동 + 고아 파일 정리<br>• MP3 6곡(30.7MB) R2 이전 및 스트리밍 전환 완료 *(추후 확인 후 `public/audio/` 중복 파일 제거 선택)* | **완료** |
| **4c단계** | **Vercel 배포 · 보안 헤더 · Updates 연동** | • Vercel(`icn1` Seoul) 첫 프로덕션 실배포(`sugarfreehouse.vercel.app`) 완료<br>• `noindex` + 기본 보안 헤더 + 쿠키 `HttpOnly` + CSRF `Origin` 검증 적용<br>• Private GitHub `Updates` 서버 전용 읽기 토큰(만료일 달력 기재) + 5분 CDN 캐시 + 커밋 본문 비노출 + 프로덕션 폴링 제거 완료 | **완료** |
| **5단계** | **2호점(`my-cyworld-chat`) & 비밀 포털** | • **별도 폴더(`port 3001`, `cyworld_*` 쿠키) + 별도 GitHub + 별도 Vercel + 별도 Supabase 프로젝트(`ap-northeast-2`)**<br>• 자체 비밀번호 시스템 대신 **Supabase Auth(MFA)** 또는 **Vercel Authentication** 우선 검토 *(Hobby 프로덕션 지원 여부 직접 확인)* + 세션 쿠키 서명·만료·로그아웃 서버 무효화 + `noindex`<br>• 롤플레잉 전용 독자 엔진(상세: **10번 섹션** — JSON/PNG 카드 V2, Protected Tail 요약, 양방향 문단별 번역·단어장, NAI 삽화, OpenRouter/NAI 잔액 & 턴별 캐싱 영수증)<br>• 1호점 관리자 로그인 시에만 2F `SecretPortal` 노출 (2호점 직접 URL 접속 시에도 독립 인증 필수) | 예정 |

---

## 8. 현재 UI 단계에서 보류 · 추후 백엔드/3D 단계에서 연결할 항목

현재 1단계(프론트엔드 아카이브 UI 우선 제작)에서는 브라우저 로컬 저장소(`localStorage` / `sessionStorage`) 기반으로 동작하며, UUID·쓰기 실패 시 상태 롤백·`QuotaExceededError` 경고·안전 병합(`Merge`) JSON 백업/복구(스냅샷 원복)·SVG/URL 차단·투명 PNG 흰 배경 보정·`onError` 이미지 폴백으로 사전 안전장치를 적용해 두었습니다. **앞으로 추가하는 모든 신규 아카이브 키는 반드시 `LOCAL_BACKUP_KEYS`에 등록**합니다.

| 보류 항목 | 현재 임시 처리 방식 | 추후 적용 단계 및 구현 방식 |
| --- | --- | --- |
| **영화·독서·음식·커스텀 태그·방명록·캘린더 다중 기기 동기화** | 현재 브라우저 `localStorage` 저장 (UUID + 쓰기 실패 시 상태 롤백 + `QuotaExceededError` 알림 + 안전 병합 JSON 백업/복구) | **4단계 (Supabase DB)**: `movies`, `movie_tags`, `books`, `book_tags`, `foods`, `food_tags`, `guestbook`, `guestbook_replies`, `calendar_events` 테이블로 이관 → 폰·PC·방문자 실시간 공유. *(이관 시 시드 ID `*-seed-*`는 제외하거나 새 UUID로 정규화)* |
| **포스터·표지·음식 사진·MP3·GLB 저장** | 이미지는 긴 변 540px JPEG(투명 PNG 흰 배경 보정, EXIF 제거, SVG/URL 차단, 결과 형식 확인 & 변환 후 ~1MB 상한, `onError` 폴백) base64, MP3는 임시 `public/audio/` | **4b단계 (Cloudflare R2 일원화 — 방식 C 확정)**: MP3·GLB·**모든 공개 아카이브 이미지를 R2 단일 저장소**(버킷 전용·서버 전용 키)로 관리하고 DB에는 URL만 저장(비공개 이미지는 공개 버킷 금지). 이미지 상한 `1080px` WebP(Safari 미지원 대비 `blob.type` 확인 후 JPEG 대체) + **변환 후 ~1MB 상한**(Vercel 4.5MB 요청 한도 준수) + 서버 Magic Bytes 검증 + DB 삭제 시 고아 파일 정리 + **Cloudflare \$1 청구 알림** |
| **진짜 관리자 인증 & 서버 측 쓰기 차단** | `sessionStorage` 임시 로그인으로 UI 노출 분기 (개발용 미리보기 — 4a단계 전까지 공개 배포 금지) | **4a단계 (Supabase Auth + RLS)**: 관리자 계정 먼저 생성 후 회원가입 차단 + MFA 권장, `public.is_owner()` 단일화, `user_metadata` 미사용, Route Handler·Server Action·RLS 3중 검증 |
| **실시간 `Online · Kr / Jp` ↔ `Offline` & 국가 자동 감지** | `About me`에 `Online · Kr` 고정 표시 | **4a/4c단계 (Vercel + Supabase)**: 관리자 인증 `/api/presence/heartbeat`(60초 갱신, 90초 만료) + 방문자용 API는 `{ online, country }`만 반환 & 60초 단일 폴링 + `x-vercel-ip-country`(로컬 폴백) *(국가 항상 표시: 본인 결정)* |
| **진짜 전체 방문자 수 집계** | 브라우저 세션별 로컬 카운터 (`localStorage`, 백업 키 제외) | **4a단계 (Supabase RPC)**: 단순 카운터 + `/api/visit` 24시간 쿠키 + `REVOKE EXECUTE ... FROM anon, authenticated`로 서버 전용 RPC 호출 |
| **Private GitHub `Updates` 위젯** | 로컬 `git log -n 100` + 인증 없는 공개 GitHub API(`realtimeotome/sugarfreehouse`) 폴백 *(현재 본문 노출·30초 폴링)* | **4c단계 (Vercel 환경변수)**: 비공개 저장소는 인증 없이 불가 → 저장소 1개 `Contents: Read-only` Fine-grained PAT(`GITHUB_UPDATES_TOKEN`, **만료일 달력 기재**) 서버 호출 + **커밋 제목만 노출(본문 `detail` 비노출, `[private]`·이메일 필터링)** + `revalidate: 300` & `s-maxage=300` CDN 캐시 + 프로덕션 30초 폴링 제거 |
| **3D 가구 클릭 → 3D 좌상단 미니 창 축소 연동** | 임시 `House` 화면의 `Cinema Archive` / `Reading Archive` / `Dining Archive` 버튼으로 오픈 | **3단계 (Three.js + `.glb`)**: 블렌더 `TV`·`Bookshelf`·`DiningTable` 등 영어 명명 오브젝트 클릭 시 3D 뷰 좌상단 축소 + 렌더링 일시 정지 |
| **영화 메타데이터 자동 검색 *(선택 확장)*** | 제목·감독·연도·포스터 직접 입력/업로드 | **4단계 이후 선택**: 무료 TMDB API 연동 시 제목 검색만으로 포스터·감독·개봉연도 자동 입력 가능 |

---

## 9. 보안 · 안정성 · 비용 마스터 체크리스트 (개인 아카이브 최적화본)

### [필수 유지] — 규모와 무관하게 반드시 지키는 원칙
- **비밀 키 격리**: 모든 비밀 키·토큰은 서버 전용 환경변수(`.env.local`, Vercel)에만 두고 Git 제외(`.env*`, `.vercel`)하며, 에이전트가 `.env*` 파일을 열지 않는다. *(이유: 키 유출은 규모와 무관하게 즉시 악용·과금으로 이어짐)*
- **관리자 쓰기 서버·RLS 통제**: 모든 쓰기는 브라우저 버튼 숨김이 아닌 서버 + Supabase RLS로 잠근다. **관리자 계정을 먼저 만든 뒤 회원가입을 차단**하고 MFA 사용을 권장하며, `user_metadata`는 쓰지 않는다. 권한 함수는 `public.is_owner()`(고정 UUID) **단일 방식**으로 통일한다(`app_admins` 이중 테이블 제거). *(이유: 주소만 알면 API 직접 호출이 가능하므로 DB 레벨 잠금이 필수)*
- **비공개 데이터 격리**: 일기(`Night Notes`), 비공개 캘린더(`is_public = false`), 2호점 대화 로그(`ai_chat_logs`)는 `SELECT`까지 관리자 전용으로 잠그고, 비공개 이미지는 공개 R2 버킷에 올리지 않는다. *(이유: 개인 사생활 노출 차단)*
- **2호점 서버 인증 + AI 월 한도**: 2호점은 접속 즉시 서버 인증을 통과해야 하며, AI API 업체 월간 달러 하드캡을 반드시 건다. *(이유: 예상치 못한 고액 과금 차단)*
- **패키지 보안 패치 유지**: `next`는 2026-12-15 보안 릴리스 이상(`16.5.2+`, 현재 `16.5.3`), `react`·`react-dom`은 2026-10-14 React 보안 공지 패치 이상(`19.3.1`)으로 **두 패키지를 동일 버전으로 함께 고정**하고 Dependabot을 켠다. *(이유: 프레임워크 취약점은 방문자 수와 무관하게 자동 공격 대상)*
- **입력 글 안전 표시**: 모든 입력은 기본 텍스트 이스케이프 유지, 외부 링크는 `http/https`만 허용 + `rel="noopener noreferrer nofollow"`, 마크다운 도입 시 반드시 sanitize. *(이유: 스크립트 삽입 공격 차단)*
- **기본 보안 헤더 & 검색 차단(`noindex`)**: `metadata.robots` (`noindex, nofollow`) + `next.config.ts`의 `X-Robots-Tag`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Frame-Options: DENY` 적용 완료. *(이유: 검색 노출 방지와 기본 브라우저 공격 차단)*
- **이중 백업 습관 (원본 = 내 JSON)**: **월 1회 JSON 내보내기 파일을 원본**으로 삼고 Supabase·R2는 사본으로 본다. 내보내기 JSON은 **맥 + 다른 클라우드 1곳에 이중 보관**하고, `.blend` 원본도 별도 백업한다. *(이유: 무료 DB 절전·실수 삭제 대비)*

### [단순화] — 개인·소수 지인 규모에 맞게 가볍게 운영
- **방명록 즉시 공개 *(본인 결정)***: 방문자가 바로 글을 남기면 즉시 표시되도록 유지한다. 단, 방문자 직접 `INSERT`/`UPDATE` RLS 정책은 열지 않고 서버 API가 `sb_secret_*` 키로 글자 수 검증 후 저장하며, 삭제는 관리자 단독 권한으로 제한한다. *(스팸 발생 시 재검토 트리거에 따라 Turnstile 또는 승인제 전환)*
- **방문자 수 단순 카운터**: 서버 `increment_visitor_count()` RPC에 `REVOKE EXECUTE ... FROM anon, authenticated` 한 줄로 직접 호출만 차단. *(이유: 단순 구조 유지 + 조작 방지)*
- **캘린더 & 공개 아카이브 프라이버시**: `calendar_events.is_public` 기본값은 **`false`(비공개)**(로컬 코드도 `private` 기본값 반영 완료). 음식 아카이브의 동네·지도 링크·날짜는 항목별 공개 여부 선택지(월 단위 날짜 / 동네·지도 링크 관리자만 보기) 지원. *(이유: 생활 동선·개인 일정 실수 노출 방지)*
- **2호점 인증 단순화**: 자체 비번 해시·로그인 제한·킬스위치 대신 **Supabase Auth(MFA)** 또는 **Vercel Authentication** 우선 검토 *(확인 필요: Vercel Authentication의 Hobby 프로덕션 차단 여부 직접 확인)*. *(이유: 커스텀 인증 유지보수 부담·버그 제거)*
- **Online · 국가 표시** *(국가 항상 표시: 본인 결정)*: 방문자용 API는 `{ online, country }`만 반환 + 60초 단일 폴링, 로컬에서는 `x-vercel-ip-country` 폴백. *(이유: 최소 데이터 공개 & 부하 절감)*
- **MP3 6곡 현행 유지 *(본인 결정 · 저작권 위험 인지 항목)***: 일단 현재 6곡 구성을 유지하고 오디오 경로 `noindex`를 적용한다. 4b단계에서 R2로 이전하며, 링크 확산이나 문제 발생 시 재검토 트리거에 따라 교체·비공개 전환한다.

### [보류] — 재검토 트리거 발동 시 도입
- **Cloudflare Turnstile & 방명록 승인제**: 소수 지인 공유 단계에서는 즉시 공개의 자연스러움을 우선해 보류하고, 스팸 유입 시 도입. *(이유: 초기 방문자 마찰 최소화)*
- **IP 해시 Rate Limit & 외부 Redis**: 스팸·과다 호출 징후 시 도입. *(이유: 외부 인프라 복잡도 최소화)*
- **엄격한 Content-Security-Policy (CSP)**: 배포 안정화 후 선택 적용(적용 시 `Report-Only`로 먼저 테스트). 현재 코드 기준 Google Fonts 요청은 제거되었으며 일본어 본문 `Pretendard JP`만 `cdn.jsdelivr.net`에서 로드하므로 CSP 도입 시 해당 도메인만 허용(또는 로컬 전환). 3D/Base64용 `blob:`·`data:`·`worker-src blob:` 필요 여부 확인. *(이유: 초기 디버깅 비용 방지)*

### 현재 보안 · 안정성 점검 현황 요약 *(2026.12.26 2차 검증 반영)*

| 항목 | 상태 | 비고 / 해결 시점 |
| --- | --- | --- |
| `noindex` 검색 차단 & 기본 보안 헤더 (`nosniff`, `Referrer-Policy`, `DENY`) | ✅ 해결됨 | `layout.tsx`, `next.config.ts` 적용 완료 |
| 캘린더 기본값 `private` (비공개) 전환 | ✅ 해결됨 | `GlassModal.tsx` 적용 완료 |
| `localStorage` 쓰기 실패 롤백 · `Merge` 복구 · URL/길이 검증 | ✅ 해결됨 | `localStorageSafety.ts` 및 아카이브 훅 적용 완료 |
| 이미지 SVG/URL 차단 · EXIF 제거 · 투명 PNG 보정 · 변환 후 ~1MB/형식 검증 | ✅ 해결됨 | `archiveImage.ts` 및 아카이브 모달 적용 완료 |
| 외부 지도 링크 `noopener noreferrer nofollow` & `.gitignore` 블렌더 제외 | ✅ 해결됨 | `FoodArchiveModal.tsx`, `.gitignore` 적용 완료 |
| `next 16.5.3` / `react 19.3.1` (`npm audit` 0건) · Git `noreply` · 비밀 키 유출 0건 | ✅ 정상 | GitHub Dependabot 기존 저장소 `Enable all` 활성화 권장 |
| 관리자 인증 & DB RLS 잠금 (`public.is_owner()`) | ✅ 해결됨 | **4a단계** Supabase Auth(HTTP-only 쿠키) + `SUPABASE_OWNER_UID` + 전 테이블 RLS 적용 완료 |
| `Updates` 위젯 비공개 GitHub 미작동 & 커밋 본문 노출 | ✅ 해결됨 | **4c단계** 서버 전용 `GITHUB_UPDATES_TOKEN` · 5분 캐시(`s-maxage=300`) · 본문 비노출 · `[private]`/이메일 필터링 및 Vercel 실배포 완료 |
| 음식 아카이브 동네·정확한 날짜·지도 링크 노출 | 🟨 서버만 구현 *(선택)* | DB·매퍼(`hideAreaPublic`/`datePrecision`) 구현 완료, UI 스위치는 본인 필요 시 추가 |
| MP3 6곡 Git 용량(31MB) & 저작권 리스크 *(현행 유지 · 본인 결정)* | ✅ R2 이전 완료 | **4b단계** `sugarfreehouse-public/audio/` R2 스트리밍 전환 완료 (실배포 확인 후 `public/audio/` 정리 가능 · 링크 확산 시 재검토 트리거 발동) |
| 일본어 본문 `Pretendard JP` 외부 CDN(`cdn.jsdelivr.net`) 1건 | ℹ️ 참고 *(낮음)* | Google Fonts 완전 제거 완료 · **4c단계** 엄격 CSP 도입 시 `cdn.jsdelivr.net` 허용 |
| 과거 커밋 16개 구 이메일 흔적 | ℹ️ 참고 *(낮음)* | 비공개(Private) 저장소 유지 시 조치 불필요 |

### 무료 플랜 한도 · 절전 · 비용 요약 (2026~2027 공식 요금 기준)
- **예상 고정 서버비: 월 \$0** (권장 소액 지출: 개인 도메인 1개 연 ~1.4만 원 + 2호점 AI API 사용료)
- **Supabase Free**: 프로젝트 2개, DB 500MB / Storage 1GB / Egress 5GB+5GB(캐시). **7일 미활동 시 자동 일시중지**(약 1주 전 경고 메일, 대시보드 방문·API 호출로 방지, 90일 내 재개, 이후 백업 내려받아 새 프로젝트 이전).
- **Cloudflare R2 (Standard)**: 저장 10GB / Class A 100만 회 / Class B 1,000만 회 무료, **Egress 영구 \$0** *(카드 등록 필수 + 초과 시 저장 \$0.0185/GB·월 등 종량 과금 → 월 \$1 청구 알림 필수. **확인 필요**: R2 커스텀 도메인 연결 시 DNS를 Cloudflare에서 관리해야 하는지 여부)*.
- **Vercel Hobby**: Fast Data Transfer 100GB / Fast Origin Transfer 10GB (초과 시 일시정지, 서버 함수 요청 본문 기본 한도 **4.5MB**).

---

## 10. 2호점 (`zerosugarchat`) 롤플레잉 전용 AI 채팅 상세 설계 명세 *(5단계 기준)*

1호점(`SUGARFREEHOUSE`)과는 완전히 분리된 별도 로컬 폴더(`/Users/hsuuu/Projects/zerosugarchat`)·GitHub·Vercel·Supabase 프로젝트로 구축하며, 기존 사용하던 `Pasta-Devs/Marinara-Engine`의 **롤플레잉 핵심 체제만 개념적으로 참고**해 백지부터 독자 구현한다.

### 10.1 설계 원칙 · 확정 UI 방향 · 라이선스 · 제외 범위
- **확정된 UI · 보안 · 테마 방향 *(2026.12.24 본인 확정)***:
  - **프로젝트명**: **`zerosugarchat`** (`ZERO SUGAR CHAT`)
  - **초강력 이중 잠금**: 1호점에선 **관리자 로그인 상태에서만** 비밀 포털 버튼 자체를 렌더링(비로그인 시 존재 자체 0%). 2호점은 미인증 상태에서 내부 화면·데이터 1픽셀도 비노출하며, **로그인 + Touch ID / Face ID 패스키 필수 인증** 통과 시에만 진입 허용 *(기기 분실 대비 비상 복구 코드만 별도 안전 보관)*.
  - **1호점과의 비주얼 차별화 (유리 질감 배제!)**: 1호점의 글래스모피즘(`backdrop-filter`)을 빼고, **2001 Apple Aqua 포털 × Nintendo Wii 브러시드 실버 채널 × 클래식 솔리드 OS 윈도우** 기반의 선명하고 가벼운 솔리드 UI로 설계 *(레퍼런스: `docs/references/chat-ref-01~10`, `fav-02,04,05,08,09,10,11,13`, `ref-13,14,15,25,28,29`)*.
  - **메인 화면 (`Lobby`)**: 2001 Apple Aqua 상단 광택 탭바 + 실시간 잔액 티커 + 중앙 `CONTINUE` 허브(좌우 점선 번호 라벨) + 하단 **Wii 채널형 캐릭터 카드 그리드**(빈 슬롯 드래그앤드롭 입주) + 곡선 하단 바.
  - **채팅방 뷰 (`Stage`) & 커스텀 테마 스튜디오**: **소설형 ↔ 메신저형** 즉시 전환 + 클래식 드롭다운 스타일 접이식 미니 HUD + **내 맘대로 커스텀 채팅 테마 시스템** (내장 프리셋 6~8종 + 배경/말풍선/대사/서술/포인트/폰트/행간 실시간 에디터 + 캐릭터별 개별 테마 바인딩 + JSON 테마 저장·공유·불러오기 + 안전한 CSS 변수 오버라이드).
  - **AI API 연동 범위**: **OpenRouter + 공식 API(Anthropic · OpenAI · Gemini) + 커스텀 OpenAI 호환 URL 전부 지원** (메인 · 번역 · 요약 각각 별도 프로바이더/모델 지정 가능, 모든 API 키는 서버 전용 환경변수 격리).
- **라이선스 준수 (`AGPL-3.0` 비오염)**: Marinara-Engine의 소스코드는 일절 복사·재사용하지 않고 기능 구조·UX 흐름만 참고해 독자 코드로 작성한다. UI·디자인·감성은 100% 본인 취향으로 새로 설계한다.
- **롤플레잉 외 기능 완전 제외**: 게임 모드(전투·파티·인벤토리·퀘스트), 소셜 네트워크(Noodle), 외부 카드 브라우저 크롤러, 로컬 GPU(ComfyUI·로컬 TTS·로컬 LLM), 멀티 에이전트 연쇄 호출은 넣지 않는다.
- **실행 원칙**: Vercel 서버리스 환경과 비용 효율을 위해 **“메인 롤플레잉 1턴 = 스트리밍(`SSE`) 1회 호출 + 중단(`Abort`) 지원”**을 기본으로 삼는다.
- **보안 기본선**: 접속 즉시 서버 인증 잠금(Supabase Auth MFA 또는 Vercel Authentication), 모든 API 키(`OpenRouter`, `OpenRouter Management Key`, `NovelAI Persistent Token`, 번역용 API 키)는 서버 환경변수 전용, AI 출력 마크다운/HTML 렌더링 시 반드시 `sanitize` 적용, OpenRouter ZDR 사용 시 도구·웹검색 끄기 + 월간 달러 하드캡 설정.

### 10.2 핵심 데이터 모델 & 캐릭터 카드 호환 (`Supabase DB` + `비공개 R2`)
- **주요 테이블 구성**:
  - `characters`: 이름, 성격, 시나리오, 시스템 지시문, 다중 첫 인사(`alternate_greetings[]`), 대화 예시, 기본 스프라이트/아바타 R2 경로, 카드 메타데이터
  - `personas`: 방/상황별로 교체 가능한 내 프로필(이름, 외모, 설정, 아바타)
  - `lorebooks`: 상시 주입 / 1차·2차 키워드(`AND`/`NOT` 조건) / 우선순위 / 토큰 예산 상한을 갖춘 세계관 설정집 (글로벌 로어북 + 캐릭터 귀속 `character_book`)
  - `presets`: 프롬프트 블록 조립 순서(`시스템 → 캐릭터 → 페르소나 → 로어북 → 요약 → 최근 대화 → 작가의 노트`) + 모델 파라미터(`temperature`, `top_p`, `max_tokens` 등) + 컨텍스트 토큰 한도
  - `glossaries`: **번역 전용 고유명사·용어집 단어장** (캐릭터별·글로벌 분리 가능, 원문 단어 ↔ 고정 번역어 매핑 + 메모/어조 규칙)
  - `chats` / `messages`: 메시지마다 `content_raw`(영어 원문), `content_translated`(한국어 번역문), `paragraphs_translated[]`(문단별 수정·재번역용), `swipes[]`(다중 답변 배열 + 활성 인덱스), `branch_from_message_id`(대화 분기 기준), `usage_receipt`(턴별 토큰·캐시·비용 JSON), `illustrations[]`(NAI 삽화 R2 URL) 보관
  - `chat_summaries`: 시간순 확정 요약 블록 목록(커버하는 메시지 범위 ID, 요약 텍스트, 확정 시각)
- **JSON / PNG 캐릭터 카드 호환**:
  - SillyTavern · Marinara · RisuAI 표준인 **Character Card V2 (`spec: "chara_card_v2"`) JSON**과 **PNG 메타데이터(`chara` tEXt 청크)** 양쪽의 가져오기(Import)·내보내기(Export)를 단일 파서로 지원한다.
  - 카드에 내장된 **`alternate_greetings`(다중 첫 인사)**와 **`character_book`(캐릭터 전용 로어북)**까지 한 번에 자동 임포트한다.

### 10.3 핵심 롤플레잉 조작 · 비주얼 연출 · 프롬프트 조립기
- **기본 조작 5종**: 스와이프(`< 1 / N >`), 특정 시점 대화 분기(`Branch`), 내 말·AI 말 직접 수정(`Edit`), 끊긴 묘사 이어쓰기(`Continue`), 재생성(`Regenerate`).
- **프롬프트 조립 & 컨텍스트 예산 관리**: 토큰 한도에 도달하면 `시스템 · 캐릭터 · 페르소나 · 발동된 로어북 · 확정 요약 · 작가의 노트`는 우선 보존하고 오래된 대화만 순서대로 제외한다.
- **정규식 후처리 (`Regex`)**: `<thinking>` 추론 태그 숨기기, 특정 말투/기호 치환, 상태창 블록 파싱용 규칙 세트(전역/캐릭터별 스코프 + 실시간 테스트 칸).
- **표정 스프라이트 · 배경 · 미니 HUD (추가 API 비용 0원 구조)**:
  - Marinara처럼 매 턴 보조 AI를 따로 돌리지 않고, 메인 AI 프롬프트에 출력 태그 규칙(예: `[mood:smile] [loc:beach] [time:02:00]`)을 넣고 **정규식으로 즉시 파싱**해 캐릭터 표정 스프라이트·장면 배경·접이식 미니 상태창(`HUD`)을 자동 반영한다.

### 10.4 Marinara식 대화 요약 & 프롬프트 캐싱 보호 방식
- **Protected Tail(보호 구간) 요약 구조**:
  - 최근 `N`개 메시지(예: 최근 12~20턴)는 원문 그대로 컨텍스트에 유지하고, 그보다 오래된 메시지 구간만 별도 요약 블록(`chat_summaries`)으로 압축한다.
  - 요약 완료된 과거 원문은 화면 스크롤에서는 계속 읽을 수 있되, **프롬프트 전송 목록에서는 자동 제외(`hide_from_prompt`)**해 토큰을 절감한다.
  - 여러 요약 블록을 시간순으로 누적하거나 하나로 병합(Merge)하는 기능, 그리고 요약 전용 경량·저가 모델 별도 지정을 지원한다.
- **프롬프트 캐싱 보호 규칙 *(핵심)***:
  - 매 턴 요약문을 조금씩 갱신하면 앞부분 프롬프트가 바뀌어 캐시가 매번 깨진다.
  - 따라서 **일정 턴 단위(예: 20~30턴마다) 또는 사용자가 수동 요약 버튼을 누를 때만 새 요약 블록을 확정·고정**하고, 그사이 턴에서는 앞부분(시스템+캐릭터+확정 요약)을 1바이트도 바꾸지 않아 **캐시 히트율(Cache Hit)을 극대화**한다.

### 10.5 양방향 자동 번역 · 문단별 수정 · 앞문맥 참조 · 고유명사 단어장
- **영어 원문 / 한국어 표시문 이중 저장**:
  - 메인 롤플레잉 AI는 품질과 토큰 효율이 가장 높은 **영어(`content_raw`)로 출력**하고, 다음 턴 컨텍스트와 캐싱에는 항상 영어 원문만 사용한다.
  - 화면 표시에는 별도 번역 API로 생성한 **한국어(`content_translated`)**를 보여주며, 말풍선마다 **`[한 / EN]` 원문 전환 토글**을 제공한다.
- **양방향 번역 파이프라인**:
  1. **유저 입력 (KO → EN, On/Off 스위치)**: 사용자가 한국어로 입력 → 별도 번역 API + 번역 프롬프트 + 단어장(`Glossary`) 적용 → 영어(`content_raw`)로 변환해 메인 AI에 전송 *(원문 한국어도 함께 저장해 화면에서 확인 가능)*.
  2. **AI 출력 (EN → KO, 자동 실행)**: 메인 AI의 영어 스트리밍 완료 직후 → 별도 번역 API(예: 빠르고 한국어 자연스러운 경량 모델 선택 가능) + **사용자 커스텀 번역 프롬프트**(문체·존댓말/반말·서술 스타일 지정) 호출.
- **번역 품질 편의 기능 3종**:
  - **앞선 대화 번역 컨텍스트 참조**: 번역 요청 시 현재 영어 원문만 달랑 보내지 않고, **직전 `K`턴(예: 3~5턴)의 `영어 원문 ↔ 한국어 번역문` 쌍**을 참고 문맥으로 함께 넘겨 캐릭터 말투·호칭·시점·어조가 갑자기 바뀌지 않게 유지한다.
  - **고유명사 · 용어집 단어장 (`Glossary`)**: 캐릭터 이름, 지명, 애칭, 세계관 고유 용어를 `원문 → 지정 한국어`(및 역방향 `한국어 → 지정 영어`) 표로 등록해 두고, 현재 텍스트에 등장하는 항목만 번역 프롬프트에 자동 주입해 **지정한 단어로만 일관되게 번역**되도록 강제한다.
  - **문단별 직접 수정 & 문단별 부분 재번역**: 번역된 답변을 문단(`\n\n`) 단위로 분리해 렌더링한다. 어색한 문단 하나만 클릭해 **직접 텍스트를 고쳐 저장**하거나, **해당 문단만 주변 문단 문맥 + 단어장을 붙여 초저비용으로 부분 재번역(`↻`)**할 수 있다(메인 AI 재생성 불필요).

### 10.6 NAI (NovelAI) API 삽화 생성 파이프라인
- **서버 연동 방식**:
  - 서버 전용 라우트(`/api/image/nai`)에서 환경변수 `NOVELAI_API_TOKEN`(Persistent API Token)으로 **`https://image.novelai.net/ai/generate-image`** 호출 *(구 `api.novelai.net` 미사용)*.
  - `nai-diffusion-4.5` / `nai-diffusion-5-full`·`curated`, 해상도·스텝·네거티브 프롬프트·스타일 레퍼런스 프리셋 설정 지원.
- **생성 → 저장 흐름**:
  1. 말풍선의 **`삽화 생성` 버튼 클릭** *(NAI 약관 준수: 사람 개입 없는 무인 무한 루프 금지)*
  2. 현재 장면 텍스트 → (선택) 경량 LLM으로 Danbooru 태그 스타일 영어 프롬프트 초안 생성 → 사용자가 한 줄 수정 후 생성 실행
  3. 서버가 NAI 응답 `.zip` 압축을 해제해 **비공개 Cloudflare R2**에 저장 후, 해당 말풍선 하단 카드 및 채팅방 전용 갤러리에 연결
  4. 생성 지연(5~15초)을 고려해 Vercel Route Handler 타임아웃(`maxDuration`)을 넉넉히 설정한다.

### 10.7 API 충전액(잔액) 위젯 & 턴별 캐싱 · 토큰 영수증
- **턴별 영수증 (`usage_receipt`, 말풍선 하단 미니 뱃지 + 클릭 시 상세 영수증)**:
  - **OpenRouter 사용 시**: 응답 `usage`의 `prompt_tokens`(인풋), `prompt_tokens_details.cached_tokens`(캐시 히트), `cache_write_tokens`(캐시 쓰기), `completion_tokens`(아웃풋), `reasoning_tokens`(추론), `cost`(실제 USD 청구액)를 그대로 저장.
  - **공식 API(Anthropic·OpenAI·Gemini 등) 직접 사용 시**: 응답 토큰 수와 내장 모델별 단가표(캐시 읽기/쓰기 단가 포함)로 동일 형식의 영수증을 자동 산출.
  - **합산 표시**: 한 턴에 발생한 **메인 모델 비용 + 양방향 번역 비용 + (발생 시) 요약 비용**을 항목별로 쪼개고 총액(USD + 환산 원화, 캐시 적중률 `%`)을 한눈에 표시한다.
- **사이트별 남은 충전액(잔액) 위젯**:
  - **OpenRouter**: 서버 API에서 별도 환경변수 `OPENROUTER_MANAGEMENT_KEY`로 **`GET https://openrouter.ai/api/v1/credits`** 호출 → 총 충전액(`total_credits_purchased`), 사용액(`total_credits_used`), **남은 잔액(`balance`)** 표시.
  - **NovelAI**: 서버 API에서 **`GET https://image.novelai.net/user/subscription`** 호출 → 구독 상태 및 **남은 Anlas 잔액** 표시.
  - **잔액 조회 API 미제공 공식 API**: DB에 기록된 해당 제공사 **월간 `usage_receipt` 누적 사용액**을 자동 합산해 대체 표시한다.

### 10.8 맥북 M1 · 아이패드 에어 UX 원칙 & 단계별 구현 순서
- **아이패드 터치 UX**: 자주 쓰는 조작(대화·스와이프·문단 수정/재번역·`[한/EN]` 토글·삽화 버튼·영수증·접이식 미니 HUD)만 전면에 배치하고, 무거운 설정(프리셋·로어북·정규식·단어장)은 서랍/별도 탭으로 분리한다. 채팅방 구석에 **이번 턴 예상 전송 토큰 수와 컨텍스트 한도 슬라이더**를 두어 요금을 체감 관리하며, 입력 중인 장문 답장은 `localStorage`에 자동 임시저장하고 방·메시지 삭제 전에는 반드시 확인창을 띄운다.
- **3단계 구축 순서**:
  - **Phase 1 (핵심 채팅 & 영수증)**: 로그인 잠금 + JSON/PNG 캐릭터 카드 V2 + 페르소나 + 프리셋 조립기 + 스트리밍/스와이프/수정 + OpenRouter/NAI 잔액 위젯 & 턴별 캐싱 영수증 + 나만의 UI.
  - **Phase 2 (번역 · 로어북 · 연출)**: 양방향 번역(앞문맥 참조 + 단어장 `Glossary` + 문단별 수정·재번역) + 로어북 + 정규식(`Regex`) + 표정/배경/미니 HUD.
  - **Phase 3 (장기전 & 삽화)**: Marinara식 Protected Tail 캐시 보호 요약 + 대화 분기(`Branch`) + NAI API 삽화 생성 & 비공개 R2 갤러리.


