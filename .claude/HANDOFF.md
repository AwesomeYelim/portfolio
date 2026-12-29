# Portfolio 인계

## 현재 진행 상태
- 방, 컴퓨터 화면, 휴대폰 배치를 새로 만들어 2026-12-25 에 라이브에 올렸고, 사용자가 CSS 도 승인했다. 라이브를 PC 와 휴대폰 크기로 열어 새 방, 컴퓨터 화면, 책 열기, 첫 화면 글꼴, 새 공개 레포가 책으로 나오는 것까지 확인했다.
  - 방: 베이지 벽, 흰 가구, 식물, 창문 빛, 종이 조명. 책장은 책상 위 벽의 선반이 됐다. 가로 화면은 2줄, 세로 화면은 3줄이고 320px 폭 휴대폰에서도 책장과 컴퓨터가 잘리지 않는다.
  - 컴퓨터 화면: 사진처럼 렌더한 모니터 틀(`assets/os/case.webp`) 안에 바다 사진 배경, 메뉴 막대, 창, 소품 사진 아이콘 6개가 놓인 독이 뜬다. 세로 화면과 높이 480px 미만에서는 틀 사진 대신 얇은 플라스틱 테두리를 두르고 화면 전체를 쓴다(`#crt.full`).
  - 첫 화면 글꼴: 필요한 글자만 추린 글꼴을 `css/room.css` 에 심어서 처음부터 제 모양으로 나온다. 예전에는 1초쯤 다른 글꼴로 보이다가 바뀌었다.
  - 확인한 것(헤드리스 Chromium): 창 크기 13가지에서 창, 메뉴, 독이 겹치거나 잘리지 않음, 책장과 컴퓨터가 잘리지 않음, 책과 컴퓨터 열고 닫기, 휴대폰 돌리기, 책장 싱크 14가지, 음악과 조명, 새 js 와 예전 CSS 가 함께 있을 때의 동작, 잎과 가구가 벽이나 책상을 뚫지 않음.
- 첫 로딩을 줄였다. 20Mbps 로 묶고 헤드리스 Chromium(소프트웨어 렌더링)에서 재면 방이 보이기까지 36.8초에서 5.0초가 됐다. 실제 기기에서는 재지 못했다.
  - 컴퓨터 모델 `models/retro_computer.glb` 의 그림을 다시 압축해 16.4MB 에서 3.7MB 로 줄였다. 형태와 재질 이름은 그대로고, 가까이서 원본과 비교했다.
  - 첫 화면이 방을 덮고 있는 동안에는 30장에 한 번만 그린다(`js/scene.js` 의 `covered`). 예전에는 계속 그려서, 모델이 도착하면 밀린 그리기를 처리하느라 멈췄다.
- 라이브는 https://jiran-ylhong.namo.site. 효과음과 배경음은 모두 실제 녹음이다.
  - 클릭: `uiClick`(전등 스위치 달칵).
  - 책장: 책을 꺼낼 때 `pageFlip`, 표지가 열릴 때 `pageOpen`, 다시 꽂힐 때 `thud`. 책장 앞에서는 클릭음을 내지 않는다.
  - 배경음(♪ 버튼): Joth 의 "Funked Up"(CC0, 66초 반복), `assets/audio/funked-up.mp3`. 2026-12-26 부터 ENTER 를 누르면 바로 시작한다(사용자 결정).
- 2026-12-26 에 사용자가 아이폰(소리 켠 상태)에서 음악과 효과음이 하나도 안 난다고 알려 와서 고쳤고, 같은 날 사용자가 아이폰에서 들린다고 확인했다.
  - 사파리는 터치가 끝나는 순간에만 소리를 켜게 해 준다. 예전 코드는 음악 파일을 받은 뒤에 켜 달라고 해서, 거부되면 ♪ 가 OFF 에 머물렀다(규칙을 흉내 내 재현했다). 지금은 소리 장치 하나를 첫 화면에서 만들어 두고 누를 때마다 `wakeSound` 로 깨운다.
  - 다른 앱에 다녀오면 켜져 있다고 하면서 소리를 안 내는 경우가 있어, 휴대폰에서는 가려질 때 멈추고 돌아오면 껐다 켠다(`soundStale`).
  - 휴대폰(`TOUCH`)은 음량을 따로 둔다. PC 값으로는 휴대폰 스피커에서 -37 LUFS 라 거의 안 들렸다.
  - ♪ 버튼은 실제로 소리 장치가 돌 때만 ON 이고, 받는 중이거나 막혀 있으면 `···` 다. 안 난다는 말이 있으면 이 글자부터 묻는다.
  - 음악을 켠 동안 `navigator.audioSession` 을 playback 으로 둬서 아이폰 무음 모드에서도 들린다.
- 배경음 고도화를 master 에 반영했다.
  - 모니터를 확대하면 음악을 끄지 않고 먹먹하게 줄인다(600Hz 아래만 남기고 음량 0.15 → 0.05). 돌아오면 원래대로 된다.
  - 음악이 켜져 있으면 스탠드 빛, 전구, 모니터 화면이 곡의 낮은 음(킥·베이스)에 맞춰 조금 밝아진다. '동작 줄이기'를 켠 방문자에게는 반응하지 않는다.
  - 음악을 처음 켠 직후에는 반응이 1초에 걸쳐 열린다. 예전에는 켠 뒤 약 3초 동안 조명이 최대 밝기에 붙어 있었다.
- 컴퓨터 화면의 Projects 창과 Stack 창은 책장과 같은 목록을 쓴다. `js/shelf.js` 가 공개 레포까지 합친 목록을 `Desktop.setBooks` 로 넘기므로, 새 공개 레포는 책장과 창에 함께 나온다. 예전에는 7월에 적힌 6개만 나왔다. 2026-12-26 에 라이브에 올려 28개가 모두 나오는 것을 확인했다.
  - Projects 창: `data/profile.web.json` 에 적힌 7개를 '대표 프로젝트'로 맨 위에 두고 나머지는 해마다 묶어 카드로 보여 준다. 카드를 누르면 줄인 설명이 펼쳐진다. 목록을 못 받으면 이 7개만 나온다.
  - Stack 창: 두 권 이상에서 쓴 기술 중 위에 없는 것을 `PROJECTS` 줄로 더한다. 2026-12-29 에 사용자 승인을 받아 JavaScript, Three.js, Cloudflare 를 목록에 넣었고 라이브에서 확인했다.
- GitHub 프로필 README(`AwesomeYelim/AwesomeYelim`)를 2026-12-29 에 새로 만들었다. 하루에 한 번 이 레포의 `data/profile.web.json` 에서 Stack 창의 기술 목록을 읽어 README 를 맞춘다. 자세한 내용은 그 레포의 `.claude/HANDOFF.md` 에 있다.
- 2026-12-26 에 컴퓨터 창 6개와 책 29권의 문장을 새로 썼다(한국어와 영어, 사용자 확인). AI 가 쓴 것 같다는 의견으로 사용자 말투에 맞췄다가, 너무 편하다는 의견으로 같은 날 격식 있는 문장으로 다시 바꿨다. 창은 라이브에서 PC 와 휴대폰 크기로, 책은 같은 파일로 두 언어 모두 넘치지 않는 것을 확인했다.
  - 말투 기준: 격식 있는 합니다체, 짧은 문장, 왜 만들었는지를 먼저 적는다. 구어체(귀찮은, 그냥, 제일, 해 봤습니다)와 줄임말(번장, 중나, 걸, 뒀습니다)은 쓰지 않는다. 홍보 문구처럼 쓰지도 않는다: 줄표, 가운뎃점으로 길게 이은 나열, '한글 (English)' 병기, '구조화·확장성·관점' 같은 추상어는 쓰지 않는다. 책의 특징 줄은 짧은 명사형으로 쓴다.
  - 창 문장의 원본은 resume-engine 의 `tools/data/portfolio.text.json` 이고, `tools/generate-portfolio.mjs` 가 `data/profile.web.json` 을 만든다. 책 문장은 `data/shelf.json` 에서 고친다.
  - RACCOON-QUIZ 책은 `auto` 를 빼서 손으로 쓴 문장이 덮어써지지 않는다. 앞으로 저절로 생기는 책은 레포의 About 설명을 그대로 쓰므로, 말투를 맞추려면 문장을 고치고 `auto` 를 뺀다.
- 책장은 사이트를 열 때마다 GitHub 공개 레포 목록을 바로 읽어 맞춘다(`js/shelf.js` 가 `js/shelf-merge.js` 의 `mergeRepos` 를 부른다). 새 공개 레포는 다음에 열 때 마지막 칸에 책으로 꽂히고, 기존 책은 마지막 push 달과 빈 LIVE, 빈 요약이 채워진다.
  - 목록을 못 받거나 2초를 넘기면 저장된 `data/shelf.json` 만 쓴다. 비공개 레포는 이 목록에 나오지 않으므로 아래 예약 작업이 넣는다.
  - 새 레포, 새 push, Website 추가, 레포 14개 추가, 이상한 설명, 한도 초과, 접속 실패, 응답 없음 등 15가지를 헤드리스 Chromium 에서 확인했다.
- 저장된 책장 데이터(`data/shelf.json`)를 갱신하는 예약 작업도 있다. `.github/workflows/shelf.yml` 이 1시간마다(매시 17분) `scripts/sync-shelf.mjs` 를 돌려, 바뀐 것이 있을 때만 `data/shelf.json` 을 커밋하고 CDN 캐시를 퍼지한다.
  - 같은 워크플로가 수동 실행(기본값은 커밋 없이 바뀔 내용만 출력하는 dry run)과, 스크립트나 워크플로 파일이 바뀌어 master 에 push 될 때의 자동 실행(실제 갱신)으로도 돈다.
  - 책 페이지는 `updated`(레포의 마지막 push 달)가 있으면 기간 아래 줄에 `UPDATED 2026.12` 처럼 보여 준다. 기간에 같은 달이 이미 있으면 숨긴다.
  - 2026-12-25 10:12 UTC 에 첫 실제 갱신이 성공했다(push 실행, bot 커밋 `1d1cdd3`). 책 14권에 `updated`, LLC 에 LIVE, 새 책 RACCOON-QUIZ 1권이 들어갔고, 커밋, push, CDN 퍼지와 라이브 책장까지 확인했다. 비공개 레포는 나오지 않았다.
- 비공개 레포도 고른 것만 책으로 낼 수 있다. 예약 작업이 `SHELF_TOKEN`(Actions secret, 읽기 전용 토큰)으로 비공개 레포를 읽고, About 의 Topics 에 `portfolio` 가 달린 것만 책으로 만든다. LIVE 는 Website 주소를 쓰고 CODE 링크는 넣지 않는다. 토큰이 없거나 만료되면 공개 레포만 반영한다.
  - 가짜 GitHub 응답으로 확인했다: 새 책, 설명과 주소 변경, 토큰 없음, 만료된 토큰, 표시하지 않은 비공개 레포가 파일과 로그에 안 나오는 것. 실제 토큰으로는 아직 돌려 보지 못했다.
- 비공개 프로젝트 QUESTBOARD 를 사용자 승인을 받아 책으로 넣었다. 본인만 접속하는 서버라 LIVE 와 CODE 링크 없이 시연 영상(`assets/preview/questboard.mp4`)과 설명만 둔다.
- 레포는 비공개지만 사이트가 공개된 FAITHSCORE 와 NATIVITY 를 사용자 지시로 책에 넣었다. LIVE 와 미리보기 영상이 있고 CODE 링크는 없다. 설명은 사이트에서 볼 수 있는 내용과 쓴 기술만 적었다.
  - 예약 작업이 비공개 책의 사이트(페이지와 거기서 부르는 js, css)를 읽어 지난번과 다르면 `updated` 를 이번 달로 바꾼다(`followSites`). 지난번 상태는 Actions 캐시(`.sites.json`)에 두고, 캐시가 없는 첫 실행은 상태만 적는다. 로컬에서 가짜 사이트로 바뀜, 그대로, 접속 실패를 확인했다. LIVE 가 없는 QUESTBOARD 는 따라가지 않는다.
  - 설명이 비어 있던 BIBLICAL VERSES, LYRICSPLAYER, AI MARKETER 의 요약과 특징을 레포 내용에 맞게 채웠다.
- 공개 주소로 배포된 사이트가 책으로 있다(LIVE 21권). 빠져 있던 예전 포트폴리오를 `PORTFOLIO 2021` 로 넣었고, 다른 사이트로 연결되던 LLC 의 LIVE 를 실제 배포 주소(`https://dongnam-llc.vercel.app`)로 고쳤다.
- `README.md` 에 새 방과 컴퓨터 화면, 책장, 사운드, 책장 자동 갱신(Bookshelf Sync 절), 로더 제출(Structure 와 Deploy 절), 모델·사진·글꼴 출처(Model & Image Credits 절)를 적었다. 맨 위 GIF 2개도 새 방으로 다시 찍었다.
- 페이지에 들어가는 로더를 저장소에 넣었다(`site/loader.js`). `scripts/deploy.mjs` 는 이 파일이 바뀐 push 에서 로더를 SiteBuilder 의 Site JS 로 제출한다(`update_site_js`). 제출은 CSS·HTML 처럼 승인 대기로 들어간다.
  - 2026-12-25 에 사용자가 승인해 새 로더가 라이브에 나갔다. 코드와 소리를 최신 커밋 주소에서 받는 것과 방, 책장, 책, 음악이 정상인 것을 라이브에서 확인했다.
- 헤드리스 Chromium 으로 확인한 것
  - 클릭과 책장: 동작마다 맞는 녹음이 한 번씩 재생된다. 효과음 파일을 못 받으면 소리만 없고 사이트는 그대로 동작한다.
  - 배경음: ♪ 를 누르면 반복 재생한다. 모니터를 확대하면 전체가 약 9dB 작아지고 고음은 약 34dB 줄어든다. 돌아오면 필터가 완전히 열려 원음과 샘플 단위로 같다. 다시 누르면 꺼진다. 파일을 못 받으면 버튼이 OFF 로 남고 콘솔에 경고만 찍힌다.
  - 조명: 음악이 꺼져 있거나 '동작 줄이기'가 켜져 있으면 밝기가 그대로다. 켜져 있으면 스탠드 +35%, 전구 +50%, 화면 +12% 안에서 움직이고, 60fps 에서 중간값은 그 0.38배다. 켠 뒤 첫 1초의 최대는 그 0.3배다.
  - 반복 지점: 브라우저가 mp3 앞뒤 빈 구간을 잘라 준 경우와 남긴 경우 모두 곡이 샘플 단위로 정확히 이어진다(44.1kHz 기준). 48kHz 재생에서도 구간이 샘플 경계에 놓인다.

## 미완성 작업
- 먹먹한 소리와 조명 반응은 사람이 직접 보고 듣는 확인을 아직 하지 않았다.
- 새 비공개 레포가 저절로 책이 되는 것은 사용자가 토큰을 넣고 레포에 `portfolio` 를 달아야 시작된다(다음 할 일 1번). Claude GitHub 앱에 준 권한은 세션에서 레포를 읽는 데만 쓰이고 예약 작업은 쓸 수 없다. 손으로 넣은 비공개 책은 `updated` 만 따라가고 설명은 손으로 고친다.
- 예약 작업(`shelf.yml` 의 `schedule`)은 매시 17분으로 걸었지만 실제로는 몇 시간에 한 번 돈다(2026-12-25 15:42, 21:18 UTC 두 번 정상 실행, 바뀐 것 없음). GitHub 이 예약을 제때 돌리지 않는 것이라 여기서 고칠 수 없다. 공개 레포는 사이트가 직접 목록을 읽으므로 영향이 없고, 비공개 책만 그만큼 늦게 나온다.
- llc 레포의 About Website 칸에 다른 사이트 주소(`https://llc-beta.vercel.app`)가 적혀 있다. 사용자가 GitHub 에서 `https://dongnam-llc.vercel.app` 으로 고쳐야 한다. 책의 LIVE 는 손으로 고쳤고, 스크립트는 이미 있는 값을 덮어쓰지 않는다.
- `PORTFOLIO 2021` 의 연도는 담긴 작업이 모두 2021년 것이라 그렇게 적었다. 실제 제작 연도는 확인하지 못했다(레포에 남은 첫 기록은 2023-07).
- `models/chair.glb`, `models/deskset.glb`, `models/tex/screen*` 는 새 방에서 쓰지 않는다. 브라우저에 예전 `scene.js` 가 남은 방문자가 있어서 아직 지우지 않았다.
- 예전 배경음 정리: `assets/audio/ambience.wav`, `scripts/gen-ambience.mjs`, README 의 해당 줄은 아직 남아 있다. 브라우저 캐시에 예전 `scene.js` 가 남은 방문자가 예전 파일을 요청하기 때문이다. 2027-01-02 이후에 지운다.
- Firefox, Safari 와 실제 휴대폰에서는 확인하지 못했다(이 환경에 없다. 아이폰에서 소리가 나는 것만 사용자가 확인했다). 배경음 반복 지점, 필터, 조명 반응, 새 방과 컴퓨터 화면 모두 해당한다.
- 원격 브랜치 `claude/portfolio-sfx` 는 내용이 master 에 모두 들어갔으니 지워도 된다(세션에서는 삭제가 거부됐다).

## 다음 할 일
1. 비공개 레포 자동 반영 켜기(사용자가 할 일).
   - GitHub 의 fine-grained 토큰을 만든다: Repository access 는 All repositories, 권한은 Metadata 읽기만. 이 레포의 Settings → Secrets and variables → Actions 에 `SHELF_TOKEN` 이름으로 넣는다.
   - 책으로 낼 비공개 레포마다 About 의 Topics 에 `portfolio`, Website 에 배포 주소를 적는다.
   - 첫 실행 뒤 로그와 새 책을 확인하고, 자동으로 들어간 LIVE 주소를 실제로 열어 그 프로젝트가 맞는지 본다(LLC 가 다른 사이트로 연결된 채 라이브에 나간 적이 있다).
2. 소리와 조명 값을 조절할 때는 `js/scene.js` 에서 고친다. 효과음 `SFX_VOL`, 배경음 `AMBIENCE_VOL`, 모니터 화면에서의 배경음 `AMBIENCE_FAR_VOL`·`AMBIENCE_FAR_HZ`, 조명 반응은 렌더 루프의 0.35·0.5·0.12. 방의 색과 빛은 `TONE`, 화면 모양별 카메라와 가구 자리는 `LAYOUT`.
3. 2027-01-02 이후 예전 배경음 파일과 README 의 해당 줄을 지운다.
4. 프로필 데이터 갱신은 PC 의 resume-engine 에서 먼저 `git pull` 을 한 뒤 `npm run sync` 로 한다. pull 없이 돌리면 창 문장이 예전 것으로 돌아간다. PC 에 남은 `tools/data/portfolio.content.json` 은 이제 쓰지 않는다.

## 주의사항
- `data/profile.web.json` 은 resume-engine 이 만든다. 여기서 직접 고치지 않는다. Stack 창의 묶음 이름(Backend, Security · Infra, Data, Frontend)을 바꾸면 프로필 레포의 `tools/readme.mjs` 도 같이 고친다. 데이터를 못 받을 때만 보이는 문장 네 개가 `js/desktop.js` 의 `FALLBACK_MODEL` 에 따로 있으니, 창 문장을 바꾸면 같이 고친다. `data/shelf.json` 은 이 저장소에서 손으로 쓰고, 책장 자동 갱신이 빈 값과 새 책만 채운다.
- `js/shelf-merge.js` 의 규칙
  - `auto: true` 인 책(자동으로 생긴 책)은 레포의 이름, 설명, Website, 언어를 그대로 따라간다. 손으로 다듬은 책은 `auto` 를 빼서 덮어쓰지 않게 한다.
  - 마지막 묶음은 18권까지다(`ROW_MAX`. 세로 화면 선반 한 줄에 들어가는 권수다). 넘치면 나머지 새 레포는 꽂히지 않는다. 지금 10권이다.
  - 제외할 레포는 `EXCLUDE` 에 적는다. fork 와 archived 는 책으로 만들지 않는다.
  - 손으로 쓴 책은 빈 LIVE, 빈 요약, `updated` 만 채운다. 레포 안의 폴더를 가리키는 책은 건드리지 않고, 책을 지우거나 순서를 바꾸지 않는다.
  - 비공개 책은 CODE 링크 대신 `repo` 에 레포 이름을 적어 두고, 그 이름으로 같은 레포인지 알아본다. 지우면 다음 실행에서 같은 책이 또 생긴다.
- 예약 작업(`scripts/sync-shelf.mjs`)은 사이트와 같은 규칙(`js/shelf-merge.js`)을 쓴다. 이 레포의 Actions 로그는 누구나 볼 수 있으므로 고르지 않은 비공개 레포의 이름은 찍지 않는다.
  - 로컬 확인: `REPOS_JSON=<레포 목록 json> DRY_RUN=1 node scripts/sync-shelf.mjs`.
- Projects 창의 카드 모양과 휴대폰 메뉴 막대의 글자 간격(`CARD_CSS`)은 `js/desktop.js` 안에 있다. 이 간격을 빼면 영어 모드의 폭 375~393px 휴대폰에서 글자가 두 줄로 꺾인다. `css/` 는 SiteBuilder 승인을 거쳐야 라이브에 나가서 목록과 같이 두었다. 다음에 CSS 를 고칠 때 `css/desktop.css` 로 옮겨도 된다.
- 비공개 레포를 책으로 넣기 전에는 사용자에게 먼저 묻는다. 넣지 않기로 한 것이 있고, 이 저장소는 공개라 그 이름을 적지 않는다.
- 비공개 책의 미리보기 영상은 배포된 사이트를 헤드리스 Chromium 으로 열어 찍었다. 다시 찍을 때는 `/api` 요청을 가로채 가짜로 답한다. 실제 서비스에 계정이나 데이터를 만들지 않기 위해서다.
- 컴퓨터 화면의 자리와 그림은 서로 맞물려 있다.
  - `case.webp` 는 `models/retro_computer.glb` 를 사이트의 확대 시점과 같은 카메라로 Blender 에서 렌더한 것이다. `js/scene.js` 의 `SCREEN_FILL`, `screenSize`, `HOLE`, 화면 기준점(`screenGroup.position`)이나 컴퓨터 위치를 바꾸면 틀과 유리가 어긋나므로 다시 렌더해야 한다. 렌더할 때는 압축하기 전 모델(커밋 `1e8a060` 의 같은 파일)을 쓴다. `css/desktop.css` 의 259, 209, 1210, 1029 는 그림 안에서 유리 구멍의 자리다.
  - `icons.webp` 는 6칸짜리 한 장이고 순서는 intro, about, stack, achievements, projects, contact 다. 앱이 늘면 그림과 `background-size:600%` 를 함께 바꾼다. 소품은 Blender 로 직접 만들었다.
  - `wall.jpg` 는 Poly Haven 의 `noordhoek_sunset_2`(CC0)를 잘라 창문 반사를 합친 것이다. 아이콘의 조명과 나무 결도 Poly Haven(CC0)이다.
  - 그림 주소는 JS(`dressCRT`)가 `--os-wall`, `--os-icons`, `--os-case` 로 넣는다. 라이브에서는 CSS 가 페이지 안에 들어가 상대 주소를 쓸 수 없기 때문이다. CSS 의 `--os-skin` 은 새 스타일이 라이브에 있는지 JS 가 알아보는 표시라서 지우지 않는다.
  - 창이 뜨는 자리는 CSS 의 `--win-x`, `--win-y`, `--win-w`, `--win-h` 다.
- 그림자는 물건이 움직일 때만 다시 그린다(`redrawShadows`). 물건을 움직이는 코드를 더하면 이 함수를 불러야 한다. 컴퓨터 화면을 보는 동안에는 뒤의 방을 다시 그리지 않는다.
- 클라우드 세션은 워크플로를 직접 실행할 수 없다(실행 요청이 403 으로 거부된다). 실행 기록과 로그는 읽을 수 있다.
- `scripts/sync-shelf.mjs` 나 `shelf.yml` 을 고쳐 master 에 push 하면 책장 갱신이 실제로 돌아 bot 커밋이 생길 수 있다. 미리 보기(dry run)는 로컬에서 `REPOS_JSON` 으로 하거나, 사용자에게 Actions 탭의 Run workflow(기본값이 dry run)를 부탁한다.
- 이 세션을 깨우는 예약 알림(스케줄)은 만들 때도 지울 때도 사용자에게 먼저 묻는다. 확인용 알림을 여러 개 쌓지 않는다.
- `shelf.yml` 의 자동 커밋은 `github-actions[bot]` 이름으로 남고, 기본 토큰으로 push 해서 deploy.yml 을 돌리지 않는다. 그래서 같은 워크플로에서 `data/shelf.json` 의 CDN 캐시를 직접 퍼지한다. 첫 실제 실행에서 CDN 에 새 내용이 나오는 것을 확인했다.
- 자동 커밋이 생기면 PC 의 로컬 저장소가 master 보다 뒤처진다. 그 상태의 push 는 거부되므로 먼저 pull 한다.
- 세션에서 master 에 push 하기 전에도 `git pull --rebase origin master` 로 자동 커밋을 먼저 받는다. 그 위에 커밋 하나를 올려 한 번에 push 하면 deploy.yml 은 평소처럼 그 커밋만 비교한다.
- Actions 로그에 `actions/checkout@v4`, `actions/setup-node@v4` 가 Node.js 20 대상이라는 경고가 찍힌다. 지금은 동작에 문제가 없고 deploy.yml 도 같다.
- 저장소에 60일 동안 활동이 없으면 GitHub 이 예약 실행을 끄는데, 그때는 Actions 탭에서 다시 켠다.
- 새 책의 요약과 LIVE 는 그 레포의 About(설명, Website)에서 온다. 비어 있으면 빈 채로 들어가고, 나중에 채우면 따라간다. Website 에 적힌 주소가 맞는 사이트인지는 스크립트가 알 수 없다.
- 새 로더가 라이브에 나간 뒤로는 새로고침만 해도 최신 js 를 받는다. 예외는 GitHub API 가 답하지 않거나 한 IP 의 시간당 호출 한도를 넘은 경우로, 그때는 `@master` 주소로 돌아가 브라우저에 남은 예전 파일이 보일 수 있다.
- 로더의 동작
  - `https://api.github.com/repos/AwesomeYelim/portfolio/commits/master`(Accept: `application/vnd.github.sha`)로 최신 커밋을 알아내 `@<커밋>` 주소에서 `js/desktop.js`, `js/scene.js` 를 받는다. scene.js 가 자기 주소를 기준으로 `js/shelf.js`, `js/sfx.js`, 소리 파일을 받으므로 코드와 소리는 한 커밋의 것으로 맞춰진다.
  - 2초 안에 알아내지 못하거나 응답이 40자리 16진수가 아니면 `@master` 에서 받는다. 모델과 텍스처는 계속 `@master` 다.
  - `data/` 의 json 은 2026-12-26 부터 js 와 같은 주소(커밋 주소)에서 먼저 받고, 안 되면 `@master` 로 간다(`js/shelf.js`, `js/desktop.js` 의 `DATA_URLS`). 퍼지가 성공으로 끝나도 `@master` 는 예전 파일을 한참 내준다. GitHub 원본이 5분 동안 캐시되고, jsDelivr 가 두 회사 서버를 번갈아 써서 한쪽만 새 파일인 때도 있다. 그래서 `@master` 를 한 번 받아 보고 반영됐다고 판단하지 않는다. 라이브 화면을 열어 글까지 본다.
- 로더(`site/loader.js`)는 SiteBuilder 의 Site JS 에 들어가는 코드다. 저장소에서 고치면 push 때 자동 제출되고 승인을 거쳐야 라이브에 나간다. SiteBuilder 편집기의 코드 보기(탭: Page HTML / Page CSS / Site CSS / Site JS)에서 직접 고치면 저장소와 어긋난다.
- SiteBuilder 승인이 필요한 것은 CSS, 페이지 HTML, 로더뿐이다. 책장 데이터, js, 소리, 모델은 승인 없이 반영된다. SiteBuilder 의 'MCP 서버' 페이지에 'AI 도구의 변경 사항을 자동으로 적용' 스위치가 있지만 SiteBuilder 는 운영 사이트에서 꺼 두기를 권한다.
- SiteBuilder MCP 도구는 `update_site_css {css}`, `update_page_html {pageId, html}`, `update_site_js {js}` 를 쓴다. `scripts/deploy.mjs` 의 `mcp()` 는 도구가 `isError` 로 답하면 실패로 처리한다(CSS, HTML 제출에도 적용).
- `js/sfx.js`, `assets/sfx/` 는 공용 효과음 라이브러리의 복사본이다(raccoon-quiz 5387b87 에서 복사). 여기서 고치지 말고 라이브러리를 고친 뒤 다시 복사한다.
- 효과음 음량은 `SFX_VOL`(전체)과 `playSfx` 를 부르는 곳의 vol(소리별)이다. PC 값(0.3)은 raccoon-quiz 와 같고 휴대폰은 0.9 다.
- 효과음은 첫 화면에서 받아 두고(녹음 16개, 약 230KB) ENTER 부터 소리가 난다. 배경음은 READY 가 뜬 뒤에 받는다.
- 라이브에 올린 뒤에는 화면뿐 아니라 소리도 PC 와 휴대폰 크기에서 동작마다 확인한다. 출력 직전에 AudioWorklet 을 끼워 최댓값을 재면 화면이 밀려도 놓치지 않는다. Playwright 의 `evaluate` 는 사용자가 누른 것으로 쳐서 자동 재생 제한을 풀어 버리므로, 소리 시험에서는 CDP `Runtime.evaluate` 를 `userGesture: false` 로 쓴다.
- 배경음 곡을 바꿀 때는 `js/scene.js` 의 `AMBIENCE_URL`, `AMBIENCE_LEAD`, `AMBIENCE_LOOP`, `AMBIENCE_VOL` 을 함께 바꾼다.
  - `AMBIENCE_LEAD`, `AMBIENCE_LOOP` 는 그 mp3 의 앞쪽 빈 구간과 실제 곡 길이다. 지금 값은 파일 안의 iTunSMPB 태그(앞 528샘플, 곡 2919724샘플, 44.1kHz)에서 왔다.
  - Chromium 은 이 태그를 읽어 빈 구간을 잘라 주고, 안 잘라 주는 브라우저에서는 코드가 앞 528샘플을 건너뛴다.
  - PC 의 `AMBIENCE_VOL` 0.15 는 예전 배경음(0.35)과 같은 체감 크기(LUFS 기준)가 되게 맞춘 값이다.
  - 파일 이름도 새로 짓는다. 같은 이름으로 덮어쓰면 캐시된 예전 파일과 새 설정값이 섞인다.
  - 조명 반응 상수(평균 1.5초, 배율 6, 감쇠 0.22초)는 이 곡의 낮은 음 세기를 재서 정했다. 곡을 바꾸면 다시 잰다.
- 조명 반응(`ambienceBeat`)은 낮은 음이 최근 평균보다 셀 때 올라간다. 막 켰을 때는 평균이 없으므로, 소리가 나오기 시작한 뒤 지금까지의 평균을 쓰다가 1.5초쯤부터 최근 평균으로 넘어가고, 반응도 1초에 걸쳐 연다. `low > 0` 조건과 `dt / beatAge` 를 빼면 켠 직후 조명이 최대에 붙는다.
- 조명 반응은 프레임이 높을수록 조금 더 활발하다(중간값이 30fps 0.30, 60fps 0.38, 144fps 0.45). 분석기가 읽을 때마다 평활하기 때문이다.
- 배경음 반복 구간은 `initAudio` 에서 버퍼의 샘플 경계에 맞춰 반올림한다(`snap`). 어긋나면 재생 내내 보간이 걸려 고음이 줄어든다(빈 구간이 남은 버퍼를 48kHz 로 재생할 때 약 1dB). 이 줄을 빼지 않는다.
- 배경음은 곡 → 필터(`lowpass`) → 음량(`gain`) → 출력으로 흐르고, 조명용 분석기(`analyser`)는 필터와 음량을 거치기 전의 곡을 본다. 그래서 모니터 화면에서도 조명은 같은 세기로 반응한다.
- 필터를 열어 둘 때의 컷오프는 `ctx.sampleRate / 2` 다. 이 값일 때만 브라우저가 필터를 그대로 통과로 처리한다. 20000 같은 값으로 바꾸면 방에서 듣는 소리의 고음이 깎인다.
- lowpass 필터의 `Q` 는 dB 단위다. 지금 0.7 은 컷오프 바로 아래(455Hz 부근)를 1.7dB 올린다.
- `js/scene.js` 가 `playSfx` 를 `js/shelf.js` 에 넘긴다. 캐시 때문에 예전 scene.js 와 새 shelf.js 가 섞이면 콘솔에 `ctx.playSfx is not a function` 이 찍히지만 책은 정상으로 열리고 닫힌다. 반대로 섞이면 책 소리만 없다.
- master 에 push 하면 바로 라이브에 반영된다. `js/`·`assets/`·`data/`·`models/` 는 jsDelivr 캐시 퍼지, `css/`·`index.html`·`site/loader.js` 는 SiteBuilder 승인 대기열로 간다.
- master 에는 커밋 하나씩, 간격을 두고 push 한다. deploy.yml 이 직전 커밋 하나와만 비교하므로 여러 커밋을 한 번에 올리면 바뀐 파일을 못 찾아 전체 재제출로 넘어가고, 연달아 push 하면 앞 배포가 취소된다.
- 책장 화면 아래 안내 막대(`#shelf-hud`)가 클릭을 받아서, 작은 화면에서는 막대 밑에 깔린 책이 눌리지 않는다.
- 커밋 author/committer 는 기존 커밋과 같은 AwesomeYelim 계정 정보로 한다.

## 관련 파일 경로
- `js/scene.js`: 씬(`TONE`, `LAYOUT`), 컴퓨터 화면 자리(`alignCRT`)와 사진(`dressCRT`), 대기 화면(`drawIdle`), 효과음 불러오기(`loadSfx`)와 재생(`playSfx`, `playClick`, `window.__click`), 배경음(`initAudio`, `fadeAmbience`, `ambienceTarget`, `AMBIENCE_*`), 조명 반응(`ambienceBeat`, 렌더 루프의 `pulse`)
- `css/desktop.css`, `assets/os/`: 컴퓨터 화면의 모양과 사진
- `css/room.css`: 색, 글꼴, 첫 화면, 버튼, 책 페이지
- `data/profile.web.json`: 창 문장과 회사에서 한 일(resume-engine 이 만든 파일)
- `js/desktop.js`: OS 화면. 창 내용은 `bodyHtml`, 책장 목록은 `setBooks`, `addProjects`, `addStack`. 아이콘·작업 표시줄·창 닫기·언어 전환에서 `window.__click` 호출
- `js/shelf-merge.js`: 레포 목록을 책장 데이터에 합치는 규칙. 사이트와 예약 작업이 함께 쓴다
- `js/shelf.js`, `data/shelf.json`: 책장. 책 소리는 `openBook` 과 `update` 에서 `ctx.playSfx` 호출, 책 페이지 내용과 `UPDATED` 줄은 `fill`
- `js/sfx.js`, `assets/sfx/`: 효과음 라이브러리 복사본
- `assets/audio/funked-up.mp3`: 배경음. OpenGameArt 원본 파일 그대로
- `assets/audio/ambience.wav`, `scripts/gen-ambience.mjs`: 예전 배경음과 그 생성 스크립트(정리 대상)
- `README.md`: 기능 목록, 구조, 배포, Bookshelf Sync, Sound Credits(녹음 출처와 라이선스), Model & Image Credits(컴퓨터 모델은 CC BY 4.0 이라 표기를 지우지 않는다)
- `scripts/deploy.mjs`, `.github/workflows/deploy.yml`: 배포(CDN 퍼지, CSS·HTML·로더 제출)
- `site/loader.js`: 페이지에 들어가는 로더(SiteBuilder 의 Site JS). 최신 커밋 주소에서 `js/desktop.js`, `js/scene.js` 를 받는다
- `scripts/sync-shelf.mjs`, `.github/workflows/shelf.yml`: 저장된 책장 데이터를 갱신하고, 고른 비공개 레포를 책으로 넣고, 비공개 책의 사이트가 바뀌었는지 보는 예약 작업
