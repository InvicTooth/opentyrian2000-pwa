# OpenTyrian2000 PWA

[English](README.md) · **한국어**

[브라우저에서 타이리안 2000 플레이하기](https://tyrian2000.voideir.workers.dev/)

[OpenTyrian2000](https://github.com/KScl/opentyrian2000)을 WebAssembly로 빌드하고 Svelte로 런처를 만든 웹 버전입니다. 오프라인 플레이, 브라우저에 게임 저장, 터치 조작, 자동 일시 정지, 다국어 텍스트 표시를 지원합니다. 엔진은 Git 서브모듈로 관리하며 특정 버전에 고정해 두었습니다.

로컬에서 빌드하려면 타이리안 2000 게임 데이터가 필요합니다. 런처의 기체 그림과 Web Edition 로고, 글꼴은 저장소에 포함되어 있습니다. 게임 데이터와 추출한 원문, 게임 번역문, 빌드된 게임은 제외됩니다.

## 로컬 빌드

### 도구와 의존성 설치

Git, Bun, Node.js 22.19 이상, Python 3, `patch`, `libopus` 인코더가 포함된 FFmpeg가 필요합니다. 아래 명령은 macOS 또는 Linux의 셸에서 실행합니다.

```sh
git clone --recurse-submodules https://github.com/InvicTooth/opentyrian2000-pwa.git
cd opentyrian2000-pwa
bun install --frozen-lockfile
git clone https://github.com/emscripten-core/emsdk.git local/emsdk
local/emsdk/emsdk install 4.0.23
local/emsdk/emsdk activate 4.0.23
```

이미 복제한 저장소에서는 처음 두 줄 대신 프로젝트 루트에서 `git submodule update --init --recursive`를 실행합니다. Emscripten 설치와 활성화는 처음 한 번만 하면 됩니다.

### 게임 데이터 준비

`opentyrian2000/README`에 안내된 게임 데이터를 `opentyrian2000/data`에 넣습니다. 파일명은 모두 소문자로 맞춥니다. 빌드할 때 이 폴더 전체가 포함되므로 실행에 필요한 파일만 넣으세요.

엔진을 빌드하면 게임 데이터에서 타이틀 화면과 파비콘, PWA 아이콘을 자동으로 생성합니다. 런처 음악은 `music.mus`에서 타이틀 곡을 추출해 `public/title.ogg`(Opus)로 저장합니다. 음악만 다시 만들려면 `sh tools/title-music.sh`를 실행합니다. 함께 제공하는 D2Koding 글꼴에는 [SIL Open Font License 1.1](public/fonts/D2Koding-OFL.txt)이 적용됩니다.

### 엔진과 웹 앱 빌드

프로젝트 루트에서 영어 원문을 추출하고 엔진을 WebAssembly로 컴파일한 뒤 라이선스 고지를 생성합니다.

```sh
bun tools/extract.ts
sh tools/build-wasm.sh
sh tools/notices.sh
```

빌드할 때 `locales/<언어 태그>/app.json`이 있는 폴더마다 런처에 언어가 하나씩 추가됩니다. 영어판과 같은 구조로 작성하고 `name`에는 해당 언어로 쓴 언어 이름을 넣습니다. 게임 번역에는 `interface.json`과 나머지 게임 번역 파일이 필요합니다. 런처는 저장된 언어, 브라우저의 선호 언어, 영어 순으로 언어를 선택합니다.

원문과 번역 파일을 검사하고 Svelte 타입 검사를 실행한 뒤 웹 앱을 `dist`에 빌드합니다. 마지막 명령으로 빌드 결과를 로컬에서 확인할 수 있습니다.

```sh
bun tools/extract.ts --check
bun run check
bun run build
bun run preview
```

개발 서버는 `bun run dev`로 시작합니다. 엔진 소스나 패치, 게임 데이터를 변경하면 웹 앱을 실행하거나 빌드하기 전에 `sh tools/build-wasm.sh`를 다시 실행하세요.

## 모바일 UI 갤러리

개발 서버에서 `/gallery.html`을 엽니다. 별도 터미널에서 아래 명령을 실행하면 `local/gallery/`에 게임 장면을 생성하거나 갱신합니다. Chrome for Testing 실행 파일의 경로와 개발 서버 포트는 사용 중인 환경에 맞춰 지정하세요.

```sh
bun tools/gallery.ts "<Chrome for Testing 실행 파일 경로>" http://127.0.0.1:5173
```

갤러리는 캡처한 게임 장면 위에 실제 터치 컨트롤러를 그립니다. 전투, 전투 메뉴, 게임 메뉴, 타이틀 화면을 여러 해상도에서 비교하거나 해상도 하나를 선택해 자세히 볼 수 있습니다. 안전 영역은 CSS 픽셀 단위로 시뮬레이션합니다. 배포할 갤러리에 새 장면을 포함하려면 캡처 후 웹 앱을 다시 빌드하세요.

## 배포

웹 버전에는 [GPL-2.0-or-later](LICENSE)가 적용됩니다. 엔진의 `COPYING` 파일과 각 소스 파일의 저작권 고지도 확인하세요. 빌드 과정에서 엔진 소스 파일의 임시 복사본에 `web/game_menu.patch`와 `web/mainint.patch`를 적용합니다.

빌드 결과를 배포하기 전에 엔진과 빌드 스크립트의 변경 사항을 포함해 해당 버전의 소스 코드를 공개하세요. 실행 파일을 배포하는 동안에는 해당 버전의 소스 코드도 계속 받을 수 있어야 합니다.

### Cloudflare Workers

위의 엔진 빌드를 마친 뒤 공개한 커밋과 작업 트리가 일치하는 상태에서 실행합니다. 처음에는 `cf`로 로그인하고 배포 계정을 확인합니다. 계정을 직접 지정하려면 셸에서 `CLOUDFLARE_ACCOUNT_ID`를 설정하세요. 빌드 시 `VITE_SOURCE_REVISION`을 지정하면 런처의 GitHub 링크가 해당 커밋을 가리킵니다.

```sh
bun run cf auth login
bun run cf auth whoami
VITE_SOURCE_REVISION=$(git rev-parse HEAD) bun run build
bun run cf deploy dist --dry-run
```

대상 Worker와 파일 목록을 확인한 뒤 아래 명령으로 배포합니다.

```sh
bun run cf deploy dist
```

게임 데이터, 추출한 원문, 번역문, 이미지, 글꼴에는 각각 별도의 권리가 적용됩니다. 재배포 전에 각 자료의 사용 조건을 확인하세요.
