#include "WidgetBootstrap.h"

#include <utility>

namespace TulliusWidgets::WidgetBootstrap {
namespace {

Callbacks g_callbacks{};

template <class Fn>
void DispatchToGameThread(Fn&& fn)
{
    if (auto* taskInterface = SKSE::GetTaskInterface()) {
        taskInterface->AddTask(std::forward<Fn>(fn));
        return;
    }
    std::forward<Fn>(fn)();
}

void OnViewDomReady(PrismaView view)
{
    const auto callbacks = g_callbacks;
    DispatchToGameThread([view, callbacks]() {
        logger::info("TulliusWidgets view ready (id: {})", view);

        if (callbacks.setView) {
            callbacks.setView(view);
        }
        if (callbacks.setViewDomReady) {
            callbacks.setViewDomReady(true);
        }
        if (callbacks.sendRuntimeDiagnostics) {
            callbacks.sendRuntimeDiagnostics();
        }
        if (callbacks.sendHUDColor) {
            callbacks.sendHUDColor();
        }
        if (callbacks.sendSettings) {
            callbacks.sendSettings(false);
        }
        if (callbacks.sendStatsForced) {
            callbacks.sendStatsForced();
        }
    });
}

}  // namespace

bool InitializeOnDataLoaded(PRISMA_UI_API::IVPrismaUI1*& prismaUI, const Callbacks& callbacks)
{
    g_callbacks = callbacks;

    prismaUI = nullptr;
    prismaUI = static_cast<PRISMA_UI_API::IVPrismaUI1*>(
        PRISMA_UI_API::RequestPluginAPI(PRISMA_UI_API::InterfaceVersion::V1));
    if (!prismaUI) {
        logger::error("Failed to initialize PrismaUI API. Is PrismaUI installed?");
        return false;
    }

    logger::info("PrismaUI API initialized");

    if (g_callbacks.setViewDomReady) {
        g_callbacks.setViewDomReady(false);
    }

    const auto createdView = prismaUI->CreateView("TulliusWidgets/index.html", OnViewDomReady);
    if (g_callbacks.setView) {
        g_callbacks.setView(createdView);
    }

    if (!g_callbacks.isViewReady || !g_callbacks.isViewReady()) {
        logger::error("Failed to create TulliusWidgets view. Widget initialization aborted.");
        if (g_callbacks.setView) {
            g_callbacks.setView(0);
        }
        if (g_callbacks.setViewDomReady) {
            g_callbacks.setViewDomReady(false);
        }
        return false;
    }

    if (g_callbacks.hideView) {
        g_callbacks.hideView();
    }
    if (g_callbacks.sendRuntimeDiagnostics) {
        g_callbacks.sendRuntimeDiagnostics();
    }
    if (g_callbacks.registerJsListeners) {
        g_callbacks.registerJsListeners();
    }
    if (g_callbacks.registerEventSinks) {
        g_callbacks.registerEventSinks();
    }
    if (g_callbacks.startHeartbeat) {
        g_callbacks.startHeartbeat();
    }
    if (g_callbacks.registerHotkeys) {
        g_callbacks.registerHotkeys();
    }

    return true;
}

void SyncOnGameLoaded(const Callbacks& callbacks)
{
    if (callbacks.setGameLoaded) {
        callbacks.setGameLoaded(true);
    }

    // The page still holds the values of the game that was left, and the first stats of this one wait
    // until the menus are gone.
    if (callbacks.clearStats) {
        callbacks.clearStats();
    }

    const bool shown = callbacks.showView && callbacks.showView();
    if (shown) {
        if (callbacks.sendRuntimeDiagnostics) {
            callbacks.sendRuntimeDiagnostics();
        }
        if (callbacks.sendHUDColor) {
            callbacks.sendHUDColor();
        }
        if (callbacks.sendSettings) {
            callbacks.sendSettings(true);
        }
        if (callbacks.sendStatsForced) {
            callbacks.sendStatsForced();
        }
    } else {
        logger::warn("View not ready on game load; skipping initial UI sync");
    }

    logger::info("Game loaded - widgets visible");
}

}  // namespace TulliusWidgets::WidgetBootstrap
