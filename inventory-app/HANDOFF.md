# StockBox 작업 인수인계 (다음 세션용)

새 세션에서 이 파일을 먼저 읽고 이어서 작업하세요. 마지막 업데이트: 2026-12-01 (v7).

## 프로젝트 요약
- 박스히어로(BoxHero) 스타일의 **팀 재고 관리 웹앱 + 모바일(PWA)**. 이름은 StockBox (박스히어로 이름·로고는 쓰지 않음).
- 사용자: 와이제이인터내셔널(인센스 등 판매). 한국어로 소통. Windows PC에서 직접 실행해 테스트 중.
- 요구사항: 이메일 로그인, 여러 명이 한 팀으로 관리, 박스히어로와 최대한 비슷한 기능. 디자인은 박스히어로와 **다르게**(어두운 사이드바 + 청록색).
- 작업 브랜치: `claude/quirky-turing-e7ed3w` (저장소 `Flow0610/General`, 폴더 `inventory-app/`). 아직 main에 합치지 않음.

## 실행 / 테스트
- Node 22.5+ 만 필요(외부 패키지 없음, 내장 `node:sqlite`). `node seed.js`(데모 데이터) → `node server.js` → http://localhost:3000
  - 데모: owner@demo.com / staff@demo.com, 비밀번호 demo1234
  - 사용자 PC는 PowerShell 실행 정책 때문에 `npm`이 막혀 있음 → `node ...`로 안내할 것.
- API 테스트: `node test.js` (임시 DB 사용, 반드시 통과 유지)
- 화면 확인은 Playwright로 직접 클릭해 검증해 왔음. 이 컨테이너는 한글 로케일이 없어 다운로드 파일명 확인 시 `LANG=C.UTF-8` 필요.
- 사용자에게는 매 버전마다 `git archive --format=zip --prefix=stockbox/ HEAD:inventory-app`로 ZIP을 만들어 파일로 보내줌.
  적용 안내: 새 ZIP 풀기 → 예전 `data` 폴더 복사 → `node server.js` → 크롬 Ctrl+Shift+R.

## 구조
- `server.js` — HTTP 서버 + REST API + SQLite. 스키마 변경은 `addColumn()`으로 기존 DB 자동 마이그레이션.
- `public/app.js` — 해시 라우터 SPA(바닐라 JS). 페이지 함수 `pageXxx(el)`, 라우트 맵은 `renderShell()` 안 `pages`.
- `public/xlsx.js` — 자체 XLSX 읽기/쓰기 + zip (CDN 의존 없음).
- `public/styles.css` — 뒤쪽에 버전별 덮어쓰기 블록(v2~v7)이 누적되어 있음.
- `public/sw.js` — 캐시 이름(`stockbox-vN`)을 바꿀 때마다 올려야 새 파일이 반영됨.
- 권한: owner(소유자) / manager(관리자) / member(멤버).

## 완료된 기능 (v1~v7)
- 이메일 가입/로그인, 팀 생성·전환, 이메일(여러 명) 초대 + 초대 링크(`#/join/:token`), 권한 변경
- 제품 목록(2단 화면, 위치·재고보유·묶어보기·정렬), 제품 추가/편집 전체 화면, 빠른 수정 창
- 데이터 관리 › 제품: 선택 작업 바(일괄 수정·바코드 자동 생성·라벨·내보내기(엑셀/사진 zip/HTML)·삭제), 컬럼 설정, 페이지네이션
- 속성(커스텀 속성), 위치, 거래처
- 입고/출고/이동/조정(일괄 선택·엑셀·바코드 스캔·임시 저장), 히스토리(필터·삭제 시 재고 원복)
- 분석: 입출고 요약, 과거 수량 조회(날짜 ◀▶), 재고 분석(평균 재고·회전율·소진일수), 대시보드
- 추가기능: 재고 부족 알림 + 안전 재고 일괄 설정
- 바코드 라벨: A4 라벨지(Formtec 3100 등)/감열지/사용자 정의 치수, 시작 위치, 실제 크기 인쇄
- 팀 설정: 사용량(실시간), 로고, 메모, 시간대, 회사 정보, 통화·소수점·제품 표시 형식, 엑셀 제품 식별 방법, GS1 GTIN 스캔

## 남은 작업 (사용자에게 제안한 순서)
1. 서버 배포(Railway 추천, 영구 볼륨 + `DB_FILE`) + 자동 백업, 작업 브랜치를 main에 PR로 합칠지 결정
2. 구매·판매·반품(발주서/판매서, 상태: 임시저장·입고대기·부분입고·완료), 이후 매출 분석
3. 비밀번호 재설정: 메일 발송 연결 또는 간단한 서비스 관리자 화면(가입자 목록·비밀번호 초기화) — 사용자 결정 대기
4. 재고 조사, 묶음제품, 재고 공유 링크, 실시간 반영, 연동(Slack/API/Webhook)

## 알려진 한계
- 시간대 설정은 표시에만 적용(기간 집계의 하루 경계는 브라우저 시간대).
- 백데이트로 입력한 '조정' 내역이 있으면 과거 수량 계산이 근사치가 될 수 있음.
- 초대 메일은 발송되지 않음(직접 알려야 함). 카메라 바코드 스캔은 Android Chrome만.

## 환경 메모
- 클라우드 Default 환경 설정 스크립트가 플러그인을 자동 설치함: example-skills(frontend-design 등), academy-guide, korean-law, impeccable.
  디자인 작업 시 `/impeccable critique`·`/impeccable polish` 활용 가능(처음엔 `/impeccable init`).
- 사용자 PC 연결(Remote Control) 폴더는 클라우드 세션에서 사용 불가 상태였음.
