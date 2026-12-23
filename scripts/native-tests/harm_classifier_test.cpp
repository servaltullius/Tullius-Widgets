// Behavioral test for src/HarmClassifier.h. The numbers of the real enumeration do not matter here.
namespace RE {
enum class ActorValue {
    kNone, kHealth, kMagicka, kStamina, kSpeedMult, kCarryWeight, kParalysis,
    kHealRate, kMagickaRate, kStaminaRate, kHealRateMult, kMagickaRateMult, kStaminaRateMult,
    kResistFire, kResistFrost, kResistShock, kPoisonResist, kResistMagic, kResistDisease
};
}

#include "HarmClassifier.h"

#include <cstdio>

using TulliusWidgets::ClassifyHarm;
using TulliusWidgets::HarmElement;
using AV = RE::ActorValue;

struct Case {
    const char* what;
    bool detrimental;
    AV resistedBy;
    AV affects;
    HarmElement expected;
};

int main()
{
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
