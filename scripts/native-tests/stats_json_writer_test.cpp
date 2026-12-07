// The native harness compiles a single translation unit.
#include "StatsJsonWriter.cpp"

#include <cstdio>
#include <string_view>
#include <utility>

using TulliusWidgets::JsonUtils::TryReadUIntMember;
using TulliusWidgets::JsonUtils::detail::FindMemberToken;
using TulliusWidgets::StatsCollectorInternal::StatsJsonWriter;
using TulliusWidgets::StatsCollectorInternal::StatsPayload;

int main()
{
    StatsPayload payload{};
    payload.playerInfo.health = 167.6f;
    payload.playerInfo.magicka = 74.25f;
    payload.playerInfo.stamina = 190.0f;
    payload.playerInfo.playtimeHours = 9.75;
    payload.playerInfo.healthMax = 280.0f;
    payload.playerInfo.magickaMax = 115.5f;
    payload.playerInfo.staminaMax = 236.0f;

    StatsJsonWriter writer;
    const auto json = writer.Build(payload);
    if (TryReadUIntMember(json, { "schemaVersion" }) != 1u) {
        std::fprintf(stderr, "Expected stats schema version 1 in valid JSON\n");
        return 1;
    }

    const std::pair<std::string_view, std::string_view> expected[] = {
        { "health", "167.60" },
        { "magicka", "74.25" },
        { "stamina", "190.00" },
        { "playtimeHours", "9.75" },
        { "healthMax", "280.00" },
        { "magickaMax", "115.50" },
        { "staminaMax", "236.00" },
    };
    for (const auto& [key, value] : expected) {
        const auto actual = FindMemberToken(json, { "playerInfo", key }).value_or("<missing>");
        if (actual != value) {
            std::fprintf(stderr, "playerInfo.%.*s: expected %.*s, got %.*s\n",
                static_cast<int>(key.size()), key.data(),
                static_cast<int>(value.size()), value.data(),
                static_cast<int>(actual.size()), actual.data());
            return 1;
        }
    }

    std::puts("stats_json_writer_test: ok");
    return 0;
}
