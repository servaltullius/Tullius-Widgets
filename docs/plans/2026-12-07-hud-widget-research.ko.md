# 다른 HUD·위젯은 어떻게 보여 주는가 — Claude·GPT(Sol)·Neon 교차 조사 (2026-12-07)

같은 요청문([request-brief.md](2026-12-07-hud-widget-research/request-brief.md))을 GPT(gpt-6.2-sol, xhigh, 웹 검색 106건)와 Neon(gemini-4-neon, high, 웹 검색 69건)에 따로 주었다. Claude(Opus 5.5)는 두 결과를 열기 전에 따로 조사했다. Claude는 Nexus가 자동 요청을 막아(403) 실제 브라우저(Playwright)로 원문을 열었고, **스크린샷을 직접 본 것은 Claude뿐**이다(Sol·Neon은 글과 이미지 캡션만 봄). 확인 날짜는 모두 2026-12-07이고, 인기 수치는 그날 페이지 표시값이며 순위가 아니다.

원문: [claude.md](2026-12-07-hud-widget-research/claude.md) · [sol.md](2026-12-07-hud-widget-research/sol.md) · [neon.md](2026-12-07-hud-widget-research/neon.md)

## 1. 다른 HUD는 실제로 이렇게 생겼다 (Claude가 이미지를 직접 봄)

| 모드 | 표시값(2026-12-07) | 배치 | 아이콘·글자 | 0·기본값 |
|---|---|---|---|---|
| [STB Widgets](https://www.nexusmods.com/skyrimspecialedition/mods/136148) v3.0 | 엔도스 7,473 · 고유 다운로드 449,713 | 패널을 **화면 가장자리에 나눠 둠**: 저항 8줄은 왼쪽 가장자리 세로 열, 레벨은 왼쪽 아래 마름모, 장비는 오른쪽 아래 **엘든링식 십자 4칸**, 시각·무게·금화는 오른쪽 아래 한 줄 | 흰색 단색 면 실루엣 + 게임풍 좁은 글꼴. 색은 상태(독·물약)에만 | 0%도 그대로 표시 |
| [Dragonborn Reskin – STB](https://www.nexusmods.com/skyrimspecialedition/mods/140283) | (지난 조사 약 5.2k) | **아래 가운데 자원 바 중심으로 재조립**: 바 위에 저항·방어·이동 8개가 아주 작은 한 줄, 장비 슬롯은 바 양옆, 생활 정보는 오른쪽 아래 구석 | 작은 손그림 기호 | 0%·-15% 모두 표시하지만 매우 작음 |
| [Explorer Addon – TrueHUD and STB](https://www.nexusmods.com/skyrimspecialedition/mods/151895) | 238 · 17,660 | 왼쪽 아래 레벨 마름모 + 바, 그 아래 금화·무게 작게, 장비 십자는 오른쪽 아래 | 단색 선 기호 | 저항은 장면에 없음 |
| [Untarnished UI](https://www.nexusmods.com/skyrimspecialedition/mods/75188) | — | 엘든링 그대로: 바 왼쪽 위, 장비 십자 왼쪽 아래 | 단색 기호 | 스탯 수치를 HUD에 아예 안 띄움 |
| 아카라이브 사용자 개조 Tullius ([186966094](https://arca.live/b/tullius/186966094), 2026-10-24) | — | 맨 아래 한 줄에 **자원 바 + 포효 슬롯 + 경험치 원**, 위에 생활 정보·저항 각 한 줄 | 채색 게임풍 아이콘 팩(도로롱 아님) | 0% 그대로 |

공통점: 마스코트 그림을 스탯 아이콘에 쓴 예가 없다. 아이콘은 단색 또는 약한 색 기호이고, 스탯 글자는 작지만 대비가 높다. 저항은 가장 작은 띠로 다루거나 아예 빼며, 장비는 십자 배치가 사실상 표준이다.

## 2. 게임 본편 (Sol·Neon 공통)

Elden Ring, Baldur's Gate 3, Diablo IV, Path of Exile 2, The Witcher 3, Kingdom Come: Deliverance II, Dragon's Dogma 2, Monster Hunter Wilds 8개 모두 **플레이어 자신의 저항·방어 수치를 전투 HUD에 상시 띄우지 않는다.** 저항·방어는 캐릭터·장비 화면에 두고, HUD에는 자원·장비·활성 효과 아이콘만 남긴다. 엘든링 상태 이상 축적 게이지처럼 위험이 생길 때만 나타나는 정보가 예외다. Sol은 공식 매뉴얼·패치 노트 링크를 달았고, Neon의 게임 표는 출처 도메인만 있다.

## 3. 네 가지 결정별 종합

### (가) 위젯별 자유 좌표 vs 묶음 배치 — 세 조사 모두 "묶음 기본 + 떼어 내기" 쪽

- 확인된 사실
  - STB는 개별 스탯이 아니라 **패널 단위**로 X/Y를 옮긴다. 저항 8개는 한 패널이다(원문 확인).
  - [Soulsy](https://github.com/ceejbot/soulsy)는 HUD 전체의 기준점 하나에 슬롯별 상대 위치를 둔다(원문 확인).
  - [HUD Position Manager](https://www.nexusmods.com/skyrimspecialedition/mods/193293)는 자원 바와 주변 위젯이 함께 움직이는 것이 기본이고, 개별 이동으로 바꿀 수 있다(Sol).
  - [HUD NG](https://www.nexusmods.com/skyrimspecialedition/mods/191835)는 화면 편집에서 묶었다 풀었다 하고 프리셋을 저장한다(Sol·Neon).
- 판단: 지금 Tullius처럼 스탯 하나하나가 따로 좌표를 갖는 구조가 오히려 드문 쪽이다. 줄이 어긋나는 문제도 여기서 나온다. **묶음을 기본으로 하고, 원하는 사람만 떼어 내게** 하는 쪽이 선례와 맞는다.

### (나) 한 자리 내용을 평시/전투로 바꾸기 — 완전한 선례 없음, 좁은 선례만

- 확인된 사실
  - 생활 정보 줄과 전투 수치 줄을 통째로 바꾸는 선례는 세 조사 모두 찾지 못했다.
  - 좁은 선례(Sol): Soulsy는 원거리 무기를 들면 왼손 칸 자리에 탄약을 보여 준다(문서 원문). Party Sheet는 이름 있는 야외 장소에서 날씨 대신 장소 이름을 보여 준다.
  - 엘든링 자동 숨김은 좋아하는 사람과 정보가 사라져 상시 표시로 바꾼 사람이 갈린다(Reddit, Sol).
- 판단: 가능은 하지만 새로운 방식이라 안전장치가 필요하다. Neon이 제안한 장치는 셋이다. 전투가 끝나도 몇 초 유지하기(깜빡임 방지), 전투 중뿐 아니라 **무기를 들었을 때**도 전투 줄로 바꾸기, "두 줄 모두 항상 표시" 옵션이다. Claude는 두 줄을 따로 두는 쪽이 선례에 더 가깝다고 봤다. 사용자 결정 사항이다.

### (다) 0·기본값 숨기기 — 스탯 위젯엔 선례 없음, 상태 위젯엔 있음(부작용도 확인)

- 확인된 사실
  - 저항 0%·이동 100%를 숨기는 **스탯** 위젯은 STB, [InfoWidgets](https://www.nexusmods.com/skyrimspecialedition/mods/186458), Widget Mod 어디에도 없다.
  - **상태** 위젯은 숨긴다. [iWant Widgets for Starfrost](https://www.nexusmods.com/skyrimspecialedition/mods/162769)는 중립 단계 아이콘을 기본으로 숨기고(원문 확인), Needs Widget AIO는 "Fine" 상태를 숨긴다(Neon, 미확인). [STB Active Effects](https://www.nexusmods.com/skyrimspecialedition/mods/140002)는 강도 0인 숫자만 뺀다(Sol).
- **부작용 원문(Claude 확인, Starfrost 게시판)**
  - 2026-02-17 "Nothing is showing up … am I supposed to enable something?"
  - 제작자 답(2026-03-05): "By default the icons are invisible in neutral stage".
  - 반대 요구(2026-01-31): "Is there a way to make the icons show up when the status is at zero?"
- 판단: 0 접기는 게임 본편의 관례에 맞고 차별점이 될 수 있다. 다만 "작동하는지 모르겠다"는 혼란이 실제로 생긴다. 그래서 다음 세 가지를 같이 둬야 한다.
  - 음수와 기준 이탈 값(이동 저하 등)은 반드시 표시한다.
  - 설정·편집 화면에서는 숨긴 항목을 반투명으로 보여 준다.
  - "0도 표시" 옵션을 둔다.

### (라) 마스코트 아이콘 — 전체 적용 선례 없음, 한 곳에만 쓰는 선례는 있음

- 확인된 사실
  - 스탯마다 캐릭터 그림을 반복하는 인기 HUD는 세 조사 모두 찾지 못했다.
  - 캐릭터 그림을 **초상 하나**에만 쓰는 예는 있다. [Animated Player HUD](https://www.nexusmods.com/skyrimspecialedition/mods/188510)는 Prisma UI 기반이고 "a fun way to see the state of the player"라는 반응이 있었다(Sol). Party Sheet도 초상을 따로 둔다.
- **Tullius 자체에 대한 반응(원문 확인)**
  - 제3자 리스킨 [Tullius Widgets Replacer – Default Skyrim Theme](https://www.nexusmods.com/skyrimspecialedition/mods/173515)
    - 수치: 엔도스 10, 고유 다운로드 205. 2026-02-28에 올라왔고 04-25에 갱신됐다.
    - 내용: 예전 클래식 카드의 아이콘을 스카이림 마법 효과 그림으로 바꿨다. 로어풍 아이콘을 원하는 수요가 모드로 만들어질 만큼 있다는 뜻이다.
  - Tullius Nexus 댓글: Palpale33(2026-03-08) "i prefer stb for default like weight gold etc not too colorful". 같은 게시판에 "DORO~" 같은 호감 댓글도 있다(2026-11-27~28).
  - 아카라이브 툴리우스 채널([185583771](https://arca.live/b/tullius/185583771), 2026-10-11): 새 컴팩트 HUD에 "깔쌈하니 좋구만", "STB 빼고 툴리우스 위젯 배치하고 있었는데 훨 조아보여"라는 반응이 있었다.
- 판단: "도로롱은 장비 슬롯에만, 스탯은 기호"가 선례와 맞는다. Nexus 대표 이미지를 표준 화면으로 바꾸는 일도 이 근거로 우선순위가 높다.

## 4. 누가 무엇을 찾았나

| 발견 | Claude | Sol | Neon |
|---|:-:|:-:|:-:|
| 인기 HUD 실제 화면(STB 가장자리 분산, 장비 십자, 단색 기호, Dragonborn 재조립) | ○ 이미지 직접 | 캡션만 | 글만 |
| 본편 8개 게임은 저항·방어를 HUD에 안 띄움 | 일부 | ○ 공식 출처 | ○ |
| Starfrost 중립 숨김과 "안 보인다" 혼란 | 원문 확인 | ○ 발견 | — |
| 좁은 자리 바꾸기 선례(Soulsy 탄약, Party Sheet 장소명) | — | ○ | — |
| InfoWidgets(2026 신작 경쟁 모드), HUD Position Manager | 확인 | ○ 발견 | — |
| Tullius 제3자 리스킨, 아카라이브 반응, Nexus 댓글 | 원문 확인 | — | ○ 발견 |
| Needs Widget AIO, Elerium UI, Wheeler, iEquip 등 폭넓은 목록 | — | — | ○ (미확인 다수) |
| 커뮤니티 사용자가 스스로 만든 띠 배치 | ○ | — | — |
| 0 숨김 안전장치, 전환 히스테리시스 제안 | — | 일부 | ○ |

## 5. 목업에 반영할 것 (제안)

1. 묶음 기본 + 떼어 내기 구조를 유지한다(세 조사 공통).
2. 장비 슬롯을 **십자 배치**로 바꾼 변형을 만들어 비교한다. STB와 엘든링풍 HUD 대부분이 쓰는 익숙한 모양이다.
3. 표준 아이콘을 **단색 면 기호**로 바꾼 변형을 검토한다. 장면 위 가독성은 STB 흰 실루엣이 가장 좋았다.
4. 위 한 줄 전환에 "무기를 들면 전투 줄", "끝난 뒤 몇 초 유지", "두 줄 모두 표시" 옵션을 붙인다.
5. 0 접기에는 편집 화면의 반투명 미리보기와 "0도 표시" 옵션을 함께 둔다.

### 반영한 목업 변형 (2026-12-07)

`docs/design/compact-hud-redesign-2026-12-07/`의 `m2-*` 이미지와 `mockup2-template.html`. 아이콘은 game-icons.net(CC BY 3.0)이다.
- **A 십자 묶음**: 장비 십자(위 포효, 왼손, 오른손, 아래 물약)를 왼쪽 아래 묶음 맨 왼쪽에 둔다. 묶음 크기는 1080p "작게" 평시 기준 약 370×125px다.
- **A′ 십자 오른쪽** (`m2-AR-*`): 레벨 원 → 자원 바 → 장비 십자 순서로 두고, 십자는 바 높이 가운데에 맞춘다. 약 405×120px다. 스카이림 위젯 모드에서 바 옆에 장비를 붙일 때는 오른쪽이 일반적이라(참고 모드팩, 아카라이브 사용자 개조판) 추가했다. 위 줄은 십자 왼쪽까지만 쓸 수 있어, 전투 수치가 많으면 두 줄로 접힌다.
- **B 장비 분리**: STB·Edge UI처럼 장비 십자만 오른쪽 아래 구석에 둔다. 왼쪽 묶음은 약 240×80px다.
- **1차 띠 + 단색 면 아이콘**: 아이콘만 바꾼 비교본이다.
- **A안 안전장치 상태**: 무기를 든 상태에서 전투 줄로 바뀌고, "두 줄 모두 표시" 옵션이 있으며, 설정 창을 열면 접은 0 항목을 점선과 흐린 색으로 보여 준다.

## 6. 확인하지 못한 것

- Neon이 인용한 Reddit 댓글과 작성일, Needs Widget AIO·Elerium UI·Wheeler 등 Neon 표의 세부 사항(원문 미열람).
- 각 모드의 새 설치 기본값(어떤 위젯이 처음에 켜지는지).
- "끔찍하다"는 반응의 원문. 사용자는 디시 갤러리에서 들었다고 했다(2026-12-07). 엘더스크롤 시리즈 마이너 갤러리에서 "툴리우스"·"위젯"으로 제목·본문을 검색했고, 디시 통합 검색에서 "툴리우스 위젯"으로도 찾았지만 관련 글은 없었다. 댓글은 검색되지 않는다.
- Tullius Nexus 설명은 같은 버전 안에서 독립 이동 항목을 28개와 29개로 다르게 적고 있다(Sol 발견, 문서 오타 수준).
