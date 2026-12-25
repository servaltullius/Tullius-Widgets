#pragma once

#include "HarmElement.h"
#include <cstdint>
#include <string>
#include <vector>

namespace TulliusWidgets {

// A harmful ability on the player: a curse, an addiction or hunger. It has no time at which it ends.
struct Affliction {
    std::uint32_t formId{0};
    std::string name;
};

struct PlayerConditions {
    bool burning{false};
    bool chilled{false};
    bool poisoned{false};
    std::uint32_t diseases{0};      // different diseases, as a cure removes them
    std::uint32_t vampireStage{0};  // 0: no vampire, 1: just fed, up to 4: starved
    std::vector<Affliction> afflictions{};
};

PlayerConditions CollectPlayerConditions(RE::PlayerCharacter* player);

// False for effects whose conditions do not hold right now and for those already on their way out.
bool IsEffectWorking(const RE::ActiveEffect* effect);
HarmElement GetHarmElement(const RE::ActiveEffect* effect);
bool IsHiddenBleeding(const RE::ActiveEffect* effect);

}  // namespace TulliusWidgets
