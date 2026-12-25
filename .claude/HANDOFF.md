# Portfolio 인계

## 현재 진행 상태
- 효과음과 배경음을 모두 코드로 만든 소리에서 실제 녹음으로 바꿔 master 에 반영했다. 라이브는 https://jiran-ylhong.namo.site
  - 클릭: `uiClick`(전등 스위치 달칵).
  - 책장: 책을 꺼낼 때 `pageFlip`, 표지가 열릴 때 `pageOpen`, 다시 꽂힐 때 `thud`. 책장 앞에서는 클릭음을 내지 않는다.
  - 배경음(♪ 버튼): Joth 의 "Funked Up"(CC0, 66초 반복), `assets/audio/funked-up.mp3`. 커밋 1793c87 에서 바꿨다.
- 헤드리스 Chromium 으로 확인한 것
  - 클릭과 책장: 동작마다 맞는 녹음이 한 번씩 재생된다. 효과음 파일을 못 받으면 소리만 없고 사이트는 그대로 동작한다.
  - 배경음: ♪ 를 누르면 새 곡을 받아 반복 재생한다. 모니터를 확대하면 줄고, 돌아오면 다시 커지고, 다시 누르면 꺼진다. 파일을 못 받으면 버튼이 OFF 로 남고 콘솔에 경고만 찍힌다.
  - 반복 지점: 브라우저가 mp3 앞뒤 빈 구간을 잘라 준 경우와 남긴 경우 모두 곡이 샘플 단위로 정확히 이어진다(44.1kHz 기준). 48kHz 재생에서도 구간이 샘플 경계에 놓인다.

## 미완성 작업
- 사람이 직접 듣는 확인은 아직 하지 않았다. 라이브에서 강력 새로고침 후 듣는다.
- 예전 배경음 정리: `assets/audio/ambience.wav`, `scripts/gen-ambience.mjs`, README 의 해당 줄은 아직 남아 있다. 브라우저 캐시에 예전 `scene.js` 가 남은 방문자가 예전 파일을 요청하기 때문이다. 2027-01-02 이후에 지운다.
- Firefox, Safari 에서 반복 지점이 매끄러운지는 확인하지 못했다(이 환경에 그 브라우저가 없다).
- `data/profile.web.json` 이 2026-07-06 생성본이라 내용이 오래됐다.
- 원격 브랜치 `claude/portfolio-sfx` 는 내용이 master 에 모두 들어갔으니 지워도 된다(세션에서는 삭제가 거부됐다).

## 다음 할 일
1. 라이브에서 소리를 듣고, 크거나 작으면 `js/scene.js` 의 `SFX_VOL`(효과음)과 `AMBIENCE_VOL`(배경음)을 조절한다.
2. 2027-01-02 이후 예전 배경음 파일과 README 의 해당 줄을 지운다.
3. 데이터 갱신은 PC 의 resume-engine 에서 `npm run sync` 로 한다. 이 저장소의 json 은 직접 고치지 않는다.

## 주의사항
- `js/sfx.js`, `assets/sfx/` 는 공용 효과음 라이브러리의 복사본이다(raccoon-quiz 5387b87 에서 복사). 여기서 고치지 말고 라이브러리를 고친 뒤 다시 복사한다.
- 효과음 음량은 `SFX_VOL`(전체)과 `playSfx` 를 부르는 곳의 vol(소리별)이다. 지금 값은 raccoon-quiz 와 같다.
- 효과음은 ENTER 를 누를 때 받기 시작한다(녹음 16개, 약 230KB). 다 받기 전의 클릭은 소리가 없다.
- 배경음 곡을 바꿀 때는 `js/scene.js` 의 `AMBIENCE_URL`, `AMBIENCE_LEAD`, `AMBIENCE_LOOP`, `AMBIENCE_VOL` 을 함께 바꾼다.
  - `AMBIENCE_LEAD`, `AMBIENCE_LOOP` 는 그 mp3 의 앞쪽 빈 구간과 실제 곡 길이다. 지금 값은 파일 안의 iTunSMPB 태그(앞 528샘플, 곡 2919724샘플, 44.1kHz)에서 왔다.
  - Chromium 은 이 태그를 읽어 빈 구간을 잘라 주고, 안 잘라 주는 브라우저에서는 코드가 앞 528샘플을 건너뛴다.
  - `AMBIENCE_VOL` 0.15 는 예전 배경음(0.35)과 같은 체감 크기(LUFS 기준)가 되게 맞춘 값이다.
  - 파일 이름도 새로 짓는다. 같은 이름으로 덮어쓰면 캐시된 예전 파일과 새 설정값이 섞인다.
- 배경음 반복 구간은 `initAudio` 에서 버퍼의 샘플 경계에 맞춰 반올림한다(`snap`). 어긋나면 재생 내내 보간이 걸려 고음이 줄어든다(빈 구간이 남은 버퍼를 48kHz 로 재생할 때 약 1dB). 이 줄을 빼지 않는다.
- `js/scene.js` 가 `playSfx` 를 `js/shelf.js` 에 넘긴다. 캐시 때문에 예전 scene.js 와 새 shelf.js 가 섞이면 콘솔에 `ctx.playSfx is not a function` 이 찍히지만 책은 정상으로 열리고 닫힌다. 반대로 섞이면 책 소리만 없다.
- master 에 push 하면 바로 라이브에 반영된다. `js/`·`assets/`·`data/`·`models/` 는 jsDelivr 캐시 퍼지, `css/`·`index.html` 은 SiteBuilder 승인 대기열로 간다.
- master 에는 커밋 하나씩, 간격을 두고 push 한다. deploy.yml 이 직전 커밋 하나와만 비교하므로 여러 커밋을 한 번에 올리면 바뀐 파일을 못 찾아 전체 재제출로 넘어가고, 연달아 push 하면 앞 배포가 취소된다.
- 브라우저가 CDN 의 js 를 최대 7일 캐시하므로 다시 온 방문자는 한동안 예전 소리를 듣는다.
- 책장 화면 아래 안내 막대(`#shelf-hud`)가 클릭을 받아서, 작은 화면에서는 막대 밑에 깔린 책이 눌리지 않는다.
- 커밋 author/committer 는 기존 커밋과 같은 AwesomeYelim 계정 정보로 한다.

## 관련 파일 경로
- `js/scene.js`: 씬, 효과음 불러오기(`loadSfx`)와 재생(`playSfx`, `playClick`, `window.__click`), 배경음(`initAudio`, `fadeAmbience`, `AMBIENCE_*`)
- `js/desktop.js`: OS 화면. 아이콘·작업 표시줄·창 닫기·언어 전환에서 `window.__click` 호출
- `js/shelf.js`, `data/shelf.json`: 책장. 책 소리는 `openBook` 과 `update` 에서 `ctx.playSfx` 호출
- `js/sfx.js`, `assets/sfx/`: 효과음 라이브러리 복사본
- `assets/audio/funked-up.mp3`: 배경음. OpenGameArt 원본 파일 그대로
- `assets/audio/ambience.wav`, `scripts/gen-ambience.mjs`: 예전 배경음과 그 생성 스크립트(정리 대상)
- `README.md`: Sound Credits(녹음 출처와 라이선스)
- `scripts/deploy.mjs`, `.github/workflows/deploy.yml`: 배포
