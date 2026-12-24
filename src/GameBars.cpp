#include "GameBars.h"

#include <array>
#include <atomic>
#include <chrono>

namespace TulliusWidgets::GameBars {
namespace {

using namespace GameBarRules;

// The clips keep these names in the vanilla HUD, SkyHUD and the HUDs built on it. Their own alpha is
// free to use: the game fades what is inside them, TrueHUD switches those inner clips off, and each
// HUD mode sets _visible.
struct GameBar {
    BarMask bit;
    const char* name;
    const char* alpha;
    const char* visible;
    // The HUD's object that blinks the bar; the game never blinks health.
    const char* meter;
    AlphaKeeper keeper{};
    bool blinkRouted{ false };
};

// Used by interface tasks only.
std::array<GameBar, 3> g_bars{ {
    { kHealth, "health", "_root.HUDMovieBaseInstance.Health._alpha", "_root.HUDMovieBaseInstance.Health._visible", nullptr },
    { kMagicka, "magicka", "_root.HUDMovieBaseInstance.Magica._alpha", "_root.HUDMovieBaseInstance.Magica._visible",
        "_root.HUDMovieBaseInstance.MagickaMeter" },
    { kStamina, "stamina", "_root.HUDMovieBaseInstance.Stamina._alpha", "_root.HUDMovieBaseInstance.Stamina._visible",
        "_root.HUDMovieBaseInstance.StaminaMeter" },
} };
bool g_missingReported = false;

std::atomic<BarMask> g_replaced{ 0 };
std::atomic<BarMask> g_hidden{ 0 };
// 0 while the widgets are on the screen.
std::atomic<std::int64_t> g_viewHiddenSinceMs{ 1 };

std::atomic<void (*)(const char*)> g_blinkListener{ nullptr };

std::int64_t SteadyNowMs()
{
    return std::chrono::duration_cast<std::chrono::milliseconds>(
               std::chrono::steady_clock::now().time_since_epoch())
        .count();
}

class BlinkHandler final : public RE::GFxFunctionHandler {
public:
    void Call(Params& params) override
    {
        if (auto* listener = g_blinkListener.load(std::memory_order_acquire)) {
            listener(static_cast<const char*>(params.userData));
        }
    }
};

// A hidden bar's blink goes to the listener. The function is set on the meter object itself, over the
// one of its class, so removing it brings the HUD's own back.
void RouteBlink(RE::GFxMovieView& movie, const GameBar& bar, bool toListener)
{
    RE::GFxValue meter;
    if (!bar.meter || !movie.GetVariable(&meter, bar.meter) || !meter.IsObject()) return;
    if (!toListener) {
        meter.DeleteMember("StartBlinking");
        return;
    }
    // Kept until the process ends: the game's memory it lives in is gone when static objects are destroyed.
    static auto* const handler = new BlinkHandler();
    RE::GFxValue function;
    movie.CreateFunction(&function, handler, const_cast<char*>(bar.name));
    meter.SetMember("StartBlinking", function);
}

void Apply()
{
    auto* ui = RE::UI::GetSingleton();
    const auto hud = ui ? ui->GetMenu(RE::HUDMenu::MENU_NAME) : nullptr;
    const auto movie = hud ? hud->uiMovie : nullptr;
    if (!movie) {
        g_hidden.store(0, std::memory_order_release);
        return;
    }

    const auto replaced = g_replaced.load(std::memory_order_acquire);
    const auto hiddenSince = g_viewHiddenSinceMs.load(std::memory_order_acquire);
    const auto viewHiddenFor = hiddenSince == 0 ? std::nullopt : std::optional(SteadyNowMs() - hiddenSince);
    BarMask hidden = 0;
    for (auto& bar : g_bars) {
        RE::GFxValue alpha;
        RE::GFxValue visible;
        if (!movie->GetVariable(&alpha, bar.alpha) || !alpha.IsNumber()
            || !movie->GetVariable(&visible, bar.visible) || !visible.IsBool()) {
            if (!std::exchange(g_missingReported, true)) {
                logger::warn("This HUD has no {}; the game's bars cannot be hidden", bar.alpha);
            }
            continue;
        }
        const bool hide = ShouldHide((replaced & bar.bit) != 0, viewHiddenFor, visible.GetBool());
        const auto next = bar.keeper.Next(alpha.GetNumber(), hide);
        if (next) {
            movie->SetVariable(bar.alpha, RE::GFxValue(*next), RE::GFxMovie::SetVarType::kNormal);
        }
        // A HUD that was built anew needs the alpha again and has lost the function too. Without a write
        // the bar can still have come back: another mod changed its alpha just before.
        if (next || hide != bar.blinkRouted) {
            RouteBlink(*movie, bar, hide);
            bar.blinkRouted = hide;
        }
        if (hide) hidden |= bar.bit;
    }
    g_hidden.store(hidden, std::memory_order_release);
}

}  // namespace

void SetReplaced(BarMask bars)
{
    if (g_replaced.exchange(bars, std::memory_order_acq_rel) == bars) return;
    logger::info("Game bars replaced by the widgets: health={}, magicka={}, stamina={}",
        (bars & kHealth) != 0, (bars & kMagicka) != 0, (bars & kStamina) != 0);
    Refresh();
}

void SetBlinkListener(void (*listener)(const char* bar))
{
    g_blinkListener.store(listener, std::memory_order_release);
}

void NoteViewShown()
{
    g_viewHiddenSinceMs.store(0, std::memory_order_release);
    Refresh();
}

void NoteViewHidden()
{
    // Hiding is repeated while a menu stays open: the first time counts.
    std::int64_t shown = 0;
    g_viewHiddenSinceMs.compare_exchange_strong(shown, SteadyNowMs(), std::memory_order_acq_rel);
    Refresh();
}

void Refresh()
{
    // A player who never asks for this has the HUD left alone.
    if (g_replaced.load(std::memory_order_acquire) == 0 && g_hidden.load(std::memory_order_acquire) == 0) return;
    if (const auto* tasks = SKSE::GetTaskInterface()) {
        tasks->AddUITask(&Apply);
    }
}

}  // namespace TulliusWidgets::GameBars
