// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it } from 'vitest';
import { registerResourceFlash } from './resourceFlash';

let release: () => void;
const blinking = () => Array.from(document.querySelectorAll('.tw-resource-flash')).map(element => element.id);

beforeEach(() => {
  document.body.innerHTML = `
    <div id="row" data-resource="magicka"></div><div id="health" data-resource="health"></div>
    <div data-widget-item-id="player.stamina"><div id="free"></div></div>`;
  release = registerResourceFlash();
});
afterEach(() => release());

it('blinks only the bar the game named, in the cluster and in the free layout', () => {
  window.flashResource?.('magicka');
  expect(blinking()).toEqual(['row']);
  window.flashResource?.('stamina');
  expect(blinking()).toEqual(['row', 'free']);
});

it('ignores a name it does not know, so it never becomes part of a selector', () => {
  window.flashResource?.('health');
  window.flashResource?.('"], *, [x="');
  expect(blinking()).toEqual([]);
});
