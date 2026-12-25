#pragma once

namespace TulliusWidgets {

// The engine lists its 18 skills four times in the same order: the skill, what is added to it, how fast it is
// learned and how strong it is. Potions that fortify a skill work on the last one.
constexpr bool IsSkillValue(RE::ActorValue value)
{
    using AV = RE::ActorValue;
    const auto within = [value](AV first, AV last) { return value >= first && value <= last; };
    return within(AV::kOneHanded, AV::kEnchanting) || within(AV::kOneHandedModifier, AV::kEnchantingModifier)
        || within(AV::kOneHandedSkillAdvance, AV::kEnchantingSkillAdvance)
        || within(AV::kOneHandedPowerModifier, AV::kEnchantingPowerModifier);
}

}  // namespace TulliusWidgets
