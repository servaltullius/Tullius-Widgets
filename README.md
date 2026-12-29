# Tullius Widgets

Skyrim SE용 전투 스탯 HUD 모드. [Prisma UI](https://www.nexusmods.com/skyrimspecialedition/mods/148718) 기반의 현대적인 웹 UI와 항목별 독립 배치를 제공하며, STB Widgets를 대체할 수 있는 확장형 HUD를 목표로 합니다.

![Tullius Widgets 컴팩트 묶음 HUD (전투 중)](docs/design/cluster-hud/combat-1080p-closeup.jpg)

<sub>컴팩트 묶음 HUD 전투 화면(1080p, 게임 장면 위에 HUD 화면을 렌더한 이미지, [전체 화면](docs/design/cluster-hud/combat-1080p.jpg)). 기존 카드형은 [클래식 스타일](docs/design/compact-hud/classic-unchanged-1080p.jpg)로 계속 쓸 수 있습니다.</sub>

## Features

- **컴팩트 HUD** — 설정 → 표시와 모양 → 컴팩트 배치에서 **묶음** 또는 **자유 배치** 선택
  - **묶음**(신규 설치 기본값)은 레벨·경험치와 장비를 한곳에 모으고, 무기를 들거나 전투에 들어가면 생활 줄을 전투 줄로 바꿉니다. 자원 바를 켜거나 지속 효과를 묶음에 붙여 둘 수 있고, 효과 목록만 떼어 옮길 수도 있습니다
    - 병이나 저주에 걸리거나 흡혈귀가 피를 마실 때가 되면(2~4단계) 묶음에 한 줄이 더 나옵니다. 끝나는 시간이 없는 해로운 효과는 중독이나 굶주림도 저주로 셉니다. 설정 → 성장·플레이어에서 끌 수 있습니다
  - **방패 모양** — 설정 → 위치와 크기 → 묶음 모양에서 **방패**를 고르면 묶음이 둥근 방패로 바뀝니다([그림](docs/design/cluster-hud/shield-1080p-closeup.jpg)). 테두리의 쇠판이 남은 체력이고, 가운데에 체력 %가 나옵니다. 60초 안에 끝나는 효과는 방패 옆 시간축을 따라 다가오고, 포효 재사용 대기는 방패 위 칸에 초로 나옵니다. 60초가 넘는 해로운 효과는 축 끝이나 방패 옆에 남은 시간과 함께 나오고, 전투 중이거나 무기를 들면 매지카와 스태미나의 남은 값이 숫자로도 나옵니다
    - 불에 타면 테두리에 불길이 오르고, 냉기를 맞으면 얼음 가시가 돋고, 중독되면 독이 흘러내립니다. 여러 가지가 겹치면 테두리를 나눠 불은 위, 냉기는 양옆, 독은 아래에 함께 나옵니다
    - 질병(둘 이상이면 개수와 함께), 흡혈귀의 굶주림(2~4단계), 저주, 과적은 방패 위쪽에 작은 표지로 나옵니다. 저주에 걸리면 이름이 방패 옆에 5초 동안 나옵니다. 불·냉기·독과 질병·흡혈귀·저주 표시는 설정 → 성장·플레이어에서 끌 수 있습니다
  - **자유 배치**에서는 항목마다 위치·크기·표시 조건을 정합니다. 업데이트하면 기존 배치로 시작하고, 자유 배치 컴팩트 사용자는 설정 창의 안내 카드에서 묶음을 선택할 수 있습니다
  - **장비 슬롯 R / L / Z / P** — 무기·주문 종류 아이콘, 손별 공격력, 마법부여 충전률 바, 무기에 바른 독의 남은 횟수, 활·석궁 화살 수, 포효 재사용 대기시간(남은 초)과 배운/해금 단어, 마지막으로 마신 물약과 남은 개수
  - 지속 효과: 분류 아이콘(체력/속성 저항/방어/투명화 등), 효과 크기, 남은 시간, 해로운 효과 강조, 해로운/이로운 효과만·긴 효과 숨김 필터, 아래로/위로 쌓기(위로 쌓으면 아래쪽 끝이 고정되고 중요한 효과가 맨 아래, 화면 맨 위 나침반 줄 아래까지만 자람)
  - 금화·경험치 증감(+120 등) 짧은 표시, 원값이 다를 때만 원값 표시, 상한/음수는 색으로 구분
  - 게임 안에서도 같은 모양이 나오도록 폰트(Pretendard, OFL)를 함께 배포
- **클래식 카드 스타일** — 기존 노르딕 카드형 HUD. 업데이트 전부터 쓰던 설정은 자동으로 클래식을 유지하며, 설정 → 표시와 모양에서 언제든 전환 가능. 무기 카드에 충전률·독·탄약 한 줄 표시
- **자유 배치·클래식에서 편집할 수 있는 29개 항목**
  - 성장/플레이어: 경험치 진행도, 레벨, 골드, 소지 무게, 체력, 매지카, 스태미나
  - 저항력: 마법, 화염, 냉기, 전기, 독, 질병
  - 방어: 방어도, 피해 감소율
  - 공격: 오른손/왼손 공격력, 치명타 확률
  - 장착: 오른손, 왼손, 포효/파워, 최근 마신 물약
  - 시간: 스카이림 날짜/시간, 현실 날짜/시간, 날씨, 누적 플레이 시간, 지난 날짜(바닐라 통계의 "지난 날")
  - 이동: 이동 속도
  - 효과: 지속 버프/디버프 목록
- **자유 배치·클래식의 항목별 표시 조건** — 위젯마다 항상 / 전투 중 / 값이 바뀔 때 / 전투 중 또는 값이 바뀔 때 중 선택
- **컴팩트 위치·크기 프리셋** — 왼쪽 아래 / 오른쪽 아래 / 왼쪽 위 / 오른쪽 위, 아주 작게~크게로 전체를 한 번에 이동·확대(작은 화면은 '크게' 권장)
- **배치 슬롯 3개** — 현재 배치(스타일·위치·크기·표시 여부)를 저장해 두고 언제든 불러오기
- **두 가지 아이콘 스타일** — 대중적인 표준 심볼이 신규 설치 기본값이며, 도로롱 아이콘도 선택 가능(클래식은 기존 도로롱 배지, 컴팩트는 작은 크기에 맞춘 미니 도로롱 76종)
- **사용자 아이콘 팩** — `PrismaUI/views/TulliusWidgets/icon-packs/<팩 이름>/`에 PNG를 넣으면 컴팩트 HUD 아이콘을 바꿀 수 있습니다. 넣은 아이콘만 바뀌고 나머지는 기본 아이콘이 쓰입니다. 만드는 법과 파일 이름 목록: [docs/icon-packs.md](docs/icon-packs.md)
- **사용자 글꼴** — `PrismaUI/views/TulliusWidgets/user-fonts/<글꼴 이름>/`에 글꼴 파일을 넣으면 설정에서 골라 클래식·컴팩트 HUD에 적용할 수 있습니다. [설치 및 배포 방법](docs/user-fonts.md)
- **경험치 진행 위젯** — 레벨 마크, 현재/필요 경험치 수치, 가로 진행 막대를 한 위젯에 표시
- **저항 원본/실효 동시 표시** — 저항 이름과 실제 적용 수치, 캡 적용 전 원본 수치를 가로형 위젯에서 구분
- **장착 슬롯 표시** — 오른손/왼손 장비와 선택된 포효/파워 이름 표시, 공격력 위젯과 장비 위젯에 서로 다른 아이콘 사용
- **지속 버프/디버프 리스트** — 주문/포션 소스명 우선 + 효과명 + 남은 시간(초)을 인스턴스 단위로 동적 표시
- **HUD 편집** — 묶음에서는 전체를 이동·확대하고 안에 보일 항목을 고릅니다. 자유 배치와 클래식에서는 각 위젯을 이동, 크기 조절, 잠금, 표시/숨김, 앞뒤 순서 변경할 수 있습니다
- **정밀 배치 도구** — 마우스 드래그와 이웃 위젯 스냅, 방향키 1px 이동, `Shift+방향키` 10px 이동, 정렬 가이드, `Ctrl+Z`/`Ctrl+Y` 되돌리기·다시 실행
- **해상도·화면비 대응** — 4K는 비례 확대, 21:9 울트라와이드에서도 묶음이 가로로 벌어지지 않도록 가까운 화면 가장자리 기준으로 배치
- **주기 동기화(Heartbeat)** — 이벤트가 없는 구간에도 짧은 주기로 스탯을 재동기화해 표기 정지/드리프트를 완화
- **자동 숨김** — iHUD처럼 평소에는 HUD를 서서히 숨기고, 전투 중·무기/주문을 꺼냈을 때·웅크렸을 때·체력/매지카/스태미나가 가득 차지 않았을 때·값이 바뀌었을 때 다시 표시(조건별로 켜고 끔). 조건이 끝난 뒤 숨기기까지 0~30초 지연. 이전 버전의 `전투 중에만`·`값 변화 시에만 표시` 설정은 자동 숨김으로 옮겨집니다
- **자유 카메라 표시** — 자유 카메라(콘솔 `tfc`, SexLab·OStim 장면 등)에서 숨김 / 체력·매지카·스태미나만 / 전체 중 선택
- **런타임 진단 경고 배너** — 지원하지 않는 게임 버전이거나 그 버전용 Address Library 파일이 없으면 게임 내 경고 표시
- **첫 실행 온보딩 카드** — 설정 키/전체 표시 키/표시 모드 핵심 사용법 안내(바꾼 키로 표시). 설정을 한 번 열면 사라지고, 그때 게임의 체력·매지카·스태미나 바를 위젯으로 바꿀지 묻습니다
- **단축키 변경** — 설정 패널 키(기본 Insert)와 전체 표시/숨김 키(기본 F11)를 F1~F12·탐색 키·숫자패드 중에서 지정. 콘솔·글자 입력 중에는 반응하지 않음
- **설정 패널** (Insert 키)
  - 선택한 위젯의 표시/숨김, 잠금, 크기, 좌표, 앞뒤 순서와 기본 위치 복원
  - 자동 숨김(표시 조건, 숨김 지연), 값 변화 표시 유지 시간(초), 자유 카메라 표시
  - HUD 스타일(컴팩트/클래식 카드), 전체 투명도와 HUD 폰트 프리셋
  - 장비 이름 표시(항상/바꿀 때만/숨김), 경험치 숫자 표시, 위젯별 표시 조건
  - 표준/도로롱 아이콘 선택과 도로롱 보조 뱃지 설정
  - 저항, 소지 무게, 시간, 지속 효과의 표시 방식
  - 색상 톤 (자동 HUD 감지 or 수동)
  - 배경 투명 모드
  - 프리셋 내보내기/가져오기
- **게임 메뉴 자동 숨김** — 인벤토리, 지도, 제작 등 18종 메뉴 감지
- **외부 JSON 다국어 지원** — 기본 한국어/영어 제공, 추가 언어는 JSON 파일로 확장 가능

## Requirements

- Skyrim SE (1.5.97 / 1.6.x / 1.7.x)
- [SKSE64](https://skse.silverlock.org/)
- [Prisma UI](https://www.nexusmods.com/skyrimspecialedition/mods/148718) (1.7.x는 1.5.0 이상 필요)
- [Address Library for SKSE Plugins](https://www.nexusmods.com/skyrimspecialedition/mods/32444) (1.7.x는 최신 버전 필요)

## Installation

1. [Releases](https://github.com/servaltullius/Tullius-Widgets/releases) 에서 `TulliusWidgets-v*.zip` 다운로드
2. zip 내용물을 `Skyrim Special Edition/Data/` 폴더에 복사
3. 게임 실행

설치 후 폴더 구조:
```
Data/
  SKSE/Plugins/TulliusWidgets.dll
  PrismaUI/views/TulliusWidgets/index.html
  PrismaUI/views/TulliusWidgets/i18n/manifest.json
  PrismaUI/views/TulliusWidgets/i18n/ko.json
  PrismaUI/views/TulliusWidgets/i18n/en.json
  PrismaUI/views/TulliusWidgets/assets/...
```

## 다른 HUD 모드와 함께 쓰기

Tullius Widgets는 게임 기본 HUD 파일(`hudmenu.swf`)과 다른 모드의 파일을 바꾸지 않습니다. 같은 정보가 두 번 보이면 한쪽에서 끄세요.

- **STB Widgets**는 빼도 됩니다. Tullius Widgets는 STB Widgets 없이 동작합니다. 둘 다 켜면 레벨, 저항, 장비 같은 정보가 두 번 보입니다.
- **TrueHUD, SkyHUD, moreHUD**는 같이 쓸 수 있습니다. Skyrim 1.6.1170에서 세 모드와 함께 로드되는 것을 확인했습니다.
- **체력·매지카·스태미나 바**는 Tullius Widgets에서 기본으로 꺼져 있습니다. 게임 기본 바나 TrueHUD의 바를 쓰려면 그대로 두세요. 방패 모양은 테두리에 체력·매지카·스태미나를 보여 주며, 설정 → 성장·플레이어에서 끌 수 있습니다.

### 게임 기본 바 대신 위젯의 바 쓰기

설정(`Insert`) → 성장·플레이어에서 **게임 기본 바 숨기기**를 켭니다. 새로 설치하고 설정을 처음 열면 맨 위에서도 고를 수 있습니다.

- 위젯에 켠 바만큼 게임의 바가 숨습니다. 체력만 켜면 매지카와 스태미나는 게임의 바가 나옵니다. 켠 바가 하나도 없으면 셋 다 켭니다.
- 위젯을 단축키로 끄거나 즐겨찾기처럼 게임 바가 남는 메뉴를 열면 게임의 바가 돌아옵니다.
- 위젯의 바는 가득 차지 않은 동안 자동 숨김이나 표시 조건과 상관없이 나옵니다. 게임 바가 없는데 위젯도 숨어서 체력을 못 보는 일을 막기 위해서입니다. 가득 차 있을 때는 자동 숨김대로 사라지고, 그때 게임 바가 대신 나오지는 않습니다. 자유 카메라에서 위젯을 숨기도록 두었으면(기본값) 그동안 게임 바도 나오지 않습니다.
- 매지카나 스태미나가 모자라 행동하지 못하면 게임 바가 깜빡이던 신호가 위젯의 바로 옮겨집니다. 방패에서는 테두리의 매지카·스태미나 구간이 제 색으로 깜빡입니다.
- 바닐라 HUD와 SkyHUD 계열 HUD에서 동작합니다. 전에 SkyHUD의 `skyhud.txt`에서 `uPersistentMeter=2`로 바를 숨겼다면 그대로 두어도 됩니다.
- TrueHUD의 바는 TrueHUD가 따로 그립니다. TrueHUD의 MCM에서 플레이어 위젯을 끄세요.

### 묶음이 게임 기본 바와 겹칠 때

묶음의 기본 위치는 게임 기본 체력·매지카·스태미나 바보다 위입니다. v1.12.0의 기본 위치는 더 낮아서 매지카 바와 겹칠 수 있었습니다. v1.12.0에서 묶음을 옮기거나 모서리·크기를 골랐다면 그 위치가 업데이트 뒤에도 남습니다. 이때는 설정 → 위치와 크기 → 묶음 모서리에서 모서리를 다시 고르면 새 기본 위치로 옮겨집니다.

## Localization

- 기본 번역 파일 위치:
  - `Data/PrismaUI/views/TulliusWidgets/i18n/manifest.json`
  - `Data/PrismaUI/views/TulliusWidgets/i18n/ko.json`
  - `Data/PrismaUI/views/TulliusWidgets/i18n/en.json`
- 새 언어를 추가하려면:
  1. `i18n/<language-code>.json` 파일을 추가합니다. 예: `fr.json`
  2. `manifest.json`의 `defaultLanguage`와 `languages` 배열을 필요에 맞게 갱신합니다.
  3. 게임에서 설정 패널의 `Language` 드롭다운으로 선택합니다.
- 번역 JSON은 평평한 key-value 구조이며, 일부 키가 비어 있으면 기본 영어 문자열로 fallback됩니다.
- 번역 파일이 깨지거나 누락돼도 기본 내장 한국어/영어 번역으로 UI가 계속 동작합니다.

## Controls

| 키 | 동작 |
|----|------|
| `Insert` | 설정 패널 열기/닫기 (설정 → 단축키와 언어에서 변경 가능) |
| `F11` | 위젯 전체 표시/숨김 (설정 → 단축키와 언어에서 변경 가능) |
| `ESC` | 한 단계씩 물러남: 열린 메뉴 닫기 → 위젯 선택 해제 → 배치 편집 취소 → 설정 패널 닫기 (고정) |
| 클릭 | 설정 패널이 열린 동안 묶음이나 위젯 선택 |
| 드래그 | 선택한 묶음이나 위젯 이동 |
| 우하단 핸들 드래그 | 선택한 위젯 크기 조절 (위로 쌓는 효과 목록은 아래쪽 끝이 고정되므로 핸들이 우상단에 있음) |
| `방향키` | 선택한 위젯 1px 이동 |
| `Shift+방향키` | 선택한 위젯 10px 이동 |
| `Ctrl+Z` / `Ctrl+Y` | 설정 패널이 열린 동안 배치 편집 되돌리기 / 다시 실행 |

## 설정 파일과 백업

설정은 `Data/SKSE/Plugins/TulliusWidgets.json`에 저장됩니다. MO2를 쓰면 보통 `overwrite/SKSE/Plugins/`에 생기며, MO2의 Data 탭에서 실제 위치를 확인할 수 있습니다. 백업도 같은 폴더에 생깁니다.

게임이 실행 중일 때 게임 밖에서 파일을 바꾸면, 다음 세이브 로드나 설정 저장 시 바뀐 파일을 다시 불러옵니다. 이때 저장되지 않은 게임 안 편집은 버리고 설정 창에 안내를 표시합니다. 파일을 지우면 새 설치 기본값을 불러옵니다.

저장된 설정을 읽지 못하면 화면 위쪽과 설정 창에 바로 안내가 뜹니다. 그 상태에서 아무것도 바꾸지 않으면 설정 파일은 그대로 남습니다. 설정 창을 열어 안내를 읽는 것만으로는 저장하지 않습니다.

- `TulliusWidgets.json.prev`
  - 게임을 켠 뒤 첫 저장 직전에 기존 설정 파일이 있으면 이 이름으로 복사합니다.
  - 그 게임 동안에는 다시 바뀌지 않고, 다음에 게임을 켜서 처음 저장할 때 새로 바뀝니다.
- `TulliusWidgets.json.unloaded-<날짜-시각>.bak`
  - 화면이 읽지 못한 설정 파일 위에 새 설정이 저장되기 직전의 예전 파일입니다.
  - 최신 5개까지 남습니다. 직접 이름을 지어 둔 다른 `.bak` 파일은 지우지 않습니다.
  - 이 백업이 생기면 안내가 백업 파일 이름으로 바뀝니다.
  - v1.1.8 이전 형식의 설정 파일도 처음 저장할 때 한 번 이렇게 남습니다. 이 경우는 읽기에 실패한 것이 아니라서 안내가 뜨지 않습니다.
- 이 백업을 만들 수 없거나 기존 파일을 확인할 수 없으면, 파일을 보호하려고 저장하지 않습니다. 이때는 저장 실패 경고가 뜹니다.

**되돌리는 방법**
1. 게임을 끕니다.
2. 지금의 `TulliusWidgets.json`을 다른 이름으로 바꿔 둡니다.
3. 되돌리고 싶은 백업 파일의 이름을 `TulliusWidgets.json`으로 바꿉니다.

예전 파일이 손상되어 읽지 못한 경우라면 그 백업도 같은 상태일 수 있습니다. 읽지 못한 이유는 `Documents/My Games/Skyrim Special Edition/SKSE/TulliusWidgets.log`에 남습니다.

## Release Notes Policy

- 릴리즈/프리릴리즈 제목: `Tullius Widgets v<version>`
- ZIP 산출물:
  - 기본(권장, CI 없이): `TulliusWidgets-v<version>.zip`
  - CI 아티팩트(선택): `TulliusWidgets-v<version>-ci.zip`
- ZIP 루트 구조: `SKSE/Plugins/...` + `PrismaUI/views/TulliusWidgets/...`
- 한국어 패치노트 파일: `docs/release-notes/<version>.ko.md`
- 로컬 릴리즈 스크립트(Windows): `pwsh -File .\scripts\release-local.ps1`
- 로컬 릴리즈 가이드: `docs/local-release.ko.md`
- 필수 섹션:
  - `## 변경 요약`
  - `## 사용자 영향/호환성`
  - `## 설치/업데이트 안내`

## 표시값 기준 (원본/실효 분리)

- 치명타 확률: 런타임 계산 `원본값`을 기반으로 `실효 표시 0% ~ 100%`로 출력
- 저항(마법/화염/냉기/전기/독): `원본값`은 별도 보조 텍스트로 표시, 실효값은 `85%` 상한 기준으로 안내
- 질병 저항: `원본값`/`실효값` 분리, 실효값은 `0% ~ 100%`
- 방어도/피해감소: 피해감소는 게임과 같은 `방어도 × 0.12 + 착용 부위(머리·몸통·손·발·방패)당 3%`로 계산하고 `80%` 캡 적용, 방어도는 부위 보너스를 반영한 `최대 효율 AR` 기준 보조 표기로 안내
- 오른손/왼손 공격력: 표시 안전 범위 `0 ~ 9999`

브릿지 payload 스키마 문서: `docs/stats-payload-schema.md`

## Building from Source

### Requirements
- Windows
  - Visual Studio C++ Build Tools 또는 Visual Studio Community
  - [XMake](https://xmake.io/)
  - PowerShell 7 (`pwsh`). 패키징(`release-local.ps1`)은 Windows PowerShell 5.1에서 돌지 않습니다. 5.1은 zip 안 경로를 `\`로 씁니다.
- WSL/Linux
  - Node.js 22+, npm
  - Windows 쪽 PowerShell 7(`pwsh.exe`)을 부를 수 있는 WSL 환경. 없으면 `package.sh`가 WSL에서 압축하며, 이때는 `zip`이 필요합니다.

### 권장 빌드 경로
- 프런트만 확인할 때는 WSL/Linux에서 `view` 기준으로 빌드하면 됩니다.
- DLL까지 포함한 전체 빌드/패키징은 Windows MSVC가 필요합니다.
- WSL에서 저장소를 열고 작업 중이어도 `./scripts/package.sh` 또는 `scripts/release-local.ps1`가 내부적으로 Windows 쪽 빌드를 위임하므로, 별도 수동 복사 없이 현재 worktree에서 실행해도 됩니다.

### Frontend
```bash
cd view
npm install
npm run build
```

테스트:
```bash
cd view
npm test                                     # 단위 테스트(vitest, jsdom)
npx playwright install --only-shell chromium # 처음 한 번: 브라우저 테스트용 Chromium
npm run e2e                                  # 브라우저 테스트(Playwright, e2e/*.e2e.ts)
```
브라우저 테스트는 Vite 개발 서버를 1920×1080 Chromium으로 열고, 플러그인 대신 화면의 브리지 함수(`settingsState`, `updateStats`, `toggleSettings`)로 설정과 상태를 넣습니다. 위젯 위치, 드래그, 설정 창 같은 화면 동작을 확인하며 GitHub Actions에서도 돕니다. 게임 화면 엔진(Ultralight)에서만 드러나는 동작은 게임에서 확인해야 합니다.

#### 게임 안 자체 시험
브라우저 테스트와 같은 시나리오를 게임 화면 엔진(Ultralight) 안에서 돌리고, 결과를 파일로 남깁니다.

개발용입니다. 릴리스 빌드에도 들어 있지만 표시 파일이 없으면 아무 일도 하지 않으며, 릴리스 노트와 Nexus 설명에는 적지 않습니다.

1. `Data/SKSE/Plugins/TulliusWidgets.selftest` 파일을 만듭니다. MO2를 쓰면 이 모드 폴더의 `SKSE/Plugins/` 아래에 둡니다. 내용은 비어 있어도 됩니다.
2. 게임을 켜고 세이브를 불러옵니다. 몇 초 뒤 시험이 저절로 돌고, 화면 아래쪽 띠에 진행과 결과가 나옵니다.
3. 결과는 SKSE 로그 폴더(보통 `문서/My Games/Skyrim Special Edition/SKSE/`)의 `TulliusWidgets-selftest.json`에 남습니다. 요약 한 줄은 `TulliusWidgets.log`에도 남습니다.
4. 끝나면 표시 파일을 지우고 게임을 다시 시작합니다.

표시 파일이 있는 동안에는 다음과 같습니다.
- 그 게임 실행 전체가 시험 전용입니다. 설정 파일을 읽지도 쓰지도 않고, 프리셋 내보내기·가져오기와 단축키(설정 창, 위젯 숨기기, Esc)도 꺼집니다.
- 실제 게임 수치 대신 시험이 넣는 값을 보여 줍니다.
- 실제 마우스 입력 변환과 플러그인의 Esc 처리는 시험하지 못합니다. 이 부분은 게임에서 손으로 확인합니다.
- 자세한 설계: [`docs/plans/2026-11-26-in-game-self-test.md`](docs/plans/2026-11-26-in-game-self-test.md)

### C++ SKSE Plugin (Windows MSVC 필수)
일반 Windows PowerShell에서 실행합니다. Developer Command Prompt의 PATH에서는 xmake가 비정상 종료할 수 있습니다([로컬 릴리즈 가이드](docs/local-release.ko.md) 참고):

```powershell
xmake f -p windows -a x64 -m release -y --skyrim_se=true --skyrim_ae=true --skyrim_vr=false
xmake build -y -v
```

WSL에서 개발 중이라면 직접 `xmake`를 WSL 안에서 호출하지 말고, 아래 패키징/검증 스크립트를 사용하는 편이 안전합니다.

### 전체 검증 (권장)
Windows의 PowerShell 7(`pwsh`):

```powershell
pwsh -File .\scripts\verify-runtime-windows.ps1
```

이 스크립트는 다음을 한 번에 확인합니다.
- 프런트 lint/build
- Windows MSVC 네이티브 빌드
- WSL UNC worktree 사용 시 임시 Windows 스테이징 경로를 통한 빌드

### Packaging
Windows의 PowerShell 7(`pwsh`):

```powershell
pwsh -File .\scripts\release-local.ps1 -NoPublish
```

WSL/Linux:

```bash
./scripts/package.sh
```

동작 방식:
- WSL에서 `./scripts/package.sh` 실행 시 프런트는 WSL에서 빌드
- 네이티브 DLL과 zip 패키징은 Windows `release-local.ps1`로 위임(`pwsh.exe`로 실행. 없으면 WSL에서 `zip`으로 압축)
- 결과물: `TulliusWidgets-v<version>.zip`
- GitHub 게시 시 WSL UNC worktree에서는 WSL `gh`를 우선 사용하고, 일반 Windows 경로에서는 로컬 `gh` 결과를 명시적으로 판정해 릴리즈 존재 확인과 업로드를 진행

### 검증 스크립트 참고
Windows 검증 스크립트:

```powershell
pwsh -File .\scripts\verify-runtime-windows.ps1
```

- Windows의 PowerShell에서 실행하는 검증 진입점입니다. `-CreateLocalPackage`로 zip까지 만들려면 PowerShell 7(`pwsh`)이어야 합니다.
- WSL UNC worktree에서 호출해도 필요한 frontend/plugin 빌드는 임시 로컬 경로로 스테이징해서 실행합니다.

### Optional pre-commit hook
로컬 커밋 전에 저장소 기준의 경량 검증을 자동으로 돌리고 싶다면 아래 명령으로 훅을 설치합니다.

```bash
python3 scripts/install_hooks.py --force
```

현재 훅이 수행하는 작업:
- staged `view/` 변경이 있으면 `view`에서 `npm run lint`
- staged Python 파일이 있으면 `py_compile`
- staged PowerShell 파일이 있으면 문법 파싱

### 값 이상치 트러블슈팅
- 치명타 확률이 `100%` 초과, 저항이 `85%` 초과로 보이면 구버전 DLL일 가능성이 큽니다.
- 최신 빌드는 내부 계산 후 다음 범위로 표시값을 제한합니다.
  - 치명타 확률: `0 ~ 100`
  - 마법/화염/냉기/전기/독 저항: `-100 ~ 85`
  - 질병 저항: `0 ~ 100`
  - 오른손/왼손 공격력: `0 ~ 9999`
- 로드 직후(또는 새 게임 직후) CTD가 난다면 `v1.1.3-rc.5` 이상으로 업데이트하고, 모드 매니저에서 구버전 `TulliusWidgets.dll` 중복 활성화를 해제하세요.

## Tech Stack

- **C++ SKSE Plugin** — C++23, [CommonLib-NG](https://github.com/CharmedBaryon/CommonLibSSE-NG), XMake
- **Frontend** — React 19, TypeScript, Vite, [lucide-react](https://lucide.dev/)
- **UI Framework** — [Prisma UI](https://www.nexusmods.com/skyrimspecialedition/mods/148718) (WebKit-based DX11 overlay)

## License

MIT. 아이콘과 글꼴 같은 외부 자료는 각자의 라이선스를 따릅니다(아래 Credits). 도로롱 캐릭터의 권리는 이 라이선스에 들어 있지 않습니다.

## Credits

- 도로롱(Doro) 아이콘은 비공식 팬 제작 테마입니다. 원작: 《승리의 여신: 니케》 / SHIFT UP. 이 모드는 SHIFT UP과 관련이 없으며 공식 제작·후원물이 아닙니다. 아이콘은 AI 이미지 생성으로 제작했습니다.
- 표준 아이콘: [game-icons.net](https://game-icons.net/). 제작자는 Lorc, Delapouite, sbed, Skoll, Carl Olsen, Caro Asercion, PriorBlue ([CC BY 3.0](https://creativecommons.org/licenses/by/3.0/))와 Zeromancer ([CC0](https://creativecommons.org/publicdomain/zero/1.0/))이며, 고쳐서 사용했습니다. 아이콘별 출처는 [CREDITS-icons.md](view/public/CREDITS-icons.md)에 있습니다.
- 그 밖의 아이콘: [Lucide](https://lucide.dev/) (ISC License)
- 글꼴: Pretendard (SIL Open Font License 1.1)
