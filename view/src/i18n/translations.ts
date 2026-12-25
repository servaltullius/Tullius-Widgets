import type { Language } from '../types/settings';
import { isPlainObject } from '../utils/normalize';

export const bundledTranslations = {
  ko: {
    title: '툴리우스 위젯',
    general: '일반',
    showWidgets: '위젯 표시',
    sessionVisibilityHint: '{key} 임시 표시 상태가 적용 중입니다. 저장된 기본값과 다를 수 있습니다.',
    autoHide: '자동 숨김',
    autoHideInCombat: '전투 중',
    autoHideWeaponDrawn: '무기·주문을 꺼냈을 때',
    autoHideSneaking: '웅크렸을 때',
    autoHideResourcesNotFull: '체력·매지카·스태미나 중 하나라도 가득 차지 않았을 때',
    autoHideOnChange: '값이 바뀌었을 때',
    hideDelaySeconds: '숨김 지연(초)',
    changeDisplaySeconds: '표시 유지 시간(초)',
    changeDisplaySecondsHint: '위젯별 ‘값이 바뀔 때’에도 적용됩니다.',
    freeCameraDisplay: '자유 카메라에서',
    freeCameraHide: '숨김',
    freeCameraVitals: '체력·매지카·스태미나만',
    freeCameraAll: '전체',
    freeCameraNoVitals: '자원 위젯이 모두 꺼져 있어 아무것도 보이지 않습니다.',
    opacity: '투명도',
    size: '크기',
    xsmall: '매우 작게',
    small: '작게',
    medium: '보통',
    large: '크게',
    layout: '배치 방향',
    layoutVertical: '세로',
    layoutHorizontal: '가로',
    accentColor: '색상 톤',
    transparentBg: '배경 투명',
    accentAuto: '자동 (HUD 감지)',
    accentCustom: '직접 고르기',
    colorHue: '색상',
    colorSaturation: '채도',
    colorBrightness: '밝기',
    language: '언어',
    fontPreset: '글꼴 프리셋',
    fontPresetDefault: '기본',
    fontPresetReadable: '가독성',
    fontPresetCompact: '압축형',
    fontPresetClassic: '고전형',
    fontUserOption: '사용자 글꼴: {name}',
    userFontHint: 'Data/PrismaUI/views/TulliusWidgets/user-fonts에 글꼴 폴더를 넣으세요. 사용자 글꼴은 HUD에만 적용되며 설정 창은 프리셋 글꼴을 사용합니다. 게임을 다시 시작하거나 세이브를 불러오면 새 글꼴이 표시됩니다.',
    userFontLoading: '글꼴 ‘{name}’을 불러오는 중입니다. 그동안 HUD는 프리셋 글꼴로 표시합니다.',
    userFontMissing: '저장된 글꼴 ‘{name}’을 찾지 못해 프리셋 글꼴로 표시합니다.',
    userFontLoadFailed: '저장된 글꼴 ‘{name}’을 불러오지 못해 프리셋 글꼴로 표시합니다.',
    iconTheme: '아이콘 스타일',
    iconThemeStandard: '기본 아이콘',
    iconThemeDororong: '도로롱 아이콘',
    showIconBadges: '아이콘 위 보조 뱃지',
    korean: '한국어',
    english: 'English',
    resistances: '저항력',
    magic: '마법',
    fire: '화염',
    frost: '냉기',
    shock: '전기',
    poison: '독',
    disease: '질병',
    defense: '방어',
    clusterLevelUp: '레벨업',
    clusterTwoHanded: '양손',
    clusterArmor: '방어',
    clusterReduction: '감소',
    clusterPositionXRight: '오른쪽 X 위치',
    compactLayoutLabel: '컴팩트 배치',
    compactLayoutCluster: '묶음',
    compactLayoutFree: '자유 배치',
    clusterClassicConfirm: '클래식으로 바꾸면 자유 배치가 클래식 기본 배치로 다시 만들어집니다.',
    clusterClassicSwitch: '클래식으로 바꾸기',
    clusterIconThemeHint: '아이콘을 바꿔도 묶음과 자유 배치의 위치는 유지됩니다.',
    clusterNoticeTitle: '새 묶음 배치로 바꿀까요?',
    clusterNoticeSwitched: '묶음 배치로 바꿨습니다',
    clusterNoticeText: '묶음은 한 덩어리로 움직입니다. 자유 배치 좌표는 그대로 남습니다.',
    clusterNoticeSwitch: '바꾸기',
    clusterNoticeDismiss: '그대로 쓰기',
    clusterNoticeUndo: '되돌리기',
    gameBarsOfferTitle: '체력·매지카·스태미나 바를 위젯으로 볼까요?',
    gameBarsOfferText: "게임의 기본 바를 숨기고 위젯에 같은 바를 켭니다. 나중에 성장·플레이어의 '게임 기본 바 숨기기'에서 바꿀 수 있습니다.",
    gameBarsOfferReplace: '위젯으로 보기',
    gameBarsOfferKeep: '게임 바 그대로 쓰기',
    freeThemeNoticeTitle: '자유 배치를 이 아이콘의 기본 배치로 다시 맞출까요?',
    freeThemeNoticeText: '자유 배치를 저장한 뒤 아이콘 테마가 바뀌어 위젯 크기와 간격이 달라졌을 수 있습니다. ‘맞추기’는 표시 여부를 유지하면서 이 테마의 기본 위치로 되돌리고, ‘지금 좌표 유지’는 현재 좌표를 그대로 씁니다.',
    freeThemeMatch: '맞추기',
    freeThemeKeep: '지금 좌표 유지',
    clusterLevelRing: '레벨 원',
    clusterResources: '자원 바',
    hideGameBars: '게임 기본 바 숨기기',
    hideGameBarsHint: '위젯에 켜 둔 바와 같은 게임 기본 바를 숨깁니다. 켜 둔 바가 없으면 함께 켭니다. 위젯의 바는 가득 차지 않은 동안 자동 숨김이나 표시 조건과 상관없이 나옵니다. TrueHUD의 바는 TrueHUD 설정에서 끄세요.',
    clusterLifeRow: '생활 줄',
    clusterCombatRow: '전투 줄',
    clusterContextRow: '묶음 옵션',
    clusterContextRowDisplay: '위 한 줄',
    clusterContextAuto: '자동',
    clusterSwitchOnWeaponDrawn: '무기를 들면 전투 줄 표시',
    clusterHoldSeconds: '전투 줄 유지 시간',
    clusterHoldHint: '전투가 끝나거나 무기를 넣은 뒤 전투 줄을 유지하는 시간입니다.',
    clusterHoldDisabled: '자동일 때만 유지 시간을 씁니다.',
    clusterFoldNeutral: '0 값 접기',
    clusterFoldNeutralHint: '0인 저항·치명타 확률과 100% 이동 속도를 접습니다.',
    clusterHandDamageHint: '묶음에서는 손별 공격력이 장비 칸에 표시됩니다. 손별 공격력 스위치는 클래식·자유 배치 전용입니다.',
    clusterEffectsPlacement: '효과 목록 위치',
    clusterEffectsAttached: '붙임',
    clusterEffectsDetached: '떼어 냄',
    clusterAttachedLayoutHint: '붙인 목록이 묶음의 너비를 밀지 않도록 세로로 표시합니다.',
    clusterShape: '묶음 모양',
    clusterShapeStandard: '기본',
    clusterShapeShield: '방패',
    clusterShapeHint: '방패는 체력이 줄면 테두리의 쇠판이 떨어집니다. 지속 효과는 방패 옆 시간축을 따라 다가오고, 포효 재사용 시간은 방패 위 칸에 초로 나옵니다.',
    clusterShieldResources: '테두리에 체력·매지카·스태미나 표시',
    clusterShieldResourcesHint: '시간축 반대쪽 절반이 체력이고, 시간축 쪽 위가 매지카, 아래가 스태미나입니다. 쇠가 남은 만큼이고 나무가 잃은 만큼입니다. 전투 중이거나 무기를 들면 매지카와 스태미나의 남은 값이 숫자로도 나옵니다.',
    clusterConditions: '상태',
    clusterLastingConditions: '질병·저주와 흡혈귀 굶주림 표시',
    clusterLastingConditionsHint: '병이나 저주에 걸리거나 흡혈귀가 피를 마실 때가 되면 묶음에 한 줄이 더 나옵니다. 끝나는 시간이 없는 해로운 효과는 중독이나 굶주림도 저주로 셉니다. 그런 일이 없으면 아무것도 나오지 않습니다.',
    clusterVampireStage: '흡혈귀 {n}단계',
    clusterShieldConditions: '방패에 불·냉기·독과 질병·저주 표시',
    clusterShieldConditionsHint: '불에 타면 테두리에 불길이 오르고, 냉기를 맞으면 얼음 가시가 돋고, 중독되면 독이 흘러내립니다. 질병, 피가 필요한 흡혈귀 단계, 저주는 방패 위쪽에 작은 표지로 나옵니다. 끝나는 시간이 없는 해로운 효과는 중독이나 굶주림도 저주로 세고, 걸리면 이름을 5초 동안 보여 줍니다.',
    clusterShieldAxisHint: '붙이면 60초 안에 끝나는 효과를 방패 옆 시간축에 표시합니다. 위는 내 효과, 아래는 해로운 효과입니다. 60초가 넘는 해로운 효과는 축 끝에 남은 시간과 함께 나옵니다. 축의 홈 하나가 5초이고, 긴 홈은 15초마다 있습니다.',
    clusterAnchorLabel: '묶음 모서리',
    clusterSizeLabel: '묶음 크기',
    clusterAnchorHint: '모서리나 크기를 고르면 묶음의 기본 위치와 크기가 적용됩니다.',
    resetLayoutMode: '배치 초기화 ({mode})',
    resetLayoutModeConfirm: '한 번 더 눌러 배치 초기화 ({mode})',
    clusterProgressionDescription: '레벨, 경험치 숫자, 자원과 상태 표시를 정합니다.',
    clusterCombatDescription: '위 줄의 전환 방식과 전투 줄에 넣을 수치를 정합니다.',
    clusterEquipmentDescription: '묶음의 장비 칸과 이름표를 정합니다.',
    clusterEffectsDescription: '생활 줄과 지속 효과 목록을 정합니다.',
    presetImportConfirm: '한 번 더 누르면 현재 배치가 프리셋으로 바뀝니다.',
    armorRating: '방어도',
    damageReduction: '피해 감소',
    offense: '공격',
    rightHandDamage: '오른손 공격력',
    leftHandDamage: '왼손 공격력',
    critChance: '치명타 확률',
    equipped: '장비/마법',
    rightHandEquipped: '오른손 장비',
    leftHandEquipped: '왼손 장비',
    voiceEquipped: '포효/파워',
    voiceShout: '포효',
    voicePower: '파워',
    equippedEmpty: '(비어 있음)',
    equippedUnarmed: '맨손',
    equippedNameless: '(이름 없음)',
    time: '시간',
    gameDateTime: '스카이림 날짜/시간',
    gameDateTimePattern: '4E {year}년 {month}월 {day}일 {time}',
    realDateTime: '현실 날짜/시간',
    monthMorningStar: '모닝 스타',
    monthSunsDawn: '선즈 던',
    monthFirstSeed: '퍼스트 시드',
    monthRainsHand: '레인즈 핸드',
    monthSecondSeed: '세컨드 시드',
    monthMidyear: '미드이어',
    monthSunsHeight: '선즈 하이트',
    monthLastSeed: '라스트 시드',
    monthHearthfire: '하스파이어',
    monthFrostfall: '프로스트폴',
    monthSunsDusk: '선즈 더스크',
    monthEveningStar: '이브닝 스타',
    experienceWidget: '경험치',
    experienceProgress: '경험치 진행도',
    progressionWidgetPanel: '성장 진행도',
    integratedProgressionWidget: '통합 진행 위젯',
    timedEffects: '지속 버프/디버프',
    timedEffectsEnabled: '지속 효과 표시',
    timedEffectsMaxVisible: '최대 표시 줄',
    timedEffectsEmpty: '(표시할 지속 효과 없음)',
    movement: '이동',
    speed: '이동 속도',
    playerInfo: '플레이어 정보',
    level: '레벨',
    standaloneLevel: '별도 레벨 표시',
    experience: '현재 경험치',
    expToNextLevel: '레벨업까지 경험치',
    gold: '골드',
    carryWeight: '소지 무게',
    carryWeightDisplay: '소지 무게 표시',
    resistanceDisplay: '저항력 표시',
    timeDisplay: '시간 표시',
    timedEffectsLayout: '배치 방향',
    timedEffectsGrow: '쌓는 방향',
    timedEffectsGrowDown: '아래로',
    timedEffectsGrowUp: '위로',
    timedEffectsGrowHelp: '위로 쌓으면 목록의 아래쪽 끝이 기준점이 되어 효과가 늘수록 위로 자랍니다. 해로운 효과와 곧 끝나는 효과가 맨 아래에 옵니다. 화면 맨 위 나침반 줄에는 들어가지 않고, 넘치는 효과는 +N으로 셉니다.',
    numberAndMeter: '숫자+바',
    numberOnly: '숫자만',
    meterOnly: '바만',
    effectiveOnly: '실효값만',
    rawOnly: '원본값만',
    both: '둘 다',
    dateAndTime: '날짜+시간',
    timeOnly: '시간만',
    health: '체력',
    magicka: '매지카',
    stamina: '스태미나',
    visualAlerts: '시각 알림',
    visualAlertsEnabled: '시각 알림 사용',
    lowHealth: '체력 부족 경고',
    lowStamina: '스태미나 부족 경고',
    lowMagicka: '매지카 부족 경고',
    overencumbered: '과적재 경고',
    threshold: '임계값',
    resetPositions: '배치 초기화',
    resetPositionsConfirm: '한 번 더 누르면 모든 위젯의 위치·크기·표시·잠금·표시 조건을 처음으로',
    preset: '프리셋',
    exportPreset: '프리셋 내보내기',
    importPreset: '프리셋 가져오기',
    presetHint: '* 파일 위치: Data/SKSE/Plugins/TulliusWidgets_preset.json',
    exportDone: '프리셋을 내보냈습니다!',
    importDone: '프리셋을 가져왔습니다!',
    importFail: '프리셋 파일을 찾을 수 없습니다',
    editVisibilityHint: '* 편집 중에는 숨겨진 위젯도 임시로 표시됩니다.',
    close: '닫기',
    tabAlerts: '시각 알림',
    secondsValue: '{value}초',
    freeCameraHint: 'SexLab·OStim 장면, 콘솔 tfc',
    layoutEditingLabel: '편집 안내',
    panelDockLabel: '설정 창 위치',
    panelDockHint: '자동은 HUD를 덜 가리는 쪽에 창을 띄웁니다.',
    panelDockAuto: '자동',
    panelDockLeft: '왼쪽',
    panelDockRight: '오른쪽',
    categoryGroupSettings: '설정',
    categoryGroupWidgets: '위젯',
    categoryGroupLayout: '배치',
    categoryDisplay: '표시와 모양',
    categoryDisplayDescription: 'HUD가 언제, 어떤 모습으로 보일지 정합니다.',
    categoryHotkeys: '단축키와 언어',
    categoryHotkeysDescription: '설정 창과 위젯 표시 단축키, 언어, 설정 창 위치를 정합니다.',
    categoryProgression: '성장·플레이어',
    categoryProgressionDescription: '레벨, 경험치, 골드, 소지 무게, 체력·매지카·스태미나 위젯을 고릅니다.',
    categoryCombat: '저항·방어·공격',
    categoryCombatDescription: '저항력, 방어, 공격 수치 위젯을 고릅니다.',
    categoryEquipment: '장비·이동',
    categoryEquipmentDescription: '들고 있는 무기·주문·탄약·물약과 이동 속도 위젯을 고릅니다.',
    categoryEffects: '효과·시간',
    categoryEffectsDescription: '시간·날씨 위젯과 지속 버프/디버프 목록을 정합니다.',
    categoryLayout: '위치와 크기',
    categoryLayoutDescription: '위젯 배치를 바꾸거나 처음 배치로 되돌립니다.',
    categorySlots: '슬롯과 프리셋',
    categorySlotsDescription: '지금 배치를 저장해 두거나, 설정을 파일로 주고받습니다(단축키와 배치 슬롯은 빼고).',
    layoutModeStart: '배치 편집',
    layoutModeTitle: '배치 편집',
    layoutModeHint: '끌어서 옮기고, 휠이나 모서리로 크기를 바꿉니다. Shift+휠은 배경 진하기, 클릭하면 세부 조정.',
    layoutModeCancel: '취소',
    layoutGuideDragTitle: '끌어서 옮기기',
    layoutGuideDragText: '위젯을 끌어 원하는 자리에 놓습니다. 모서리를 끌면 크기가 바뀝니다.',
    layoutGuideWheelTitle: '휠로 다듬기',
    layoutGuideWheelText: '휠로 위젯의 크기를 바꿉니다. Shift+휠은 모든 위젯의 투명도(컴팩트 HUD는 배경 진하기)를 바꿉니다. 클릭하면 세부 조정 카드가 뜹니다.',
    layoutGuideApplyTitle: '적용 또는 취소',
    layoutGuideApplyText: '"적용"하면 그대로 남고, Esc는 위치와 크기를 편집 전으로 되돌립니다. Shift+휠로 바꾼 투명도는 그대로 남습니다.',
    layoutModeApply: '적용',
    editBarMoveDown: '아래로',
    editBarMoveUp: '위로',
    editBarMoveDownHint: '이 막대를 화면 아래로 옮깁니다',
    editBarMoveUpHint: '이 막대를 화면 위로 옮깁니다',
    layoutModeStartHint: '설정 창을 접고 화면 전체에서 위젯을 옮깁니다.',
    quickEditRelatedSettings: '관련 설정',
    groupDisplay: '표시',
    groupAppearance: '모양',
    groupLanguageHotkeys: '언어와 단축키',
    layoutTools: '배치 도구',
    onboardingTitle: 'Tullius Widgets 시작 안내',
    onboardingLine1: '{key}: 설정 패널 열기/닫기',
    onboardingLine2: '{key}: 위젯 전체 표시/숨김',
    onboardingLine3: '표시와 모양에서 "자동 숨김"을 켜면 평소에는 HUD를 숨기고 전투·무기 꺼냄 등일 때만 보여 줍니다.',
    onboardingOnce: '설정을 한 번 열면 이 안내는 다시 나오지 않습니다.',
    runtimeWarningUnsupported: '지원 범위를 벗어난 Skyrim 런타임입니다.',
    runtimeWarningAddressLibrary: '현재 런타임용 Address Library 파일이 없습니다.',
    runtimeWarningBoth: '런타임/Address Library 호환성 문제가 감지되었습니다.',
    runtimeWarningDetails: '런타임 진단',
    settingsLoading: '설정 불러오는 중',
    settingsReadRetrying: '설정 파일을 읽을 수 없어 다시 시도하는 중',
    settingsExternalTitle: '설정 파일 변경',
    settingsExternalText: '설정 파일이 게임 밖에서 바뀌어 다시 불러왔습니다.',
    settingsLoadRetainedText: '설정 파일을 읽지 못해 현재 설정을 유지합니다. 읽지 못한 이유는 SKSE 폴더의 TulliusWidgets.log에 있습니다.',
    settingsSyncRetrying: '설정 저장을 다시 시도하는 중입니다...',
    settingsSyncFailed: '설정 저장에 실패했습니다. 경로/권한을 확인해 주세요.',
    settingsBackupNoticeTitle: '저장된 설정을 읽지 못했습니다',
    settingsBackupNoticeText: '이번 게임에서는 저장된 설정을 불러오지 못한 채 바꾼 설정이 저장되어, 예전 설정 파일을 {file}(으)로 따로 보관했습니다. 되돌리려면 게임을 끈 뒤 TulliusWidgets.json이 있는 Data/SKSE/Plugins 폴더에서, 지금의 TulliusWidgets.json은 다른 이름으로 바꿔 두고 {file}의 이름을 TulliusWidgets.json으로 바꾸세요. MO2를 쓰면 보통 overwrite 폴더에 있으며, MO2의 Data 탭에서 실제 위치를 확인할 수 있습니다. 예전 파일이 손상되어 읽지 못한 경우라면 이 백업도 같은 상태일 수 있습니다.',
    settingsBackupNoticeDismiss: '확인',
    settingsBackupBanner: '저장된 설정을 읽지 못해 예전 설정을 따로 보관했습니다. 설정 창에서 확인하세요.',
    selfTestSessionNotice: '자체 시험 세션: 설정이 저장되지 않고 단축키가 꺼져 있습니다. 평소대로 쓰려면 TulliusWidgets.selftest 파일을 지우고 게임을 다시 시작하세요.',
    selfTestWaiting: '자체 시험이 곧 시작됩니다',
    selfTestRunning: '자체 시험 중 {done}/{total}',
    selfTestFinished: '자체 시험 끝: {total}개 중 {passed}개 통과, {failed}개 실패',
    settingsLoadFailedText: '저장된 설정을 읽지 못해 이번 게임은 기본 설정으로 시작했습니다. 아무것도 바꾸지 않으면 저장된 설정 파일은 그대로 남습니다. 설정을 바꾸면 예전 파일은 따로 보관되고 그 이름이 여기에 나옵니다. 읽지 못한 이유는 SKSE 폴더의 TulliusWidgets.log에 있습니다.',
    settingsLoadFailedBanner: '저장된 설정을 읽지 못해 기본 설정으로 시작했습니다. 설정 창에서 확인하세요.',
    capRawLabel: '원본',
    capLimitLabel: '캡',
    capArmorLimitLabel: '최대 효율 AR',
    positionX: 'X 위치',
    positionY: 'Y 위치',
    positionYBottom: 'Y 위치(아래 끝)',
    resetPosition: '위치 초기화',
    lock: '잠금',
    bringForward: '앞으로',
    sendBackward: '뒤로',
    compactGameTime: '게임',
    compactRealTime: '현실',
    compactRawShort: '원',
    hudStyleLabel: 'HUD 스타일',
    hudStyleCompact: '컴팩트',
    hudStyleClassic: '클래식 카드',
    hudStyleHint: '스타일을 바꾸면 위젯 배치가 해당 스타일의 기본 배치로 바뀝니다.',
    equipNameDisplayLabel: '장비 이름 표시',
    equipNameAlways: '항상',
    equipNameOnChange: '바꿀 때만 (3초)',
    equipNameNever: '숨김',
    compactXpLabel: '경험치',
    showWhenLabel: '표시 조건',
    showWhenAlways: '항상',
    showWhenCombat: '전투 중',
    showWhenChange: '값이 바뀔 때',
    showWhenCombatOrChange: '전투 중 또는 값이 바뀔 때',
    weather: '날씨',
    weatherClear: '맑음',
    weatherCloudy: '흐림',
    weatherRain: '비',
    weatherSnow: '눈',
    weatherIndoor: '실내',
    weatherUnknown: '-',
    equippedPotion: '최근 마신 물약',
    layoutUndoHint: 'Ctrl+Z 되돌리기 · Ctrl+Y 다시 실행',
    experienceShowNumbers: '경험치 숫자 표시',
    onboardingLine4: '표시와 모양에서 HUD 스타일(컴팩트/클래식 카드)을 바꿀 수 있고, 배치 편집은 Ctrl+Z로 되돌릴 수 있습니다.',
    onboardingLine5: '설정을 처음 열면 게임의 체력·매지카·스태미나 바를 위젯으로 바꿀지 고를 수 있습니다.',
    compactAnchorLabel: '컴팩트 묶음 위치',
    compactAnchorBottomLeft: '왼쪽 아래',
    compactAnchorBottomRight: '오른쪽 아래',
    compactAnchorTopLeft: '왼쪽 위',
    compactAnchorTopRight: '오른쪽 위',
    compactAnchorHint: '위치나 크기를 고르면 모든 위젯이 그 기본 배치로 이동합니다(표시 여부는 유지).',
    layoutSlotsLabel: '배치 슬롯',
    layoutSlotName: '슬롯',
    layoutSlotEmpty: '비어 있음',
    layoutSlotSave: '저장',
    layoutSlotLoad: '불러오기',
    layoutSlotsHint: '현재 배치(스타일·위치·표시 여부)를 저장해 두고 언제든 되돌릴 수 있습니다.',
    compactSurfaceOpacity: '슬롯 배경 진하기',
    layoutSlotConfirm: '한 번 더 눌러 불러오기',
    playtime: '누적 플레이 시간',
    compactPlaytime: '플레이',
    playtimeFormat: '{h}시간 {m}분',
    daysPassed: '지난 날짜',
    compactDaysPassed: '지난',
    daysPassedFormatOne: '{n}일',
    daysPassedFormat: '{n}일',
    hotkeySettingsPanel: '설정 패널 열기/닫기 키',
    hotkeyVisibility: '위젯 전체 표시/숨김 키',
    hotkeyPress: '새 키를 누르세요…',
    hotkeyHint: '버튼을 누른 뒤 새 키를 누르세요(다시 누르거나 Esc로 취소).',
    hotkeyUnsupported: 'F1~F12, Insert·Delete·Home·End·Page Up/Down, Pause·Scroll Lock, 숫자패드 키만 지정할 수 있습니다.',
    hotkeyInUse: '다른 단축키가 이미 쓰는 키입니다.',
    timedEffectsFilter: '표시할 효과',
    timedEffectsFilterAll: '전부',
    timedEffectsFilterDebuffs: '해로운 효과만',
    timedEffectsFilterBuffs: '이로운 효과만',
    timedEffectsHideLong: '긴 효과 숨김',
    timedEffectsHideLongOff: '숨기지 않음',
    timedEffectsHideLong10: '10분 넘는 효과',
    timedEffectsHideLong60: '1시간 넘는 효과',
    equipDetailCharge: '충전 {n}%',
    equipDetailPoison: '독 {n}회',
    equipDetailAmmo: '탄약 {n}',
    hotkeyReset: '기본 키로',
    equipDetailCooldown: '대기 {n}초',
    compactSizeLabel: '컴팩트 크기',
    compactSizeXSmall: '아주 작게',
    compactSizeSmall: '작게',
    compactSizeMedium: '보통',
    compactSizeLarge: '크게',
    compactSizeSmallScreenHint: '화면이 작아 글자가 작게 보일 수 있습니다. \'크게\'를 권장합니다.',
    equippedTwoHanded: '(양손)',
    iconThemeCompactHint: '아이콘 스타일을 바꾸면 위젯이 그 스타일의 기본 배치로 이동합니다(도로롱은 아이콘이 커서 간격이 더 넓습니다).',
    iconThemePack: '아이콘 팩: {name}',
    iconPackCredit: '{name} — 제작 {author}',
    iconPackHint: 'PrismaUI/views/TulliusWidgets/icon-packs 폴더에 아이콘 팩을 넣으면 여기에서 고를 수 있습니다. 팩에 없는 아이콘은 기본 아이콘으로 보입니다.',
  },
  en: {
    title: 'Tullius Widgets',
    general: 'General',
    showWidgets: 'Show Widgets',
    sessionVisibilityHint: '{key} temporary visibility is active. It may differ from the saved default.',
    autoHide: 'Auto-hide',
    autoHideInCombat: 'In combat',
    autoHideWeaponDrawn: 'Weapon or spell drawn',
    autoHideSneaking: 'While sneaking',
    autoHideResourcesNotFull: 'Health, magicka, or stamina below full',
    autoHideOnChange: 'When values change',
    hideDelaySeconds: 'Hide Delay (sec)',
    changeDisplaySeconds: 'Display Duration (sec)',
    changeDisplaySecondsHint: 'Also applies to widgets set to show when values change.',
    freeCameraDisplay: 'In Free Camera',
    freeCameraHide: 'Hide',
    freeCameraVitals: 'Health, Magicka, and Stamina Only',
    freeCameraAll: 'All Widgets',
    freeCameraNoVitals: 'All resource widgets are disabled, so nothing will appear.',
    opacity: 'Opacity',
    size: 'Size',
    xsmall: 'Very Small',
    small: 'Small',
    medium: 'Medium',
    large: 'Large',
    layout: 'Layout',
    layoutVertical: 'Vertical',
    layoutHorizontal: 'Horizontal',
    accentColor: 'Color Tone',
    transparentBg: 'Transparent Background',
    accentAuto: 'Auto (HUD detect)',
    accentCustom: 'Custom',
    colorHue: 'Hue',
    colorSaturation: 'Saturation',
    colorBrightness: 'Brightness',
    language: 'Language',
    fontPreset: 'Font Preset',
    fontPresetDefault: 'Default',
    fontPresetReadable: 'Readable',
    fontPresetCompact: 'Compact',
    fontPresetClassic: 'Classic',
    fontUserOption: 'User font: {name}',
    userFontHint: 'Place font folders in Data/PrismaUI/views/TulliusWidgets/user-fonts. User fonts apply to the HUD only. Settings keep the preset font. New fonts appear after restarting the game or loading a save.',
    userFontLoading: 'Loading the font “{name}”. The HUD uses the preset font until it is ready.',
    userFontMissing: 'The saved font “{name}” was not found. The HUD is using the preset font.',
    userFontLoadFailed: 'The saved font “{name}” could not be loaded. The HUD is using the preset font.',
    iconTheme: 'Icon Style',
    iconThemeStandard: 'Standard Icons',
    iconThemeDororong: 'Dororong Icons',
    showIconBadges: 'Show Icon Badges',
    korean: '한국어',
    english: 'English',
    resistances: 'Resistances',
    magic: 'Magic',
    fire: 'Fire',
    frost: 'Frost',
    shock: 'Shock',
    poison: 'Poison',
    disease: 'Disease',
    defense: 'Defense',
    clusterLevelUp: 'Level up',
    clusterTwoHanded: '2H',
    clusterArmor: 'Armor',
    clusterReduction: 'DR',
    clusterPositionXRight: 'X position (right edge)',
    compactLayoutLabel: 'Compact layout',
    compactLayoutCluster: 'Cluster',
    compactLayoutFree: 'Free placement',
    clusterClassicConfirm: 'Switching to Classic rebuilds the free layout using the Classic defaults.',
    clusterClassicSwitch: 'Switch to Classic',
    clusterIconThemeHint: 'Changing icons keeps the cluster and free layout positions.',
    clusterNoticeTitle: 'Switch to the new cluster layout?',
    clusterNoticeSwitched: 'Switched to the cluster layout',
    clusterNoticeText: 'The cluster moves as one unit. Your free layout positions stay saved.',
    clusterNoticeSwitch: 'Switch',
    clusterNoticeDismiss: 'Keep current layout',
    clusterNoticeUndo: 'Undo',
    gameBarsOfferTitle: 'Show health, magicka and stamina in the widgets?',
    gameBarsOfferText: 'Hides the game\'s own bars and turns on the same ones here. You can change this later with "Hide the game\'s bars" under Progression and player.',
    gameBarsOfferReplace: 'Use the widgets',
    gameBarsOfferKeep: "Keep the game's bars",
    freeThemeNoticeTitle: 'Match your free layout to this icon style’s defaults?',
    freeThemeNoticeText: 'The icon theme changed after you saved your free layout, so widget sizes and spacing may have changed. ‘Match defaults’ restores this theme’s default positions while keeping your visibility settings, and ‘Keep positions’ leaves your widgets where they are.',
    freeThemeMatch: 'Match defaults',
    freeThemeKeep: 'Keep positions',
    clusterLevelRing: 'Level ring',
    clusterResources: 'Resource bars',
    hideGameBars: "Hide the game's bars",
    hideGameBarsHint: "Hides the game's own health, magicka or stamina bar for each one you turned on here. With none on, it turns them on too. A bar here that is not full always shows, even with auto-hide on. TrueHUD's bars are turned off in TrueHUD's own settings.",
    clusterLifeRow: 'Exploration row',
    clusterCombatRow: 'Combat row',
    clusterContextRow: 'Cluster options',
    clusterContextRowDisplay: 'Top row',
    clusterContextAuto: 'Auto',
    clusterSwitchOnWeaponDrawn: 'Show combat row when weapon is drawn',
    clusterHoldSeconds: 'Combat row hold time',
    clusterHoldHint: 'How long the combat row stays after combat ends and the weapon is put away.',
    clusterHoldDisabled: 'Hold time applies in Auto mode.',
    clusterFoldNeutral: 'Hide neutral values',
    clusterFoldNeutralHint: 'Hides zero resistances, zero critical chance and 100% movement speed.',
    clusterHandDamageHint: 'The cluster shows hand damage in the equipment slots. Hand damage switches are available in Classic and Free placement.',
    clusterEffectsPlacement: 'Effect list placement',
    clusterEffectsAttached: 'Attached',
    clusterEffectsDetached: 'Detached',
    clusterAttachedLayoutHint: 'Attached effects stay vertical to keep the cluster from widening.',
    clusterShape: 'Cluster shape',
    clusterShapeStandard: 'Standard',
    clusterShapeShield: 'Shield',
    clusterShapeHint: 'The shield loses iron plates from its rim as health drops. Timed effects slide toward it along a time axis, and the shout cooldown counts down in the top cell.',
    clusterShieldResources: 'Show health, magicka and stamina on the rim',
    clusterShieldResourcesHint: 'The half away from the time axis is health. On the axis side, magicka is above and stamina below. Iron is what is left, bare wood is what is lost. In a fight or with a weapon out, what is left of magicka and stamina is also shown as a number.',
    clusterConditions: 'Conditions',
    clusterLastingConditions: 'Show diseases, curses and vampire hunger',
    clusterLastingConditionsHint: 'Adds a row to the cluster when you catch a disease or a curse, or a vampire needs blood. Any harmful effect without an end counts as a curse, such as an addiction or hunger. Nothing is shown while you are well.',
    clusterVampireStage: 'Vampire stage {n}',
    clusterShieldConditions: 'Show fire, frost, poison, diseases and curses on the shield',
    clusterShieldConditionsHint: 'Flames rise from the rim while you burn, ice grows out of it when frost hits you, and poison drips from it while you are poisoned. Diseases, a vampire\'s need for blood and curses get a small mark at the top of the shield. Any harmful effect without an end counts as a curse, such as an addiction or hunger. Its name is shown for five seconds when it starts.',
    clusterShieldAxisHint: 'Attached effects ending within 60 seconds move along the time axis beside the shield. Your effects are above it, harmful effects below. A harmful effect longer than that waits at the end with its time. Each notch on the axis is 5 seconds, each long one 15.',
    clusterAnchorLabel: 'Cluster corner',
    clusterSizeLabel: 'Cluster size',
    clusterAnchorHint: 'Choosing a corner or size applies the cluster’s preset position and scale.',
    resetLayoutMode: 'Reset layout ({mode})',
    resetLayoutModeConfirm: 'Click again to reset layout ({mode})',
    clusterProgressionDescription: 'Choose how level, experience numbers, resources and conditions appear.',
    clusterCombatDescription: 'Choose how the top row switches and which combat stats it shows.',
    clusterEquipmentDescription: 'Choose the cluster’s equipment slots and name labels.',
    clusterEffectsDescription: 'Choose the exploration row and timed effect list.',
    presetImportConfirm: 'Click again to replace the current layouts with the preset.',
    armorRating: 'Armor Rating',
    damageReduction: 'Damage Reduction',
    offense: 'Offense',
    rightHandDamage: 'Right Hand Damage',
    leftHandDamage: 'Left Hand Damage',
    critChance: 'Critical Chance',
    equipped: 'Equipped',
    rightHandEquipped: 'Right Hand Equipped',
    leftHandEquipped: 'Left Hand Equipped',
    voiceEquipped: 'Voice / Power',
    voiceShout: 'Shout',
    voicePower: 'Power',
    equippedEmpty: '(Empty)',
    equippedUnarmed: 'Unarmed',
    equippedNameless: '(No name)',
    time: 'Time',
    gameDateTime: 'Skyrim Date/Time',
    gameDateTimePattern: '4E {year}, {monthName} {day} {time}',
    realDateTime: 'Real Date/Time',
    monthMorningStar: 'Morning Star',
    monthSunsDawn: "Sun's Dawn",
    monthFirstSeed: 'First Seed',
    monthRainsHand: "Rain's Hand",
    monthSecondSeed: 'Second Seed',
    monthMidyear: 'Midyear',
    monthSunsHeight: "Sun's Height",
    monthLastSeed: 'Last Seed',
    monthHearthfire: 'Hearthfire',
    monthFrostfall: 'Frostfall',
    monthSunsDusk: "Sun's Dusk",
    monthEveningStar: 'Evening Star',
    experienceWidget: 'Experience',
    experienceProgress: 'XP Progress',
    progressionWidgetPanel: 'Progression',
    integratedProgressionWidget: 'Integrated Progression Widget',
    timedEffects: 'Timed Buffs/Debuffs',
    timedEffectsEnabled: 'Show Timed Effects',
    timedEffectsMaxVisible: 'Max Visible Rows',
    timedEffectsEmpty: '(No Active Timed Effects)',
    movement: 'Movement',
    speed: 'Speed',
    playerInfo: 'Player Info',
    level: 'Level',
    standaloneLevel: 'Standalone Level Display',
    experience: 'Current XP',
    expToNextLevel: 'XP To Next Level',
    gold: 'Gold',
    carryWeight: 'Carry Weight',
    carryWeightDisplay: 'Carry Weight Display',
    resistanceDisplay: 'Resistance Display',
    timeDisplay: 'Time Display',
    timedEffectsLayout: 'Layout Direction',
    timedEffectsGrow: 'List grows',
    timedEffectsGrowDown: 'Down',
    timedEffectsGrowUp: 'Up',
    timedEffectsGrowHelp: 'Growing up, the list is anchored at its bottom edge and grows upward as effects are added. Harmful effects and those about to end sit at the bottom. It stops below the compass row at the top of the screen and counts the rest as +N.',
    numberAndMeter: 'Number + Meter',
    numberOnly: 'Number Only',
    meterOnly: 'Meter Only',
    effectiveOnly: 'Effective Only',
    rawOnly: 'Raw Only',
    both: 'Both',
    dateAndTime: 'Date + Time',
    timeOnly: 'Time Only',
    health: 'Health',
    magicka: 'Magicka',
    stamina: 'Stamina',
    visualAlerts: 'Visual Alerts',
    visualAlertsEnabled: 'Enable Visual Alerts',
    lowHealth: 'Low Health Warning',
    lowStamina: 'Low Stamina Warning',
    lowMagicka: 'Low Magicka Warning',
    overencumbered: 'Overencumbered Warning',
    threshold: 'Threshold',
    resetPositions: 'Reset layout',
    resetPositionsConfirm: 'Click again to reset position, size, visibility, lock and show-when for every widget',
    preset: 'Preset',
    exportPreset: 'Export Preset',
    importPreset: 'Import Preset',
    presetHint: '* File: Data/SKSE/Plugins/TulliusWidgets_preset.json',
    exportDone: 'Preset exported!',
    importDone: 'Preset imported!',
    importFail: 'Preset file not found',
    editVisibilityHint: '* Hidden widgets are temporarily shown while editing.',
    close: 'Close',
    tabAlerts: 'Visual Alerts',
    secondsValue: '{value}s',
    freeCameraHint: 'SexLab and OStim scenes, console tfc',
    layoutEditingLabel: 'Editing tips',
    panelDockLabel: 'Panel position',
    panelDockHint: 'Auto opens the window on the side that covers less of the HUD.',
    panelDockAuto: 'Auto',
    panelDockLeft: 'Left',
    panelDockRight: 'Right',
    categoryGroupSettings: 'Settings',
    categoryGroupWidgets: 'Widgets',
    categoryGroupLayout: 'Layout',
    categoryDisplay: 'Display and appearance',
    categoryDisplayDescription: 'Choose when the HUD shows and how it looks.',
    categoryHotkeys: 'Hotkeys and language',
    categoryHotkeysDescription: 'Keys for the settings window and for showing widgets, the language and where this window opens.',
    categoryProgression: 'Progression and player',
    categoryProgressionDescription: 'Level, experience, gold, carry weight, health, magicka and stamina widgets.',
    categoryCombat: 'Resistance, defense, offense',
    categoryCombatDescription: 'Resistance, defense and offense stat widgets.',
    categoryEquipment: 'Equipment and movement',
    categoryEquipmentDescription: 'Equipped weapons, spells, ammo and potions, and the movement speed widget.',
    categoryEffects: 'Effects and time',
    categoryEffectsDescription: 'Time and weather widgets and the timed buffs/debuffs list.',
    categoryLayout: 'Position and size',
    categoryLayoutDescription: 'Rearrange the widgets or put them back where they started.',
    categorySlots: 'Slots and presets',
    categorySlotsDescription: 'Save the current arrangement, or export and import your settings as a file (hotkeys and layout slots stay out).',
    layoutModeStart: 'Edit layout',
    layoutModeTitle: 'Editing the layout',
    layoutModeHint: 'Drag to move; use the wheel or a corner to resize. Shift+wheel sets the background, click to fine-tune.',
    layoutModeCancel: 'Cancel',
    layoutGuideDragTitle: 'Drag to place',
    layoutGuideDragText: 'Drag a widget where you want it. Drag a corner to resize it.',
    layoutGuideWheelTitle: 'Fine-tune with the wheel',
    layoutGuideWheelText: 'Over a widget, the wheel changes that widget\'s size. Shift+wheel changes the opacity of all widgets (the slot background on the compact HUD). Click a widget for the fine-tuning card.',
    layoutGuideApplyTitle: 'Apply or cancel',
    layoutGuideApplyText: '"Apply" keeps your changes; Esc puts positions and sizes back as they were. Opacity changed with Shift+wheel stays.',
    layoutModeApply: 'Apply',
    editBarMoveDown: 'Move down',
    editBarMoveUp: 'Move up',
    editBarMoveDownHint: 'Moves this bar to the bottom of the screen',
    editBarMoveUpHint: 'Moves this bar to the top of the screen',
    layoutModeStartHint: 'Folds this window away so you can move widgets anywhere on the screen.',
    quickEditRelatedSettings: 'Related settings',
    groupDisplay: 'Display',
    groupAppearance: 'Appearance',
    groupLanguageHotkeys: 'Language and hotkeys',
    layoutTools: 'Layout Tools',
    onboardingTitle: 'Tullius Widgets Quick Guide',
    onboardingLine1: '{key}: Open/close settings panel',
    onboardingLine2: '{key}: Toggle all widgets on/off',
    onboardingLine3: 'Turn on "Auto-hide" under Display and appearance to keep the HUD hidden until combat, a drawn weapon and so on.',
    onboardingOnce: 'This guide goes away once you open the settings.',
    runtimeWarningUnsupported: 'Skyrim runtime is outside the supported range.',
    runtimeWarningAddressLibrary: 'Address Library file for this runtime is missing.',
    runtimeWarningBoth: 'Runtime/Address Library compatibility issue detected.',
    runtimeWarningDetails: 'Runtime diagnostics',
    settingsLoading: 'Loading settings',
    settingsReadRetrying: 'Unable to read the settings file. Retrying…',
    settingsExternalTitle: 'Settings file changed',
    settingsExternalText: 'The settings file changed outside the game and was reloaded.',
    settingsLoadRetainedText: 'Your current settings are still in use because the settings file could not be read. See TulliusWidgets.log in the SKSE folder for details.',
    settingsSyncRetrying: 'Retrying settings save...',
    settingsSyncFailed: 'Failed to save settings. Check file path and permissions.',
    settingsBackupNoticeTitle: 'Your saved settings could not be read',
    settingsBackupNoticeText: 'This game started without your saved settings, and a change you made was saved over them, so the old settings file was kept as {file}. To go back to it, quit the game and, in the Data/SKSE/Plugins folder that holds TulliusWidgets.json, rename the current TulliusWidgets.json to something else and rename {file} to TulliusWidgets.json. With MO2 this is usually the overwrite folder; the Data tab in MO2 shows where the file really is. If the old file could not be read because it was damaged, this copy may be damaged too.',
    settingsBackupNoticeDismiss: 'Got it',
    settingsBackupBanner: 'Your saved settings could not be read; a copy was kept. Open the settings window for details.',
    selfTestSessionNotice: 'Self-test session: settings are not saved and hotkeys are off. To play normally, delete TulliusWidgets.selftest and restart the game.',
    selfTestWaiting: 'The self-test starts shortly',
    selfTestRunning: 'Self-test running {done}/{total}',
    selfTestFinished: 'Self-test done: {passed} of {total} passed, {failed} failed',
    settingsLoadFailedText: 'Your saved settings could not be read, so this game started with the defaults. As long as you change nothing, the saved settings file stays as it is. If you change a setting, the old file is kept as a copy and its name appears here. The reason is in TulliusWidgets.log in the SKSE folder.',
    settingsLoadFailedBanner: 'Your saved settings could not be read; the defaults are in use. Open the settings window for details.',
    capRawLabel: 'Raw',
    capLimitLabel: 'Cap',
    capArmorLimitLabel: 'Max effective AR',
    positionX: 'X Position',
    positionY: 'Y Position',
    positionYBottom: 'Y Position (bottom edge)',
    resetPosition: 'Reset Position',
    lock: 'Lock',
    bringForward: 'Bring Forward',
    sendBackward: 'Send Backward',
    compactGameTime: 'Game',
    compactRealTime: 'Real',
    compactRawShort: 'raw',
    hudStyleLabel: 'HUD style',
    hudStyleCompact: 'Compact',
    hudStyleClassic: 'Classic cards',
    hudStyleHint: 'Switching style moves widgets to that style\'s default layout.',
    equipNameDisplayLabel: 'Equipment names',
    equipNameAlways: 'Always',
    equipNameOnChange: 'On change (3s)',
    equipNameNever: 'Hidden',
    compactXpLabel: 'XP',
    showWhenLabel: 'Show when',
    showWhenAlways: 'Always',
    showWhenCombat: 'In combat',
    showWhenChange: 'On change',
    showWhenCombatOrChange: 'In combat or on change',
    weather: 'Weather',
    weatherClear: 'Clear',
    weatherCloudy: 'Cloudy',
    weatherRain: 'Rain',
    weatherSnow: 'Snow',
    weatherIndoor: 'Indoors',
    weatherUnknown: '-',
    equippedPotion: 'Last potion',
    layoutUndoHint: 'Ctrl+Z undo · Ctrl+Y redo',
    experienceShowNumbers: 'Show XP numbers',
    onboardingLine4: 'Switch the HUD style (Compact / Classic cards) under Display and appearance; Ctrl+Z undoes layout edits.',
    onboardingLine5: "The first time you open the settings, you can choose to replace the game's health, magicka and stamina bars with widgets.",
    compactAnchorLabel: 'Compact cluster position',
    compactAnchorBottomLeft: 'Bottom left',
    compactAnchorBottomRight: 'Bottom right',
    compactAnchorTopLeft: 'Top left',
    compactAnchorTopRight: 'Top right',
    compactAnchorHint: 'Choosing a position or size moves every widget to that default layout (visibility is kept).',
    layoutSlotsLabel: 'Layout slots',
    layoutSlotName: 'Slot',
    layoutSlotEmpty: 'Empty',
    layoutSlotSave: 'Save',
    layoutSlotLoad: 'Load',
    layoutSlotsHint: 'Save the current arrangement (style, positions, visibility) and switch back any time.',
    compactSurfaceOpacity: 'Slot background',
    layoutSlotConfirm: 'Click again to load',
    playtime: 'Time played',
    compactPlaytime: 'Played',
    playtimeFormat: '{h}h {m}m',
    daysPassed: 'Days passed',
    compactDaysPassed: 'Days',
    daysPassedFormatOne: '{n} day',
    daysPassedFormat: '{n} days',
    hotkeySettingsPanel: 'Settings panel key',
    hotkeyVisibility: 'Show/hide all widgets key',
    hotkeyPress: 'Press a key…',
    hotkeyHint: 'Click a button, then press the new key (click again or press Esc to cancel).',
    hotkeyUnsupported: 'Only F1–F12, Insert/Delete/Home/End/Page Up/Down, Pause/Scroll Lock and numpad keys can be used.',
    hotkeyInUse: 'That key is already used by the other hotkey.',
    timedEffectsFilter: 'Effects to show',
    timedEffectsFilterAll: 'All',
    timedEffectsFilterDebuffs: 'Harmful only',
    timedEffectsFilterBuffs: 'Helpful only',
    timedEffectsHideLong: 'Hide long effects',
    timedEffectsHideLongOff: 'Off',
    timedEffectsHideLong10: 'Longer than 10 min',
    timedEffectsHideLong60: 'Longer than 1 hour',
    equipDetailCharge: 'Charge {n}%',
    equipDetailPoison: 'Poison ×{n}',
    equipDetailAmmo: 'Ammo {n}',
    hotkeyReset: 'Defaults',
    equipDetailCooldown: 'Ready in {n}s',
    compactSizeLabel: 'Compact size',
    compactSizeXSmall: 'Extra small',
    compactSizeSmall: 'Small',
    compactSizeMedium: 'Medium',
    compactSizeLarge: 'Large',
    compactSizeSmallScreenHint: 'Your screen is small, so text may look tiny. \'Large\' is recommended.',
    equippedTwoHanded: '(two-handed)',
    iconThemeCompactHint: 'Changing the icon style moves widgets to that style\'s default layout (Dororong icons are larger and spaced wider).',
    iconThemePack: 'Icon pack: {name}',
    iconPackCredit: '{name} — by {author}',
    iconPackHint: 'Icon packs placed in PrismaUI/views/TulliusWidgets/icon-packs show up here. Icons a pack lacks use the built-in ones.',
  },
} as const;

export type BuiltInLanguage = keyof typeof bundledTranslations;
export type TranslationKey = keyof typeof bundledTranslations.ko;
export type TranslationCatalog = Record<TranslationKey, string>;

export interface LocalizationLanguageEntry {
  code: string;
  label: string;
  file: string;
  locale?: string;
}

export interface LocalizationManifest {
  defaultLanguage: string;
  languages: LocalizationLanguageEntry[];
}

const DEFAULT_MANIFEST: LocalizationManifest = {
  defaultLanguage: 'ko',
  languages: [
    { code: 'ko', label: '한국어', file: 'ko.json', locale: 'ko-KR' },
    { code: 'en', label: 'English', file: 'en.json', locale: 'en-US' },
  ],
};

const manifestListeners = new Set<() => void>();
const warnedLocalizationTargets = new Set<string>();
const runtimeCatalogs = new Map<string, Partial<TranslationCatalog>>();
const loadedCatalogLanguages = new Set<string>();
const catalogLoadPromises = new Map<string, Promise<void>>();

let manifestState: LocalizationManifest = DEFAULT_MANIFEST;
let manifestLoadPromise: Promise<LocalizationManifest> | null = null;

function emitLocalizationChanged(): void {
  for (const listener of manifestListeners) {
    listener();
  }
}

function warnLocalizationTargetOnce(target: string, error: unknown): void {
  if (warnedLocalizationTargets.has(target)) {
    return;
  }
  warnedLocalizationTargets.add(target);
  console.warn(`[TulliusWidgets] Failed to load localization resource "${target}".`, error);
}

function isTranslationKey(value: string): value is TranslationKey {
  return value in bundledTranslations.ko;
}

function sanitizeLanguageEntry(value: unknown): LocalizationLanguageEntry | null {
  if (!isPlainObject(value)) return null;
  const code = typeof value.code === 'string' ? value.code.trim() : '';
  const label = typeof value.label === 'string' ? value.label.trim() : '';
  const file = typeof value.file === 'string' ? value.file.trim() : '';
  const locale = typeof value.locale === 'string' && value.locale.trim()
    ? value.locale.trim()
    : undefined;

  if (!code || !label || !file) {
    return null;
  }

  return { code, label, file, locale };
}

function sanitizeManifest(value: unknown): LocalizationManifest | null {
  if (!isPlainObject(value) || !Array.isArray(value.languages)) {
    return null;
  }

  const defaultLanguage = typeof value.defaultLanguage === 'string' && value.defaultLanguage.trim()
    ? value.defaultLanguage.trim()
    : DEFAULT_MANIFEST.defaultLanguage;
  const seenCodes = new Set<string>();
  const languages = value.languages
    .map(sanitizeLanguageEntry)
    .filter((entry): entry is LocalizationLanguageEntry => {
      if (!entry) return false;
      if (seenCodes.has(entry.code)) return false;
      seenCodes.add(entry.code);
      return true;
    });

  if (languages.length === 0) {
    return null;
  }

  return {
    defaultLanguage,
    languages,
  };
}

function sanitizeCatalog(value: unknown): Partial<TranslationCatalog> {
  if (!isPlainObject(value)) {
    return {};
  }

  const catalog: Partial<TranslationCatalog> = {};
  for (const [key, rawValue] of Object.entries(value)) {
    if (!isTranslationKey(key) || typeof rawValue !== 'string') {
      continue;
    }
    catalog[key] = rawValue;
  }
  return catalog;
}

function getManifestLanguage(language: string): LocalizationLanguageEntry | null {
  return manifestState.languages.find(entry => entry.code === language) ?? null;
}

function hasBundledLanguage(language: string): language is BuiltInLanguage {
  return language in bundledTranslations;
}

function hasKnownLanguage(language: string): boolean {
  return Boolean(language) && (hasBundledLanguage(language) || getManifestLanguage(language) !== null);
}

async function fetchJsonResource(target: string): Promise<unknown | null> {
  try {
    const response = await fetch(target, { cache: 'no-cache' });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    warnLocalizationTargetOnce(target, error);
    return null;
  }
}

export async function ensureLocalizationManifest(): Promise<LocalizationManifest> {
  if (manifestLoadPromise) {
    return manifestLoadPromise;
  }

  manifestLoadPromise = (async () => {
    const parsed = sanitizeManifest(await fetchJsonResource('./i18n/manifest.json'));
    if (parsed) {
      manifestState = parsed;
      emitLocalizationChanged();
      return manifestState;
    }
    manifestLoadPromise = null;
    return manifestState;
  })();

  return manifestLoadPromise;
}

export async function ensureLanguageCatalog(language: Language): Promise<void> {
  await ensureLocalizationManifest();

  const selectedLanguage = getManifestLanguage(language);
  if (!selectedLanguage || loadedCatalogLanguages.has(language)) {
    return;
  }

  const existingPromise = catalogLoadPromises.get(language);
  if (existingPromise) {
    await existingPromise;
    return;
  }

  const promise = (async () => {
    const resource = await fetchJsonResource(`./i18n/${selectedLanguage.file}`);
    if (resource === null) {
      catalogLoadPromises.delete(language);
      return;
    }

    const parsed = sanitizeCatalog(resource);
    loadedCatalogLanguages.add(language);
    if (Object.keys(parsed).length > 0) {
      runtimeCatalogs.set(language, parsed);
    }
    catalogLoadPromises.delete(language);
    emitLocalizationChanged();
  })();

  catalogLoadPromises.set(language, promise);
  await promise;
}

export function getLocalizationManifest(): LocalizationManifest {
  return manifestState;
}

export function getAvailableLanguages(): LocalizationLanguageEntry[] {
  return manifestState.languages;
}

export function getDefaultLanguage(): Language {
  const manifestDefault = manifestState.defaultLanguage.trim();
  if (hasKnownLanguage(manifestDefault)) {
    return manifestDefault;
  }

  return DEFAULT_MANIFEST.defaultLanguage;
}

export function resolveLanguage(language: Language): Language {
  const normalized = language.trim();
  if (hasKnownLanguage(normalized)) {
    return normalized;
  }

  return getDefaultLanguage();
}

export function getLanguageLocale(language: Language): string {
  const resolvedLanguage = resolveLanguage(language);
  const manifestLocale = getManifestLanguage(resolvedLanguage)?.locale;
  if (manifestLocale) {
    return manifestLocale;
  }
  if (resolvedLanguage === 'ko') {
    return 'ko-KR';
  }
  if (resolvedLanguage === 'en') {
    return 'en-US';
  }
  return resolvedLanguage || 'en-US';
}

function getBuiltInText(language: string, key: TranslationKey): string | null {
  if (hasBundledLanguage(language)) {
    return bundledTranslations[language as BuiltInLanguage][key];
  }
  return null;
}

export function t(lang: Language, key: TranslationKey): string {
  const resolvedLanguage = resolveLanguage(lang);
  const runtimeText = runtimeCatalogs.get(resolvedLanguage)?.[key];
  if (runtimeText !== undefined) {
    return runtimeText;
  }

  const builtInText = getBuiltInText(resolvedLanguage, key);
  if (builtInText !== null) {
    return builtInText;
  }

  return bundledTranslations.en[key] ?? bundledTranslations.ko[key] ?? key;
}

const SKYRIM_MONTH_KEYS = [
  'monthMorningStar',
  'monthSunsDawn',
  'monthFirstSeed',
  'monthRainsHand',
  'monthSecondSeed',
  'monthMidyear',
  'monthSunsHeight',
  'monthLastSeed',
  'monthHearthfire',
  'monthFrostfall',
  'monthSunsDusk',
  'monthEveningStar',
] as const satisfies readonly TranslationKey[];

interface SkyrimDateTimeParts {
  year: number;
  month: number;
  day: number;
  time: string;
}

export function getLocalizedSkyrimMonthName(lang: Language, month: number): string {
  const monthKey = SKYRIM_MONTH_KEYS[month];
  if (!monthKey) {
    return bundledTranslations.en.monthMorningStar;
  }
  return t(lang, monthKey);
}

export function formatSkyrimDateTime(lang: Language, parts: SkyrimDateTimeParts): string {
  const pattern = t(lang, 'gameDateTimePattern');
  const monthName = getLocalizedSkyrimMonthName(lang, parts.month);
  const monthNumber = String(parts.month + 1);

  return pattern
    .split('{year}').join(String(parts.year))
    .split('{month}').join(monthNumber)
    .split('{monthName}').join(monthName)
    .split('{day}').join(String(parts.day))
    .split('{time}').join(parts.time);
}

export function subscribeLocalization(listener: () => void): () => void {
  manifestListeners.add(listener);
  return () => {
    manifestListeners.delete(listener);
  };
}

export function resetLocalizationStateForTests(): void {
  manifestState = DEFAULT_MANIFEST;
  manifestLoadPromise = null;
  warnedLocalizationTargets.clear();
  runtimeCatalogs.clear();
  loadedCatalogLanguages.clear();
  catalogLoadPromises.clear();
  emitLocalizationChanged();
}
