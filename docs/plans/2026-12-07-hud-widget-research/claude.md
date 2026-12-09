# Claude(Opus 5.5) 조사 — GPT·Neon 결과를 열기 전에 작성 (2026-12-07)

방법: 웹 검색 + Playwright 실제 브라우저로 Nexus 원문 열람(자동 요청은 403) + **이미지 직접 열람**. 확인 날짜는 모두 2026-12-07.

## 1. 직접 본 화면 (이미지를 열어 확인)

| 모드 | 무엇을 봤나 | 배치 | 아이콘·글자 | 0·기본값 | 장비 이름 |
|---|---|---|---|---|---|
| **STB Widgets** v3.0 ([Nexus](https://www.nexusmods.com/skyrimspecialedition/mods/136148)) — 엔도스 7,473, 고유 다운로드 449,713 | 갤러리 첫 두 장(1920×1080) | **화면 가장자리에 흩어 둠**: 저항 8줄(화염·냉기·전기·마법·독·질병·방어도·이동)은 왼쪽 가장자리 세로 열, 레벨은 왼쪽 아래 검은 마름모 + "0 / 100", 장비는 오른쪽 아래 **엘든링식 십자 4칸**, 시각·무게·금화는 오른쪽 아래 한 줄 | **흰색 단색 면 실루엣** 아이콘 + 게임과 비슷한 좁은 글꼴. 색은 상태에만(독 초록, 물약 빨강·파랑, 마법부여 수치 보라) | 0%도 그대로 표시 | 십자 슬롯 옆에 무기·방패 이름, 포효 이름은 위 |
| **Dragonborn Reskin – STB** ([갤러리 이미지](https://staticdelivery.nexusmods.com/mods/1704/images/140283/140283-1770389578-1283904742.jpg)) | 2560×1440 게임 화면 1장 | **화면 아래 가운데에 자원 바 중심으로 재조립**: 레벨 마름모 + 자원 바 3줄이 가운데, 그 바로 위에 저항·방어·이동 8개가 **아주 작은 한 줄**(값이 아이콘 위), 장비 슬롯은 바 양옆, 시각·무게·금화는 오른쪽 아래 모서리에 작게 | 색 있는 작은 손그림 아이콘, 값 글자 매우 작음 | 0%·-15%도 표시하지만 크기가 작아 거슬리지 않음. 음수는 그대로 숫자로 | 슬롯 위에 이름(활·화살) |
| **Explorer Addon – TrueHUD and STB Widgets Only** ([Nexus](https://www.nexusmods.com/skyrimspecialedition/mods/151895)) — 엔도스 238, 고유 다운로드 17,660 | 갤러리 첫 장 | 왼쪽 아래 레벨 마름모 + 자원 바(바 안 숫자 아주 작게), 그 아래 금화·무게 작게, 왼쪽 위 시각, 오른쪽 아래 장비 십자 | 단색 선 아이콘, 작은 글자 | 저항은 이 장면에 안 보임 | 안 보임 |
| **Untarnished UI** HUD ([갤러리 이미지](https://staticdelivery.nexusmods.com/mods/1704/images/75188/75188-1672415737-621950179.png)) | 게임 화면 1장 | 엘든링 그대로: 자원 바 왼쪽 위, 장비 십자 왼쪽 아래, 재화 오른쪽 아래 | 단색 아이콘 | **스탯 수치를 HUD에 아예 안 띄움** | 선택된 물약 이름 하나만 |

공통점(직접 본 4장 기준):
- 아이콘은 모두 **단색 또는 약한 색의 기호**다. 캐릭터 그림(마스코트) 아이콘을 HUD 전체에 쓴 예는 보지 못했다. Dragonborn STB는 손그림이지만 기호 수준이다.
- 스탯 글자는 **작다**(1080p 기준 대략 10~14px로 보임, 실측 아님). 대신 흰색에 그림자로 대비를 확보한다.
- 저항은 보여 주더라도 **가장 작은 띠**로 취급한다(STB 기본은 가장자리 열, Dragonborn은 바 위 한 줄).
- 장비는 **엘든링식 십자/사분 배치**가 사실상 표준이다(STB 기본, Edge UI, Untarnished, Soulsy).
- 레벨은 **마름모 배지**가 반복된다(STB, Dragonborn, Edge UI).

## 2. 원문으로 확인한 기능 (글)

- **STB Widgets** 설명(Playwright로 열람): 위젯마다 "position by X and Y, size, opacity, disabling the widget, combat mode (widgets are hidden out of combat), change mode (widgets are hidden until the parameter is changed)". 저항 위젯은 "2 styles, vertical and horizontal position". 장비 위젯은 "3 styles (title on the right, title on the left and no text)" — **이름 없는 스타일이 따로 있다.** "You can turn off and move each widget where you need it". 프리셋은 "two presets available for 16x9 and 21x9 screens" + TrueHUD·SkyHUD용 선택 프리셋. 편집은 ImGui 메뉴와 `STB_Widgets.ini`. **0 값을 숨기는 옵션은 설명에 없다.**
- **STB 게시판** 첫 페이지(2026-10~12 글 45개): 창 아이콘 추가, 12시간제 시계, SkyHUD와의 화살 카운터 깜빡임 수정 요청이 주였다. 복잡함·크기 불만은 첫 페이지에서 보지 못했다(첫 페이지만 봄).
- **Soulsy** ([GitHub](https://github.com/ceejbot/soulsy), 최신 v0.16.8, "19 Feb"): "A minimal Souls-like HUD". **HUD 전체에 기준점(anchor) 하나**, 슬롯은 그 기준점에 대한 offset으로 둔다("Each slot can be sized and positioned independently from the others"). TOML 파일 편집 후 단축키로 다시 읽음(화면 안 편집 없음). 기본은 "The HUD auto-fades when you're not in combat", 무기를 꺼내거나 전투면 나타남. 아이콘은 SkyUI 아이콘, "Colorize icons"로 종류별 색. 이름은 색 알파 0이면 안 그림.
- **Elden Ring** ([wiki.gg HUD](https://eldenring.wiki.gg/wiki/HUD), 2024-10-27 편집): HUD 요소는 HP·FP·스태미나, 상태 아이콘, 나침반, 장비 슬롯, 룬 등. "When a special effect is active, such as an ability boost, the corresponding status icon will be displayed." — **활성일 때만 아이콘**. "When the HUD display setting is set to Auto, the HUD will automatically be hidden, except for the compass." 방어·저항 수치는 HUD 설명에 없음.
- 검색 요약으로만 본 것(원문 미확인): Baldur's Gate 3는 저항을 캐릭터 개요 메뉴·대상 조사 창에서 보여 줌. The Witcher 3는 체력 바가 가득 차면 비전투에서 숨고, FriendlyHUD·Combat HUD Redux 모드가 모듈을 상황별 묶음으로 보여 줌(Nexus 403으로 원문 못 읽음).

## 3. 네 가지 결정에 대한 시사점

- **(가) 자유 좌표 vs 묶음**: 인기 1위 STB는 위젯별 X·Y 자유 좌표지만 **해상도별 프리셋**과 다른 HUD용 프리셋을 같이 준다. 인기 리스킨들은 그 자유 좌표로 **자원 바 주변에 묶은 구성**을 만들어 배포한다(Dragonborn STB). Soulsy는 **기준점 하나 + 상대 offset** 모델이다. → "묶음 기준점 + 묶음 안 상대 위치 + 프리셋, 필요하면 떼어 내기"는 선례가 있는 절충이다(추정 아님: Soulsy 문서). 사용자가 무엇을 더 원하는지는 확인 못 함.
- **(나) 한 자리 내용 바꾸기**: 본 자료 안에서는 **같은 자리에 다른 내용을 번갈아 넣는 선례를 찾지 못했다.** 선례는 "위젯이 나타났다 사라짐"(STB combat/change mode, Soulsy auto-fade, Elden Ring Auto)이다. → 제안의 위 한 줄 전환은 새로운 방식이다. 위험을 줄이려면 "생활 정보 줄은 평시 표시·전투 중 숨김 + 전투 줄은 전투 중 표시"로 두 줄을 따로 두고 같은 자리에 겹치지 않게 하는 쪽이 선례에 가깝다(추정).
- **(다) 0 숨기기**: Skyrim 위젯 모드에서 0 숨기기 선례는 **찾지 못했다**(STB 없음, Dragonborn은 0을 작게 표시). 대신 게임 본편 쪽 선례가 강하다: 엘든링은 효과가 있을 때만 아이콘, BG3는 저항을 메뉴로 미룸(검색 요약). → 0 접기는 "게임 관례"를 근거로 할 수 있지만, 위젯 모드 사용자는 0도 보는 데 익숙하다. **설정으로 두고 기본값을 켜는 것**이 무난(추정).
- **(라) 마스코트 아이콘**: 본 인기 HUD 가운데 캐릭터 그림을 스탯 아이콘에 쓴 예는 없다. 그림·손그림은 **장비 쪽**에 쓰고 스탯은 기호로 두는 분리가 Dragonborn STB의 방식이다(지난 조사 문서와도 일치). → "도로롱은 장비 슬롯에만"은 선례와 맞는다.

## 4. 우리 목업에 바로 반영할 만한 것

1. **장비 십자 배치**: 인기 HUD 대부분이 장비를 엘든링식 십자/사분 배치로 둔다. 지금 목업의 가로 한 줄 슬롯보다 사람들 눈에 익숙하다. 다만 왼쪽 아래 한 덩어리 안에 넣으면 높이가 늘어나므로, STB처럼 **장비만 오른쪽 아래로 떼는 안**도 검토할 만하다.
2. **레벨 표시**: 원형 링 대신 마름모 배지가 여러 모드에서 반복된다(취향 문제, 선택지).
3. **글자 크기**: 인기 리스킨은 스탯 글자를 우리 목업보다도 작게 쓴다. 우리 목업의 15px 체력 숫자는 크기 면에서 오히려 큰 편이다. "작고 대비 높은" 쪽이 관례다.
4. **흰색 단색 아이콘**: STB 기본처럼 흰색 면 실루엣이 장면 위에서 가장 잘 읽혔다. 표준 아이콘(Lucide 선 아이콘)을 면 아이콘으로 바꾸는 것도 검토 대상(Neon이 지난 검토에서 낸 지적과 같은 방향).

## 5. 확인하지 못한 것
- Nexus 게시판의 복잡함·0 값·마스코트 아이콘 관련 반응(첫 페이지만 봄), Reddit·아카라이브 원문(검색에 안 잡힘).
- FriendlyHUD·STB Active Effects 원문(403), BG3·Witcher 3는 검색 요약만.
- 인기 수치는 2026-12-07 페이지 표시값이며 순위가 아님.

## 6. Neon 결과를 본 뒤 Claude가 원문으로 확인한 것 (Playwright, 2026-12-07)
- **Tullius Widgets Replacer - Default Skyrim Theme** ([Nexus 173515](https://www.nexusmods.com/skyrimspecialedition/mods/173515)): 실재. 엔도스 10, 고유 다운로드 205, v1.5.2, 최초 업로드 2026-02-28, 갱신 2026-04-25. 갤러리 이미지를 직접 봤다: **예전 클래식 카드 HUD**의 아이콘을 스카이림 마법 효과 그림으로 바꾼 것. 0%가 가득한 카드 격자 그대로.
- **Tullius Widgets Nexus** ([172458](https://www.nexusmods.com/skyrimspecialedition/mods/172458)): 엔도스 80, 고유 다운로드 1,047, v1.11.1. Palpale33 댓글(2026-03-08 표시): 파티 시트 스타일은 좋지만 "i prefer stb for default like weight gold etc not too colorful". 같은 게시판에 리스킨 제작자 SonnyMastrangioli(2026-03-05)의 "For those using my replacer" 글. 2026-11-27~28에는 "DORO~" 같은 도로롱 호감 댓글도 있음.
- **아카라이브 툴리우스 채널** [185583771](https://arca.live/b/tullius/185583771) (2026-10-11): 새 컴팩트 HUD 비교 글. 댓글 "깔쌈하니 좋구만", "STB 빼고 툴리우스 위젯 배치하고 있었는데 훨 조아보여", "현실시각 같은거 넣으면 슬퍼" — Neon 인용과 일치.
- **아카라이브** [186966094](https://arca.live/b/tullius/186966094) "툴리우스 위젯 마개조 끝" (2026-10-24): 사용자가 **채색 게임풍 아이콘 팩**으로 바꾸고, 맨 아래 한 줄에 **자원 바 + 포효 슬롯 + 경험치 원**을 모은 배치(이미지 직접 봄). 위에 생활 정보 한 줄, 저항 한 줄. 0%는 그대로 표시. → 띠 구성은 사용자도 스스로 찾아간 방향(일화 1건).
- 확인 못 함: Neon이 인용한 Reddit 댓글들(작성일 포함)은 원문 미확인. 게임 본편 표의 출처는 도메인만 있고 개별 URL이 없음.
