#pragma once

#include <cstdint>
#include <string>
#include <vector>

// The evaluator headers only need declarations of the game types.
namespace RE {
enum class ActorValue;
class ActiveEffect;
class PlayerCharacter;
}

#include "CriticalChanceEvaluator.h"
#include "PlayerConditions.h"
#include "ResistanceEvaluator.h"

namespace TulliusWidgets::StatsCollectorInternal {

inline constexpr float kDisplayedDamageMin = 0.0f;
inline constexpr float kDisplayedDamageMax = 9999.0f;
inline constexpr float kElementalResistCap = 85.0f;
inline constexpr float kElementalResistMin = -100.0f;
inline constexpr float kDiseaseResistCap = 100.0f;
inline constexpr float kDiseaseResistMin = 0.0f;
inline constexpr float kCritChanceCap = 100.0f;
inline constexpr float kDamageReductionCap = 80.0f;
inline constexpr float kArmorRatingMultiplier = 0.12f;
inline constexpr std::uint32_t kStatsSchemaVersion = 1;

struct TimedEffectEntry {
    std::int32_t instanceId;
    std::string sourceName;
    std::string effectName;
    std::int32_t remainingSec;
    std::int32_t totalSec;
    bool isDebuff;
    std::uint32_t sourceFormId;
    std::uint32_t effectFormId;
    std::uint32_t spellFormId;
    std::string category{"other"};  // icon category for the HUD, see GetEffectCategory
    float magnitude{0.0f};
    HarmElement element{HarmElement::kNone};  // what a harmful effect is made of
};

struct GameTimeEntry {
    std::uint32_t year{0};
    std::uint32_t month{0};
    std::uint32_t day{0};
    std::uint32_t hour{0};
    std::uint32_t minute{0};
    float timeScale{0.0f};
    std::string monthName{};
    std::string weather{"unknown"};  // clear | cloudy | rain | snow | indoor | unknown
    std::uint32_t daysPassed{0};     // whole game days since the game started (vanilla "Days Passed")
};

struct ResistanceSnapshot {
    ResistanceEvaluation magic{0.0f, 0.0f, 0.0f, 0.0f, false};
    ResistanceEvaluation fire{0.0f, 0.0f, 0.0f, 0.0f, false};
    ResistanceEvaluation frost{0.0f, 0.0f, 0.0f, 0.0f, false};
    ResistanceEvaluation shock{0.0f, 0.0f, 0.0f, 0.0f, false};
    ResistanceEvaluation poison{0.0f, 0.0f, 0.0f, 0.0f, false};
    ResistanceEvaluation disease{0.0f, 0.0f, 0.0f, 0.0f, false};
    bool anyClamped{false};
};

struct DefenseSnapshot {
    float armorRating{0.0f};
    float armorPieceBonus{0.0f};
    float armorRatingForMaxReduction{0.0f};
    float rawDamageReduction{0.0f};
    float effectiveDamageReduction{0.0f};
    bool damageReductionClamped{false};
};

struct OffenseSnapshot {
    float rightHandDamage{0.0f};
    float leftHandDamage{0.0f};
    CritChanceEvaluation critChance{0.0f, 0.0f, kCritChanceCap, false};
};

struct EquippedSnapshot {
    std::string rightHand{};
    std::string leftHand{};
    std::string rightHandKind{"empty"};
    std::string leftHandKind{"empty"};
    float rightHandChargePct{-1.0f};  // -1: not enchanted
    float leftHandChargePct{-1.0f};
    std::int32_t rightHandPoisonCount{0};  // applied poison doses left (0: none)
    std::int32_t leftHandPoisonCount{0};
    std::string ammoName{};
    std::int32_t ammoCount{-1};  // -1: no ammo equipped
    float voiceCooldownSec{0.0f};
    std::int32_t voiceWordsKnown{0};     // shouts only: words learned (0-3)
    std::int32_t voiceWordsUnlocked{0};  // shouts only: words unlocked with dragon souls (0-3)
    std::string potionName{};
    std::int32_t potionCount{-1};  // -1: no potion used yet this session
    std::string potionKind{"other"};  // health | magicka | stamina | other
    std::string voice{};
    std::string voiceType{"empty"};
};

struct MovementSnapshot {
    float speedMult{0.0f};
};

struct PlayerInfoSnapshot {
    std::int32_t level{1};
    float experience{0.0f};
    float expToNextLevel{0.0f};
    float nextLevelTotalXp{0.0f};
    float expectedLevelThreshold{0.0f};
    std::int32_t gold{0};
    float carryWeight{0.0f};
    float maxCarryWeight{0.0f};
    float health{0.0f};
    float magicka{0.0f};
    float stamina{0.0f};
    double playtimeHours{0.0};  // total time played on this character
    float healthMax{0.0f};
    float magickaMax{0.0f};
    float staminaMax{0.0f};
};

struct AlertDataSnapshot {
    float healthPct{100.0f};
    float magickaPct{100.0f};
    float staminaPct{100.0f};
    float carryPct{0.0f};
};

struct PlayerStateSnapshot {
    PlayerInfoSnapshot playerInfo{};
    AlertDataSnapshot alertData{};
};

struct StatsPayload {
    std::uint32_t schemaVersion{kStatsSchemaVersion};
    std::uint32_t sequence{0};
    // Games loaded or started since launch, so the page can tell a value of another game from a change.
    std::uint32_t gameLoad{0};
    ResistanceSnapshot resistances{};
    DefenseSnapshot defense{};
    OffenseSnapshot offense{};
    EquippedSnapshot equipped{};
    MovementSnapshot movement{};
    GameTimeEntry time{};
    PlayerInfoSnapshot playerInfo{};
    AlertDataSnapshot alertData{};
    PlayerConditions conditions{};
    std::vector<TimedEffectEntry> timedEffects{};
    bool inCombat{false};
    bool weaponDrawn{false};
    bool sneaking{false};
    bool freeCamera{false};
};

StatsPayload CollectStatsPayload(RE::PlayerCharacter* player);

}  // namespace TulliusWidgets::StatsCollectorInternal
