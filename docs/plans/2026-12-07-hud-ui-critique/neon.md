이미지를 직접 볼 수 있었습니다.
(가) 0%, 0%, 50%, 0%, 0%, 0% / (나) 철 대검, (양손), 엘든 전투 기술 ..., (비어 있음)

### 한 문단 총평

이 화면이 첫눈에 "끔찍하다"고 느껴지는 핵심 이유는 **중세 다크 판타지 화면 왼쪽 아래 1/3을 분홍·흰색 만화 스티커(도로롱) 25개와 6줄짜리 숫자 스프레드시트가 배경도 위계도 없이 뒤덮고 있기 때문**입니다. 스카이림의 톤과 완전히 충돌하는 2배 확대 도로롱 아이콘이 모든 스탯을 똑같은 분홍 덩어리로 만들어 버려 아이콘의 식별 기능을 없애고, 그 위로 비전투 평시에도 필요 없는 수치(`0%` 저항 5개, 중복 공격력, 누적 플레이 시간 등)가 중요도 구분 없이 동등한 크기로 흩뿌려진 데다, 아래쪽 타 모드 UI(`정신력`, `유배자`, `도로롱` 상호작용 문구)와 정면으로 충돌하면서 화면 구석이 정리되지 않은 디버그 패널·스티커 도배장처럼 보입니다.

---

### 지적 목록 (기여도 순)

#### 1. 분홍·흰색 도로롱 아이콘 25개의 시각적 도배와 아이콘 식별 기능 상실
- **보이는 것**: `screenshot-full-1920.png`와 `hud-crop.png` 왼쪽 아래 영역 전체에 분홍 머리와 흰 몸통을 가진 동일한 캐릭터가 25개(체·매·스 3, 시간/일수 2, 저항 6, 방어/공격/이속 6, 생활 5, R·L·Z 장비 슬롯 3) 반복 배치되어 있습니다. 특히 4~5번째 줄(`0%`~`0%`, `234`~`0`)에서는 실제 스탯을 뜻하는 소품(방패·번개·독·검)이 캐릭터 발치에 아주 작게 눌려 있어, 아이콘 대부분이 똑같은 분홍·흰 덩어리로 보입니다.
- **왜 문제인지**: HUD 아이콘의 존재 이유는 글자를 읽지 않고도 모양과 색만으로 의미를 즉시 판별하는 것입니다. 25개가 같은 실루엣과 고채도 분홍/순백색을 공유하면 시선이 숫자보다 반복되는 캐릭터 얼굴에 빼앗기고, 열 순서를 외우지 않는 한 방어도(`234`)·피해감소(`37%`)·오른손(`27`)·왼손(`0`)을 구분할 수 없습니다. 또한 채도 낮은 중세 실내 배경 위에 흰 외곽선 스티커가 떠 있어 게임 몰입감을 즉각 깨뜨립니다.
- **고칠 방법**: 도로롱 테마를 유지하더라도 **전투 스탯 22개(자원·저항·방어·공격·생활)에는 도로롱을 빼고 표준 심볼을 쓰게 하거나**, 최소한 "장비 슬롯(R/L/Z/P)만 도로롱" 옵션을 도로롱 테마의 기본값으로 바꾸세요([`view/src/components/compact/CompactWidgets.tsx:94-114`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/components/compact/CompactWidgets.tsx#L94-L114)). 작은 스탯 아이콘에도 도로롱을 남길 거라면 `DORORONG_ICON_SCALE`을 `2`에서 `1.35~1.5`로 낮추고([`view/src/components/compact/CompactWidgets.tsx:92`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/components/compact/CompactWidgets.tsx#L92)), 소품 비중이 60% 이상인 전용 아이콘으로 다시 그리거나 채도를 20~30% 낮춘 톤다운 버전을 제공해야 합니다.
- **구분**: (B)
- **확신도**: 높음

#### 2. 27개 항목의 과밀 노출과 뒤집힌 시각 위계 (생존 지표가 잡다한 수치보다 작음)
- **보이는 것**: `screenshot-full-1920.png`에서 Tullius HUD만으로도 화면 가로 약 30%, 세로 약 33%를 차지하며, `hud-crop.png`에는 6줄에 걸쳐 27개 요소가 한꺼번에 떠 있습니다. 가장 중요한 체력·매지카·지구력 숫자(`280`, `114`, `235`)가 `13px`인 반면, `0%` 질병 저항, `지난 15일`, `현실 10:03`, `실내`가 오히려 더 큰 `15px`로 그려져 있습니다(`CompactWidgets.tsx:230` vs `compact-theme.css:88`). 비교 대상인 `reference-modpack-hud-1080p.jpg` 왼쪽 아래 HUD와 대조하면 높이가 거의 3배에 달합니다.
- **왜 문제인지**: 전투 중 0.2초 안에 읽어야 할 1순위 정보(자원·장비·위협 수치)와 메뉴를 열어도 될 3순위 정보(누적 플레이 시간·지난 날짜·현실 시계·실내 여부·0% 저항)가 같은 크기와 강도로 경쟁합니다. 눈이 어디에 먼저 닿아야 할지 잃어버려 "정보가 많다"가 아니라 "정신없고 조잡하다"로 인식됩니다.
- **고칠 방법**: 3단계 크기 위계를 강제하세요. ① 1순위(자원 바·장비 핵심 수치): 바 높이 `10~12px`, 숫자 `15~16px` 굵게([`view/src/components/compact/CompactWidgets.tsx:216,230`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/components/compact/CompactWidgets.tsx#L216-L230)), ② 2순위(유효 저항·방어·무게): `12~13px`([`view/src/assets/compact-theme.css:88`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/assets/compact-theme.css#L88)), ③ 3순위(시계·날씨·플레이시간·경험치 보조 수치): `11px`에 `--c-text-2` 톤. 그리고 신규 설치 기본값([`view/src/data/defaultSettings.ts:38-95`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/data/defaultSettings.ts#L38-L95))에서 기본 켜짐 항목을 19개에서 10개 이하로 줄이세요(중복 공격력 2개·치명타·이동속도·현실 시계는 기본 꺼짐 또는 전투/상세 표시).
- **구분**: (A)
- **확신도**: 높음

#### 3. 좌하단 타 모드 UI와의 물리적 충돌 및 4가지 스타일의 혼재
- **보이는 것**: `hud-crop.png`에서 경험치 원(`14`) 바로 밑 2~4px 간격에 타 모드의 파란 테두리 칩(`정신력 100 / 100`)이 바짝 붙어 있고, 그 아래 어두운 사각 박스(`유배자 Lv.3 ...`)의 상단 테두리가 `철 대검`·`(양손)` 글자에 닿아 있습니다. 오른쪽 `P` 슬롯의 `(비어 있음)` 글자 위에는 손 모양 커서와 큰 흰 `도로롱` 텍스트가 정면으로 겹쳐 있습니다. 또한 표준 아이콘 비교 이미지인 `on-modpack-1080p-closeup.jpg`에서도 Tullius 하단 장비 이름(`위트스플린터**` 등)이 아래쪽 기존 모드팩의 저항 띠·장비 슬롯과 직접 겹칩니다. `screenshot-full-1920.png`에서는 HUD 상단이 좌측 동료 초상화(엠마)와 동료의 발 바로 아래까지 치고 올라갑니다.
- **왜 문제인지**: 사용자는 모드 경계를 모른 채 화면 전체를 하나의 UI로 평가합니다. 왼쪽 아래는 TrueHUD·SkyHUD·직업/스킬 모드가 가장 먼저 점유하는 자리인데, Tullius가 아래에 ~90px 여백만 남긴 채 6줄짜리 큰 덩어리를 그 위에 쌓아 올리면(`widgetItemRegistry.ts:91`) 기존 바·박스·초상화 사이에 끼어 4가지 이질적 UI가 뒤엉킨 "모드 짬뽕" 화면이 됩니다.
- **고칠 방법**: ① 컴팩트 묶음의 세로 높이를 1080p 기준 `160px` 이하(2~3줄)로 압축해 동료 초상화 영역과 하단 바 사이를 침범하지 않게 하고, ② 기본 배치 프리셋에 "기존 좌하단 바 옆(오른쪽으로 이어붙이기)" 및 "우하단/우상단" 전환 안내를 첫 실행 온보딩에 포함하세요([`view/src/data/widgetItemRegistry.ts:94-161`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/data/widgetItemRegistry.ts#L94-L161)). ③ `on-modpack-1080p-closeup.jpg`처럼 하단 타 모드와 겹치지 않도록 좌하단 기본 `y` 기준선과 장비 슬롯 하단 여백을 `12~16px` 이상 확보하세요.
- **구분**: (D)
- **확신도**: 높음

#### 4. 배경·그룹 경계 없는 나열 + 들쭉날쭉한 열 정렬과 거대한 빈 구멍
- **보이는 것**: `hud-crop.png`에서 ① 1~2번째 줄 오른쪽(체력·매지카 바 옆)이 완전히 비어 있고, 3번째 줄 스태미나(`235`) 옆에 한참을 건너뛰어 `플레이 9시간 45분`과 `지난 15일`이 뜬금없이 같은 줄에 떠 있습니다. ② 4번째 줄 저항 6개와 5번째 줄 스탯 6개의 오른쪽 2열(`27`, `0`)이 위쪽 `0%`, `0%`와 세로줄이 맞지 않고 오른쪽으로 10px 밀려 있습니다([`view/src/data/widgetItemRegistry.ts:136-143`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/data/widgetItemRegistry.ts#L136-L143), 표준 배치도 `304, 376`으로 +14/+22px 어긋남 [`view/src/data/widgetItemRegistry.ts:99-107`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/data/widgetItemRegistry.ts#L99-L107)). ③ 6번째 줄은 `12,503`–`277.5/350`–`게임 11:05`–`현실 10:03`–`실내` 사이 간격이 제각각이고, 줄마다 오른쪽 끝선도 계단처럼 들쭉날쭉합니다. ④ `screenshot-full-1920.png`에서 HUD 뒤 배경이 왼쪽은 어두운 늑대 털, 오른쪽은 햇빛 닿은 바닥·흰 털로 급변하는데 어떤 묶음 배경도 없어 우측 `0%`·`실내`의 대비가 흔들립니다.
- **왜 문제인지**: 고정 절대 좌표로 27개 조각을 흩어 놓으니 켜고 끄는 항목에 따라 흉한 구멍이 생기고, 관련 없는 정보(스태미나와 플레이 시간)가 한 줄로 읽히며, 열이 미세하게 어긋나 수제 아마추어 UI 같은 인상을 줍니다.
- **고칠 방법**: 기본 컴팩트 배치에서 독립 절대 좌표 대신 **행(row) 단위 플렉스/그리드 묶음**(전투 스탯 띠, 생활 정보 띠, 장비 슬롯 띠)을 도입해 켜진 항목끼리 `gap: 10~14px`로 자동 밀착되게 하세요(자유 배치는 항목을 떼어낼 때만 적용). `playtime`과 `daysPassed`를 스태미나 줄(`y: 734`)에 두지 말고 생활 정보 줄이나 별도 상단/우상단 메타 영역으로 분리하세요([`view/src/data/widgetItemRegistry.ts:149-150`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/data/widgetItemRegistry.ts#L149-L150)). 또한 클러스터 전체 뒤나 행 단위로 `rgba(8, 8, 8, 0.28~0.38)`의 아주 부드러운 그라디언트 스크림(테두리 없음)을 선택/기본 제공해 밝은 배경 위 가독성을 안정화하세요.
- **구분**: (A)
- **확신도**: 높음

#### 5. 도로롱 2배 확대와 맞지 않는 6px 실선 자원 바 및 세로 아이콘 충돌
- **보이는 것**: `hud-crop.png` 맨 위 3줄(체력 `280`, 매지카 `114`, 지구력 `235`)에서 28px 높이 도로롱 아이콘 3개가 세로 간격 28px([`view/src/data/widgetItemRegistry.ts:158-160`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/data/widgetItemRegistry.ts#L158-L160)) 안에 여백 0px로 머리-발이 맞닿아 쌓여 있고, 그 옆에 `96×6px`짜리 극도로 가느다란 단색 막대([`view/src/components/compact/CompactWidgets.tsx:216`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/components/compact/CompactWidgets.tsx#L216))가 덩그러니 놓여 있습니다. 최대치 표기도 없어 `114`가 가득 찬 상태인지 줄어든 상태인지 숫자로는 알 수 없습니다.
- **왜 문제인지**: 아이콘(28px)은 거대한데 게이지(6px)는 실처럼 가늘어 비율이 기형적으로 보이고, 세 아이콘이 뭉개져 한 덩어리처럼 보입니다. 또한 자원 바가 클러스터 맨 위에 떠 있어 아래쪽 장비 슬롯과 시선 동선이 끊깁니다.
- **고칠 방법**: 자원 바는 도로롱 2배 확대를 금지하거나 최대 `18px`로 제한하고([`view/src/components/compact/CompactWidgets.tsx:215`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/components/compact/CompactWidgets.tsx#L215)), 바 크기를 `width: 140~160px, height: 8~10px`로 키우며 행 간격을 아이콘 높이 + `6px` 이상으로 벌리세요. 자원 바를 켠 경우 클러스터 최상단이 아니라 **장비 슬롯 바로 위 또는 왼쪽**에 배치해 전투 핵심 계기로 묶으세요.
- **구분**: (B)
- **확신도**: 높음

#### 6. 장비 슬롯(R/L/Z/P)의 글자 겹침·공격력 중복·이름 잘림·빈 슬롯 낭비
- **보이는 것**: `hud-crop.png` 하단 4개 슬롯에서 ① `R` 슬롯 좌상단 `R`이 도로롱의 대검 끝과 겹치고, 우하단 `27`이 도로롱의 흰 발 위를 정면으로 덮어 가독성이 떨어집니다([`view/src/components/compact/CompactWidgets.tsx:414,464,540`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/components/compact/CompactWidgets.tsx#L414-L464)). ② 바로 윗줄에 `27`(오른손 공격력)과 `0`(왼손 공격력)이 이미 또 표시되어 완전 중복됩니다(`defaultSettings.ts:52-53,57-58`). ③ 양손 무기 착용 중인데 `L` 슬롯이 흐린 복제 도로롱과 `(양손)`으로 1/4 자리를 차지하고, 비어 있는 `P` 슬롯은 도로롱 대신 가는 선 플라스크 아이콘(화풍 불일치)과 `(비어 있음)`으로 빈 회색 네모만 차지합니다([`view/src/components/compact/CompactWidgets.tsx:450-452,468`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/components/compact/CompactWidgets.tsx#L450-L468)). ④ `Z` 슬롯 이름이 `엘든 전투 기술 ...`로 잘리고, 표준 아이콘 화면인 `combat-1080p-closeup.jpg`·`on-modpack-1080p-closeup.jpg`에서도 `마법 지팡이: 화...`, `체력 회복 물약 (...`처럼 한글 장비명이 80px 제한에 걸려 전부 잘립니다([`view/src/components/compact/CompactWidgets.tsx:565`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/components/compact/CompactWidgets.tsx#L565)).
- **왜 문제인지**: 슬롯 내부 요소 충돌은 마감 부실로 직결되고, 양손/빈 슬롯의 죽은 공간과 잘린 `...` 문자열은 정보량 대비 시각 피로만 키웁니다.
- **고칠 방법**: ① `equipped.nameDisplay` 기본값을 `'always'`에서 `'onChange'`(교체 시 3초 표시)로 바꾸세요([`view/src/data/defaultSettings.ts:61`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/data/defaultSettings.ts#L61)). 항상 표시할 때는 `maxWidth`를 슬롯 폭+`24px`로 늘리거나 2줄 허용. ② 장비 슬롯이 켜져 있으면 `offense.rightHandDamage`·`leftHandDamage`를 기본 꺼짐으로 두어 중복을 제거하세요([`view/src/data/defaultSettings.ts:52-53`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/data/defaultSettings.ts#L52-L53)). ③ 도로롱 슬롯 `artSize`를 `56`에서 `44~46`으로 줄여 모서리 키/수치와 분리하고, 수치 뒤에 작은 어두운 배지(`rgba(0,0,0,0.55)`, `padding: 0 3px`)를 깔아 흰 캐릭터 위에서도 읽히게 하세요. ④ 빈 `P` 슬롯은 비전투 시 숨기거나 도로롱 빈 슬롯 전용 아트를 제공해 화풍 단절을 없애고, 양손 무기 시 `L` 슬롯은 복제 그림 대신 작은 `2H` 자물쇠/연결 표시로 축소하세요.
- **구분**: (A)
- **확신도**: 높음

#### 7. 비전투 평시 상시 표시 기본값 및 `0%` 저항·`0` 공격력의 아이콘 미감쇠
- **보이는 것**: `screenshot-full-1920.png`는 드래곤스리치 실내에서 무기를 집어넣고 가만히 서 있는 비전투 상황인데도 전투용 저항 6개·방어 2개·공격 3개·치명타·이속·장비 4개가 100% 그대로 떠 있습니다. 게다가 `hud-crop.png`와 `combat-1080p-closeup.jpg` 모두 `0%` 저항 5개의 숫자는 회색(`muted`)으로 죽였는데 아이콘은 100% 원색·원래 밝기 그대로 남아 있어, 특히 도로롱에서는 `0%` 항목 5개가 유효한 `50%`만큼이나 시끄럽습니다([`view/src/components/compact/CompactWidgets.tsx:185-188`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/components/compact/CompactWidgets.tsx#L185-L188)). 또한 5번째 줄 `leftHandDamage`의 `0`은 치명타 `0%`와 달리 `muted` 처리조차 빠져 있어 밝은 흰색으로 튑니다([`view/src/components/compact/CompactHudItem.tsx:206,215`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/components/compact/CompactHudItem.tsx#L206-L215)).
- **왜 문제인지**: 탐험·대화·마을 이동이 절반 이상인 스카이림에서 `0% 0% 50% 0% 0% 0%` 같은 전투 계산표를 평시에 계속 띄워 두면 화면이 즉각 어수선해집니다. 또한 `0%` 아이콘이 감쇠되지 않으면 "어느 속성에 저항이 있는지"가 한눈에 안 들어옵니다.
- **고칠 방법**: ① `CompactResistance`에서 `tone === 'muted'`(값이 0)일 때 텍스트뿐 아니라 항목 전체(`div`)에 `opacity: 0.4`를 적용하거나, "0% 저항 숨김" 옵션을 기본 켜짐으로 제공하세요([`view/src/components/compact/CompactWidgets.tsx:184-185`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/components/compact/CompactWidgets.tsx#L184-L185)). `leftHandDamage`/`rightHandDamage`가 0일 때도 `tone="muted"`를 적용하세요([`view/src/components/compact/CompactHudItem.tsx:203-206`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/components/compact/CompactHudItem.tsx#L203-L206)). ② 컴팩트 기본값에서 저항·방어·공격 줄의 `showWhen`을 `'combatOrChange'`로 두거나 `autoHide.enabled`를 켜서 비전투 화면을 비우세요([`view/src/data/widgetItemRegistry.ts:170-173`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/data/widgetItemRegistry.ts#L170-L173), [`view/src/data/defaultSettings.ts:11-12`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/data/defaultSettings.ts#L11-L12)).
- **구분**: (A)
- **확신도**: 높음

#### 8. 컴팩트 HUD에서 '전체 투명도 70' 설정이 본체에 적용되지 않아 생기는 대비 불균형
- **보이는 것**: 배경 사실상 사용자는 전체 투명도를 `70`으로 설정했지만, `hud-crop.png`에서 25개 도로롱 아이콘과 모든 글자·바는 100% 쨍하게 불투명한 반면 4개 장비 슬롯 배경만 지나치게 옅어져(`0.29` 알파), `P` 슬롯이 뒤쪽 흰 털 배경과 거의 구분되지 않습니다. (코드 확인: [`view/src/components/EditableWidgetItem.tsx:324-325`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/components/EditableWidgetItem.tsx#L324-L325)에서 `bare`일 때 `opacity`는 무조건 `1`로 고정하고 `--c-surface-alpha`만 `opacity/100 * 0.42`로 깎습니다.)
- **왜 문제인지**: 사용자가 "HUD가 너무 튄다"고 느껴 투명도를 낮춰도 정작 화면을 지배하는 텍스트·아이콘은 전혀 옅어지지 않고, 오히려 가독성을 지켜 줘야 할 장비 슬롯 바닥만 투명해져 슬롯 내부가 배경에 파묻히는 역효과가 납니다.
- **고칠 방법**: 설정에서 **"전체 투명도(HUD opacity)"**와 **"슬롯/배경 진하기(surface alpha)"**를 분리하거나, 컴팩트에서도 전체 투명도 슬라이더가 최소 `0.45~1.0` 범위로 요소 자체 투명도에 반영되게 하고 슬롯 배경 알파의 하한을 `0.38~0.45`로 유지하세요([`view/src/components/EditableWidgetItem.tsx:324-325`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/components/EditableWidgetItem.tsx#L324-L325)).
- **구분**: (A)
- **확신도**: 높음

#### 9. 표준 아이콘(신규 설치 기본값)에서도 남는 "웹 앱 오버레이" 미감과 지속 효과의 캐릭터 몸체 침범
- **보이는 것**: 비교용 표준 아이콘 화면(`combat-1080p-closeup.jpg`, `on-modpack-1080p-closeup.jpg`)을 보면 도로롱 없이도 ① Lucide의 균일한 가는 선 웹 아이콘(과학실 삼각 플라스크, 오디오 파형, 벌레, 반짝이 지팡이)과 직각 `borderRadius: 3` 회색 반투명 상자가 스카이림 중세 질감과 어우러지지 못하고 프런트엔드 개발자 오버레이처럼 보입니다. ② 오른쪽 지속 효과 목록(`독 -3`, `체력 회복 물약 +5`, `강화의 축복 +40`)이 `x: 576` 위치([`view/src/data/widgetItemRegistry.ts:121`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/data/widgetItemRegistry.ts#L121))에 놓여 있어 3인칭 캐릭터의 팔·칼집·허벅지를 정면으로 가로지르며, 배경 없는 `2px` 진행선([`view/src/assets/compact-theme.css:194-206`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/assets/compact-theme.css#L194-L206))과 붉은 글씨(`독 -3`)가 가죽 갑옷 무늬에 묻힙니다.
- **왜 문제인지**: "끔찍하다"는 반응이 도로롱이 아니라 표준 기본 화면에서 나왔다면, 가장 유력한 원인이 바로 이 **게임 세계관과 겉도는 웹 UI 질감**과 **캐릭터 몸통을 가리는 지속 효과 위치**입니다.
- **고칠 방법**: ① 장비 슬롯은 단순 1px 사각형 대신 상하 미세 그라디언트(`rgba(12,11,10,0.52)`→`rgba(12,11,10,0.34)`)와 모서리 미세 강조선(또는 노르드/다크 판타지 실루엣 SVG 아이콘 교체: 최소한 포효·물약·마법·검/활 아이콘만이라도 Lucide 대신 게임용 채움 실루엣으로 교체). ② 지속 효과 목록을 캐릭터 왼쪽 옆(`x: 576` / 도로롱 `660`)이 아니라 **화면 좌측 상단·우측 상단** 또는 좌하단 클러스터 바로 위 좁은 열(`width: 190~210px`)로 옮기고, 각 행 뒤에 옅은 다크 필(`rgba(8,8,8,0.35)`)을 깔아 갑옷·밝은 땅 위에서도 읽히게 하세요([`view/src/data/widgetItemRegistry.ts:121,156`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/data/widgetItemRegistry.ts#L121), [`view/src/assets/compact-theme.css:125,149-156`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/assets/compact-theme.css#L125)).
- **구분**: (A)
- **확신도**: 중간

#### 10. 경험치 링의 과도한 자리 차지와 `100% / 544/510` 표기 마감 미흡
- **보이는 것**: `hud-crop.png`와 `combat-1080p-closeup.jpg`의 좌하단 핵심 모서리에 `50×50` 원형 링 + 2줄 텍스트(`경험치 100%`, `544 / 510`)가 가로 약 `170px`를 차지합니다([`view/src/components/compact/CompactWidgets.tsx:245-298`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/components/compact/CompactWidgets.tsx#L245-L298)). 옆 장비 슬롯(`70px`+이름 `18px`=`88px`)과 세로 높이가 맞지 않아 링 아래쪽에 어정쩡한 빈 공간이 남고, `544 / 510`처럼 레벨업 가능 상태인데도 강조 표현 없이 넘친 숫자만 뜹니다.
- **왜 문제인지**: 경험치는 전투 순간판단에 전혀 필요 없는 저빈도 정보인데 HUD에서 가장 큰 그래픽 요소와 노른자 자리를 점유하고 있어 공간 효율과 시선 우선순위를 해칩니다.
- **고칠 방법**: `RING_SIZE`를 `38~42px`로 줄이고 `showNumbers` 기본값을 `false`(또는 경험치 획득 시에만 3초 표시)로 바꾸어 원 안에 레벨만 깔끔히 표시하세요([`view/src/components/compact/CompactWidgets.tsx:245,254`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/components/compact/CompactWidgets.tsx#L245-L254), [`view/src/data/defaultSettings.ts:85`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/data/defaultSettings.ts#L85)). `currentXp >= totalXp`일 때는 `544 / 510` 대신 금색 `LEVEL UP` 또는 `▲` 표시로 전환하세요.
- **구분**: (A)
- **확신도**: 중간

#### 11. 불필요한 메타 정보의 상시 활성화와 텍스트 라벨 규칙 불일치
- **보이는 것**: `hud-crop.png`에서 사용자는 기본 꺼짐 항목인 누적 플레이 시간(`플레이 9시간 45분`), 지난 날짜(`지난 15일`), 날씨(`실내`), 질병 저항(`0%`)까지 전부 켠 상태입니다. 그 결과 아이콘만으로 표시하는 항목(`12,503`, `277.5 / 350`, `실내`)과 한글 접두사가 붙는 항목(`플레이`, `지난`, `게임`, `현실`)이 한 덩어리에 뒤섞이고, 소지 무게는 `277.5`처럼 소수점까지 길게 표시됩니다([`view/src/components/compact/CompactHudItem.tsx:136,289,303,315,325`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/components/compact/CompactHudItem.tsx#L136)).
- **왜 문제인지**: 1시간에 한 번도 볼 일 없는 누적 플레이 시간·지난 날짜가 전투 HUD 상단에 한글 문장 길이로 늘어서면 HUD가 "게임 계기"가 아니라 "상태창 텍스트 모음"으로 변질됩니다.
- **고칠 방법**: 플레이 시간·지난 날짜는 HUD 상시 표시 대신 메뉴/일시정지 또는 단축키 상세 보기 용도로 권장 문구를 붙이고, 표기를 `9h 45m` / `D+15`처럼 축약할 수 있게 하세요. 소지 무게는 컴팩트에서 정수 반올림(`278/350`)으로 줄이고, 게임·현실 시간도 라벨 생략(아이콘으로만 구분) 옵션을 제공하세요.
- **구분**: (C)
- **확신도**: 중간

#### 12. 도로롱 `<img>` 그림자 누락과 4K 확대 시 래스터 아트의 이질적 경계
- **보이는 것**: `hud-crop.png`(4K 원본 픽셀)에서 `Pretendard` 글자는 4K에서 면도날처럼 선명한 반면, 2배 확대된 도로롱 PNG(`<img>`)는 외곽선이 살짝 흐릿하고 거친 스티커 경계를 보입니다. 또한 코드상 `.tw-compact svg`에만 `drop-shadow`가 걸려 있고([`view/src/assets/compact-theme.css:76-78`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/assets/compact-theme.css#L76-L78)), 도로롱 `<img>`에는 그림자가 전혀 없어 밝은 배경 위에서 경계가 뜨거나 파묻힙니다.
- **왜 문제인지**: 초고해상도 4K 폰트·3D 텍스처 바로 옆에 저해상도 확대 래스터 스티커가 나란히 놓이면 "퀄리티가 조악하다"는 인상을 즉각 줍니다.
- **고칠 방법**: 도로롱 PNG 원본 해상도를 최소 4K 실표시 크기(슬롯 128×128px, 스탯 64×64px) 이상으로 준비하고, CSS `filter` 대신 **PNG 자산 자체에 1~2px의 어두운 외곽 그림자(베이킹)**를 미리 넣어 Prisma UI의 CPU 필터 비용 없이 밝은 배경 가독성과 마감을 확보하세요.
- **구분**: (B)
- **확신도**: 중간

---

### 개선 제안

#### 빠른 수정 (설정 변경 또는 작은 코드 수정, 효과 큰 순 3개)
1. **신규/기본 정보량 대폭 감축 + 중복·`0%` 정리**: [`view/src/data/defaultSettings.ts:52-61`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/data/defaultSettings.ts#L52-L61)에서 중복되는 `offense.rightHandDamage`·`leftHandDamage`와 비핵심 `critChance`·`speedMult`·`realDateTime`을 기본 `false`로, `equipped.nameDisplay`를 `'onChange'`로, `experience.showNumbers`를 `false`로 바꾸고, [`view/src/components/compact/CompactWidgets.tsx:184-188`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/components/compact/CompactWidgets.tsx#L184-L188)에서 `0%` 저항은 아이콘까지 `opacity: 0.4`로 감쇠(또는 0% 숨김 옵션 추가)하세요. (이것만으로 기본 화면의 시각 소음이 절반 이하로 떨어집니다.)
2. **도로롱 적용 범위 분리 및 축소 + 슬롯 겹침 해소**: 도로롱 테마에 **"장비 슬롯만 도로롱"** 모드를 추가해 기본으로 두고, 스탯용 도로롱을 쓸 때도 `DORORONG_ICON_SCALE`을 `2` → `1.4`, 슬롯 `artSize`를 `56` → `44`로 줄여 자원 바 충돌과 `R`/`27` 글자 겹침을 없애세요([`view/src/components/compact/CompactWidgets.tsx:92,414`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/components/compact/CompactWidgets.tsx#L92)).
3. **글자 크기 위계 반전 + 투명도 분리 + 정렬 오차 수정**: 자원 바(`height: 9px`, `width: 140px`, 숫자 `15px`)를 일반 스탯(`12~13px`)보다 분명히 크게 뒤집고([`view/src/components/compact/CompactWidgets.tsx:216,230`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/components/compact/CompactWidgets.tsx#L216-L230), [`view/src/assets/compact-theme.css:88`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/assets/compact-theme.css#L88)), 컴팩트 `opacity`가 텍스트·아이콘에도 먹히되 슬롯 배경 알파 하한은 `0.4`로 유지되도록 고치며([`view/src/components/EditableWidgetItem.tsx:324-325`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/components/EditableWidgetItem.tsx#L324-L325)), 5번째 줄 5·6열 좌표 어긋남과 `playtime`/`daysPassed`의 스태미나 줄 혼재를 정리하세요([`view/src/data/widgetItemRegistry.ts:94-161`](file:///home/kdw73/.cxw/Tullius_Widgets-ui-critique-review-20261207-104459/wt/view/src/data/widgetItemRegistry.ts#L94-L161)).

#### 큰 개편 (배치·정보 구조 재설계, 효과 큰 순 3개)
1. **고정 좌표 27개 산개 구조 → 행(Row) 기반 자동 밀착 컴팩트 블록 재설계**: 현재처럼 항목마다 고정 `x, y`를 찍어 두면 무엇을 끄든 구멍이 뚫리고 줄 끝이 들쭉날쭉해집니다. 컴팩트 기본 배치를 **① 자원 바(선택) → ② 초소형 전투 스탯 띠(유효값만 자동 밀착) → ③ 장비 슬롯 + 소형 레벨 배지**의 2~3단 플렉스 블록(전체 높이 1080p 기준 `130~160px` 이내)으로 묶고, 배경에 테두리 없는 은은한 코너 그라디언트 스크림(`rgba(8,8,8,0.32)` → 투명)을 깔아 어떤 3D 배경·타 모드 옆에서도 한 덩어리의 완성된 HUD로 보이게 하세요.
2. **비전투/전투 2모드 정보 분리 + 지속 효과 위치 재설계**: 평시 탐험에는 최소 계기(장비 슬롯 또는 시계/무게 한 줄)만 남기고, 전투 진입·무기 발도·수치 변화 시에만 저항/방어/공격 띠가 부드럽게 나타나도록 컴팩트 기본 표시 정책을 재설계하세요. 동시에 캐릭터 몸통을 가리는 지속 효과 목록(`x: 576/660`)을 우측 상단 또는 좌하단 상부 독립 열로 분리하고 행별 미세 다크 필을 넣어 가독성을 확보하세요.
3. **스카이림 세계관에 맞는 전용 아이콘 세트·장비 슬롯 시각 언어 개편**: Lucide 웹 선 아이콘(플라스크·오디오 파형·벌레 등)과 평평한 3px CSS 박스를 버리고, 최소한 표준 테마의 핵심 16종(속성 저항 6, 방어/공격 4, 무기·주문·포효·물약 슬롯 아이콘)만큼은 **면(solid/silhouetted) 중심의 중세 RPG 전용 SVG**로 교체하며, 장비 슬롯도 미세 베벨/상하 음영·코너 키 배지로 마감해 `reference-modpack-hud-1080p.jpg` 좌하단 수준의 게임 UI 밀착감을 만드세요.

---

### 추가로 확인해야 할 것

1. **"끔찍하다"는 실제 피드백 원문과 대상 화면**: 그 반응이 ① 이번 스크린샷(4K + 도로롱 + 27개 켜짐 + 타 모드 충돌)을 보고 나온 것인지, ② 신규 설치 기본값(1080p + 표준 아이콘)을 보고 나온 것인지, ③ 예전 클래식 카드 스타일을 보고 나온 것인지에 따라 최우선 개편 대상(도로롱 테마 축소 vs 표준 아이콘/슬롯 리디자인)이 완전히 달라집니다.
2. **1080p 실제 게임 화면(표준 아이콘 기본 설치 상태)**: 첨부된 `combat-1080p-closeup.jpg`와 `on-modpack-1080p-closeup.jpg`는 개발용 클로즈업 크롭이라, 실제 1080p 전체 화면에서 표준 컴팩트 HUD의 크기·눈밭/밝은 하늘 위 가독성·Ultralight 실제 폰트 렌더링(특히 11px 한글과 `text-shadow` 번짐)이 어떻게 보이는지 확인이 필요합니다.
3. **전투 중 동적 상태 스크린샷**: 지속 효과 4~6개가 쌓이고, 저항 원값(`원 95`)이 두 줄로 늘어나고, 골드/경험치 `+delta` 배지와 포효 쿨다운·독/충전 바가 동시에 뜰 때 좁은 줄 간격에서 위젯끼리 세로로 겹치지 않는지 실측이 필요합니다.
4. **모드팩 사용자들의 주류 좌하단 HUD 조합**: TrueHUD·SkyHUD·Untarnished·Dragonborn UI·직업/스킬 모드와 함께 쓸 때 실제로 비어 있는 화면 모서리가 어디인지(좌하단 vs 우하단 vs 좌상단) 확인해 기본 앵커와 프리셋 좌표를 맞춰야 합니다.

---
<sub>작업 메모: 읽기 전용 UI 검토 브리프에 따라 파일 수정 및 상태 변경 명령을 실행하지 않았습니다.</sub>
