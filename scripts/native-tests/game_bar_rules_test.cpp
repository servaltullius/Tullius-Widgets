// Behavioral test for src/GameBarRules.h. Built and run by
// scripts/game-bars.native.test.mjs with the host C++ compiler.

#include "GameBarRules.h"

#include <cmath>
#include <cstdio>
#include <optional>
#include <random>

using namespace TulliusWidgets::GameBarRules;

namespace {

int g_failures = 0;

void Check(bool condition, const char* expression, int line)
{
    if (!condition) {
        std::fprintf(stderr, "FAILED line %d: %s\n", line, expression);
        ++g_failures;
    }
}

#define CHECK(expr) Check((expr), #expr, __LINE__)

bool Same(double a, double b)
{
    return std::abs(a - b) < 0.001;
}

void ReadsTheBarsThePageNames()
{
    CHECK(ParseBars("") == 0);
    CHECK(ParseBars("health") == kHealth);
    CHECK(ParseBars("health,magicka,stamina") == (kHealth | kMagicka | kStamina));
    CHECK(ParseBars("stamina,health") == (kStamina | kHealth));
    // Whole names only: a page newer than the plugin may name something else.
    CHECK(ParseBars("health2,xmagicka,oxygen") == 0);
    CHECK(ParseBars("oxygen,magicka,") == kMagicka);
}

void HidesOnlyWhatIsReplaced()
{
    const std::optional<std::int64_t> shown;
    CHECK(ShouldHide(true, shown, true));
    CHECK(ShouldHide(true, shown, false));
    CHECK(!ShouldHide(false, shown, true));
    CHECK(!ShouldHide(false, shown, false));
}

void GivesTheBarBackInMenusThatKeepIt()
{
    // The favorites menu hides the widgets but leaves the game's bars on.
    CHECK(ShouldHide(true, 0, true));
    CHECK(ShouldHide(true, kReturnDelayMs - 1, true));
    CHECK(!ShouldHide(true, kReturnDelayMs, true));
    // The inventory takes the bars off by itself. Giving them back there would show them for a
    // moment when it closes.
    CHECK(ShouldHide(true, kReturnDelayMs, false));
    CHECK(ShouldHide(true, 60'000, false));
}

void WritesOnlyWhenSomethingChanges()
{
    AlphaKeeper keeper;
    CHECK(!keeper.Next(100.0, false));
    const auto hidden = keeper.Next(80.0, true);
    CHECK(hidden && IsHidden(*hidden) && *hidden < 0.5);
    CHECK(!keeper.Next(*hidden, true));
    const auto back = keeper.Next(*hidden, false);
    CHECK(back && Same(*back, 80.0));
    CHECK(!keeper.Next(*back, false));
}

void SurvivesTheEnginesRounding()
{
    // Flash keeps alpha in 256ths; the engine may hand the value back that way or as a float.
    const double coarse = std::round(kHiddenAlpha * 2.56) / 2.56;
    const double single = static_cast<double>(static_cast<float>(kHiddenAlpha / 100.0) * 100.0F);
    CHECK(IsHidden(coarse));
    CHECK(IsHidden(single));
    CHECK(!IsHidden(0.0));
    CHECK(!IsHidden(1.0));
    CHECK(!IsHidden(100.0));
}

// Another mod may set the same value at any time. Whatever the order, a hidden bar is hidden after
// each pass, and a bar given back shows what that mod (or the game) asked for last.
void NeverLosesWhatOthersSet()
{
    std::mt19937 random(20261224);
    std::uniform_int_distribution<int> choice(0, 3);
    std::uniform_int_distribution<int> percent(0, 100);
    for (int run = 0; run < 2'000; ++run) {
        AlphaKeeper keeper;
        double alpha = 100.0;
        double asked = 100.0;
        for (int step = 0; step < 40; ++step) {
            if (choice(random) == 0) alpha = asked = percent(random);
            // A new HUD movie starts over.
            if (choice(random) == 0 && percent(random) < 10) alpha = asked = 100.0;
            const bool hide = choice(random) < 2;
            if (const auto next = keeper.Next(alpha, hide)) alpha = *next;
            CHECK(hide ? IsHidden(alpha) : Same(alpha, asked));
            CHECK(!keeper.Next(alpha, hide));
            if (g_failures > 0) return;
        }
    }
}

}  // namespace

int main()
{
    ReadsTheBarsThePageNames();
    HidesOnlyWhatIsReplaced();
    GivesTheBarBackInMenusThatKeepIt();
    WritesOnlyWhenSomethingChanges();
    SurvivesTheEnginesRounding();
    NeverLosesWhatOthersSet();
    if (g_failures > 0) return 1;
    std::puts("game_bar_rules_test: ok");
    return 0;
}
