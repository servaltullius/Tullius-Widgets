#pragma once

#include "GameBarRules.h"

// Hides the game's health, magicka and stamina bars while the widgets show their own. Call from the
// game thread; the HUD movie is changed in an interface task.
namespace TulliusWidgets::GameBars {

void SetReplaced(GameBarRules::BarMask bars);
// Told "magicka" or "stamina" when the game would blink a bar that is hidden: the player lacks what
// an action needs.
void SetBlinkListener(void (*listener)(const char* bar));
void NoteViewShown();
void NoteViewHidden();
// Hides or gives back what changed since the last call: the game makes a new HUD movie on each
// load, and other mods set the same bars.
void Refresh();

}  // namespace TulliusWidgets::GameBars
