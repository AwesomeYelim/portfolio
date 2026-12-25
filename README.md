# Yelim Hong — Portfolio

**Live site:** https://jiran-ylhong.namo.site

Three.js r128 기반 레트로 방 씬 포트폴리오.  
CRT 모니터 줌인 → 레트로 OS UI 진입 플로우.

![로더에서 ENTER → 방 둘러보기 → 모니터 클릭으로 줌인 → YH/OS 부팅](docs/readme/room-to-desktop.gif)

![YH/OS 데스크톱에서 앱 열기 → 한/영 전환 → STEP BACK 으로 방으로 복귀](docs/readme/desktop-apps.gif)

## Features

- **로더** — GLB 모델 로딩 진행률 표시, 완료되면 `ENTER` 버튼(또는 Enter 키)으로 입장
- **3D 방** — 의자·책상·레트로 컴퓨터(GLB)와 램프·머그·책·포스터. 드래그로 시점 회전(OrbitControls, 팬 없음)
- **모니터 줌인** — 컴퓨터를 클릭하면 카메라가 화면 앞으로 이동하고 CRT 오버레이(스캔라인·비네트·플리커)에서 `YH/OS` 부팅 화면이 나옴
- **레트로 OS UI** — 아이콘·창·작업 표시줄. 한 번에 창 하나, 제목 표시줄로 드래그 이동
  - 앱: `intro.txt` · `about.md` · `stack.cfg` · `work.log` · `projects.dir` · `contact.exe`
- **한/영 전환** — 메뉴바 `EN` / `한국어` 클릭 시 아이콘 이름과 열린 창 내용이 바뀜
- **돌아가기** — `← STEP BACK` 버튼 또는 Esc
- **사운드** — `♪` 버튼으로 배경 음악 켜기/끄기(첫 클릭 때 로드). 배경 음악, 클릭음, 책장 책 효과음 모두 실제 녹음을 Web Audio 로 재생
- **데이터 구동** — 화면 내용은 `data/profile.web.json` 에서 읽음. 상대 경로 → jsDelivr CDN 순으로 시도하고, 둘 다 실패하면 `js/desktop.js` 안의 최소 내용으로 표시

## Tech Stack

- HTML / CSS / JavaScript (빌드 단계 없음)
- [Three.js](https://threejs.org) r128 — unpkg CDN 으로 로드 (`OrbitControls`, `GLTFLoader`)
- Web Audio API
- 개발 서버: [browser-sync](https://browsersync.io) (`npx` 로 실행)
- 배포: GitHub Actions → jsDelivr 캐시 퍼지 + SiteBuilder

## Getting Started

Node.js 만 있으면 된다. 설치할 의존성은 없다(`npm run dev` 가 `npx` 로 browser-sync 를 받아 실행).

```bash
npm run dev
# → http://localhost:8000
```

- `index.html`, `css/*.css`, `js/*.js`, `assets/**` 를 고치면 자동 새로고침
- three.js(unpkg)와 Google Fonts 를 외부에서 받으므로 네트워크가 필요하다
- `http://localhost:8000/#auto` — 로더를 건너뛰고 바로 방으로 들어간다(확인용)

예전 배경음(코드로 합성한 루프, 지금은 쓰지 않음) 다시 만들기:

```bash
node scripts/gen-ambience.mjs   # -> assets/audio/ambience.wav
```

## Structure

```
index.html          entry point
css/
  room.css          3D stage, loader, chrome
  desktop.css       CRT overlay, desktop OS UI
js/
  scene.js          Three.js room scene (chair, deskset, retro_computer GLB), zoom, ambience
  desktop.js        CRT OS desktop UI (icons, windows, taskbar, ko/en toggle)
  sfx.js            효과음 재생 (공용 효과음 라이브러리 복사본, 여기서 고치지 않음)
data/
  profile.web.json  화면 내용 (resume-engine 이 생성, 직접 수정하지 않음)
models/
  chair.glb
  deskset.glb
  retro_computer.glb
  tex/
    screen_base.png
    screen_emis.png
assets/
  poster.png
  audio/
    funked-up.mp3   배경 음악 (아래 Sound Credits)
    ambience.wav    예전 배경음. 브라우저 캐시에 예전 코드가 남은 방문자용으로 남겨 둠
  sfx/              효과음 녹음 mp3 (공용 효과음 라이브러리 복사본)
scripts/
  deploy.mjs        namo.site 배포 (CDN purge + SiteBuilder sync)
  gen-ambience.mjs  예전 배경음 WAV 생성
.github/workflows/
  deploy.yml        master push 시 deploy.mjs 실행
docs/readme/        README 데모 GIF
```

## Deploy

Hosted on [namo.site](https://namo.site) via SiteBuilder MCP.  
Assets served from jsDelivr CDN: `https://cdn.jsdelivr.net/gh/AwesomeYelim/portfolio@master/`

`master` 에 push 하면 GitHub Actions(`.github/workflows/deploy.yml`)가 `scripts/deploy.mjs` 를 실행한다. Actions 탭에서 수동 실행(`workflow_dispatch`)하면 `js/scene.js`, `js/desktop.js`, `data/profile.web.json` 캐시를 퍼지하고 CSS·HTML 을 다시 제출한다.

- `js/` · `models/` · `assets/` · `data/` — jsDelivr 에서 바로 서빙되므로 바뀐 파일의 CDN 캐시만 퍼지
- `css/` · `index.html` — SiteBuilder 에 제출 (CSS 두 파일은 합쳐서, HTML 은 `<body>` 안쪽만 `<script>` 를 빼고)

필요한 시크릿(환경변수) 이름: `SB_TOKEN`, `SB_SITE_ID`, `SB_PAGE_ID`  
선택: `SB_URL`, `GH_REPO`, `GH_BRANCH`, `CHANGED`

## Sound Credits

`js/sfx.js` 와 `assets/sfx/` 는 여러 프로젝트가 함께 쓰는 효과음 라이브러리의 복사본이라 여기서 고치지 않는다. 녹음은 아래 라이선스를 따르며, 필요한 구간만 잘라 모노 mp3 로 바꾸고 음량을 맞춘 것이다.

| 파일 | 원본 | 만든 사람 | 라이선스 |
|---|---|---|---|
| `handbell-g6.mp3` | Hand Bells, G, Single.wav, https://freesound.org/s/339818/ | InspectorJ (www.jshaw.co.uk) | CC BY 4.0 |
| `handbell-b6.mp3` | Hand Bells, B, Single.wav, https://freesound.org/s/339809/ | InspectorJ (www.jshaw.co.uk) | CC BY 4.0 |
| `sleigh-bells.mp3` | Sleigh Bells, Long, A.wav, https://freesound.org/s/402521/ | InspectorJ (www.jshaw.co.uk) | CC BY 4.0 |
| `page-*`, `soft-thud`, `latch-click`, `footstep-*` | 50 RPG sound effects, https://opengameart.org/content/50-rpg-sound-effects | Kenney (www.kenney.nl) | CC0 |
| `ui-click.mp3` | Light Switch 2, https://freesound.org/s/496329/ | Crinkem | CC0 |
| `wind-chime.mp3` | wind chimes - single 04.wav, https://freesound.org/s/398496/ | Anthousai | CC0 |
| `cloth-sit.mp3` | Clothing Ruffle 04.wav, https://freesound.org/s/641387/ | WhiteFire43 | CC0 |
| `water-splash.mp3` | 6 Short water splashes, https://opengameart.org/content/6-short-water-splashes | ezwa | CC0 |

- CC BY 4.0: https://creativecommons.org/licenses/by/4.0/
- CC0 1.0: https://creativecommons.org/publicdomain/zero/1.0/

배경 음악 `assets/audio/funked-up.mp3` 는 Joth (opengameart.org/users/joth) 의 Funked Up, https://opengameart.org/content/funked-up 을 고치지 않고 그대로 쓴다. CC0.
