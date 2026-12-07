// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { SelectedItemLayoutActions } from './useSelectedItemLayoutActions';
import { createSelectedItemLayoutActions } from './useSelectedItemLayoutActions';
import { defaultSettings } from '../data/defaultSettings';
import { defaultClusterRow } from '../data/clusterRegistry';
import { useWidgetKeyboardNudge } from './useWidgetKeyboardNudge';

function dispatchArrowKey(key: string, options: { shiftKey?: boolean } = {}) {
  window.dispatchEvent(new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
    shiftKey: options.shiftKey ?? false,
  }));
}

function Harness({
  enabled = true,
  selectedItemId = 'player.level',
  actions,
  onKeyboardNudge,
}: {
  enabled?: boolean;
  selectedItemId?: string | null;
  actions: SelectedItemLayoutActions;
  onKeyboardNudge?: (deltaX: number, deltaY: number) => void;
}) {
  useWidgetKeyboardNudge({
    enabled,
    selectedItemId,
    selectedItemLayoutActions: actions,
    onKeyboardNudge,
  });

  useEffect(() => {}, []);
  return null;
}

describe('useWidgetKeyboardNudge', () => {
  let container: HTMLDivElement;
  let root: Root | null = null;
  const reactActEnvironment = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean };

  beforeEach(() => {
    reactActEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(async () => {
    await act(async () => {
      root?.unmount();
    });
    root = null;
    container.remove();
    delete reactActEnvironment.IS_REACT_ACT_ENVIRONMENT;
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('nudges the selected widget by 1px with arrow keys', async () => {
    const actions: SelectedItemLayoutActions = {
      setSelectedItemVisible: vi.fn(() => false),
      setSelectedItemScale: vi.fn(() => false),
      setSelectedItemLocked: vi.fn(() => false),
      resetSelectedItemPosition: vi.fn(() => false),
      nudgeSelectedItem: vi.fn(() => true),
      bringSelectedItemForward: vi.fn(() => false),
      sendSelectedItemBackward: vi.fn(() => false),
    };
    const onKeyboardNudge = vi.fn();

    await act(async () => {
      root = createRoot(container);
      root.render(<Harness actions={actions} onKeyboardNudge={onKeyboardNudge} />);
    });

    await act(async () => {
      dispatchArrowKey('ArrowRight');
    });

    expect(actions.nudgeSelectedItem).toHaveBeenCalledWith(1, 0);
    expect(onKeyboardNudge).toHaveBeenCalledWith(1, 0);
  });

  it.each(['cluster', 'free'] as const)('keeps a locked %s item still and skips its keyboard guide', async mode => {
    const settings = structuredClone(defaultSettings);
    settings.general.compactLayout = mode;
    const selectedItemId = mode === 'cluster' ? 'clusterMain' : 'player.gold';
    settings.clusterLayouts.clusterMain = { ...defaultClusterRow('clusterMain', 'bottomLeft', 'medium'), locked: true };
    const updateSetting = vi.fn();
    const guide = vi.fn();
    const actions = createSelectedItemLayoutActions({
      settings, selectedItemId, viewportWidth: 3840, viewportHeight: 2160, updateSetting,
      itemLayouts: { 'player.gold': { visible: true, x: 60, y: 70, locked: true, scale: 1, zIndex: 2 } },
    });
    expect(actions.nudgeSelectedItem(1, 0)).toBe(false);
    await act(async () => {
      root = createRoot(container);
      root.render(<Harness selectedItemId={selectedItemId} actions={actions} onKeyboardNudge={guide} />);
    });
    await act(async () => dispatchArrowKey('ArrowUp', { shiftKey: true }));
    expect(updateSetting).not.toHaveBeenCalled();
    expect(guide).not.toHaveBeenCalled();
  });

  it('nudges by 10px when shift is held', async () => {
    const actions: SelectedItemLayoutActions = {
      setSelectedItemVisible: vi.fn(() => false),
      setSelectedItemScale: vi.fn(() => false),
      setSelectedItemLocked: vi.fn(() => false),
      resetSelectedItemPosition: vi.fn(() => false),
      nudgeSelectedItem: vi.fn(() => true),
      bringSelectedItemForward: vi.fn(() => false),
      sendSelectedItemBackward: vi.fn(() => false),
    };
    const onKeyboardNudge = vi.fn();

    await act(async () => {
      root = createRoot(container);
      root.render(<Harness actions={actions} onKeyboardNudge={onKeyboardNudge} />);
    });

    await act(async () => {
      dispatchArrowKey('ArrowDown', { shiftKey: true });
    });

    expect(actions.nudgeSelectedItem).toHaveBeenCalledWith(0, 10);
    expect(onKeyboardNudge).toHaveBeenCalledWith(0, 10);
  });

  it('does nothing when no widget is selected', async () => {
    const actions: SelectedItemLayoutActions = {
      setSelectedItemVisible: vi.fn(() => false),
      setSelectedItemScale: vi.fn(() => false),
      setSelectedItemLocked: vi.fn(() => false),
      resetSelectedItemPosition: vi.fn(() => false),
      nudgeSelectedItem: vi.fn(() => true),
      bringSelectedItemForward: vi.fn(() => false),
      sendSelectedItemBackward: vi.fn(() => false),
    };

    await act(async () => {
      root = createRoot(container);
      root.render(<Harness actions={actions} selectedItemId={null} />);
    });

    await act(async () => {
      dispatchArrowKey('ArrowLeft');
    });

    expect(actions.nudgeSelectedItem).not.toHaveBeenCalled();
  });

  it('ignores arrow keys while a form control has focus', async () => {
    const actions: SelectedItemLayoutActions = {
      setSelectedItemVisible: vi.fn(() => false),
      setSelectedItemScale: vi.fn(() => false),
      setSelectedItemLocked: vi.fn(() => false),
      resetSelectedItemPosition: vi.fn(() => false),
      nudgeSelectedItem: vi.fn(() => true),
      bringSelectedItemForward: vi.fn(() => false),
      sendSelectedItemBackward: vi.fn(() => false),
    };
    const onKeyboardNudge = vi.fn();

    const input = document.createElement('input');
    document.body.appendChild(input);

    await act(async () => {
      root = createRoot(container);
      root.render(<Harness actions={actions} onKeyboardNudge={onKeyboardNudge} />);
    });

    input.focus();
    await act(async () => {
      dispatchArrowKey('ArrowUp');
    });

    expect(actions.nudgeSelectedItem).not.toHaveBeenCalled();
    expect(onKeyboardNudge).not.toHaveBeenCalled();
  });

  it.each(['radiogroup', 'tablist'])('ignores arrow keys while a %s in the panel has focus', async role => {
    const actions: SelectedItemLayoutActions = {
      setSelectedItemVisible: vi.fn(() => false),
      setSelectedItemScale: vi.fn(() => false),
      setSelectedItemLocked: vi.fn(() => false),
      resetSelectedItemPosition: vi.fn(() => false),
      nudgeSelectedItem: vi.fn(() => true),
      bringSelectedItemForward: vi.fn(() => false),
      sendSelectedItemBackward: vi.fn(() => false),
    };
    const group = document.createElement('div');
    group.setAttribute('role', role);
    const radio = document.createElement('button');
    radio.setAttribute('role', role === 'tablist' ? 'tab' : 'radio');
    group.appendChild(radio);
    document.body.appendChild(group);

    try {
      await act(async () => {
        root = createRoot(container);
        root.render(<Harness actions={actions} onKeyboardNudge={vi.fn()} />);
      });

      radio.focus();
      await act(async () => {
        dispatchArrowKey('ArrowRight');
      });

      expect(actions.nudgeSelectedItem).not.toHaveBeenCalled();
    } finally {
      group.remove();
    }
  });
  it('still nudges while a closed select trigger has focus, as after a pick in the card', async () => {
    const actions: SelectedItemLayoutActions = {
      setSelectedItemVisible: vi.fn(() => false),
      setSelectedItemScale: vi.fn(() => false),
      setSelectedItemLocked: vi.fn(() => false),
      resetSelectedItemPosition: vi.fn(() => false),
      nudgeSelectedItem: vi.fn(() => true),
      bringSelectedItemForward: vi.fn(() => false),
      sendSelectedItemBackward: vi.fn(() => false),
    };
    const trigger = document.createElement('button');
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    document.body.appendChild(trigger);

    try {
      await act(async () => {
        root = createRoot(container);
        root.render(<Harness actions={actions} onKeyboardNudge={vi.fn()} />);
      });

      trigger.focus();
      await act(async () => {
        dispatchArrowKey('ArrowRight');
      });

      expect(actions.nudgeSelectedItem).toHaveBeenCalledExactlyOnceWith(1, 0);
    } finally {
      trigger.remove();
    }
  });
});
