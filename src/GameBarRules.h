#pragma once

#include <cmath>
#include <cstdint>
#include <optional>
#include <string_view>

// When the game's own health, magicka and stamina bars are hidden, and what is written to do it.
// Kept free of game types so scripts/game-bars.native.test.mjs can run it.
namespace TulliusWidgets::GameBarRules {

using BarMask = std::uint8_t;
inline constexpr BarMask kHealth = 1 << 0;
inline constexpr BarMask kMagicka = 1 << 1;
inline constexpr BarMask kStamina = 1 << 2;

// Reads the page's list of bars it stands in for ("health,stamina"); names it does not know are skipped.
[[nodiscard]] constexpr BarMask ParseBars(std::string_view names) noexcept
{
    BarMask bars = 0;
    while (!names.empty()) {
        const auto name = names.substr(0, names.find(','));
        if (name == "health") bars |= kHealth;
        if (name == "magicka") bars |= kMagicka;
        if (name == "stamina") bars |= kStamina;
        names.remove_prefix(name.size() < names.size() ? name.size() + 1 : names.size());
    }
    return bars;
}

// A menu that takes the whole HUD away hides the widgets first and switches the bars off a moment
// later. Waiting this long before giving the bars back keeps them from flashing in between.
inline constexpr std::int64_t kReturnDelayMs = 200;

// viewHiddenForMs is empty while the widgets are on the screen. gameShowsBar is the clip's own
// visibility, which the game sets per HUD mode: off in the inventory, on in the favorites menu.
[[nodiscard]] constexpr bool ShouldHide(
    bool replaced, std::optional<std::int64_t> viewHiddenForMs, bool gameShowsBar) noexcept
{
    return replaced && (!viewHiddenForMs || *viewHiddenForMs < kReturnDelayMs || !gameShowsBar);
}

// The alpha of a bar hidden by this plugin: 1/256, too faint to see but told apart from the 0 or 100
// another mod may set. The HUD movie itself then says whether the bar is hidden by us, so nothing
// goes stale when the game makes a new movie.
inline constexpr double kHiddenAlpha = 100.0 / 256.0;

[[nodiscard]] inline bool IsHidden(double alpha) noexcept
{
    return std::abs(alpha - kHiddenAlpha) < 0.01;
}

// Remembers one bar's alpha while it is hidden.
class AlphaKeeper {
public:
    // The alpha to write now, or nothing when the bar already is as wanted.
    [[nodiscard]] std::optional<double> Next(double alpha, bool hide) noexcept
    {
        if (IsHidden(alpha) == hide) return std::nullopt;
        if (!hide) return gameAlpha_;
        gameAlpha_ = alpha;
        return kHiddenAlpha;
    }

private:
    double gameAlpha_{ 100.0 };
};

}  // namespace TulliusWidgets::GameBarRules
