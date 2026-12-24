// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { pressFocusedControlOnEnter } from './enterPress';

// jsdom never presses a button for a key event, like the game's engine without Enter's character.

const reactActEnvironment = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean };
beforeEach(() => { reactActEnvironment.IS_REACT_ACT_ENVIRONMENT = true; });
afterEach(() => {
  document.body.replaceChildren();
  delete reactActEnvironment.IS_REACT_ACT_ENVIRONMENT;
});

function pressIn(content: ReactNode, init: KeyboardEventInit = {}): KeyboardEvent {
  const container = document.body.appendChild(document.createElement('div'));
  const root = createRoot(container);
  act(() => root.render(<div onKeyDown={pressFocusedControlOnEnter}>{content}</div>));
  const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, ...init });
  act(() => { container.querySelector('[data-target]')!.dispatchEvent(event); });
  act(() => root.unmount());
  return event;
}

it('presses a button once and takes the key', () => {
  const onClick = vi.fn();
  const event = pressIn(<button data-target onClick={onClick}>Edit</button>);
  expect(onClick).toHaveBeenCalledOnce();
  expect(event.defaultPrevented).toBe(true);
});

it('flips a switch', () => {
  const onChange = vi.fn();
  pressIn(<label>Name<input data-target type="checkbox" role="switch" checked={false} onChange={event => onChange(event.target.checked)} /></label>);
  expect(onChange).toHaveBeenCalledExactlyOnceWith(true);
});

it.each<[string, KeyboardEventInit]>([
  ['another key', { key: 'a' }],
  ['Space, which presses on release', { key: ' ' }],
  ['Ctrl+Enter', { ctrlKey: true }],
  ['Alt+Enter', { altKey: true }],
])('leaves %s alone', (_name, init) => {
  const onClick = vi.fn();
  const event = pressIn(<button data-target onClick={onClick}>Edit</button>, init);
  expect(onClick).not.toHaveBeenCalled();
  expect(event.defaultPrevented).toBe(false);
});

it('takes the repeats of a held key without pressing', () => {
  const onClick = vi.fn();
  const event = pressIn(<button data-target onClick={onClick}>Edit</button>, { repeat: true });
  expect(onClick).not.toHaveBeenCalled();
  expect(event.defaultPrevented).toBe(true);
});

it('does not press a disabled button, a slider, or a control that answered Enter itself', () => {
  const onClick = vi.fn();
  pressIn(<button data-target disabled onClick={onClick}>Edit</button>);
  pressIn(<input data-target type="range" onClick={onClick} />);
  pressIn(<button data-target onClick={onClick} onKeyDown={event => event.preventDefault()}>Menu</button>);
  expect(onClick).not.toHaveBeenCalled();
});
