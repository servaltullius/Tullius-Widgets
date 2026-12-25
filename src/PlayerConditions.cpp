#include "PlayerConditions.h"
#include "HarmClassifier.h"
#include <algorithm>
#include <vector>

namespace TulliusWidgets {

bool IsEffectWorking(const RE::ActiveEffect* effect)
{
    return effect && effect->GetBaseObject()
        && effect->flags.none(RE::ActiveEffect::Flag::kInactive, RE::ActiveEffect::Flag::kDispelled);
}

HarmElement GetHarmElement(const RE::ActiveEffect* effect)
{
    const auto* baseEffect = effect ? effect->GetBaseObject() : nullptr;
    if (!baseEffect) return HarmElement::kNone;
    // Someone immune still gets the effect, but nothing comes of it. Paralysis has no magnitude to begin with.
    if (effect->magnitude == 0.0f && baseEffect->data.primaryAV != RE::ActorValue::kParalysis) return HarmElement::kNone;
    return ClassifyHarm(baseEffect->IsDetrimental(), baseEffect->data.resistVariable, baseEffect->data.primaryAV);
}

bool IsHiddenBleeding(const RE::ActiveEffect* effect)
{
    const auto* baseEffect = effect ? effect->GetBaseObject() : nullptr;
    if (!baseEffect || effect->magnitude == 0.0f) return false;
    using Flag = RE::EffectSetting::EffectSettingData::Flag;
    // With the recover flag the health comes back at the end, so it is not lost.
    const bool drains = baseEffect->GetArchetype() == RE::EffectSetting::Archetype::kValueModifier
        && baseEffect->data.flags.none(Flag::kRecover);
    return IsHiddenBleeding(baseEffect->IsDetrimental(), drains, baseEffect->data.resistVariable, baseEffect->data.primaryAV,
        effect->duration);
}

// The vanilla quest script keeps the stage, and the vampire overhauls build on that script.
static std::uint32_t ReadVampireStage()
{
    constexpr RE::FormID kPlayerVampireQuest = 0x000EAFD5;
    static const RE::BSFixedString kStatus{ "VampireStatus" };

    const auto* quest = RE::TESForm::LookupByID<RE::TESQuest>(kPlayerVampireQuest);
    auto* vm = RE::BSScript::Internal::VirtualMachine::GetSingleton();
    auto* policy = vm ? vm->GetObjectHandlePolicy() : nullptr;
    if (!quest || !policy) return 0;

    RE::BSTSmartPointer<RE::BSScript::Object> script;
    const auto handle = policy->GetHandleForObject(quest->GetFormType(), quest);
    if (!vm->FindBoundObject(handle, "PlayerVampireQuestScript", script) || !script) return 0;
    const auto* status = script->GetProperty(kStatus);
    return status && status->IsInt() ? static_cast<std::uint32_t>(std::clamp(status->GetSInt(), 0, 9)) : 0u;
}

static bool IsListed(const RE::EffectSetting* baseEffect)
{
    return baseEffect->data.flags.none(RE::EffectSetting::EffectSettingData::Flag::kHideInUI);
}

struct WorkingAbility {
    const RE::MagicItem* spell;
    AbilityHarm harm;
    const char* listedHarm;  // for the few abilities without a name of their own
};

static std::vector<Affliction> NameAfflictions(const std::vector<WorkingAbility>& abilities)
{
    std::vector<Affliction> out;
    for (const auto& [spell, harm, listedHarm] : abilities) {
        if (!harm.IsAffliction()) continue;
        const char* name = spell->GetName();
        if (!name || name[0] == '\0') name = listedHarm;
        if (name && name[0] != '\0') out.push_back({ static_cast<std::uint32_t>(spell->GetFormID()), name });
    }
    return out;
}

PlayerConditions CollectPlayerConditions(RE::PlayerCharacter* player)
{
    PlayerConditions out{};
    auto* magicTarget = player ? player->AsMagicTarget() : nullptr;
    auto* activeEffects = magicTarget ? magicTarget->GetActiveEffectList() : nullptr;
    if (!activeEffects) return out;

    std::vector<const RE::MagicItem*> diseases;
    std::vector<WorkingAbility> abilities;
    for (const auto* effect : *activeEffects) {
        if (!IsEffectWorking(effect)) continue;
        switch (GetHarmElement(effect)) {
        case HarmElement::kFire: out.burning = true; break;
        case HarmElement::kFrost: out.chilled = true; break;
        case HarmElement::kPoison: out.poisoned = true; break;
        case HarmElement::kShock:
        case HarmElement::kNone: break;
        }
        const auto* spell = effect->spell;
        if (!spell) continue;
        const auto* baseEffect = effect->GetBaseObject();
        // One disease has several effects. Without any in the magic menu the player could not look it up.
        if (spell->GetSpellType() == RE::MagicSystem::SpellType::kDisease && IsListed(baseEffect)
            && std::ranges::find(diseases, spell) == diseases.end()) {
            diseases.push_back(spell);
        }
        if (spell->GetSpellType() == RE::MagicSystem::SpellType::kAbility) {
            auto ability = std::ranges::find(abilities, spell, &WorkingAbility::spell);
            if (ability == abilities.end()) ability = abilities.insert(ability, { spell, {}, nullptr });
            const bool harmful = baseEffect->IsDetrimental(), listed = IsListed(baseEffect);
            ability->harm.Add(harmful, listed, baseEffect->data.primaryAV, effect->magnitude);
            if (harmful && listed && !ability->listedHarm) ability->listedHarm = baseEffect->GetFullName();
        }
    }
    out.diseases = static_cast<std::uint32_t>(diseases.size());
    out.vampireStage = ReadVampireStage();
    out.afflictions = NameAfflictions(abilities);
    return out;
}

}  // namespace TulliusWidgets
