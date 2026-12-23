#pragma once

#include <cstdint>

namespace TulliusWidgets {

// What a harmful effect is made of, told by the resistance that weakens it.
enum class HarmElement : std::uint8_t { kNone, kFire, kFrost, kShock, kPoison };

constexpr const char* HarmElementName(HarmElement element)
{
    switch (element) {
    case HarmElement::kFire: return "fire";
    case HarmElement::kFrost: return "frost";
    case HarmElement::kShock: return "shock";
    case HarmElement::kPoison: return "poison";
    case HarmElement::kNone: break;
    }
    return "none";
}

}  // namespace TulliusWidgets
