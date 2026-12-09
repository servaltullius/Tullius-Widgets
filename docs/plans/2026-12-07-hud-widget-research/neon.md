# 다른 게임·모드의 스탯·장비 HUD 조사 보고 (2026-12-07)

> **조사 기준 및 한계 명시:**
> - 기존 문서 [2026-10-10-hud-design-reference.ko.md](file:///home/kdw73/.cxw/Tullius_Widgets-hud-widget-research-20261207-111226/wt/docs/plans/2026-10-10-hud-design-reference.ko.md)와 [2026-10-10-stb-widgets-competitive-research.ko.md](file:///home/kdw73/.cxw/Tullius_Widgets-hud-widget-research-20261207-111226/wt/docs/plans/2026-10-10-stb-widgets-competitive-research.ko.md)를 먼저 읽고 중복 설명을 생략했습니다.
> - 모든 외부 웹 자료의 **확인일은 2026-12-07**이며, 게시글·댓글은 확인된 작성일을 별도로 표기했습니다.
> - 본 조사는 **웹 검색을 통한 페이지 글·문서 텍스트로만 확인**했으며, 스크린샷·갤러리 이미지를 직접 열어 시각적으로 계측하지 않았습니다.
> - 인기 지표(엔도스 수)는 검색 시점의 표시값이며 순위나 우열의 단정 근거로 쓰지 않았습니다.

---

## 1. 모드·게임별 비교표

### 1-1. Skyrim SE 스탯·장비·상태 위젯 모드 (확인일: 2026-12-07)

| 이름 | 링크 | 인기 지표 (확인 2026-12-07) | 기본 표시 항목 | 0·기본값 처리 | 표시 조건 (기본값 포함) | 배치·편집 방식 | 아이콘 방식 | 장비 이름 표시 |
|---|---|---|---|---|---|---|---|---|
| **STB Widgets** (+ Dragonborn/Mizuna 리스킨) | [Nexus 136148](https://www.nexusmods.com/skyrimspecialedition/mods/136148) · [GitHub](https://github.com/STB-Team/STB-Widgets-Nexus) · [Dragonborn](https://www.nexusmods.com/skyrimspecialedition/mods/140283) | 엔도스 약 7.2k (기존 2026-10-10 기록, 당일 정확한 실시간 수치 미확인) | 저항·방어·이속(화염/냉기/전격/마법/독/질병/물리방어/이속), 장비(양손·포효·피해·탄약·최근 포션), 레벨/XP, 포효 쿨, 게임시계, 골드, 무게, 플레이시간 | **개별 0% 행 자동 숨김 없음.** 저항 위젯이 단일 블록으로 7~8줄 고정 출력(0%도 그대로 표시). XP 숫자만 숨김 옵션 있음 | **기본: 상시 표시**(전투 모드·변경 모드 기본 비활성). 위젯별 전투 시/변경 시 표시 + 지연 시간, 전체 숨김 `F11` | **위젯(모듈) 묶음 단위** X/Y·크기·투명도(항목 개별 분리 불가). 16:9/21:9 프리셋. SKSE Menu Framework(`F1`) 실시간 슬라이더 + INI | 기호/작은 그림(리스킨으로 손그림·단색 교체; Dragonborn은 스탯은 작은 기호, 장비는 손그림) | 스타일 3종 선택: **이름 왼쪽 / 오른쪽 / 텍스트 없음(아이콘만)** |
| **STB_ResistsWidget** (구작 단독판) | [Nexus 59880](https://www.nexusmods.com/skyrimspecialedition/mods/59880) | 엔도스 약 420 | 질병·독·화염·냉기·전격 저항, 방어도(AR), 이동속도 (세로 1열 기본, 별도 가로 애드온 존재) | **0% 자동 숨김 없음.** 활성화된 스탯은 0%·기본값도 고정 자리 유지 | 기본 상시 표시. MCM에서 전체 토글 | **단일 묶음** 단위 앵커·좌표·크기·투명도. MCM Helper 설정 | 컬러 아이콘 / 단색 흰색 기호 2종 | 해당 없음(장비 미표시) |
| **STB Active Effects** | [Nexus 140002](https://www.nexusmods.com/skyrimspecialedition/mods/140002) | 엔도스 약 2,630+ | 활성 지속효과 아이콘·남은 시간·위력·출처(음식/포션/술/스크롤 그룹 요약 가능) | 남은 시간 기준 필터(장기/영구 효과 숨김 가능), 열당 최대 개수 제한 | 지속효과 활성 시 표시, 메뉴/로딩 숨김 | **단일 목록 묶음** X/Y·크기·투명도·가로/세로·증가 방향. SKSE Menu Framework(`F1`) | 기호/그림 아이콘(커스텀 JSON 매핑 및 리스킨 지원) | 해당 없음 |
| **Player Combat Parameters** | [Nexus 56069](https://www.nexusmods.com/skyrimspecialedition/mods/56069) *(ID 충돌 메모 참조)* | 엔도스 239 | 공속, 이속, HP/MP/SP 초당 회복, 방어도, 피해감소(%), 화염/냉기/전격/독/마법 저항, 치명타 확률 | **0 자동 숨김 로직 미확인.** MCM에서 항목별 수동 ON/OFF(숨긴 항목은 갱신 중단) | 단축키 전체 토글 + MCM 항목별 토글 | MCM 좌표/스타일(Version A/B/SkyUI 혼합), FISS 프리셋 저장 | 선·면 기호(game-icons.net 계열: Delapouite·Carl Olsen 등) | 해당 없음 |
| **Widget Mod** (SSE) | [Nexus 32387](https://www.nexusmods.com/skyrimspecialedition/mods/32387) | 엔도스 약 2,212~2,214 | 골드, 무게, 레벨/XP, 화살·락픽·횃불 개수, 현상금, 광량, 체력/마력/지구력 수치·회복률, 이속, 점프력, 장비 텍스트 (**저항·방어도 미제공**) | **0 자동 숨김 없음.** 항목별 수동 ON/OFF 및 전체 토글 | 상시 / 단축키 전체 숨김 / 일부 상태 숨김 | **위젯별** X/Y·크기·투명도. SkyUI MCM 슬라이더 + FISS 프리셋 | SkyUI 계열 단색 기호 + 텍스트 카운터 | 양손·포효를 **글자(문자열)**로 표시 |
| **iWant Status Bars** (+ `iWant Widgets widgets for...`, Stress & Fear 등) | [Nexus 36460](https://www.nexusmods.com/skyrimspecialedition/mods/36460) | 엔도스 약 8,370+ | 프레임워크 기반: 애드온에 따라 체력/마력/지구력, 무게 임계치(50/75/95%), 부상, 저체온, 스트레스, 방어구 부위 착용 여부 등 (**저항 수치 상시 표시는 주 용도 아님**) | **정상/0/가득 참 숨김이 핵심 설계.** 부상 없음·스트레스 없음·빈 슬롯·정상 구간에서는 아이콘 자체를 숨김(임계치 기반) | 상태 변화·임계치 초과 시 등장(Papyrus 2~3초 폴링) | 통합 Status Bars 묶음 내 슬롯 또는 위젯별 좌표·크기·패딩. MCM 설정 | `.dds` 기호·픽토그램(해골·구름·사과·신발 등 상태별 교체) | 장비 이름 미표시(착용 여부 아이콘만) |
| **Needs Widget AIO** (2026) | [Nexus 196226](https://www.nexusmods.com/skyrimspecialedition/mods/196226) | 실시간 수치 미확인 | 설치된 생존 모드 기준 배고픔·갈증·추위·피로·질병·스트레스·청결·과적 등 (미설치 항목 자동 생략) | **"Fine(정상)" 상태 자동 숨김 기본/옵션 지원** + 사용자 임계치 설정. 질병 다수는 대표 1개+`(+N)` 접기 | 정상 시 숨김 / 페이드 / 단축키 / 설정창 열면 숨긴 아이콘 반투명 표시 | **화면 안 마우스 드래그 앤 드롭** 이동·크기 조절 + SKSE Menu Framework 행/열 래핑 | 선·면 기호(game-icons.net 기반 49개 스타일 프리셋, 링 색상 변화) | 해당 없음 |
| **iEquip** | [Nexus 27008](https://www.nexusmods.com/skyrimspecialedition/mods/27008) | 엔도스 약 14,500+ | 양손 무기/주문, 포효, 소모품(포션/독) 슬롯 + 탄약·포션 수량·인챈트 충전량·독 횟수 | 인챈트/독 고갈 시 경고 표시(숨기기보다 재충전·재도포 유도) | 무기 납도·비전투 시 **자동 페이드 아웃**, 발도·전투·교체 시 등장(MCM 상세 설정) | **인게임 Edit Mode(`K`)**로 개별 위젯 드래그·크기 조절 + 프리셋 | 선·면 전용 장비 기호(무기/마법/포션 분류별) | 설정 가능(아이콘 중심 + 이름 표시/페이드 옵션) |
| **Soulsy HUD** | [Nexus 96210](https://www.nexusmods.com/skyrimspecialedition/mods/96210) | 엔도스 약 1,130+ | Souls풍 4슬롯(왼손·오른손·포효·유틸/소모품) | 빈 슬롯 처리(프리셋별) | 비전투·납도 시 **자동 페이드**, 단축키 토글(MCM) | **슬롯별 개별 자유 좌표**(TOML 텍스트 파일 편집 + 인게임 새로고침 키; 저자가 인게임 편집기를 불편하다고 제외). FOMOD 다수 프리셋 | SVG 기호(OCF 연동 색상 태그, 커스텀 아이콘팩 지원) | 프리셋/TOML 설정(텍스트 알파 0으로 숨김 가능; 미니멀 프리셋은 숨김) |
| **Elden Equip** | [Nexus 74220](https://www.nexusmods.com/skyrimspecialedition/mods/74220) | 엔도스 약 1,515+ | Elden Ring풍 4방향 장비/소모품 슬롯 | 탄약 이름 숨김 등 설정 | 비전투·비조작 시 **동적 숨김/페이드** 옵션 | **그룹(전체 HUD) 단위** 위치·배율(INI/MCM Helper) | 장비 분류 기호 아이콘 | 좌/우손 이름·탄약 이름 **표시/숨김 토글**(INI/MCM) |
| **LamasTinyHUD** | [Nexus 82545](https://www.nexusmods.com/skyrimspecialedition/mods/82545) | 엔도스 약 1,020+ | 무기·주문·소모품 퀵슬롯(Elden/Souls 옵션) | 빈 슬롯/0개는 설정에 따라 숨김 또는 비활성(회색) | 상시 또는 교체/사용 시 동적 표시(MCM) | MCM 좌표·오프셋·스케일 + 리스킨 프리셋 | 평면 PNG/SVG 기호(Edge/Untarnished 등 리스킨 다수) | 프리셋 오프셋에 따라 슬롯 옆/아래 표시 |
| **Equipment HUD SE** | [Nexus 13379](https://www.nexusmods.com/skyrimspecialedition/mods/13379) | 엔도스 996 | 왼손·오른손 장비, 활성 포효/능력 | 카운트·충전 미지원(텍스트 전용) | 상시/기본 토글 | MCM 기본 오프셋(드래그 없음) | **아이콘 없음(글자만)** | **상시 글자 표시**가 핵심 기능 |
| **Wheeler** | [Nexus 97345](https://www.nexusmods.com/skyrimspecialedition/mods/97345) | 엔도스 약 9,670+ | 평시 화면 점유 0; 단축키로 여는 방사형 휠(무기·주문·포효·포션·독) | 미할당 슬롯 공란/숨김 | **단축키 눌렀을 때만** 표시(슬로우 타임) | dMenu 설정(크기·색·슬롯 구성) | 벡터 기호(ImGui, W.I.O. 아이콘팩 확장) | **휠을 열어 선택할 때만** 이름 표시 |
| **Minimal Vitals** (2026) | [Nexus 195787](https://www.nexusmods.com/skyrimspecialedition/mods/195787) | 엔도스 51 | 세로형 체력·마력·지구력 바 + 숫자, 시전 바, 포효 쿨다운 | 가득 참/0 자동 숨김 없음(숫자 상시 표시) | 메뉴·로딩 시 숨김 + 단축키 토글 | 단일 묶음 위치·크기·두께·회전(90/180/270°). SKSE Menu Framework 실시간 미리보기 | 얇은 기하학 선·프레임(글로우 애니메이션) | 해당 없음 |
| **Skyrim Party Sheet** (2025~2026) | [Nexus 167538](https://www.nexusmods.com/skyrimspecialedition/mods/167538) | 엔도스 약 1.4k (기존 2026-10-10 기록) | **간결한 HUD(동료/플레이어 초상화·자원 바·요약 배지)와 상세 캐릭터 시트 분리** | 타이머 없는 효과·비활성 생존 상태 자동 숨김 옵션 | 상시/토글 + 락픽·독서·제작·대기 시 자동 숨김 | 드래그 앤 드롭 배치(기존 2026-10-10 댓글 확인) + INI/MCM 크기·프리셋 | 초상화(사진/일러스트) + 평면 상태 기호 | 간결 HUD에는 요약 지표만, 상세 장비는 시트 화면으로 분리 |
| **Elerium UI** (2026) | [Nexus 201292](https://www.nexusmods.com/skyrimspecialedition/mods/201292) | 실시간 수치 미확인 | 자원 바·타깃/보스 바·나침반·은신·지속효과·퀵슬롯·시계·생존 등 20여 위젯 + 그리드 인벤토리 | 위젯별 ON/OFF (0 자동 숨김 세부 미확인) | 위젯별 설정 | **`F8` Studio(DX11 WYSIWYG)** — 마우스 드래그, 크기 조절, 스냅 그리드, 자석 가이드, 앵커, Undo/Redo(`Ctrl+Z/Y`), 스타일 복사 | 클래식 RPG풍 기호·프레임 | 퀵슬롯/그리드 인벤토리 연동 |
| **HUD NG** (2026) | [Nexus 191835](https://www.nexusmods.com/skyrimspecialedition/mods/191835) | 엔도스 381 | 편집기 전용(바닐라·TrueHUD·STB 3.0 8개 위젯 등 제어; Prisma 오버레이 제외) | 개별/그룹 숨김·페이드·표시 조건 제어 | 항목/그룹별 표시 조건 | **개별 이동 + 여러 모드 요소를 묶는 그룹(Group) 이동/배율 동시 지원**, 드래그·스냅·화면비 가이드·Undo/Redo·이름 있는 프리셋 32~128개 | 기존 HUD 자산 유지 | 해당 없음 |
| **ImmersiveHUD SKSE** (2025~2026) | [Nexus 166799](https://www.nexusmods.com/skyrimspecialedition/mods/166799) | 엔도스 약 1,070+ | 바닐라 HUD + 서드파티 위젯 가시성 제어, 상황별 조준점·은신 | 비전투/안전 시 페이드 아웃 | **상황별 자동 페이드**(발도·시전·전투·실내/실외별 요소 개별 규칙) | 설정 메뉴/INI로 요소별 조건 지정 | 기존 자산 유지 | 해당 없음 |

---

### 1-2. 게임 본편(AAA RPG) 전투 HUD 관례 (확인일: 2026-12-07)

> **핵심 확인 사실:** 조사 대상 **8개 게임 중 전투 HUD에 저항(%)이나 방어도(Armor Rating) 수치를 상시 표시하는 게임은 단 하나도 없었습니다.** 모든 게임이 저항·방어 수치를 캐릭터 시트·장비 메뉴로 미루고, 전투 HUD에는 실시간 대응이 필요한 자원·상태이상(아이콘)·활성 슬롯만 남깁니다.

| 게임 | 전투 HUD 상시 표시 항목 | 저항·방어 수치 위치 | 상태이상·버프 표시 | 장비 슬롯 & 장비 이름 표시 | 동적/상황별 숨김 |
|---|---|---|---|---|---|
| **Elden Ring** | HP·FP·스태미나 바, 나침반, 좌하단 4방향 슬롯(주문·좌/우 무기·아이템+수량) | **메뉴 전용**(장비/스테이터스 화면) | 바 아래 작은 **사각(상시)/마름모(일시) 기호 아이콘**. 독·출혈·동상 축적 게이지는 **축적될 때만** 표시 | 아이콘+수량만 표시. **장비 텍스트 이름은 HUD에 상시 표시하지 않음**(메뉴에서만 확인) | 내장 **Auto HUD** 옵션: 평시 안전 탐험 시 자원 바·슬롯 페이드 아웃, 전투·행동 시 재등장 |
| **Baldur's Gate 3** | 하단 액션/주문/아이템 핫바, 캐릭터 초상화+HP+행동/보조행동 기호, 미니맵 | **메뉴 전용**(캐릭터 시트/인벤토리) | 캐릭터 HP 바 아래 작은 **사각 아이콘** 나열, 마우스 호버 시 툴팁 | 핫바에 아이콘 표시. **이름은 호버 툴팁·메뉴에서만 표시** | 기본 상시 표시(자동 전투 전환 없음; 수동 토글 또는 모드 의존) |
| **Diablo IV** | 좌/우 체력·자원 구체(Orb), 하단 스킬 바·물약 횟수, 클래스 전용 게이지 | **메뉴 전용**(캐릭터 스탯 창) | 스킬 바 위 작은 **사각 아이콘 줄**(버프·영약·성소 등) | 스킬·물약 아이콘만. 장비 이름 HUD 미표시 | 기본 상시 표시 |
| **Path of Exile 2** | 좌/우 생명력(에너지 보호막)·마나(정신력) 구체, 하단 스킬 바·플라스크, 미니맵 | **메뉴 전용**(캐릭터 시트) | 좌상단 또는 오브 근처 **작은 아이콘 줄**(방어구 파괴 등 디버프 아이콘 포함; 일부 우클릭 해제) | 스킬·플라스크 아이콘만. 장비 이름 HUD 미표시 | 기본 상시 표시 |
| **The Witcher 3** | HP·스태미나·중독도 바, 선택 표식, 퀵슬롯(물약/폭탄), 미니맵(전투 시 적 HP 바) | **메뉴 전용**(캐릭터/인벤토리, 도감 약점) | HP 바 아래 **작은 원형 타이머 아이콘** + 화면/얼굴 시각 효과 | 소형 슬롯 아이콘. **이름은 퀵선택 휠/교체 시 맥락적으로만 표시** | 내장 **Auto HUD**: 탐험 중 미니맵·체력 바 등 자동 숨김, 발도·전투·위쳐 센스 시 등장 |
| **Kingdom Come: Deliverance II** | 극도로 절제된 HUD: HP·스태미나 바, 전투 시 방향 별(공격/방어 방향 지시기) | **메뉴 전용**(부위별 방어력·내구도 모두 인벤토리/스탯 화면) | 화면 하단 **작은 원형 상태 아이콘 + 원형 진행 링**(취함·과식·무기 손상·목욕 버프 등; 상세 설명은 메뉴) | HUD에 장비 이름 상시 미표시 | 평시 극소화, 전투·상황별 표시 |
| **Dragon's Dogma 2** | 최소 HUD: 플레이어·폰 HP/소모된 스태미나, 원형 소형 레이더(전투 시 적 HP 바) | **메뉴 전용**(스테이터스/장비 화면) | HP 바 근처 **직관적 디버프 기호**(해골=역병, 눈송이=동상 등) | 스킬 목록도 **수정 키를 누를 때만** 표시. 장비 이름 HUD 미표시 | 가득 참·비전투 시 바 **자동 페이드 아웃** |
| **Monster Hunter Wilds** | HP·스태미나·예리도·슬링어·무기 고유 게이지, 미니맵·추적 안내 | **메뉴 전용**(장비/스테이터스 화면) | 좌상단 HP 바 위 **가로 1열 상태 기호**(공격력 업·속성 피해 등) | 아이콘 중심(3D/평면 기호 선택 가능). **이름은 방사형 메뉴/아이템 바 조작 시에만** | **Dynamic 게이지 모드**: 비전투·정적 상태에서 바 자동 숨김, 변화·발도 시 등장 |

*(출처: 1-2표 게임별 HUD 문서는 [Elden Ring HUD 분석](https://medium.com), [Elden Ring 위키](https://fextralife.com), [BG3 HUD 가이드](https://shacknews.com), [PoE 2 HUD 가이드](https://mobalytics.gg), [Witcher 3 Auto HUD](https://www.reddit.com/r/witcher/), [KCD2 상태 아이콘 논의](https://www.reddit.com/r/kingdomcome/), [DD2 상태이상 위키](https://fextralife.com), [MH Wilds HUD 가이드](https://www.icy-veins.com) 등의 검색 결과를 종합. 확인일 2026-12-07. 세부 게임별 단건 공식 매뉴얼 원문은 일부 미열람.)*

---

## 2. 실제 사용자 반응 목록

> **해석 주의:** 아래 인용은 **특정 요구나 불만이 실제로 존재한다**는 사례 증거이며, 전체 사용자 비율을 대표하는 통계가 아닙니다.

| 주제 | 원문 인용 (짧은 발췌) | 작성일 | 출처 링크 | 무엇을 입증하는지 |
|---|---|---|---|---|
| **화면 점유·복잡함 / 상황별 표시 선호** | *"Too much stuff on screen at once. ... Thanks to TrueHUD and STB Widgets, you can set everything up to only appear when it makes sense."* | 2025-12-29 | [r/skyrimmods](https://www.reddit.com/r/skyrimmods/comments/1q0i38x/whats_a_mod_you_want_to_love_but_cant/lw83a73/) | 화면에 한꺼번에 너무 많이 뜨는 것을 꺼리며, **필요한 상황에만 등장하는 구성**을 핵심 장점으로 평가하는 수요가 존재함 |
| **화면 점유·극단적 클린 HUD 선호** | *"i honestly hate all the clutter on the UI, i play with literally nothing on screen unless something happens, and only the very basic stuff that fades quickly with iHuD."* | 2023-12-14 | [r/skyrimmods](https://www.reddit.com/r/skyrimmods/comments/18id805/how_do_i_move_this_part_of_the_ui/kccx5h3/) | 변화가 없을 때는 화면을 거의 비우고 싶어 하는 사용자층이 존재함 |
| **과기능 장비 HUD 거부감** | *"I remember seeing iEquip add something like what I'm after, but that mod does too much for me to want to install it again."* | 2026-06-02 | [r/skyrimmods](https://www.reddit.com/r/skyrimmods/comments/1kzd9h9/mods_for_hud_widgets_that-show_currently_equipped/) | 장비 표시가 필요하더라도 과도한 기능·화면 점유가 부담되어 가벼운 대안을 찾는 요구가 존재함 |
| **텍스트 줄이고 기호로 대체 선호** | *"It removes so much word clutter in the hud in a simple and visually aesthetic kind of way."* (Oblivion Interaction Icons 평가) | 2023-10-26 | [r/skyrimmods](https://www.reddit.com/r/skyrimmods/comments/17gsvo7/what_are_your_favorite_ui_mods/) | HUD 위 **불필요한 글자(word clutter)**를 기호로 줄이는 방향에 대한 긍정 반응이 존재함 |
| **세계관 부합 vs 과장된 UI 거부감** | *"Dragornborn UI is gorgeous. ... Most other UI overhauls are stuffed full of pointless detail to try to imitate Elden Ring. They're a bit of an eyesore and kinda cringe. Though I suppose Untarnished UI is a bit better cause it's nice and minimalistic."* | 2026-05-25 | [r/skyrimmods](https://www.reddit.com/r/skyrimmods/comments/1f40l95/whats_your_favorite_ui_mods/) | 스카이림 분위기에 맞지 않는 과한 장식을 불쾌하게 느끼며, 로어 친화 또는 절제된 미니멀을 선호하는 반응이 존재함 |
| **Tullius Widgets의 색감/스타일 호불호** | *"i prefer stb for default like weight gold etc not too colorful hope u understand!"* (Palpale33) | 2026-03-07 | [Nexus 172458 Posts](https://www.nexusmods.com/skyrimspecialedition/mods/172458) | Tullius Widgets 이용자·관찰자 중에도 기본 생활 스탯(무게·골드 등)은 **과하게 알록달록하지 않은 절제된 기본값**을 선호하는 요구가 존재함 |
| **캐릭터(도로롱) 테마에 대한 국내 커뮤니티 호응** | *"귀야운 도로롱 hud 로 겜 해야겟지."* / 댓글(TNT): *"데바데인줄 ㅋㅋㅋ."* / 댓글(dearhd): *"나 닮았우."* | 2026-10-12 ~ 10-13 | [아카라이브 185762489](https://arca.live/b/tullius/185762489) · [185822418](https://arca.live/b/tullius/185822418) | 한국 툴리우스 채널 내부에서는 도로롱(캐릭터 마스코트) 테마 자체를 재미·정체성으로 즐기는 소규모 팬층도 실재함(별도 게시글 [180182278](https://arca.live/b/tullius/180182278), 2026-08-17에서 도로롱 UI 다운로드 약 20명 언급) |
| **Tullius Widgets 로어 아이콘 리스킨 등장** | *Tullius Widgets Replacer - Default Skyrim Theme* (엔도스 약 10) 및 *Vel'dun UI Theme* 제3자 리스킨 출시 | 2026-04-25 (Default Skyrim Theme) | [Nexus 173515](https://www.nexusmods.com/skyrimspecialedition/mods/173515) | 글로벌 Nexus에서는 바닐라/로어 아이콘으로 교체하려는 구체적 수요가 실제 모드로 만들어질 만큼 존재함 |
| **배치 위치 이견·사용자 선택권 요구** | *"으으... 좌상단 hp를 죽일까? 아니면. 역으로 위젯을 위로 전부 올릴까?"* / 댓글(전투기): *"좌하단을 죽이기."* / 댓글(starbonus): *"유저의 선택으로 남기기."* | 2026-11-13 | [아카라이브 189052797](https://arca.live/b/tullius/189052797) | 최적 위치(좌상단 vs 좌하단)에 대한 취향이 갈리며, 사용자가 선택할 수 있게 남겨 달라는 요구가 존재함 |
| **기본 위젯 크기·위치 불만 & 실시간 편집 선호** | *"I'm now stuck with massive widgets at the bottom of sky that are a bit distracting..."* / *"I really like the look of the STB Widgets mod, and I love the idea of being able to edit them in realtime using imgui"* | 2026-09-09 / 2025-05-23 | [r/skyrimmods 1nc2lrs](https://www.reddit.com/r/skyrimmods/comments/1nc2lrs/i_need_help_moving_healthstaminamagicka_into_the/) · [1ktq9jg](https://www.reddit.com/r/skyrimmods/comments/1ktq9jg/can_someone_help_me_figure_out_how_to_installuse/) | 거대한 기본 배치는 시선을 방해하며, **인게임 실시간 위치·크기 편집**에 대한 기대가 큼 |
| **인게임 편집기 vs 파일 편집 관점 차이** | *"Soulsy does not have in-game editing, because I personally find in-game editors clunky. Instead, you can edit its layout while the game is running and press a refresh key"* (Soulsy HUD 제작자) | 2023-07-25 | [r/skyrimmods 15949d8](https://www.reddit.com/r/skyrimmods/comments/15949d8/mod_release_soulsyhud/) | 조잡한 인게임 편집기는 오히려 불편할 수 있으며, 프리셋 + 깔끔한 편집 UX가 중요함을 시사 |
| **간결해진 새 HUD에 대한 국내 긍정 반응** | *"깔쌈하니 좋구만."* / *"STB 빼고 툴리우스 위젯 배치하고 있었는데 훨 조아보여."* / *"현실시각 같은거 넣으면 슬퍼."* | 2026-10-10 | [아카라이브 185583771](https://arca.live/b/tullius/185583771) | 기존 STB 대비 정돈된 컴팩트 레이아웃에 호응이 있으며, 현실 시각처럼 호불호가 갈리는 항목은 기본 표시 여부를 신중히 다뤄야 함 |
| **장식적 불필요 아이콘 불만** | *"i want to display my carry weight in my hud, but I don't like this mod because it puts a small sun/flower/whatever it is that..."* | 2022-10-03 | [r/skyrimmods xuewi0](https://www.reddit.com/r/skyrimmods/comments/xuewi0/carry_weight_widget/) | 수치 옆에 의미와 무관하거나 어색한 장식 아이콘이 붙는 것을 거부하는 반응이 존재함 |

---

## 3. 네 가지 설계 결정 (가)~(라)에 대한 근거와 시사점

### (가) 요소별 자유 좌표 vs 묶음(그룹·행) 단위 배치

- **확인된 사실 (출처, 확인 2026-12-07):**
  - 인기 위젯 모드는 **대부분 묶음(모듈) 단위로 기본 이동**한다: **STB Widgets**는 8개 기능 모듈 단위로 좌표를 관리하며 개별 저항 1개씩 떼어놓지 못한다([Nexus 136148](https://www.nexusmods.com/skyrimspecialedition/mods/136148)). **Elden Equip**도 전체 HUD 묶음 단위로 이동·배율 조절한다([Nexus 74220](https://www.nexusmods.com/skyrimspecialedition/mods/74220)).
  - 반면 자유도를 강조하는 최신 편집·위젯 모드는 **“묶음(그룹) + 개별 제어”의 하이브리드**로 수렴한다: **HUD NG**는 개별 위젯 드래그와 동시에 여러 요소를 하나로 묶는 **그룹 이동·배율·스냅 그리드·정렬 가이드·프리셋**을 핵심 기능으로 제공한다([Nexus 191835](https://www.nexusmods.com/skyrimspecialedition/mods/191835)). **Elerium UI**(`F8` Studio) 역시 드래그·스냅·자석 가이드·Undo/Redo를 제공한다([Nexus 201292](https://www.nexusmods.com/skyrimspecialedition/mods/201292)). **Needs Widget AIO**도 행/열 자동 래핑과 드래그를 함께 지원한다([Nexus 196226](https://www.nexusmods.com/skyrimspecialedition/mods/196226)).
  - **Soulsy HUD**는 슬롯별 개별 좌표를 제공하되, 대부분 사용자가 직접 좌표를 짜지 않도록 **FOMOD에 다수 완성 프리셋**을 기본 제공한다([Nexus 96210](https://www.nexusmods.com/skyrimspecialedition/mods/96210)).
- **추정:**
  - 현재 Tullius Widgets의 문제("줄마다 어긋난 정렬, 6줄 분산")는 *개별 좌표 기능 자체가 나빠서*가 아니라, **기본 상태부터 25~28개 개별 항목이 정돈된 묶음(행/띠) 없이 각자 독립 좌표로 흩어져 있어 정렬이 쉽게 무너지기 때문**으로 해석된다.
  - 대다수 사용자는 설치 직후 완성된 **묶음 프리셋**(예: 좌하단 통합 띠)을 통째로 옮기거나 스케일만 조정하길 원하고, 소수 파워유저만 개별 항목 분리를 원할 가능성이 높다.
- **우리 목업에 대한 시사점:**
  - **기본 UX는 묶음(그룹·띠) 단위 배치 + 프리셋(좌하단 기본, 좌상단/우상단 대안)**으로 두고, 내부 항목(저항·공격력·생활 정보 등)은 묶음 안에서 자동 정렬(flex/row)되어 **절대 줄이 어긋나지 않게** 만드는 것이 맞다.
  - 기존 Tullius의 강점인 **개별 자유 좌표는 "고급 / 분리 모드(Unlock individual)" 옵션**으로 한 단계 뒤에 두거나, HUD NG처럼 그룹 이동을 기본으로 하되 개별 분리만 예외 허용하는 구조가 가장 안전하다.

### (나) 한 자리를 상황(평시/전투)에 따라 다른 내용으로 바꾸는 방식

- **확인된 사실 (출처, 확인 2026-12-07):**
  - Skyrim 단일 위젯 모드 중 **한 물리적 슬롯(한 줄)의 내용 자체를 평시(골드·무게·시각) ↔ 전투(전투 스탯)로 자동 치환하는 기본 내장 선례는 확인되지 않았다.**
  - 다만 **동일한 목적을 달성하는 우회·인접 선례는 널리 검증되어 있다:**
    1. **STB Widgets + ImmersiveHUD SKSE:** 사용자가 전투 전용 위젯과 탐험 전용 위젯을 **같은 화면 좌표에 겹쳐 두고** 전투 모드/비전투 페이드를 반대로 걸어 실질적 슬롯 전환처럼 쓰는 패턴이 존재한다([Nexus 136148](https://www.nexusmods.com/skyrimspecialedition/mods/136148), [Nexus 166799](https://www.nexusmods.com/skyrimspecialedition/mods/166799)).
    2. **MMO(FFXIV 전투 매크로 레이아웃 전환, WoW WeakAuras 조건부 앵커 교체)** 및 **AAA 게임(Elden Ring Auto HUD, Witcher 3 Auto HUD / Friendly HUD, Ghost of Tsushima, MH Wilds Dynamic)**에서는 비전투와 전투의 HUD 구성을 전환하는 것이 표준 문법이다.
  - 반면 MMO·액션 게임 사용자 반응에서는 두 가지 부작용이 반복 보고된다: ① 전투 판정 경계에서 **깜빡임(flicker) 피로**, ② 전투 직전 준비 단계(사전 버프·장비 확인)나 전투 중 무게/시간을 잠깐 보고 싶을 때 **정보가 사라져 답답함(정보 불안)**.
- **추정:**
  - 평시에는 골드·무게·시각이, 전투 중에는 저항·방어·공격력이 필요하다는 역할 분리는 **인지 부하와 화면 점유를 절반으로 줄이는 합리적인 설계**다.
  - 단, 트리거가 "적 어그로(InCombat)"에만 묶여 있으면 **무기를 뽑아 전투 준비를 할 때나 상점/인벤토리에서 방어·저항을 확인하고 싶을 때** 전투 수치를 못 보는 불편이 생길 수 있다.
- **우리 목업에 대한 시사점:**
  - 목업의 **"좌하단 띠 위 1줄 상황 전환(평시 생활 ↔ 전투 수치)" 방향은 독창적이면서도 검증된 UX 원칙(역할 분리·화면 절약)에 부합**한다.
  - 다만 부작용을 막기 위해 다음 3가지 안전장치가 필요하다:
    1. **히스테리시스(지연 시간):** 전투 종료 후 즉시 바꾸지 말고 3~5초 유지해 깜빡임 방지.
    2. **전환 조건 확장:** `전투 중` 외에 `무기 발도 시` 또는 `단축키로 잠깐 전투/평시 줄 전환(Peek)` 지원.
    3. **상시 분리 옵션:** "두 줄 모두 항상 표시"를 원하는 수치 중심 사용자를 위한 토글 제공.

### (다) 0·기본값 숨기기를 기본으로 하는 선례

- **확인된 사실 (출처, 확인 2026-12-07):**
  - **수치형 스탯 위젯(STB Widgets, STB_ResistsWidget, Player Combat Parameters, Widget Mod)** 중 **0% 저항이나 100% 이동속도를 기본으로 자동 숨김 처리하는 모드는 확인되지 않았다.** 이들은 모두 고정 슬롯에 `0%`를 그대로 띄운다([Nexus 136148](https://www.nexusmods.com/skyrimspecialedition/mods/136148), [Nexus 59880](https://www.nexusmods.com/skyrimspecialedition/mods/59880), [Nexus 56069](https://www.nexusmods.com/skyrimspecialedition/mods/56069)).
  - 반대로 **상태·생존·이상 표시 위젯 및 AAA 본편**에서는 **"정상/0/가득 참은 숨기고, 예외·변화만 표시"가 압도적 표준**이다:
    - **iWant Status Bars 애드온**(부상 없음·스트레스 없음 숨김, [Nexus 36460](https://www.nexusmods.com/skyrimspecialedition/mods/36460))
    - **Needs Widget AIO**("Fine" 상태 자동 숨김 + 임계치 설정, [Nexus 196226](https://www.nexusmods.com/skyrimspecialedition/mods/196226))
    - **Elden Ring**(독·출혈·동상 게이지가 0이면 아예 미표시, 축적 시에만 등장)
    - **Dragon's Dogma 2 / MH Wilds / TrueHUD / iHUD**(자원 100%·정적 상태 숨김)
    - **8개 AAA 게임 전부**(저항·방어도 자체를 평시 HUD에서 숨기고, 이상/버프 발생 시에만 아이콘 표시)
  - 한편, 0/기본값 숨김에는 **"사라지면 버그인지 진짜 0인지 헷갈린다"**는 UX 우려와, 하드코어 빌드 테스트 시 **"0%인 저항(취약점)도 확인해야 한다"**는 반론이 존재한다.
- **추정:**
  - STB 등이 0%를 숨기지 않는 이유는 UX적으로 0%가 꼭 필요해서라기보다, **고정 좌표/고정 SWF 슬롯 구조에서 동적 접기(re-flow)를 구현하기 어렵기 때문**일 가능성이 크다. 반면 Prisma UI(HTML/CSS flex)는 동적 접기와 정렬 유지가 매우 자연스럽다.
  - 게임 초반에 저항 6종이 전부 `0%`이고 이속이 `100%`인데 7칸을 차지하는 것은 순수한 시각 노이즈다.
- **우리 목업에 대한 시사점:**
  - **목업의 "0% 저항·100% 이속 기본 접기"는 기존 스카이림 스탯 모드들이 구조적 한계로 못 했던 부분을 HTML/CSS 기반으로 해결하는 강력한 차별점**이다.
  - 단, 다음 예외 규칙을 명확히 두는 것이 안전하다:
    1. **음수 저항(약점, 예: 뱀파이어 화염 저항 -50%)은 0이 아니므로 반드시 표시 + 위험 색 강조.**
    2. **방어도(0이더라도 전투 중 방어력 부재는 중요 정보일 수 있음) 및 공격력**은 0 숨김 대상에서 제외하거나 별도 정책 검토.
    3. **"0/기본값도 항상 표시" 토글** 및 **편집 모드에서 숨긴 항목 반투명 미리보기**(Needs Widget AIO 방식, [Nexus 196226](https://www.nexusmods.com/skyrimspecialedition/mods/196226))를 제공해 "버그로 안 보인다"는 오해를 차단.

### (라) 캐릭터 그림(마스코트) 아이콘 테마: HUD 전체 적용 vs 일부(장비 슬롯 등) 제한

- **확인된 사실 (출처, 확인 2026-12-07):**
  - **HUD 전체 스탯마다 캐릭터·마스코트 일러스트를 반복 배치하는 인기 Skyrim 모드 선례는 확인되지 않았다.**
  - **상업 게임 본편**에서 캐릭터/마스코트를 HUD에 쓰는 대표 사례(**Doom** 페이스, **Fallout** Vault Boy, **Persona 5** 파티 초상화)와 **Skyrim Party Sheet**([Nexus 167538](https://www.nexusmods.com/skyrimspecialedition/mods/167538))는 모두 **“캐릭터 초상화/아바타 1곳”** 또는 **메뉴/스테이터스 화면**에 한정해 사용한다. 작은 수치(저항·골드·무게·버프) 옆 아이콘에는 거의 예외 없이 **단순한 기호(선·면 픽토그램)**를 쓴다(STB, TrueHUD, iEquip, Soulsy HUD, Needs Widget AIO, 8개 AAA 게임 전원).
  - **Tullius Widgets 자체 사례([Nexus 172458](https://www.nexusmods.com/skyrimspecialedition/mods/172458)):**
    - 한국 아카라이브 툴리우스 채널에서는 도로롱(캐릭터 마스코트) 테마에 재미·애착을 보이는 반응이 확인된다([185762489](https://arca.live/b/tullius/185762489), [185822418](https://arca.live/b/tullius/185822418), [180182278](https://arca.live/b/tullius/180182278)).
    - 반면 글로벌 Nexus에서는 **출시 두 달 만에 바닐라/로어 아이콘으로 교체하는 제3자 리스킨(*Default Skyrim Theme*, [Nexus 173515](https://www.nexusmods.com/skyrimspecialedition/mods/173515); *Vel'dun UI Theme*)이 만들어졌고**, 댓글에서도 스탯 위젯은 덜 화려한 기본형을 선호한다는 반응이 확인된다([Nexus 172458](https://www.nexusmods.com/skyrimspecialedition/mods/172458)).
    - 기존 `Dragonborn STB`([Nexus 140283](https://www.nexusmods.com/skyrimspecialedition/mods/140283)) 역시 **작은 스탯에는 단순 기호, 큰 장비 슬롯에만 디테일한 손그림**을 써서 밀도와 역할을 나눈다.
- **추정:**
  - 작은 크기(16~20px)의 수치 아이콘에 복잡한 캐릭터 그림을 반복하면 **실루엣 변별력이 급락**해 "화염인지 냉기인지 독인지" 즉시 읽히지 않고, 화면 전체가 산만해진다("UI가 끔찍하다"는 평가의 핵심 원인).
  - 반면 **장비 슬롯이나 레벨/아바타 원 1곳**처럼 면적이 넓고 개수가 적은 자리에 마스코트/일러스트를 제한적으로 배치하면 시각적 피로가 크게 줄어든다. 다만 **글로벌 기본값으로 마스코트 그림을 강제**할 경우, 로어 친화·미니멀 성향의 Nexus 사용자에게는 여전히 진입 장벽이 될 가능성이 높다.
- **우리 목업에 대한 시사점:**
  - **스탯 줄에서 캐릭터 그림을 모두 빼고 단순한 기호(선·면 아이콘)로 바꾸는 목업 방향은 모든 게임·모드 관례와 완벽히 일치**한다.
  - **장비 슬롯에만 캐릭터 그림을 남기는 절충안**에 대해서는 한 걸음 더 나아가 **“기본 테마는 깔끔한 기호(Standard/Nordic), 마스코트(도로롱) 테마는 장비 슬롯/레벨 원 중심의 선택 옵션(1클릭 프리셋)”**으로 둘지, 아니면 기본값부터 장비 슬롯에 마스코트를 넣을지 **타깃 사용자(아카라이브 툴챈 중심 vs 글로벌 Nexus 중심)에 맞춘 제품 결정**이 필요하다.
  - **장비 이름 3초 표시**는 Elden Ring·Witcher 3·MH Wilds의 "평시 아이콘만, 교체 시 확인" 관례 및 Dragonborn STB의 장비 이름 숨김 요청과 잘 맞는다(상시 표시·완전 숨김 옵션 병행 권장).

---

## 4. 확인하지 못한 것 및 접근·검증 한계

1. **시각 자료 직접 미열람:** 모든 모드·게임의 HUD 외형은 웹 검색 요약 및 텍스트 문서로만 확인했으며, 실제 스크린샷·갤러리 이미지를 직접 보고 픽셀·여백·색대비·애니메이션을 검증하지 못했습니다.
2. **소스 코드 직접 미열람:** `STB-Team/STB-Widgets-Nexus`의 `WidgetResist.cpp`·`ImGuiMenu.cpp` 원문 코드를 직접 열어 줄 단위로 확인하지 못했으며, 공식 문서·검색 인덱스 기반 사실만 기재했습니다.
3. **실시간 인기 지표 누락:** `STB Widgets`, `Skyrim Party Sheet`, `Needs Widget AIO`, `Elerium UI`는 2026-12-07 기준 정확한 실시간 엔도스·다운로드 숫자를 검색 결과에서 확보하지 못했습니다(일부는 2026-10-10 기존 문서 수치를 명시해 인용).
4. **Nexus ID 검색 충돌 항목:**
   - `Player Combat Parameters`는 검색에서 `mods/56069`로 반복 지목되었으나, 단일 ID 검증 검색에서는 같은 `56069`가 *Skyrim Character Sheet*로 반환되는 충돌이 있었습니다. 직접 페이지 접속으로 재확인이 필요합니다.
   - `Tullius Widgets Replacer - Vel'dun UI Theme` 역시 검색에서 `mods/163862`가 지목되었으나 *Unique Bows Collection (French)*와 충돌해 링크 확정을 보류했습니다.
5. **커뮤니티 댓글 심층 수집 한계:** Nexus Mods `tab=posts`의 개별 최신 댓글 목록 전체 스크래핑과 아카라이브 게시글([190105220](https://arca.live/b/tullius/190105220) 등)의 일부 댓글 본문은 검색 스니펫에 노출되지 않아 확인하지 못했습니다. 특히 **0% 저항 표시에 대한 구체적 불만 원문 인용**은 직접적인 댓글 텍스트를 확보하지 못했습니다.

---

## 작업 보고 요약

- **바꾼 파일과 이유:** 없음 (브리프 지시에 따라 웹 자료조사만 수행하며 어떠한 파일도 생성·수정·삭제하지 않음).
- **실행한 검증 명령과 결과:** 셸/빌드/테스트 미실행. `read_file`로 기존 참고 문서 2건([2026-10-10-hud-design-reference.ko.md](file:///home/kdw73/.cxw/Tullius_Widgets-hud-widget-research-20261207-111226/wt/docs/plans/2026-10-10-hud-design-reference.ko.md), [2026-10-10-stb-widgets-competitive-research.ko.md](file:///home/kdw73/.cxw/Tullius_Widgets-hud-widget-research-20261207-111226/wt/docs/plans/2026-10-10-stb-widgets-competitive-research.ko.md)) 열람 및 `search_web` 다회 수행 완료.
- **확인하지 못한 동작:** 인게임 실제 렌더링·스크린샷 직접 관찰, GitHub 코드 원문 직접 열람, Nexus Posts 심층 댓글 전체 조회(상세는 4절 참조).
- **남은 위험 / 결정이 필요한 점:**
  1. **(라) 기본 아이콘 테마 결정:** 장비 슬롯의 캐릭터(도로롱) 그림을 **기본값**으로 둘지, 아니면 **기본은 중립 기호(Standard) + 마스코트(도로롱)는 선택 테마**로 둘지 결정 필요(글로벌 Nexus 배포 시 기본 마스코트 아이콘은 리스킨 수요를 유발하는 요인으로 확인됨).
  2. **(나) 전투 줄 전환 트리거:** `전투 중(InCombat)`만 쓸지 `무기 발도(WeaponDrawn)` 및 `단축키 잠깐 보기(Peek)`를 함께 넣을지, 종료 후 유지 시간(3~5초)을 어떻게 잡을지 결정 필요.
  3. **(다) 0 숨김 예외 항목:** 저항 0%·이속 100%는 접되, **방어도 0 / 공격력 / 음수 저항(약점)**의 표시 규칙과 편집 모드에서의 반투명 미리보기 지원 여부 확정 필요.
