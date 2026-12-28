#pragma once

#include <chrono>
#include <functional>
#include <string>

namespace TulliusWidgets::WidgetRuntime {

struct Callbacks {
    std::function<bool()> isInteropReady;
    std::function<bool()> hasViewFocus;
    std::function<std::string()> collectStatsJson;
    std::function<bool(const char*, const char*)> interopCall;
    std::function<bool()> showView;
    std::function<void()> hideView;
    std::function<void(std::function<void()>)> queueGameTask;
    /** Runs on the game thread at a heartbeat while the view is shown and no menu hides it. */
    std::function<void()> onVisibleHeartbeat;
};

void Initialize(const Callbacks& callbacks);
bool IsGameLoaded();
void SetGameLoaded(bool loaded);
/** With true, no stats are sent until the player stands in the world of the new game. */
void HoldStatsUntilInWorld(bool hold);
void ScheduleStatsUpdateAfter(std::chrono::milliseconds delay);
void RequestStatsDispatch(bool force);
void RequestVisibilityCheck();
void NoteViewHidden();
void NoteViewShown();
void StartHeartbeat();

}  // namespace TulliusWidgets::WidgetRuntime
