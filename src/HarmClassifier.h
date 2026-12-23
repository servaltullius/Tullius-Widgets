#pragma once

#include "HarmElement.h"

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

}  // namespace TulliusWidgets
