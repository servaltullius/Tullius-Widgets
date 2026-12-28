# Tullius Widgets Bridge Payload Schema

본 문서는 C++ SKSE 플러그인과 Prisma UI(React) 사이의 브릿지 JSON 스키마를 정의합니다.

## 1) `updateStats(jsonString)`

플러그인에서 주기적으로 보내는 전투/표시 데이터입니다.

```json
{
  "schemaVersion": 1,
  "seq": 101,
  "gameLoad": 1,
  "resistances": {
    "magic": 85.0,
    "fire": 85.0,
    "frost": 30.0,
    "shock": 85.0,
    "poison": 15.0,
    "disease": 100.0
  },
  "defense": {
    "armorRating": 712.0,
    "damageReduction": 80.0
  },
  "offense": {
    "rightHandDamage": 85.0,
    "leftHandDamage": 10.0,
    "critChance": 100.0
  },
  "equipped": {
    "rightHand": "Daedric Sword",
    "leftHand": "Chain Lightning",
    "rightHandKind": "sword",
    "leftHandKind": "destruction",
    "rightHandChargePct": 64.0,
    "leftHandChargePct": -1,
    "rightHandPoisonCount": 2,
    "leftHandPoisonCount": 0,
    "ammoName": "",
    "ammoCount": -1,
    "voiceCooldownSec": 0,
    "voiceWordsKnown": 3,
    "voiceWordsUnlocked": 2,
    "potionName": "Potion of Healing",
    "potionCount": 4,
    "potionKind": "health",
    "voice": "Unrelenting Force",
    "voiceType": "shout"
  },
  "movement": {
    "speedMult": 100.0
  },
  "time": {
    "year": 201,
    "month": 7,
    "day": 24,
    "hour": 5,
    "minute": 18,
    "monthName": "Last Seed",
    "weather": "clear",
    "daysPassed": 41,
    "timeScale": 20.0
  },
  "playerInfo": {
    "level": 8,
    "experience": 1280.0,
    "expToNextLevel": 620.0,
    "nextLevelTotalXp": 1900.0,
    "expectedLevelThreshold": 1900.0,
    "gold": 3433,
    "carryWeight": 241.71,
    "maxCarryWeight": 445.0,
    "health": 300.0,
    "magicka": 100.0,
    "stamina": 100.0,
    "playtimeHours": 18.5,
    "healthMax": 300.0,
    "magickaMax": 100.0,
    "staminaMax": 100.0
  },
  "alertData": {
    "healthPct": 100.0,
    "magickaPct": 100.0,
    "staminaPct": 100.0,
    "carryPct": 54.0
  },
  "conditions": {
    "burning": false,
    "chilled": false,
    "poisoned": false,
    "diseases": 0,
    "vampireStage": 0,
    "afflictions": [{ "formId": 33614517, "name": "약화된 영혼" }]
  },
  "timedEffects": [
    {
      "instanceId": 102,
      "sourceName": "Talos Blessing",
      "effectName": "Fortify Shout",
      "remainingSec": 1594,
      "totalSec": 1800,
      "isDebuff": false,
      "sourceFormId": 12345,
      "effectFormId": 67890,
      "category": "other",
      "magnitude": 20.0,
      "element": "none",
      "spellFormId": 112233
    }
  ],
  "calcMeta": {
    "rawResistances": {
      "magic": 91.0,
      "fire": 120.0,
      "frost": 30.0,
      "shock": 91.0,
      "poison": 15.0,
      "disease": 100.0
    },
    "rawCritChance": 120.0,
    "rawDamageReduction": 97.44,
    "armorCapForMaxReduction": 566.67,
    "armorPieceBonus": 12.0,
    "caps": {
      "elementalResist": 85.0,
      "elementalResistMin": -100.0,
      "diseaseResist": 100.0,
      "diseaseResistMin": 0.0,
      "critChance": 100.0,
      "damageReduction": 80.0
    },
    "flags": {
      "anyResistanceClamped": true,
      "critChanceClamped": true,
      "damageReductionClamped": true
    }
  },
  "isInCombat": false,
  "weaponDrawn": false,
  "sneaking": false,
  "freeCamera": false
}
```

- `weaponDrawn`, `sneaking`, `freeCamera`: 자동 숨김 조건과 자유 카메라 표시에 쓰는 플레이어 상태입니다. 없으면 `false`로 봅니다(구버전 플러그인과의 호환).

### 핵심 규칙

- `schemaVersion`, `seq`, `gameLoad`는 선택적 메타 필드입니다.
  - `schemaVersion`: payload 스키마 버전(현재 `1`)
  - `seq`: 단조 증가 시퀀스 번호(역순/중복 payload 드롭에 사용 가능)
  - `gameLoad`: 게임을 켠 뒤 세이브를 불러오거나 새 게임을 시작한 횟수. 이 값이 바뀌면 UI는 그 payload를 새 기준으로 삼고, 이전 게임의 값과 비교한 변화를 표시하지 않습니다.
- `resistances`, `offense.critChance`, `defense.damageReduction`는 **실효 표시값**입니다.
- 원본 계산값은 `calcMeta.rawResistances`, `calcMeta.rawCritChance`, `calcMeta.rawDamageReduction`에 전달됩니다.
- 피해 감소율 원본값은 `방어도 × 0.12 + armorPieceBonus`입니다. `armorPieceBonus`는 엔진의 착용 부위 보너스(머리·몸통·손·발·방패 부위당 3%, `Actor::GetArmorBaseFactorSum`)이고, `armorCapForMaxReduction`은 이 보너스를 반영해 상한에 도달하는 방어도입니다.
- UI는 `calcMeta.caps` 기준으로 캡/보조 텍스트를 표시합니다.
- 원소/독 저항은 현재 `85%` 상한 clamp를 기준으로 안내하며, 음수 하한은 엔진/모드 조합에 따라 달라질 수 있어 고정 clamp 계약으로 두지 않습니다.
- 고빈도 fast 동기화 payload에서는 `timedEffects`가 생략될 수 있으며, UI는 이전 목록을 유지해야 합니다.
- 지속 효과 표시 보조:
  - `timedEffects[].category`는 효과가 바꾸는 대상(주 액터 값/원형)에 따른 아이콘 분류입니다: `health | magicka | stamina | fire | frost | shock | magic | poison | disease | armor | speed | weight | water | invisibility | paralysis | vision | cloak | time | ethereal | skill | other`.
  - `timedEffects[].element`는 해로운 효과가 무엇으로 이루어졌는지입니다: `none | fire | frost | shock | poison`. `category`는 효과가 바꾸는 대상이라서, 체력을 깎는 독은 `category: "health"`, `element: "poison"`입니다. 구버전 payload에는 없으며 UI는 `none`으로 봅니다.
  - `timedEffects[].magnitude`는 효과 크기(엔진 magnitude)이며, UI는 수치형 분류에서만 표시합니다.
  - 마법 메뉴에 숨겨진(`HideInUI`) 효과는 보내지 않습니다. 저항 종류가 없고 2초 이상 체력을 깎는 해로운 효과(출혈)만 예외로 보냅니다.
- 플레이어 상태(`conditions`):
  - `burning`, `chilled`, `poisoned`: 불·냉기·독 효과가 지금 플레이어의 체력·매지카·스태미나나 그 재생, 이동 속도를 깎거나 몸을 마비시키고 있으면 `true`입니다. 효과의 저항 종류(`resistVariable`)와 주 액터 값으로 판정합니다. 화염 망토처럼 남을 해치는 효과와 저항만 낮추는 효과는 세지 않습니다. 마법 메뉴에 숨겨진 효과와 지속시간이 0인 집중 주문도 셉니다.
  - `diseases`: 걸린 질병의 수입니다. 질병 하나에 효과가 여러 개 있어도 하나로 셉니다. 효과가 모두 마법 메뉴에 숨겨진 질병은 세지 않습니다.
  - `vampireStage`: `PlayerVampireQuest`(`000EAFD5`)의 스크립트 속성 `VampireStatus`입니다. 흡혈귀가 아니면 `0`, 막 피를 마셨으면 `1`, 굶을수록 `4`까지 오릅니다. 퀘스트나 스크립트를 찾지 못하면 `0`입니다.
  - `afflictions`: 끝나는 시간이 없는 해로운 효과의 목록입니다. 능력(`Ability`) 주문 하나가 항목 하나입니다. 지금 작동 중인 효과 가운데 마법 메뉴에 보이는 해로운 효과가 있고, 숨은 것까지 포함해 하나 이상이 체력·매지카·스태미나(재생 포함), 이동 속도, 소지 무게, 방어도, 공격 관련 수치, 외침 회복, 기술을 낮추거나 마비시키며, 메뉴에 보이는 이로운 효과가 없는 주문만 들어갑니다. 저항만 낮추는 능력(흡혈귀의 화염 약점)과 이로운 효과가 함께 있는 능력(아트로나크의 선돌)은 빠집니다. 질병은 `diseases`로 셉니다.
  - 일시 정지 중에도 보냅니다. 구버전 payload에는 없으며, UI는 없는 값을 이전 값으로 두지 않고 "이상 없음"으로 봅니다.
- 무기 독:
  - `equipped.rightHandPoisonCount` / `leftHandPoisonCount`는 해당 손 무기에 바른 독의 남은 횟수입니다(없으면 0).
- 플레이 시간:
  - `playerInfo.playtimeHours`는 현재 캐릭터의 누적 실제 플레이 시간(시간 단위, 엔진 `totalPlayingTime` 기준)입니다.
- 지난 날짜:
  - `time.daysPassed`는 게임을 시작한 뒤 지난 게임 날 수입니다. 엔진 `Calendar::GetDaysPassed`를 내림한 정수라서, 바닐라 통계의 "지난 날"과 같습니다. 구버전 payload에서는 생략될 수 있습니다.
- 날씨 계약:
  - `time.weather`는 `clear | cloudy | rain | snow | indoor | unknown` 중 하나입니다. 비/눈은 하늘의 전환(fade) 상태를 반영하며, 실내는 `indoor`입니다. 구버전 payload에서는 생략될 수 있고 UI는 이전 값(없으면 `unknown`)을 유지합니다.
- 장착 표시 계약:
  - `equipped.rightHand`, `equipped.leftHand`는 가능한 경우 인벤토리 표시명(`InventoryEntryData::GetDisplayName`)을 우선 사용합니다. 맨손처럼 게임에 이름이 없는 장비는 빈 문자열이고, UI는 `rightHandKind`, `leftHandKind`로 빈손과 구별합니다.
  - 왼손은 주문/무기 외에 방패 슬롯 보강 판별을 포함합니다.
  - `equipped.voice`는 현재 선택된 포효/파워 이름입니다.
  - `equipped.rightHandChargePct`, `equipped.leftHandChargePct`는 무기(지팡이 포함) 마법부여 충전률(0~100)이며, 마법부여가 없으면 `-1`입니다.
  - `equipped.ammoName`, `equipped.ammoCount`는 장착한 화살/볼트와 인벤토리 보유 수량이며, 장착 화살이 없으면 `ammoCount = -1`입니다.
  - `equipped.voiceWordsKnown`, `equipped.voiceWordsUnlocked`는 선택한 포효의 배운 단어 수와 드래곤 영혼으로 해금한 단어 수(0~3)입니다. 파워는 0입니다.
  - `equipped.potionName`, `equipped.potionCount`, `equipped.potionKind`는 이번 세션에서 마지막으로 마신 물약(음식·독 제외)과 남은 보유 수, 종류(`health | magicka | stamina | other`)입니다. 아직 마신 물약이 없으면 `potionCount = -1`입니다.
  - `equipped.voiceCooldownSec`은 선택한 포효의 남은 재사용 대기시간(초)입니다. UI는 다음 payload까지 로컬로 카운트다운합니다.
  - `equipped.rightHandKind`, `equipped.leftHandKind`는 손별 장비 종류입니다: `empty | unarmed | sword | dagger | waraxe | mace | greatsword | battleaxe | warhammer | bow | crossbow | staff | spell | destruction | restoration | alteration | illusion | conjuration | shield | torch | other`. 주문은 학파가 확인되면 학파 이름을, 아니면 `spell`을 씁니다. 구버전 payload에서는 생략될 수 있으며, UI는 이름이 있으면 `other`, 없으면 `empty`로 처리합니다.
  - `equipped.voiceType`은 `empty | shout | power` 중 하나이며, UI가 포효/파워 슬롯을 표시할 때 참고할 수 있습니다.
  - 장착 이벤트 직후 값은 안정성을 위해 한 틱 지연 후 반영될 수 있습니다.
- 경험치 계약:
  - `playerInfo.experience` = 현재 누적 XP
  - `playerInfo.expToNextLevel` = 레벨업까지 남은 XP
  - `playerInfo.nextLevelTotalXp` = 다음 레벨 총 필요 XP(누적 기준)
  - `playerInfo.expectedLevelThreshold` = 현재 레벨 기준 게임 설정값(`fXPLevelUpBase`, `fXPLevelUpMult`)으로 계산한 다음 레벨 임계치
    - 레벨업 직후 엔진이 이전 레벨 threshold를 잠시 유지하는 구간에서 UI stale 보정에 사용
    - 구버전 payload에서는 생략될 수 있으며, UI는 이 경우 `nextLevelTotalXp`만으로 표시를 유지
  - UI 권장 표기: `experience / nextLevelTotalXp`
  - `nextLevelTotalXp`와 `expToNextLevel`이 모두 `0`이면 게임이 기준값을 잃은 상태입니다. 게임을 끄지 않고 주 메뉴에서 새 캐릭터를 시작해 기본 종족을 그대로 쓰면 생깁니다. 이때 게임은 바로 레벨업을 권하고, 게임 기본 막대는 설정값으로 계산한 기준값을 씁니다. UI도 `experience / expectedLevelThreshold`와 레벨업 표시로 보여 줍니다.

### `playerInfo` 자원 최대값

| 필드 | 타입 | 의미 |
| --- | --- | --- |
| `healthMax` | number | 일시 강화 효과를 포함한 체력 최대값 |
| `magickaMax` | number | 일시 강화 효과를 포함한 매지카 최대값 |
| `staminaMax` | number | 일시 강화 효과를 포함한 스태미나 최대값 |

구버전 플러그인에는 세 필드가 없습니다. 플러그인은 엔진의 최대값이 음수이거나 유한하지 않으면 `0`을 보냅니다. UI는 현재 페이로드에서 받은 유한한 양수만 사용하며, 그 외에는 `undefined`로 처리합니다.

### `clearStats()`

플러그인은 세이브를 불러오거나 새 게임을 시작하면 화면을 켜기 전에 이 함수를 부릅니다. UI는 함수가 끝나기 전에 위젯을 모두 치우고, 다음 `updateStats`가 올 때까지 아무 값도 그리지 않습니다. `updateStats`와 같은 두 자리에서 받을 수 있습니다. 새 게임에서는 플레이어의 3D 모델이 로드된 뒤에 첫 `updateStats`가 옵니다.

## 2) `updateRuntimeStatus(jsonString)`

플러그인 로드시 런타임 호환성 진단 데이터를 보냅니다.

```json
{
  "runtimeVersion": "1.5.97.0",
  "skseVersion": "2.0.20.0",
  "addressLibraryPath": "C:/Games/Skyrim Special Edition/Data/SKSE/Plugins/version-1-5-97-0.bin",
  "addressLibraryPresent": true,
  "runtimeSupported": true,
  "usesAddressLibrary": true,
  "warningCode": "none"
}
```

### `warningCode` 값

- `none`
- `unsupported-runtime`
- `missing-address-library`
- `unsupported-runtime-and-missing-address-library`

## 3) 하위 호환성

- `updateStats`와 `settingsState`는 전역 함수와 `window.TulliusWidgetsBridge.v1.*`에서 받을 수 있습니다.
- 화면은 시험과 구형 플러그인을 위해 `updateSettings`도 받습니다. 현재 플러그인과의 설정 동기화에는 `settingsState`와 `requestSettings`를 씁니다.
- 신규 필드(`calcMeta`, `updateRuntimeStatus`)는 선택적 확장으로, 구버전 UI에서도 치명 오류 없이 무시 가능합니다.

## 4) JS 콜백 (`invokeScript`)

플러그인에서 UI로 결과를 통지할 때 다음 콜백을 사용할 수 있습니다.

- `onExportResult(success: boolean)`
- `onImportResult(success: boolean)`
- `onSettingsSyncResult(rev: number | undefined, result: 'ok' | 'failed' | 'stale' | 'superseded', baseGen?: number)`
  - `rev`는 설정 저장 요청의 uint32 번호입니다. 화면은 현재 세대의 최신 요청 결과를 처리합니다. 번호를 읽을 수 없는 요청의 실패는 `undefined`로 전송합니다.
  - 저장 요청은 화면이 받은 세대 `baseGen`과 `rev`, `loadedFile`, `loadedRev`를 보냅니다. 네이티브는 판정에 통과한 페이로드를 그대로 저장합니다.

## 5) 설정 상태 브리지

- 화면의 `requestSettings()` 호출, DOM 준비, 게임 로드 때 디스크를 관찰하고 현재 상태를 화면에 전달합니다. 쓰기가 대기 중이거나 진행 중이면 쓰기가 끝난 뒤 처리합니다.
- `settingsState(json)`은 `{ gen, kind, external, body?, lastWrite?, lastCommit?, trigger? }`를 문자열 인자 하나로 전달합니다. `kind`는 `file`, `missing`, `unreadable`, `notSendable` 중 하나입니다.
- 게임 로드에서 보낸 상태는 `trigger: "gameLoad"`를 포함합니다. 화면은 이 상태를 받으면 같은 세대여도 F11로 바꾼 임시 표시 상태를 해제합니다.
- `file`에는 BOM을 제외한 원문이 들어갑니다. `unreadable`은 미관찰 상태인 세대 0에서만 전송하며 화면은 1초마다 다시 요청합니다. 식별 이력이 있는 상태에서 읽을 수 없으면 마지막으로 식별한 상태를 그대로 보냅니다.
- `lastWrite`는 이 세대의 마지막 저장 결과 `{ rev, result }`이고, `lastCommit`은 마지막 성공의 rev입니다. 화면은 저장 결과가 미확인이면 3초마다 상태를 요청해 회복을 시도합니다.
- `onSettingsReceived(gen)`과 `onSettingsLoadFailed(gen, reason)`은 진단용입니다. 실패 정보는 문자열 인자 하나에 JSON으로 전달됩니다.
- 이전 `updateSettings(json)`는 세대 0의 첫 상태를 주입하는 호환 경로입니다.
