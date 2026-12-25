// Behavioral test for src/HarmClassifier.h. Only the order of the skills matters here, as in the real enumeration.
namespace RE {
enum class ActorValue {
    kNone, kHealth, kMagicka, kStamina, kSpeedMult, kCarryWeight, kParalysis,
    kHealRate, kMagickaRate, kStaminaRate, kHealRateMult, kMagickaRateMult, kStaminaRateMult,
    kResistFire, kResistFrost, kResistShock, kPoisonResist, kResistMagic, kResistDisease,
    kMood, kDamageResist, kCriticalChance, kMeleeDamage, kUnarmedDamage, kAttackDamageMult,
    kWeaponSpeedMult, kLeftWeaponSpeedMultiply, kShoutRecoveryMult,
    kOneHanded, kDestruction, kEnchanting,
    kWaterWalking,
    kOneHandedModifier, kEnchantingModifier,
    kOneHandedSkillAdvance, kEnchantingSkillAdvance,
    kDragonSouls,
    kOneHandedPowerModifier, kTwoHandedPowerModifier, kEnchantingPowerModifier
};
}

#include "HarmClassifier.h"

#include <cstdio>
#include <initializer_list>

using TulliusWidgets::AbilityHarm;
using TulliusWidgets::ClassifyHarm;
using TulliusWidgets::HarmElement;
using TulliusWidgets::IsHiddenBleeding;
using TulliusWidgets::IsSkillValue;
using AV = RE::ActorValue;

struct Case {
    const char* what;
    bool detrimental;
    AV resistedBy;
    AV affects;
    HarmElement expected;
};

constexpr bool kHarm = true, kBenefit = false, kListed = true, kHidden = false;

struct Part {
    bool detrimental;
    bool listed;
    AV affects;
    float magnitude;
};

struct AbilityCase {
    const char* what;
    std::initializer_list<Part> parts;
    bool expected;
};

static bool CheckAbilities()
{
    const AbilityCase cases[] = {
        { "Curse of Stendarr", { { kHarm, kListed, AV::kStaminaRateMult, 50 } }, true },
        { "Weakened Soul, whose listed effect only describes the hidden ones",
            { { kHarm, kHidden, AV::kHealRateMult, 80 }, { kHarm, kListed, AV::kHealth, 0 }, { kHarm, kHidden, AV::kHealth, 45 } }, true },
        { "hunger, with a hidden effect that only a script reads",
            { { kHarm, kListed, AV::kMood, 0 }, { kHarm, kHidden, AV::kOneHandedModifier, 10 }, { kBenefit, kHidden, AV::kMood, 0 } }, true },
        { "lasting paralysis", { { kHarm, kListed, AV::kParalysis, 0 } }, true },
        { "Atronach Stone", { { kBenefit, kListed, AV::kMagicka, 50 }, { kHarm, kListed, AV::kMagickaRate, 50 } }, false },
        { "Atronach Stone in the other order", { { kHarm, kListed, AV::kMagickaRate, 50 }, { kBenefit, kListed, AV::kMagicka, 50 } }, false },
        { "a vampire's weakness to fire", { { kHarm, kListed, AV::kResistFire, 50 } }, false },
        { "a vampire's weakness to sunlight at night", { { kHarm, kListed, AV::kNone, 0 } }, false },
        { "a combat stance that is marked harmful", { { kHarm, kListed, AV::kNone, 0 } }, false },
        { "a harm that the magic menu does not list", { { kHarm, kHidden, AV::kSpeedMult, 15 } }, false },
        { "a harm that is resisted in full", { { kHarm, kListed, AV::kSpeedMult, 0 } }, false },
        { "a blessing", { { kBenefit, kListed, AV::kHealth, 25 } }, false },
    };
    for (const auto& test : cases) {
        AbilityHarm harm;
        for (const auto& part : test.parts) harm.Add(part.detrimental, part.listed, part.affects, part.magnitude);
        if (harm.IsAffliction() != test.expected) {
            std::fprintf(stderr, "wrong verdict for: %s\n", test.what);
            return false;
        }
    }
    return true;
}

struct BleedingCase {
    const char* what;
    bool detrimental;
    bool drains;
    AV resistedBy;
    AV affects;
    float duration;
    bool expected;
};

static bool CheckBleeding()
{
    constexpr BleedingCase cases[] = {
        { "bleeding of an axe", true, true, AV::kNone, AV::kHealth, 5, true },
        { "a blow of one second", true, true, AV::kNone, AV::kHealth, 1, false },
        { "a lowered maximum of health", true, false, AV::kNone, AV::kHealth, 60, false },
        { "burning, which the rim shows", true, true, AV::kResistFire, AV::kHealth, 5, false },
        { "stamina that runs out", true, true, AV::kNone, AV::kStamina, 5, false },
        { "healing", false, true, AV::kNone, AV::kHealth, 5, false },
    };
    for (const auto& test : cases) {
        if (IsHiddenBleeding(test.detrimental, test.drains, test.resistedBy, test.affects, test.duration) != test.expected) {
            std::fprintf(stderr, "wrong verdict for: %s\n", test.what);
            return false;
        }
    }
    return true;
}

static bool CheckSkills()
{
    for (const auto value : { AV::kOneHanded, AV::kDestruction, AV::kEnchanting, AV::kEnchantingModifier, AV::kOneHandedSkillAdvance,
             AV::kOneHandedPowerModifier, AV::kTwoHandedPowerModifier, AV::kEnchantingPowerModifier }) {
        if (!IsSkillValue(value)) return false;
    }
    for (const auto value : { AV::kNone, AV::kHealth, AV::kWaterWalking, AV::kDragonSouls }) {
        if (IsSkillValue(value)) return false;
    }
    return true;
}

int main()
{
    if (!CheckAbilities() || !CheckBleeding()) return 1;
    if (!CheckSkills()) {
        std::fputs("wrong skill value\n", stderr);
        return 1;
    }

    // The records are those of Skyrim.esm and its add-ons.
    constexpr Case cases[] = {
        { "fire trap", true, AV::kResistFire, AV::kHealth, HarmElement::kFire },
        { "frost spell", true, AV::kResistFrost, AV::kHealth, HarmElement::kFrost },
        { "frost slow", true, AV::kResistFrost, AV::kSpeedMult, HarmElement::kFrost },
        { "frost breath on stamina", true, AV::kResistFrost, AV::kStamina, HarmElement::kFrost },
        { "lightning on magicka", true, AV::kResistShock, AV::kMagicka, HarmElement::kShock },
        { "spider bite", true, AV::kPoisonResist, AV::kHealth, HarmElement::kPoison },
        { "lurker slime", true, AV::kPoisonResist, AV::kSpeedMult, HarmElement::kPoison },
        { "scrib paralysis, which is not marked harmful", false, AV::kPoisonResist, AV::kParalysis, HarmElement::kPoison },
        { "poison on magicka regeneration", true, AV::kPoisonResist, AV::kMagickaRate, HarmElement::kPoison },
        { "paralysis spell", true, AV::kResistMagic, AV::kParalysis, HarmElement::kNone },
        { "own flame cloak", true, AV::kResistFire, AV::kNone, HarmElement::kNone },
        { "weakness to fire", true, AV::kResistMagic, AV::kResistFire, HarmElement::kNone },
        { "weakness to poison", true, AV::kPoisonResist, AV::kPoisonResist, HarmElement::kNone },
        { "disease", true, AV::kResistDisease, AV::kStamina, HarmElement::kNone },
        { "plain magic damage", true, AV::kResistMagic, AV::kHealth, HarmElement::kNone },
        { "healing that fire resistance would weaken", false, AV::kResistFire, AV::kHealth, HarmElement::kNone },
    };
    for (const auto& test : cases) {
        if (ClassifyHarm(test.detrimental, test.resistedBy, test.affects) != test.expected) {
            std::fprintf(stderr, "wrong element for: %s\n", test.what);
            return 1;
        }
    }
    std::puts("harm_classifier_test: ok");
    return 0;
}
