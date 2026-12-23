import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const statsCollectorText = readFileSync(new URL('../src/StatsCollector.cpp', import.meta.url), 'utf8');
const statsPayloadText = readFileSync(new URL('../src/StatsPayload.h', import.meta.url), 'utf8');
const statsWriterHeaderText = readFileSync(new URL('../src/StatsJsonWriter.h', import.meta.url), 'utf8');
const statsWriterText = readFileSync(new URL('../src/StatsJsonWriter.cpp', import.meta.url), 'utf8');

test('stats collector separates payload definitions, collection, and JSON writing by file', () => {
  assert.match(statsPayloadText, /struct StatsPayload \{/);
  assert.match(statsPayloadText, /StatsPayload CollectStatsPayload\(RE::PlayerCharacter\* player\);/);
  assert.match(statsWriterHeaderText, /class StatsJsonWriter \{/);
  assert.match(statsCollectorText, /const auto payload = StatsCollectorInternal::CollectStatsPayload\(player\);/);
  assert.match(statsCollectorText, /StatsCollectorInternal::StatsJsonWriter writer;/);
  assert.doesNotMatch(statsCollectorText, /struct StatsPayload \{/);
  assert.doesNotMatch(statsCollectorText, /class StatsJsonWriter \{/);
});

test('stats collector writer still emits core payload contract sections', () => {
  assert.match(statsWriterText, /\\"schemaVersion\\"/);
  assert.match(statsWriterText, /\\"seq\\"/);
  assert.match(statsWriterText, /\\"calcMeta\\"/);
  assert.match(statsWriterText, /\\"timedEffects\\"/);
  assert.match(statsWriterText, /\\"expectedLevelThreshold\\"/);
  assert.match(statsWriterText, /\\"isInCombat\\"/);
  assert.match(statsWriterText, /\\"rightHandKind\\"/);
  assert.match(statsWriterText, /\\"leftHandKind\\"/);
  assert.match(statsWriterText, /\\"voiceCooldownSec\\"/);
  assert.match(statsWriterText, /\\"weather\\"/);
  assert.match(statsWriterText, /\\"category\\"/);
  assert.match(statsWriterText, /\\"magnitude\\"/);
  assert.match(statsWriterText, /\\"potionCount\\"/);
  assert.match(statsWriterText, /\\"voiceWordsUnlocked\\"/);
  assert.match(statsWriterText, /\\"playtimeHours\\"/);
  assert.match(statsWriterText, /\\"healthMax\\"/);
  assert.match(statsWriterText, /\\"magickaMax\\"/);
  assert.match(statsWriterText, /\\"staminaMax\\"/);
  assert.match(statsWriterText, /\\"daysPassed\\"/);
  assert.match(statsWriterText, /\\"rightHandPoisonCount\\"/);
  assert.match(statsWriterText, /\\"leftHandPoisonCount\\"/);
  assert.match(statsWriterText, /\\"ammoCount\\"/);
  assert.match(statsWriterText, /\\"rightHandChargePct\\"/);
  assert.match(statsWriterText, /\\"conditions\\"/);
  assert.match(statsWriterText, /\\"element\\"/);
});

// Only the game can run this code. Bare hands have no name there, and its text for that is "<Missing Name>".
test('stats collector does not pass on the text the engine shows for a nameless item', () => {
  const equippedName = statsCollectorText.match(/static std::string GetEquippedName\([^]*?\n\}/)?.[0];
  assert.match(equippedName ?? '', /GetDisplayName\(\)[^{]*!IsMissingName\(/);
  assert.match(statsCollectorText, /static bool IsMissingName\([^]*?"sMissingName"/);
});

test('stats collector assigns each resource maximum by name after initializing player info', () => {
  const playerInfoAssignments = statsCollectorText.match(
    /snapshot\.playerInfo = PlayerInfoSnapshot\{[^}]*\};([^]*?)snapshot\.alertData =/,
  )?.[1];
  assert.ok(playerInfoAssignments);
  for (const [field, engineMax] of [
    ['healthMax', 'maxHP'],
    ['magickaMax', 'maxMP'],
    ['staminaMax', 'maxSP'],
  ]) {
    assert.match(playerInfoAssignments, new RegExp(`snapshot\\.playerInfo\\.${field} = [^;]*\\b${engineMax}\\b[^;]*;`));
  }
});

test('health, magicka and stamina use the current value over the engine maximum', () => {
  // GetActorValue already has damage applied; adding the kDamage modifier again counted
  // every lost point twice (stamina read low and moved twice as fast).
  for (const av of ['kHealth', 'kMagicka', 'kStamina']) {
    assert.match(statsCollectorText, new RegExp(`GetActorValueMax\\(RE::ActorValue::${av}\\)`));
    assert.match(statsCollectorText, new RegExp(`av->GetActorValue\\(RE::ActorValue::${av}\\)`));
    assert.doesNotMatch(statsCollectorText, new RegExp(`ACTOR_VALUE_MODIFIER::kDamage, RE::ActorValue::${av}\\)`));
  }
});
