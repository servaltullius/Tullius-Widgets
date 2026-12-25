#pragma once

#include "HarmElement.h"
#include "SkillValues.h"

namespace TulliusWidgets {

// Only what drains, slows or stops the body itself counts. That leaves out the cloak spells, whose
// records are marked harmful even on the one who wears them, and curses that lower a resistance.
constexpr HarmElement ClassifyHarm(bool detrimental, RE::ActorValue resistedBy, RE::ActorValue affects)
{
    // The game does not mark every paralysis as harmful, such as the scrib's.
    if (!detrimental && affects != RE::ActorValue::kParalysis) return HarmElement::kNone;
    switch (affects) {
    case RE::ActorValue::kHealth:
    case RE::ActorValue::kMagicka:
    case RE::ActorValue::kStamina:
    case RE::ActorValue::kHealRate:
    case RE::ActorValue::kMagickaRate:
    case RE::ActorValue::kStaminaRate:
    case RE::ActorValue::kHealRateMult:
    case RE::ActorValue::kMagickaRateMult:
    case RE::ActorValue::kStaminaRateMult:
    case RE::ActorValue::kSpeedMult:
    case RE::ActorValue::kParalysis: break;
    default: return HarmElement::kNone;
    }
    switch (resistedBy) {
    case RE::ActorValue::kResistFire: return HarmElement::kFire;
    case RE::ActorValue::kResistFrost: return HarmElement::kFrost;
    case RE::ActorValue::kResistShock: return HarmElement::kShock;
    case RE::ActorValue::kPoisonResist: return HarmElement::kPoison;
    default: return HarmElement::kNone;
    }
}

// What the player fights, moves and recovers with. A resistance is left out: vampires and shifted forms are
// weak to fire as part of what they are. So is a value that only scripts read, which can stand for anything.
constexpr bool IsBodilyValue(RE::ActorValue value)
{
    switch (value) {
    case RE::ActorValue::kHealth:
    case RE::ActorValue::kMagicka:
    case RE::ActorValue::kStamina:
    case RE::ActorValue::kHealRate:
    case RE::ActorValue::kMagickaRate:
    case RE::ActorValue::kStaminaRate:
    case RE::ActorValue::kHealRateMult:
    case RE::ActorValue::kMagickaRateMult:
    case RE::ActorValue::kStaminaRateMult:
    case RE::ActorValue::kSpeedMult:
    case RE::ActorValue::kCarryWeight:
    case RE::ActorValue::kDamageResist:
    case RE::ActorValue::kCriticalChance:
    case RE::ActorValue::kMeleeDamage:
    case RE::ActorValue::kUnarmedDamage:
    case RE::ActorValue::kAttackDamageMult:
    case RE::ActorValue::kWeaponSpeedMult:
    case RE::ActorValue::kLeftWeaponSpeedMultiply:
    case RE::ActorValue::kShoutRecoveryMult:
    case RE::ActorValue::kParalysis: return true;
    default: return IsSkillValue(value);
    }
}

// Tells an affliction from the other abilities on the player, which all stay until something takes them away.
// The magic menu has to list harm in it, or the player could not look it up, and something in it has to weaken
// the body. These need not be the same effect: the line of the Soul Cairn's weakened soul only describes what
// six hidden effects do. One that also lists a benefit is a bargain, such as the Atronach Stone.
class AbilityHarm {
public:
    constexpr void Add(bool detrimental, bool listed, RE::ActorValue affects, float magnitude)
    {
        if (detrimental) {
            listsHarm_ = listsHarm_ || listed;
            weakens_ = weakens_ || (IsBodilyValue(affects) && (magnitude != 0.0f || affects == RE::ActorValue::kParalysis));
        } else {
            listsBenefit_ = listsBenefit_ || listed;
        }
    }
    constexpr bool IsAffliction() const { return listsHarm_ && weakens_ && !listsBenefit_; }

private:
    bool listsHarm_{false};
    bool listsBenefit_{false};
    bool weakens_{false};
};

// Bleeding: health that runs out over seconds without a line in the magic menu. The elements are left out, as the
// player sees those anyway, and so is a single second, which many spells use for one blow.
constexpr bool IsHiddenBleeding(bool detrimental, bool drains, RE::ActorValue resistedBy, RE::ActorValue affects, float duration)
{
    constexpr float kShortest = 2.0f;
    return detrimental && drains && resistedBy == RE::ActorValue::kNone && affects == RE::ActorValue::kHealth && duration >= kShortest;
}

}  // namespace TulliusWidgets
