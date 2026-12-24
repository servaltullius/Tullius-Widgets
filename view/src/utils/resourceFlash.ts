import { BRIDGE_HANDLERS } from '../constants/bridge';
import { registerDualBridgeHandler } from './bridge';

const FLASH_CLASS = 'tw-resource-flash';

/**
 * Blinks this mod's bar. The game blinks its own when an action needs more magicka or stamina than
 * is left; the plugin passes that on for a bar it has hidden.
 */
function flashResource(bar: string): void {
  if (bar !== 'magicka' && bar !== 'stamina') return;
  const drawn = document.querySelectorAll<HTMLElement>(`[data-resource="${bar}"], [data-widget-item-id="player.${bar}"] > *`);
  for (const element of Array.from(drawn)) {
    // Taking the class off and measuring starts the animation again when the last one has not ended.
    element.classList.remove(FLASH_CLASS);
    void element.offsetWidth;
    element.classList.add(FLASH_CLASS);
  }
}

export function registerResourceFlash(): () => void {
  return registerDualBridgeHandler(BRIDGE_HANDLERS.flashResource, flashResource);
}
