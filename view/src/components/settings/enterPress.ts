import type { KeyboardEvent as ReactKeyboardEvent } from 'react';

const PRESSED_BY_ENTER = 'button:enabled, input[type="checkbox"]:enabled';

/**
 * Presses the focused button or switch on Enter. A browser does this for buttons on the character
 * that follows the key press, and Prisma UI does not pass that character on: its input handler
 * drops everything below 0x20 except Tab. Space needs no help, it presses on key release.
 */
export function pressFocusedControlOnEnter(event: ReactKeyboardEvent): void {
  // A control that answers Enter itself (a dropdown opening its menu) has prevented the default.
  if (event.key !== 'Enter' || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
  const control = event.target;
  if (!(control instanceof HTMLElement) || !control.matches(PRESSED_BY_ENTER)) return;
  // Keeps an engine that does deliver the character from pressing a second time.
  event.preventDefault();
  // A press can move the focus to another button, which a held key must not press in turn.
  if (!event.repeat) control.click();
}
