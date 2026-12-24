// @vitest-environment jsdom
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { defaultSettings } from '../../data/defaultSettings';
import { updateValueByPath } from '../../hooks/settingsShared';
import type { WidgetSettings } from '../../types/settings';
import { GeneralTabSections } from './SettingsTabSections';

const HUD_COLOR = '#ffffff';
const inputType = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'type')!;

let container: HTMLDivElement;
let root: Root;
let saved: string[];
const actEnvironment = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean };

function ClassicDisplaySettings({ accentColor }: { accentColor: string }) {
  const [settings, setSettings] = useState<WidgetSettings>(() => ({
    ...defaultSettings,
    general: { ...defaultSettings.general, hudStyle: 'classic', accentColor },
  }));
  return (
    <GeneralTabSections
      lang="en"
      settings={settings}
      selectedLanguage="en"
      effectiveVisible
      accentColor={settings.general.accentColor || HUD_COLOR}
      availableLanguages={[]}
      onUpdate={(path, value) => {
        if (path === 'general.accentColor') saved.push(value as string);
        setSettings(current => updateValueByPath(current, path, value));
      }}
    />
  );
}

async function show(accentColor = '') {
  await act(async () => root.render(<ClassicDisplaySettings accentColor={accentColor} />));
}

const lastSaved = () => saved[saved.length - 1];
const swatches = () => container.querySelector<HTMLElement>('.tw-p-swatches')!;
const customButton = () => Array.from(swatches().querySelectorAll('button')).find(button => button.textContent?.includes('Custom'))!;
const slider = (name: string) => container.querySelector<HTMLInputElement>(`input[type="range"][aria-label="${name}"]`)!;

async function enter(input: HTMLInputElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

async function openPicker(accentColor?: string) {
  await show(accentColor);
  await act(async () => customButton().click());
}

describe('classic accent colour', () => {
  beforeEach(() => {
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
    // The game's engine has no colour input and makes a text box of it.
    Object.defineProperty(HTMLInputElement.prototype, 'type', {
      ...inputType,
      set(value: string) { inputType.set!.call(this, value === 'color' ? 'text' : value); },
    });
    saved = [];
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    Object.defineProperty(HTMLInputElement.prototype, 'type', inputType);
    delete actEnvironment.IS_REACT_ACT_ENVIRONMENT;
  });

  it('saves only colours, whatever is pressed, typed or dragged', async () => {
    await show();
    for (const button of swatches().querySelectorAll('button')) await act(async () => button.click());
    const inputs = [
      ...swatches().querySelectorAll('input'),
      ...container.querySelectorAll<HTMLInputElement>('.tw-p-sub input[type="range"]'),
    ];
    expect(inputs.length).toBeGreaterThan(0);
    for (const input of inputs) {
      for (const value of [`${input.value}a`, '', '#12', 'red', '0', '1', '37', '100', '250', '360', '9999', '-5']) await enter(input, value);
    }
    expect(saved.filter(color => color !== '' && !/^#[0-9a-f]{6}$/.test(color))).toEqual([]);
    expect(saved.length).toBeGreaterThan(20);
  });

  it('picks a colour with the hue, saturation and brightness sliders', async () => {
    await openPicker('#cc6666');
    await enter(slider('Hue'), '210');
    expect(lastSaved()).toBe('#6699cc');
    await enter(slider('Saturation'), '100');
    expect(lastSaved()).toBe('#0066cc');
    await enter(slider('Brightness'), '100');
    expect(lastSaved()).toBe('#0080ff');
  });

  it('opens on the colour in use and changes nothing until a slider moves', async () => {
    await openPicker('#6699cc');
    expect(['Hue', 'Saturation', 'Brightness'].map(name => slider(name).value)).toEqual(['210', '50', '80']);
    expect(saved).toEqual([]);
    await act(async () => customButton().click());
    expect(slider('Hue')).toBeNull();
    expect(saved).toEqual([]);
  });

  it('shows a colour as soon as the hue moves on the white HUD colour', async () => {
    await openPicker('');
    await enter(slider('Hue'), '120');
    expect(saved).toEqual(['#80ff80']);
  });

  it('shows a colour as soon as the hue or the saturation moves on black', async () => {
    await openPicker('#000000');
    await enter(slider('Hue'), '210');
    expect(saved).toEqual(['#6699cc']);
    await enter(slider('Brightness'), '0');
    await enter(slider('Saturation'), '100');
    expect(lastSaved()).toBe('#0066cc');
  });

  it('keeps the hue while the colour passes through grey and black', async () => {
    await openPicker('#6699cc');
    await enter(slider('Saturation'), '0');
    expect(lastSaved()).toBe('#cccccc');
    expect(slider('Hue').value).toBe('210');
    await enter(slider('Saturation'), '50');
    expect(lastSaved()).toBe('#6699cc');
    await enter(slider('Brightness'), '0');
    await enter(slider('Brightness'), '80');
    expect(lastSaved()).toBe('#6699cc');
  });

  it('follows a preset picked while the sliders are open', async () => {
    await openPicker('#6699cc');
    expect(customButton().getAttribute('aria-pressed')).toBe('false');
    await enter(slider('Hue'), '211');
    expect(customButton().getAttribute('aria-pressed')).toBe('true');
    await act(async () => swatches().querySelector<HTMLButtonElement>('[aria-label="#cc6666"]')!.click());
    expect(slider('Hue').value).toBe('0');
    expect(customButton().getAttribute('aria-pressed')).toBe('false');
  });
});
