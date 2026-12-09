import type { SettingsStateMessage } from '../types/settingsSync';

let generation = 0;

export function sendSettingsFile(body: string, gen = ++generation) {
  generation = Math.max(generation, gen);
  sendSettingsState({ gen, kind: 'file', external: false, body });
}

export function repeatSettingsFile(body: string) {
  sendSettingsFile(body, generation);
}

export function sendMissingSettings() {
  sendSettingsState({ gen: ++generation, kind: 'missing', external: false });
}

export function sendSettingsState(message: SettingsStateMessage) {
  window.settingsState?.(JSON.stringify(message));
}
