# 설정 저장 경로 v2: 네이티브 세대 기반 저장 (2026-12-07, 3판)

묶음 HUD 브랜치(`feat/compact-cluster`, 체크포인트 `00e295b`)의 설정 저장·수신 경로를 다시 짠다.

- 지금은 화면이 리비전 번호로 "이 파일이 내가 쓴 것인가, 밖에서 바뀐 것인가"를 추측한다. 이 방식을 걷어낸다.
- 디스크에 무엇이 있는지 아는 네이티브가 판정한다.
- 화면은 자기가 본 디스크 세대를 저장에 싣는다.

## 이력

- **1판·2판**: Astra(max)와 Neon이 판 마다 불합격으로 판정했다. 2판에서 1판 결함 대부분이 해소됐고, 남은 지적은 아래 3판 변경으로 반영했다. 원문:
  - 1판: `/tmp/claude-1000/-home-kdw73-Tullius-Widgets/7c8554f7-678d-4deb-a27b-8c8e1dd14843/scratchpad/review/savev2-design-packet.md.codex-20261207-162505.md`, `/home/kdw73/.cxw/Tullius_Widgets-savev2-design-review-20261207-162514/round1.result.md`
  - 2판: `/tmp/claude-1000/-home-kdw73-Tullius-Widgets/7c8554f7-678d-4deb-a27b-8c8e1dd14843/scratchpad/review/savev2r2-design-packet.md.codex-20261207-164136.md`, `/home/kdw73/.cxw/Tullius_Widgets-savev2r2-design-review-20261207-164145/round1.result.md`
- **3판에서 바꾼 것**:
  - **내용과 읽기 가능 여부를 분리**: 일시 잠금은 세대도, 마지막으로 본 내용도 바꾸지 않는다.
  - **`Missing` 특례 삭제**: 파일 없음도 일반 관찰로 세대를 매긴다.
  - **상태 요청에는 언제나 응답**: 응답에 마지막 저장 결과를 실어, 통지나 결과가 유실돼도 화면이 다시 물어 회복한다. 결과 시간 초과는 "미확인"이지 실패가 아니다.
  - **단축키 숫자 해석**: 네이티브 판독을 JSON 숫자 의미로 맞추고, 정규화 저장은 없앤다.
  - **시작 단축키**: 첫 관찰이 정상 파일이 아니면 네이티브 단축키·정책을 기본값으로 되돌린다.
  - **오래된 요청이 새 요청을 덮지 않음**: 같은 세대에서 이미 쓴 rev보다 작은 요청은 쓰지 않는다.
  - **백업 함수**: 판정한 원본 바이트를 받아 그 기준으로만 백업한다.
  - **보장 문구 보정**: 프리셋 `noticeState` 예외, 최종 쓰기 실패와 화면 적용 실패, 원본 복원 실패를 명시했다.
- **구현 1회차 결정**: 세션 중 바깥 삭제를 설정 초기화로 보고 화면도 새 설치 기본값을 채택한다.
- **구현 2회차 결정**: 최신 미확인 저장은 재전송 횟수 제한을 없애고, 현재 세대의 상태 응답 하나당 한 번만 다시 보낸다.

- **구현 3회차 결정**: 상한 초과 파일은 전체 바이트의 스트리밍 해시와 크기로 식별한다.
- **구현 4회차 재시도 보강**: 확인된 실패의 재시도에는 새 rev를 쓰고, 미확인 재전송은 같은 페이로드를 쓴다. 네이티브에서 더 높은 저장 기록을 찾으면 최신 편집을 새 rev로 보낸다.
- **구현 4회차 읽기 상태 보강**: 늦은 읽기 오류에 같은 세대의 `unreadable`을 전송했던 동작은 아래 D1에서 바꿨다.
- **구현 4회차 상태 응답 보강**: 로컬 편집이 없는 화면이 같은 세대의 새로운 쓰기 성공을 상태 응답으로 알게 되면 디스크의 본문을 채택한다.
- **구현 5회차 결정**: 네이티브에 닿기 전 화면이 재생성되어 유실된 편집은 G2의 범위 밖이다. 일반 게임 로드에서는 화면이 유지된다.

- **구현 검토 1회차 결정(D1~D7)**:
  - 처음 읽을 수 없으면 세대 0에서 편집을 잠근 채 다시 요청한다. 식별 이력이 있으면 잠금 중에도 마지막으로 식별한 상태와 본문을 전송한다.
  - 백업용 `loadedFile`과 이전에 채택한 설정을 표시 중인지 나타내는 `retainedSettings`를 분리한다.
  - 마지막 성공 `lastCommit`과 마지막 시도 `lastWrite`를 분리한다. 멱등 성공을 기록하고 같은 rev의 실패가 성공 기록을 덮지 않게 한다.
  - 같은 게임 세션의 화면 재생성은 G2·G3의 범위 밖이다. 재생성된 화면도 첫 상태의 실패 기록은 표시한다.
  - 종료 때 완료되지 않은 편집을 G2 예외로 명시하고, 확인된 실패는 디바운스 없이 재시도한다.
  - 자동 저장의 발송과 재시도 모두 현재 허용 여부를 적용한다. 차단된 변경은 정상 상태 확인 뒤 재개한다.
  - 저장 rev는 uint32를 사용한다. 범위를 벗어난 파일 rev는 카운터를 0부터 시작한다. 유효하지 않은 저장 rev에도 번호 없는 실패를 응답한다.
- **구현 검토 수정 중 확인한 순서**:
  - 게임 로드에서 현재 상태를 다시 보내 앞서 유실된 바깥 변경 통지를 회복한다. 화면은 자체 타이머로 첫 상태와 미확인 저장을 재요청한다.
  - 이미 확인된 최신 쓰기의 동일 페이로드를 잠금 중에 다시 받으면 디스크 작업 없이 성공을 응답한다. 이전 성공의 결과만 유실된 경우 거짓 실패를 막는다.
  - 여러 세대에서 같아질 수 있는 rev를 구분하도록 저장 결과에 요청의 `baseGen`을 싣는다. uint32 경계를 넘는 정상 편집은 같은 세대에서 순환 순서로 처리한다.
  - 편집 전에 이미 바깥 바이트가 바뀌었으나 화면이 아직 이전 세대를 표시했다면 P를 적용한다. 이미 채택한 바깥 변경이나 바이트가 그대로였던 파일 쓰기 호출은 그 뒤 편집을 버리는 근거가 되지 않는다.
- **최종 검토 판정** — Astra 결함 1의 일시 잠금은 화면이 이미 그 세대의 내용을 받았으므로 G7 위반에 해당하지 않는다.
- **브랜치 최종 검수 결정(2026-12-09)** — 객체 JSON을 한 번 적용한 뒤에는 `NotSendable`·손상·비객체 JSON이 관찰되어도 네이티브 단축키와 자유 카메라 정책을 유지한다. 처음부터 적용할 객체가 없거나 `Missing`으로 설정이 초기화되면 기본값을 쓴다.

## 보장 (합격 기준)

아래 보장 위반만 결함이다. 범위 밖으로 적은 것은 "기존 한계"로 따로 적는다.

- **G1 보지 않은 파일 보호**: 화면이 보지 않은 디스크 내용을 덮어쓰지 않는다.
  - "본 것"은 화면이 그 세대의 파일 본문 또는 `missing`·`notSendable` 관찰 결과를 받은 것을 뜻한다. 파일 적용에 실패한 경우도 포함한다.
  - 판정 기준은 네이티브가 교체 직전에 관찰한 디스크다.
  - 범위 밖: 마지막 관찰과 파일 교체 사이 몇 ms의 외부 쓰기.
- **G2 편집 보존**: 사용자가 한 편집(설정 창, HUD 편집, 프리셋)은 디스크에 들어간다. 예외:
  - (P) 들어가기 전에 게임 밖에서 파일 내용이 바뀐 경우
  - 게임 종료 시점에 아직 쓰기가 끝나지 않은 편집(200ms 대기, 재시도 대기, 전송·쓰기 중)
  - 쓰기가 최종 실패해 경고가 보이는 경우. 사용자가 다시 편집하거나 재시도하면 저장된다.
  - 같은 게임 세션에서 화면이 다시 만들어지는 경우(자체 점검 재마운트 등). 일반 게임은 화면을 다시 만들지 않는다.
- **G3 수렴**: 사건이 멈추고, 끊긴 통신이 회복된 뒤 상태 요청 왕복이 한 번 성공하면, 화면 설정과 디스크의 유효 설정값, 네이티브가 적용한 단축키·자유 카메라 정책이 일치한다. 예외:
  - 마지막 쓰기가 실패한 경우: 화면에 실패 경고가 남고, 디스크와 네이티브는 서로 일치한다.
  - 화면이 파일 적용에 실패한 경우: 화면에 읽기 실패 알림이 남는다. `NotSendable`·손상·비객체 JSON에서는 네이티브도 적용 중인 단축키·자유 카메라 정책을 유지한다. 정상 객체를 적용한 적이 없으면 기본값이다.
  - 같은 게임 세션에서 화면이 다시 만들어지는 경우(자체 점검 재마운트 등). 일반 게임은 화면을 다시 만들지 않는다.
  - 원본 복원까지 실패한 극단적 OS 오류(기존 한계)
- **G4 프리셋**: 프리셋 가져오기는 `rev`가 있든 없든 적용되고 저장된다(G2 예외는 같다). 받는 사람의 단축키·슬롯을 유지한다. 단축키의 기준은 화면에 보존된 설정값이다. 파일 적용 실패로 네이티브가 기본 키를 쓰고 있었다면 프리셋 저장이 성공한 뒤에는 화면에 보존된 키를 적용한다. `noticeState`도 유지하되, `pending`이고 프리셋이 묶음이면 `switched`로 둔다(계획서 #15).
- **G5 백업**: 각 쓰기 시도는 허용 판정 전에는 백업(`.prev`, `.unloaded-*.bak`)을 만들거나 지우지 않는다.
- **G6 경고**:
  - 최종 실패가 **확인된** 저장만 실패 경고를 띄운다.
  - 같은 세대에서 실패한 요청과 같거나 더 높은 rev의 `ok` 결과나 `lastCommit`을 받으면 경고를 지우고 `saved`로 둔다. 새 파일을 채택해도 경고는 사라진다.
  - 같은 세대에서 확인한 최신 성공 rev를 기억하고, 그 rev 이하의 늦은 `failed`에는 경고를 띄우지 않는다.
  - 결과 미확인(시간 초과)과 낡음 거절에는 실패 경고를 띄우지 않는다.
- **G7 기존 보호 유지**:
  - 미래 버전 파일과 읽기 실패는 열기만으로 저장하지 않는다(#8). 읽기 실패는 화면이 해당 세대의 설정 내용을 얻지 못한 경우다. 첫 `unreadable`, 파일 적용 실패, `notSendable`이 이에 해당한다. 늦은 읽기 실패는 자동 저장만 막고 안내 카드는 쓸 수 있다(#14, 지금 시험).
  - 이미 화면이 받은 내용에 대한 일시 잠금은 G7의 읽기 실패 범위 밖이다. 그때의 자동 저장은 네이티브의 쓰기 직전 확인(G1)이 보호한다.
  - 자체 점검 세션은 설정·프리셋 파일을 읽지도 쓰지도 않는다(시작 단축키 읽기 포함).
  - 프리셋은 G4에서 정의한 화면의 단축키 설정값을 유지한다.

## 충돌 정책 P (사용자 결정: 파일이 이긴다)

게임 실행 중 설정 파일 내용이 게임 밖에서 바뀌면, 네이티브는 다음 저장(W)이나 보내기(S) 때 이를 감지한다.

- 그 저장은 낡음으로 거절한다.
- 바뀐 내용을 새 세대로 화면에 보내고, 화면은 그 내용을 채택한다. 저장되지 않은 게임 안 편집은 버린다.
- 설정 창에 "설정 파일이 게임 밖에서 바뀌어 다시 불러왔습니다" 안내를 보인다. 닫을 수 있고, 기존 `settingsFileNotice` 모양을 따른다.
- 이때 설정 창이 닫혀 있으면 HUD 배너에 읽기 실패 문구를 내지 않는다.

## 디스크 관찰 (네이티브, 한 함수)

관찰 결과는 **읽기 가능 여부**와 **식별된 내용**을 따로 갖는다.

| 결과 | 식별된 내용 |
|---|---|
| `Missing` | 없음(별도 값) |
| `Unavailable` | 모름. 잠금·I/O 오류이고, 지금의 재시도(50ms·200ms)를 거친 뒤 판정한다 |
| `NotSendable` | 0바이트 또는 크기 상한 초과. `(크기, 내용 해시)`로 식별한다. 상한 초과 파일은 고정 크기 버퍼로 스트리밍해 해시하고, 0바이트 파일은 크기 0으로 식별한다. 읽기 오류는 `Unavailable`이다 |
| `Bytes(raw)` | 원시 바이트 |

- 비교는 식별된 내용으로 한다. 원시 바이트, 또는 `NotSendable`의 `(크기, 내용 해시)`다. 수정 시각은 쓰지 않는다.
- BOM은 화면에 보낼 때만 뗀다.

## 설계

### 네이티브 상태 (저장·전송 직렬화 잠금 아래)

| 이름 | 뜻 |
|---|---|
| `currentGen` | 디스크 세대. 화면이 만들지 않은 디스크 내용(첫 관찰, 바깥 변경, 삭제)을 새로 식별해 알릴 때만 1 올린다. 시작 0 |
| `lastKnown` | 네이티브가 마지막으로 식별한 디스크 내용(쓴 것이나 알린 것). 시작 때 "미관찰" |
| `lastExternal` | 마지막 세대 증가가 바깥 변경이었는지. 재전송에도 그대로 싣는다 |
| `lastWrite` | 이 세대에서 마지막으로 처리한 저장 `{rev, result}`. 세대가 바뀌면 비운다 |
| `lastCommit` | 이 세대에서 마지막으로 성공한 쓰기의 rev. 실패가 발생해도 유지하고 세대가 바뀌면 비운다 |

### 메시지

PrismaUI `InteropCall`은 문자열 인자 하나다. 그래서 화면으로 가는 메시지는 감싼 JSON 하나로 보낸다. 본문은 손상된 내용도 담을 수 있게 문자열로 이스케이프한다.

- **네이티브 → 화면 `settingsState`**:
  - 형식 `{ gen, kind: 'file'|'missing'|'unreadable'|'notSendable', external, body?, lastWrite?, lastCommit?, trigger? }`
  - 상태 요청 응답, DOM 준비, 게임 로드, 바깥 변경 감지와 쓰기 처리 뒤 필요할 때 보낸다. 게임 로드에서 보낸 상태에는 `trigger: 'gameLoad'`를 싣는다.
  - 응답은 세대가 그대로여도 언제나 보낸다. `file`에는 본문을 포함하고 `unreadable`은 미관찰 상태(세대 0)에만 보낸다.
- **기존 `updateSettings(json)`**(세대 없음)은 시험·자체 점검 호환용으로 남긴다. 세대 0, 확정된 첫 상태로 취급한다.
- **화면 → 네이티브**:
  - `requestSettings()`: 현재 상태 요청. 네이티브는 디스크를 관찰해 알리기 N을 한 뒤, 세대가 바뀌지 않았어도 `settingsState`로 응답한다.
  - `onSettingsReceived(gen)`: 로깅·진단용. 판정에는 쓰지 않는다(2판의 `viewGen`을 없앴다).
  - `onSettingsLoadFailed(gen, reason)`: 로깅용.
- **저장 페이로드**: `baseGen`(화면이 마지막으로 받은 세대. 적용에 실패했어도 받은 세대)을 싣는다. `rev`·`loadedFile`·`loadedRev`는 유지한다. 디스크에는 페이로드를 **그대로** 쓰고, `lastKnown`과 멱등 비교에도 같은 바이트를 쓴다.
- **저장 결과**는 `onSettingsSyncResult(rev, result, baseGen)`으로 전달한다. `result`는 `ok | failed | stale | superseded`다. 요청에서 rev를 읽을 수 없으면 `undefined`와 `failed`를 보낸다. 화면은 이 실패를 해당 세대의 가장 최근 발송 요청에 적용한다.
- 새 호출은 `utils/nativeCalls.ts` 목록에 넣어 자체 점검의 가로채기를 거치게 한다. 자체 점검 하네스는 `requestSettings`에 가짜 `missing`(또는 시나리오의 설정)을 응답한다. 네이티브 리스너는 자체 점검 세션에서 파일에 손대지 않는다.

### 네이티브 규칙

- **알리기 N(O)**: 관찰 O의 식별 내용이 `lastKnown`과 다르면 세대를 올리고 내용을 보낸다.
  - O가 `Unavailable`이면 세대나 기록을 바꾸지 않는다. 미관찰 상태면 현재 단축키·정책을 유지하고 `gen: 0, kind: 'unreadable'`을 보낸다. 시작 시 적용한 정상 설정이 없다면 기본값이다. 관찰 이력이 있으면 현재 세대의 `lastKnown` 내용과 기록을 그대로 보낸다. 잠금이 풀린 뒤 새 내용을 식별하면 새 세대로 처리한다.
  - O의 내용이 `lastKnown`과 다르면 `currentGen += 1`, `lastKnown = O`, `lastExternal = (이전 lastKnown이 미관찰이 아님)`, `lastWrite = lastCommit = 없음`으로 둔다. 그다음 단축키·정책을 적용한다:
    - O가 객체 JSON `Bytes`이면 그 값
    - O가 `Missing`이면 **기본값**(Insert·F11·hide)
    - O가 `NotSendable`이거나 손상·비객체 JSON이면 현재 값을 유지한다. 정상 객체를 적용한 적이 없으면 기본값을 쓴다.
    - 적용 후 `settingsState`를 보낸다.
  - 내용이 같으면 상태를 그대로 두고 현재 상태를 보낸다.
- **보내기 S**(DOM 준비, 게임 로드)
  - 쓰기가 대기·진행 중이면 "보내기 보류"만 표시한다. 쓰기 스레드가 유휴가 된 뒤 보류가 있으면 S를 예약한다. 표시는 대기열 잠금 아래에 둔다.
  - 그 밖에는 디스크를 관찰해 N을 한다. 관찰 결과가 같아도 현재 상태를 전송한다.
- **상태 요청 R**: 쓰기가 대기·진행 중이면 보류했다가 유휴 뒤 처리한다. 그다음 관찰·N을 하고 현재 상태로 응답한다.
- **저장 W**(쓰기 스레드, 직렬화 잠금 아래, 모든 판정은 백업 전에 한다)
  1. 자체 점검과 크기 검사는 지금처럼 한다.
  2. 디스크를 관찰한다(D). `Unavailable`이면 디스크를 건드리지 않는다. 현재 세대의 최신 성공과 rev·페이로드가 모두 같은 재전송이면 `ok`로 확인하고, 그 밖에는 `failed` 응답을 보낸다.
  3. `baseGen != currentGen`: `stale`. D의 식별 내용이 `lastKnown`과 다르면 N(D)을 한다. 같으면 현재 상태를 다시 보낸다.
  4. `baseGen == currentGen`이고 D의 식별 내용이 `lastKnown`과 다르면 바깥 변경이다: `stale`과 N(D).
  5. 같은 세대에서 `lastWrite.rev`보다 앞선 요청은 `superseded`로 거절한다. `rev == lastCommit`이고 D가 페이로드와 같으면 멱등 `ok`이고 `lastWrite`에도 성공을 기록한다.
  6. 그 밖에는 쓴다. 백업 함수에는 **판정에 쓴 D의 바이트**와 `lastWritten`으로 `lastCommit`을 넘긴다. 백업 함수가 다시 읽은 값이 D와 다르면 쓰지 않고 2단계부터 다시 판정한다.
     - D가 `NotSendable`이면 먼저 임시 사본을 만들고 그 크기·해시를 D와 대조한다. 일치하는 사본을 백업 이름으로 옮긴 뒤 오래된 `.unloaded` 백업을 정리한다. 내용이 달라졌으면 기존 백업을 유지하고 2단계부터 다시 판정한다.
     - 화면이 적용하지 못한 파일 위에 쓰는 첫 쓰기에는 `.unloaded-*.bak`을 남긴다(지금 규칙).
     - 화면의 저장이 `ok`를 받은 뒤 다음 저장부터는 `loadedFile: true`, `loadedRev: 쓴 rev`로 나간다. 그래서 복구 뒤에 백업이 반복되지 않는다.
  7. 쓰기 성공: `lastKnown = Bytes(페이로드)`, `lastWrite = {rev, ok}`, `lastCommit = rev`로 두고, 페이로드의 단축키·정책을 이 잠금 안에서 적용한 뒤 `ok`. 실패: 한 번 더 시도하되 재시도 전에 2~5단계를 다시 판정한다. 그래도 실패하면 `failed`로 끝낸다. 현재 세대에서 쓰기 순서가 뒤처지지 않았을 때만 실패를 기록한다. 같은 rev의 `ok`와 직전 `lastCommit`은 유지한다.
  8. 유휴가 되면 보류된 S·R을 처리한다.
- **저장 접수**: 접수 때 단축키를 적용하지 않는다. 한 칸 대기열과 교체는 지금처럼 둔다.
- **시작 단축키 읽기**(`RegisterWidgetHotkeys`): 객체 JSON일 때만 적용한다. 그 밖에는 기본값을 쓴다. 첫 N이 나중에 실제 관찰로 맞춘다.
- **숫자 판독**: 단축키·정책 값의 숫자 판독을 JSON 숫자 의미로 맞춘다. `6e1`과 `60.0`은 60이고, `60.5`는 무효다. 화면과 같은 판정이 나오는지 시험한다.

### 화면 규칙

- **첫 상태 전**:
  - HUD는 기본값으로 그린다. 설정 창은 "설정 불러오는 중" 표시와 함께 입력을 막는다.
  - HUD 편집(드래그·휠·방향키), 온보딩 닫기, 첫 열기 자동 저장도 막는다(`updateSetting`의 저장 경로 차단).
  - `requestSettings()`는 `file`·`missing`·`notSendable`을 받을 때까지 1초마다 다시 보낸다. 첫 응답이 `unreadable`이면 편집은 잠긴 채로 두고 “설정 파일을 읽을 수 없어 다시 시도하는 중”을 표시한다. 리스너 등록 전 호출(`callNative`가 `false`)도 재시도한다.
  - 브라우저 미리보기에는 네이티브가 없으므로, 빌드 시점의 개발 모드 표시나 e2e·하네스가 넣는 가짜 네이티브가 응답한다. "`callNative`가 `false`면 미리보기"로 추측하지 않는다.
- **`settingsState` 받기**:
  - 앞선 세대의 늦은 메시지를 버린다. `unreadable`이나 본문이 빠진 `file`은 쓰기 권한과 rev 카운터에 영향을 주지 않는다.
  - `trigger: 'gameLoad'`이면 같은 세대여도 F11 임시 표시 상태를 해제한다. DOM 준비와 상태 요청 응답에서는 임시 표시 상태를 유지한다.
  - 같은 세대에서는 `lastWrite`를 저장 결과 회복에 쓴다. 로컬 편집이 없고 아직 반영하지 않은 `lastCommit`의 본문을 받으면 적용한다. 본문이 뒤따르지 않은 쓰기 기록만으로 적용한 번호를 바꾸지 않는다.
  - 첫 유효 상태나 새 세대를 받으면 이전 요청의 타이머·재시도·늦은 결과를 무효로 하고 `baseGen = gen`으로 둔다. 새 화면에서 첫 상태의 `lastWrite`가 `failed`면 실패 경고를 표시한다.
    - `file`: 적용을 시도한다.
      - 성공하면 채택한다(P). `external`이면 P 안내를 보인다.
      - 적용에 실패하면 지금처럼 화면 설정을 유지하고 읽기 실패 알림을 보이며 자동 저장을 막는다.
    - `missing`: 첫 상태면 새 설치로 확정한다. 이후에 오면 바깥에서 파일을 지운 것이다. 정책 P(파일이 이긴다)에 따라 지운 것을 "설정 초기화"로 보고 새 설치 기본값을 채택한다. 단축키·슬롯도 기본값이 되어 네이티브가 적용한 기본값과 일치한다. `external`이면 P 안내를 보인다. 다음 편집이 파일을 다시 만든다. 온보딩의 ‘다시 보지 않기’와 첫 열기 자동 저장도 새 설치와 같은 규칙을 따른다. `.prev`에는 세션 첫 쓰기 때 기존 파일을 복사해 둔 내용이 남는다. 그 쓰기 전에 지운 파일은 복사할 원본이 없으므로 새 `.prev`를 만들지 않는다. (구현 1회차에서 찾은 G3 모순을 반영한 결정, 2026-12-07)
    - `notSendable`: 읽기 실패 알림을 보이고 자동 저장을 막는다(#8, #14).
- **저장**:
  - 200ms로 모아 마지막 것만 보낸다. 새 요청을 보내면 이전 요청의 시간 초과는 취소한다.
  - 새 편집이 생기면 그 편집이 최신 요청이 되고, 이전 요청의 재전송은 멈춘다.
  - 상태는 하나다: `idle | saving | retrying | unconfirmed | failed | saved`.
  - `failed`: 새 rev를 발급해 대기 없이 한 번 재시도한 뒤 경고한다. 첫 시도의 중복 결과는 재시도에 적용되지 않는다.
  - `stale`·`superseded`: 경고하지 않는다. `stale`이면 상태 요청을 보낸다.
  - 결과가 3초 안에 오지 않으면 `unconfirmed`로 둔다. 결과가 확인될 때까지 3초마다 상태를 요청한다. 미확인 동안에는 실패 경고를 띄우지 않는다. 현재 세대 응답의 `lastWrite`로 판정한다:
    - 같은 rev가 `ok`이면 `saved`. 네이티브에 더 높은 rev가 기록되었으면 현재 최신 편집에 그보다 높은 rev를 부여하고 재시도한다.
    - 같은 rev의 기록이 없으면 응답 하나당 같은 요청을 한 번 다시 보낸다. 최신 미확인 요청의 총 재전송 횟수에는 제한이 없다.
- **자동 저장 허용**: 지금처럼 두 가지를 구분한다.
  - 미래 버전 보호(#8)는 자동 저장과 안내 카드 조작을 함께 막는다.
  - 이미 설정을 표시하던 화면에서 G7이 정의한 읽기 실패가 발생하면 자동 저장만 막는다(#14).
  - `loadedFile`은 현재 세대의 내용을 적용한 경우를 뜻하고 백업 판단에 사용한다. `retainedSettings`는 정상 파일의 설정을 계속 표시하는지를 뜻한다. 읽기 실패가 반복되어도 이 값으로 안내 카드와 배너를 결정한다.
  - 허용 여부는 최초 발송과 재전송·재시도마다 확인한다. 차단된 자동 변경은 보류하고 같은 세대가 정상으로 확인되거나 새 정상 파일을 채택한 뒤 현재 설정을 기반으로 다시 보낸다.
  - 미래가 아닌 파일을 채택하거나, 사용자의 명시적 저장(프리셋 포함)이 `ok`로 끝나면 차단을 해제한다(R5).
  - 파일의 rev가 uint32가 아니면 새 세대의 카운터를 0부터 시작한다. 저장 번호는 uint32 범위에서 순환한다. 같은 세대의 유효한 대기 요청과 지연 결과는 발급 간격이 2³¹보다 작다는 전제에서 순환 거리로 비교한다.
- **프리셋 가져오기**: `rev`를 보지 않고 적용한다(#15의 `noticeState` 규칙은 유지). 그다음 지금의 `baseGen`으로 저장한다(G4, 미룬 #17을 포함).
- **정규화 저장 없음**: 지금 있는 자유 배치 보충·뷰포트 기록 저장(`shouldPersistStampedLayouts`)만 유지한다. 미래 버전과 읽기 실패에서는 하지 않는다.

### 걷어낼 것

- **화면**:
  - 같은 rev 보호와 파일 수신의 리비전 비교. 단 수신 파일의 `rev`로 `settingsRevisionRef`를 올리는 부분은 남긴다.
  - `isOwnWrite`, `noteRejectedFile`, 재전송(S3), `hadSuccessfulSave`
  - 응답 대기 맵, `lastSettingsSyncOk`(상태 하나로 합침)
- **네이티브**:
  - `g_viewLoadFailed`
  - `CompareSaveRevision`의 rev 규칙(위 W 규칙으로 바꿈)
  - 저장 접수 때의 단축키 적용

## 시험

1. **가짜 네이티브와 상태 탐색**(`view/src/test/` 아래)
   - 위 네이티브 규칙을 구현하고 실제 `useSettings`를 브리지로만 구동한다.
   - 사건:
     - 수신기 등록, `requestSettings`, DOM 준비 S, 게임 로드 S
     - 메시지 도착·지연·중복·유실
     - 편집(설정 창·HUD), 첫 열기 자동 저장, 타이머 경과
     - 대기열 접수·교체·인출, W의 관찰, 백업, 교체
     - 쓰기 실패와 권한 회복, 재시도
     - 결과 도착·지연·유실, 시간 초과
     - 바깥 쓰기(정상·손상·BOM·0바이트·상한 초과·rev 없는 v7·미래 버전·`6e1` 단축키), 바깥 삭제, `A→B→A`, 바이트 변경 없는 잠금과 해제
     - 프리셋(rev 있음·없음, `pending` 수신자의 묶음 프리셋)
     - 자체 점검 시작, 화면 재생성
   - 탐색: 상태 정규화와 중복 가지치기로 넓게 훑는 탐색을 일정 깊이까지 하고, 시드를 고정한 긴 무작위 진행(길이 20~30, 수백 개)을 함께 돌린다.
   - 시험은 네이티브가 붙인 `external`·`ok`와 **독립적으로** 실제 바깥 바이트 변경 이력, 화면이 받은 세대와 본문, 실제 교체 결과, 적용된 단축키와 정책을 기록해 단언한다.
     - G1은 교체 직전마다 단언한다.
     - G5는 각 시도의 허가 시점 전후의 백업 이름과 내용으로 단언한다.
     - G2·G3·G4·G6은 조용해지고 상태 응답이 전달된 뒤 단언한다. 정착 단계에서 게임 로드 S를 한 번 관찰하고, 첫 요청 및 미확인 결과의 재요청은 화면의 가짜 시계만 진행시킨다.
     - 정지 상태에서 화면이 영원히 기다리는 상태가 있으면 실패다. 실제 파일을 이용한 C++ 시험은 백업 이름 소진으로 인한 쓰기 거절, 오래된 백업 정리, 최종 교체 전 원본 변경을 확인한다.
2. **판정 함수 공유**: N·S·R·W의 판정은 디스크 접근 없는 순수 함수로 둔다. JSON 시험 벡터 하나를 g++ 시험과 가짜 네이티브가 함께 읽는다.
3. **네이티브 통합 시험**(g++, 임시 폴더의 실제 파일)
   - 관찰 분류(BOM, 0바이트, 상한 초과의 크기·내용 해시 식별과 동일 크기·수정 시각의 외부 교체)
   - 낡음·superseded 거절 전후의 백업 불변, 백업 함수의 원본 재확인
   - 멱등 `ok`, 쓰기 실패 뒤 재판정, `LoadSettings`와 쓰기의 직렬화
   - 숫자 판독(`6e1`, `60.0`, `60.5`)
   - 저장 핵심은 로깅을 주입받는 표준 라이브러리 전용 헤더로 분리해 g++로 빌드한다.
4. **G7**:
   - 네이티브 시험: 자체 점검 세션을 켠 상태에서 설정·프리셋 경로의 접근이 0회인지 확인한다.
   - 화면: 자체 점검 e2e가 지금처럼 통과하고 새 설치 시나리오가 교착하지 않는지 확인한다.
5. 기존 시험 중 걷어낸 동작을 검사하던 것은 새 규칙의 시험으로 바꾸고 목록을 보고한다.

## 완료 조건과 검증

| # | 조건 | 검증 |
|---|---|---|
| 1 | G1~G6이 탐색 상태와 무작위 진행 전부에서 성립 | 가짜 네이티브 탐색 시험(깊이, 방문 상태 수, 진행 수와 시드 보고) |
| 2 | 네이티브 판정이 공유 벡터와 일치하고 통합 시험 통과 | `CXX=g++ node --test scripts/*.test.mjs` |
| 3 | 화면 전체 | `npm run lint`, `npm run test`, `npm run build`, `npm run e2e` |
| 4 | DLL 빌드 | 원본에서 Windows `pwsh.exe`로 `scripts/verify-runtime-windows.ps1 -SkipFrontendChecks` |
| 5 | 대조표와 설계 검토 결함이 G 기준으로 해소 | 항목별 대응 시험 이름 표 |
| 6 | 게임 안: 새 설치, v7 파일, 백업 복원 후 게임 로드, 단축키 변경 직후 게임 로드, BOM 파일 | 사용자 확인(그때까지 미확인) |

## 남은 위험

- 네이티브 스레드와 PrismaUI 호출의 실제 순서는 가짜 네이티브가 흉내 낸 것이다. 게임 안 확인 전까지 미확인이다.
- G1의 범위 밖(관찰과 교체 사이의 외부 쓰기)은 파일 잠금 없이는 막지 못한다.
- 세대는 세션 메모리에만 있다. 재시작하면 상태 요청으로 첫 상태를 다시 정한다.

## 완료 조건 5 대응표

| 항목 | 구현 | 대응 시험 |
|---|---|---|
| G1 및 P | `SettingsDisk.h`, `SettingsSyncRules.h`, `SettingsStore.h`, `useSettings.ts` | `settings observations, write decisions, retries and reads use actual files`, `adopts all new-install defaults after an external deletion`, `explores seven-event startup and write interleavings plus seeded traces` |
| G2 편집 및 결과 회복 | `useSettingsSync.ts`, `useSettings.ts`, `NativeStorage.cpp` | `recovers after two lost saves and a lost result without a failure warning`, `finishes a write already queued when the view is recreated` |
| G3 수렴 | `SettingsStore.h`, `WidgetHotkeys.cpp`, `useSettings.ts` | `adopts the last commit from a delayed same-generation state after a later write failed`, `adopts all new-install defaults after an external deletion`, `settings observations, write decisions, retries and reads use actual files` |
| G4 프리셋 | `useSettings.ts` | `preserves recipient hotkeys, slots and notice history on versioned and revisionless presets` |
| G5 백업 | `SettingsBackups.h`, `SettingsStore.h` | `settings saves keep the old file when the view never took it in, and once per session`, `settings observations, write decisions, retries and reads use actual files` |
| G6 경고 | `useSettingsSync.ts`, `hudPresentation.ts` | `warns only on confirmed final failure and clears the warning after a same-value retry`, `ignores replaced and duplicate results, then reports confirmed failure after one retry` |
| G7 기존 보호 | `useSettings.ts`, `NativeStorage.cpp`, `runSelfTest.ts` | `self-test storage entry points produce zero filesystem access events`, `the in-game self-test passes in the shipped build and tells the plugin nothing`, `retains the notice card through two failed applications and does not mark recovery as loaded`, `guards the first-open save from the %s file result` |
| N·S·R·W 판정 | `SettingsSyncRules.h`, `SettingsStore.h` | `N, S, R and W match the shared settings vectors`, `uses the same N, S, R and W vectors as g++` |
| 첫 상태 핸드셰이크와 P 안내 | `useSettingsBridge.ts`, `App.tsx`, `SettingsPanel.tsx` | `retries the first request after the listener is registered and blocks early edits`, `settings stay locked until the first state and onboarding dismissal saves after external deletion` |
| 묶음 계획 #8·#9·#14·#15 | `useSettings.ts`, `App.tsx` | `guards the first-open save from the %s file result`, `keeps the local card choice against a duplicate generation and only copies visibility on first activation`, `blocks only onboarding writes after a late load failure until another file is adopted`, `normalizes pending when a partial cluster preset replaces a free HUD regardless of preset revision` |

### 구현 검토 결함의 고정 사례

| 검토 항목 | 고정 사례 |
|---|---|
| Neon 1, Astra 1·2 | `keeps the first locked observation unconfirmed until unchanged bytes can be read`, `requires a body and preserves recipient keys and slots after losing the first file before a lock` |
| Neon 2, Astra 6 | `retains the notice card through two failed applications and does not mark recovery as loaded`, `keeps the notice card and retained-settings text through repeated external read failures` |
| Neon 3, Astra 사양 불일치 | `adopts the last commit from a delayed same-generation state after a later write failed`, `retains a successful record and backup provenance through both a duplicate failure and a newer failure` |
| Astra 3 | `retries a confirmed failure immediately and shows the final failure on the first state after remount` |
| Astra 4 | `documents equal-revision results from different view lifetimes as outside G2 and G3` |
| Astra 5 | `defers %s onboarding during a read failure and resumes it after a normal round trip`, `carries deferred onboarding to a new valid generation after a future file` |
| Astra 7 | `stores edits with a uint32 after adopting revision %s`, `applies a revisionless failure to the latest dispatch and ignores an old generation result with the same rev` |

### 결정됨

- **G2·G3와 화면 재생성**. 같은 세션에서 화면이 재생성되는 경우는 두 보장의 범위 밖이다. 대기열에 있는 저장과 첫 상태의 실패 경고는 별도로 시험한다.

### 변경한 기존 시험

- `scripts/native-orchestration.contract.test.mjs` 저장 접수 시 단축키 변경, 실패 플래그, 번호 거절, 선택적 응답 번호를 검사하던 단언을 성공 시 적용, 세대 판정 뒤 백업, 상태 요청과 결과 형식 단언으로 바꿨다. 카메라·아이콘 팩·글꼴의 기존 조건은 새 상태 전송 호출에서 검사한다.
  - `saved hotkey bindings apply at startup and on every settings save` · `saved hotkey bindings apply at startup and after a successful write` · `settings bridge listener uses async native settings save path` · `settings saves keep the old file first and the view can report a failed load` · `settings recovery uses load failures known at request receipt and keeps the backup guard` · `the native store decides before backup and reports load failures without affecting authorization` · `settings sync bridge result includes optional revision-aware ack support` · `settings status and revision-aware results use the new bridge names` · `settings change only the free-camera blocker and request a visibility check` · `icon packs reach the view under the bridge name it listens for, before the settings` · `user fonts reach the view after icon packs and before the saved settings`
- `scripts/self-test-session.contract.test.mjs` 기존 저장 함수 대신 새 큐 진입점과 실제 파일 처리 앞의 자체 점검 가드를 검사한다.
  - `every settings and preset write refuses in a self-test session before touching the disk` · `every settings and preset write checks the self-test session before disk access` · `a self-test session never reads the settings file or sends the page the real settings or game stats`
- `view/e2e/clusterSettings.e2e.ts` 같은 rev 재수신을 같은 세대 응답으로 바꾸고, 실패 재시도의 새 rev에 각각 결과를 전달한다.
  - `a duplicate disk read during a notice choice keeps the UI current and failed saves use the sync warning`
- `view/src/App.integration.test.tsx` 파일 주입을 `settingsState`로 바꾸고 새 설치 분기는 `missing` 응답을 받는다. 기존 HUD·설정 화면 단언을 유지한다.
  - `does not save anything when the window is only opened to read that the saved settings could not be read` · `dismisses onboarding with the %s file protection policy` · `guards the first-open save from the %s file result` · `points to the settings window while a settings backup notice is up, and drops it once dismissed` · `fades after a value-change window and hide delay without new stats or remounting widgets` · `does not wake the HUD when a widget is switched on, and only fades with auto-hide on` · `applies and clears a user font in the $style HUD without remounting its text` · `relayouts the HUD when the bundled font becomes ready after a user font switch` · `keeps quick-edit action state canonical while a drag preview is active` · `updates the live HUD through the quick-edit card for nudge, reset, hide, and show` · `nudges the selected widget with arrow keys and shift-arrow acceleration` · `shows temporary alignment guides for keyboard nudges without snapping the widget position` · `does not nudge the selected widget while the quick-edit size slider is focused` · `answers Esc in order: open menu, then widget selection, then the panel, and tells the plugin who owns Esc` · `in layout mode answers Esc (%s) in order: menu, selection, cancel editing, then close` · `gives the arrow keys to the widget clicked again, not to the setting focused in between` · `cancels layout editing with Esc back to the start, and Ctrl+Z brings the edit back` · `applies resistance display mode and disease visibility changes from the settings panel to the live HUD`
- `view/src/components/cluster/ClusterApp.test.tsx` 첫 분리 시험에 `missing` 응답을 주입하고 나머지 파일 주입은 `settingsState`로 바꾼다.
  - `seeds a first detach from the attached bounds, reverses growth in place, and recalls the last detached row` · `wakes for a visible hand attack, ignores a hidden context row, and clears history on mode changes` · `blocks only onboarding writes after a late load failure until another file is adopted` · `cancels an onboarding-only timer when reading fails after opening the panel` · `preserves undo across selecting the same compact layout and keeping the free HUD`
- `view/src/components/settings/PresetSection.test.tsx` 프리셋 받는 쪽의 시작 파일과 후속 파일을 `settingsState`로 전달한다.
  - `preserves the user font selection through preset export and import` · `round-trips auto-hide and free camera while preserving the destination hotkeys and slots`
- `view/src/hooks/clusterStorage.test.tsx` 초기 상태와 파일·결과 입력을 새 브리지로 옮겼다. 같은 rev, 자기 저장 에코, S3 재전송, 리비전 기반 프리셋 거절 단언을 제거하거나 새 규칙으로 바꿨다.
  - `protects revision %s through dispatch and retry until the write succeeds` · `preserves the queued edit when the previous write echoes before acknowledgement` · `processes the real success after the only outstanding write echoes through the file bridge` · `reapplies the latest dispatched hotkeys after reading the %s` · `reapplies current policy when an old disk file arrives after acknowledgement` · `accepts a revisionless preset after acknowledging a local write` · `ignores a rejected %s write after adopting the disk file` · `clears a failed save warning when a new disk file is adopted` · `protects an unsaved local edit carried by an automatic onboarding write` · `accepts the first real file even after acknowledging a save of startup defaults` · `accepts a newer external file while a local write awaits its acknowledgement` · `protects the last acknowledged revision while another write is queued` · `handles card actions against the current open, undo and file state within one render` · `keeps the local card choice against a duplicate rev and only copies visibility on first activation` · `keeps the local card choice against a duplicate generation and only copies visibility on first activation` · `shows pending again when a failed choice was never written to disk` · `normalizes pending when a partial cluster preset replaces a free HUD and honors the preset revision check` · `normalizes pending when a partial cluster preset replaces a free HUD regardless of preset revision` · `preserves the 1080p free arrangement through 4K cluster edits, disk reload and return to free`
- `view/src/hooks/settingsSchema.test.ts` 수신 rev 거절 단위 시험을 제거했다. 새·오래된 세대 판정은 화면 브리지 시험에서 확인한다.
  - `rejects stale incoming revisions`
- `view/src/hooks/useSettings.test.tsx` 첫 상태 및 파일·결과 주입 방식을 바꿨다. 수신 rev 거절을 늦은 세대 거절로, 이중 저장 상태를 단일 상태로 검사한다. 진단은 JSON의 reason을 확인한다.
  - `persists legacy auto-hide migration on the next settings edit` · `stamps imported canonical item layouts with the current viewport metadata when missing` · `persists viewport metadata when updateSettings loads canonical item layouts without it` · `migrates visible legacy fallback widgets into canonical itemLayouts using the established viewport baseline` · `uses the Nordic FHD baseline when seeding fresh layouts without canonical metadata` · `keeps the player's layout slots when a preset is imported` · `preserves imported group scales from native import when serializing later settings updates` · `ignores stale settings payload revision` · `rejects a late generation and adopts external content even with a lower revision` · `exposes native settings sync result callback` · `saves a change made without saving when the saving update that follows changes nothing` · `retries the last settings payload once after native sync failure` · `allows retrying the same setting value again after repeated native sync failures` · `allows retrying the same canonical item visibility value again after repeated native sync failures` · `returns import failure for invalid non-object payload` · `tells the plugin why the saved settings could not be read (%s) and keeps the defaults` · `does not report a failed preset import as a saved-settings load failure` · `tells the player at once when the saved settings could not be read, then names the kept backup` · `drops the load failure notice when a later copy of the saved settings reads fine` · `tells the plugin with every save which saved file it took in` · `drops a save still waiting to go out when the saved file arrives, so it cannot overwrite it` · `shows the plugin's load failure only while no saved file was taken in, and keeps it off once one was` · `updates itemLayouts entries addressed by dotted item ids` · `updates canonical resistance itemLayouts entries addressed by dotted item ids` · `rewrites legacy visibility toggles to canonical itemLayouts entries` · `imports canonical itemLayouts payloads without requiring legacy layout fields` · `preserves standalone level visibility for legacy imports without explicit level fields` · `preserves standalone level visibility for schema-less legacy imports on the import path` · `does not re-enable standalone level for schema-less partial runtime updates` · `keeps standalone level hidden for legacy imports that explicitly disable it` · `prefers canonical itemLayouts visibility when legacy player level import fields conflict` · `persists new display-mode settings with the current schema version`
- `view/src/hooks/useSettingsSync.test.tsx` 응답 대기 맵, 자기 저장 판별, 취소된 번호 재사용, 브리지 부재 시 포기를 검사하던 시험을 제거했다. 늦거나 중복된 결과 무시, 최종 실패, 확인되지 않은 저장 회복은 새 단위·탐색 시험에서 확인한다.
  - `ignores replaced and duplicate results, then reports confirmed failure after one retry` · `ignores a revisionless result without an outstanding dispatch` · `releases the pending save silently if no native bridge is installed` · `keeps the latest echo pending until its acknowledgement and clears replaced revisions` · `can queue the same revision and payload manually after an automatic save is cancelled` · `retries the last dispatched payload once after sync failure` · `allows same-value persist retry after a failed sync` · `marks the sync state as failed after the retry also fails` · `ignores stale sync results for older revisions`
- `view/src/utils/hudPresentation.test.ts` 별도 실패 플래그 대신 단일 failed 상태로 기존 번역을 검사한다.
  - `maps runtime and settings sync warnings to translated text`
- `scripts/settings-revision.native.test.mjs`와 `scripts/native-tests/settings_revision_test.cpp`에서 `settings writes respect disk revisions and exact replay bytes`를 `settings observations, write decisions, retries and reads use actual files`로 바꿨다. 전 세대 거절·백업 불변·멱등 성공·실패 후 재판정·직렬화와 숫자 판독을 실제 파일로 검사한다.
- `view/src/hooks/useSettingsBridge.test.tsx`의 브리지 등록·정리, 런타임 진단 정상화 2건, 백업 알림 전달 시험에 새 상태 수신 콜백을 제공했다. 기존 단언을 유지한다.
- `view/e2e/hud.ts`, `view/e2e/newInstall.ts`, `view/e2e/clusterSettings.ts`를 공유하는 기존 e2e에 상태 메시지, 새 설치 응답과 저장 결과 형식을 적용했다. 화면 결과 단언을 유지한다.
- 구현 검토 반영 때는 저장 결과의 세대·유효하지 않은 rev, 즉시 재시도, 첫 읽기 잠금, G6 사후 상태를 검사하도록 기존 브리지·화면 시험을 갱신했다. 프리셋은 서로 다른 값과 실제 수신자 슬롯을 사용하고, 자체 점검 e2e의 외부 호출 감시에 `requestSettings`와 `onSettingsReceived`를 추가했다.
