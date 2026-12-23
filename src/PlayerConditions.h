#pragma once

#include "HarmElement.h"
#include <cstdint>

namespace TulliusWidgets {

struct PlayerConditions {
    bool burning{false};
    bool chilled{false};
    bool poisoned{false};
    std::uint32_t diseases{0};      // different diseases, as a cure removes them
    std::uint32_t vampireStage{0};  // 0: no vampire, 1: just fed, up to 4: starved
};

PlayerConditions CollectPlayerConditions(RE::PlayerCharacter* player);

// False for effects whose conditions do not hold right now and for those already on their way out.
bool IsEffectWorking(const RE::ActiveEffect* effect);
HarmElement GetHarmElement(const RE::ActiveEffect* effect);

}  // namespace TulliusWidgets
