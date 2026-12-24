# Portfolio 인계

## 현재 진행 상태
- 클릭음과 책장 책 소리를 코드로 만든 전자음에서 실제 녹음으로 바꿔 master 에 반영했다(이 문서가 들어 있는 커밋). 라이브는 https://jiran-ylhong.namo.site
  - 클릭: `uiClick`(전등 스위치 달칵).
  - 책장: 책을 꺼낼 때 `pageFlip`, 표지가 열릴 때 `pageOpen`, 다시 꽂힐 때 `thud`. 책장 앞에서는 클릭음을 내지 않는다.
- 헤드리스 Chromium 으로 확인한 것: 로컬 실행과, 라이브 페이지에 새 파일을 끼운 실행 모두에서 동작마다 맞는 녹음이 한 번씩 재생된다. 예전 전자음은 더 만들어지지 않는다. 효과음 파일을 못 받으면 소리만 없고 사이트는 그대로 동작한다.

## 미완성 작업
- 사람이 직접 듣는 확인은 아직 하지 않았다. 라이브에서 강력 새로고침 후 듣는다.
- ♪ 배경음(`assets/audio/ambience.wav`)은 `scripts/gen-ambience.mjs` 가 코드로 합성한 19초 펑크 루프다. 사용자가 이상하다고 했다. 실제 녹음으로 바꿀 후보를 고르는 중이며 아직 바꾸지 않았다.
- `data/profile.web.json` 이 2026-07-06 생성본이라 내용이 오래됐다.

## 다음 할 일
1. 라이브에서 소리를 듣고, 크거나 작으면 `js/scene.js` 의 `SFX_VOL` 을 조절한다.
2. 배경음 교체: 사용자가 후보 중 하나를 고르면 `assets/audio/` 의 파일과 `initAudio` 의 주소를 바꾸고 README 에 출처를 적는다.
3. 데이터 갱신은 PC 의 resume-engine 에서 `npm run sync` 로 한다. 이 저장소의 json 은 직접 고치지 않는다.

## 주의사항
- `js/sfx.js`, `assets/sfx/` 는 공용 효과음 라이브러리의 복사본이다(raccoon-quiz 5387b87 에서 복사). 여기서 고치지 말고 라이브러리를 고친 뒤 다시 복사한다.
- 음량은 `js/scene.js` 의 `SFX_VOL`(전체)과 `playSfx` 를 부르는 곳의 vol(소리별)이다. 지금 값은 raccoon-quiz 와 같다.
- 효과음은 ENTER 를 누를 때 받기 시작한다(녹음 16개, 약 230KB). 다 받기 전의 클릭은 소리가 없다.
- `js/scene.js` 가 `playSfx` 를 `js/shelf.js` 에 넘긴다. 캐시 때문에 예전 scene.js 와 새 shelf.js 가 섞이면 콘솔에 `ctx.playSfx is not a function` 이 찍히지만 책은 정상으로 열리고 닫힌다. 반대로 섞이면 책 소리만 없다.
- master 에 push 하면 바로 라이브에 반영된다. `js/`·`assets/`·`data/`·`models/` 는 jsDelivr 캐시 퍼지, `css/`·`index.html` 은 SiteBuilder 승인 대기열로 간다.
- master 에는 커밋 하나씩, 간격을 두고 push 한다. deploy.yml 이 직전 커밋 하나와만 비교하므로 여러 커밋을 한 번에 올리면 바뀐 파일을 못 찾아 전체 재제출로 넘어가고, 연달아 push 하면 앞 배포가 취소된다.
- 브라우저가 CDN 의 js 를 최대 7일 캐시하므로 다시 온 방문자는 한동안 예전 소리를 듣는다.
- 책장 화면 아래 안내 막대(`#shelf-hud`)가 클릭을 받아서, 작은 화면에서는 막대 밑에 깔린 책이 눌리지 않는다.
- 커밋 author/committer 는 기존 커밋과 같은 AwesomeYelim 계정 정보로 한다.

## 관련 파일 경로
- `js/scene.js`: 씬, 효과음 불러오기(`loadSfx`)와 재생(`playSfx`, `playClick`, `window.__click`), 배경음(`initAudio`)
- `js/desktop.js`: OS 화면. 아이콘·작업 표시줄·창 닫기·언어 전환에서 `window.__click` 호출
- `js/shelf.js`, `data/shelf.json`: 책장. 책 소리는 `openBook` 과 `update` 에서 `ctx.playSfx` 호출
- `js/sfx.js`, `assets/sfx/`: 효과음 라이브러리 복사본
- `assets/audio/ambience.wav`, `scripts/gen-ambience.mjs`: 배경음과 그 생성 스크립트
- `README.md`: Sound Credits(녹음 출처와 라이선스)
- `scripts/deploy.mjs`, `.github/workflows/deploy.yml`: 배포
