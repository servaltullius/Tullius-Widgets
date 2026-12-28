// @vitest-environment jsdom
import { act, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import vectors from '../../../scripts/native-tests/settings-sync-vectors.json';
import { useSettings } from '../hooks/useSettings';
import { isNewerSettingsRevision } from '../hooks/settingsShared';
import { mergeWithDefaults } from '../hooks/settingsSchema';
import { defaultSettings } from '../data/defaultSettings';
import { resolveClusterRow, usesCluster } from '../data/clusterRegistry';
import { FakeSettingsNative, noticeAction, readAction, readSaveRevision, recordFailure, writeAction, type Observation, type ReadRequest } from './fakeSettingsNative';
import type { SettingsWriteRecord } from '../types/settingsSync';
import type { WidgetSettings } from '../types/settings';

const file = (opacity: number, extra = '') =>
  `{"schemaVersion":8,"rev":4,"general":{"hudStyle":"compact","compactLayout":"cluster","onboardingSeen":false,"opacity":${opacity}${extra}}}`;
const slot = {
  savedAt: 42, hudStyle: 'compact', compactAnchor: 'bottomLeft',
  itemLayouts: { 'player.gold': { visible: true, x: 1, y: 2, scale: 1, locked: false, zIndex: 1 } },
};
const a = file(61, ',"settingsHotkey":6e1,"visibilityHotkey":88,"freeCameraDisplay":"all"')
  .replace(/}$/, `,"layoutSlots":[${JSON.stringify(slot)},null,null]}`);
const b = file(71, ',"settingsHotkey":60.5,"freeCameraDisplay":"vitals"');
const legacy = '{"schemaVersion":7,"general":{"hudStyle":"compact"}}';
const corrupt = '{"general":';
const oversize = ' '.repeat(262145);
const future = file(52).replace('schemaVersion":8', 'schemaVersion":88');
const bom = '\uFEFF' + b;

function effective(raw: string | null) {
  if (raw === null) return defaultSettings;
  if (raw === oversize) return null;
  try {
    const settings: unknown = JSON.parse(raw.replace(/^\uFEFF/u, ''));
    if (settings && typeof settings === 'object' && !Array.isArray(settings)) return mergeWithDefaults(settings as Record<string, unknown>);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }
  return null;
}

function projected(settings: WidgetSettings) {
  return {
    opacity: settings.general.opacity,
    onboarding: settings.general.onboardingSeen,
    hudX: usesCluster(settings) ? resolveClusterRow(settings, 'clusterMain').dx : settings.itemLayouts['player.gold']?.x,
  };
}

function record(value?: { rev: number; result: string } | null): SettingsWriteRecord | undefined {
  return value ? { rev: value.rev, result: value.result.toLowerCase() as SettingsWriteRecord['result'] } : undefined;
}

describe('settings generation protocol through the real hook', () => {
  let api: ReturnType<typeof useSettings>;
  let root: Root;
  let native: FakeSettingsNative;
  let host: HTMLDivElement;
  let deadlines: Map<number, { at: number; repeat: number }>;

  function Screen() {
    const rendered = useSettings();
    const { settingsOpen, dismissOnboarding, settings } = rendered;
    useEffect(() => { api = rendered; });
    useEffect(() => {
      if (settingsOpen && !settings.general.onboardingSeen) dismissOnboarding();
    }, [settingsOpen, dismissOnboarding, settings.general.onboardingSeen]);
    return null;
  }

  async function mount() {
    root = createRoot(host);
    await act(async () => root.render(<Screen />));
  }

  async function reset() {
    await act(async () => root.unmount());
    native.detachView();
    native = new FakeSettingsNative();
    await mount();
  }

  async function remount() {
    await act(async () => root.unmount());
    native.detachView();
    await mount();
    native.connect();
  }

  const tick = (ms: number) => act(async () => vi.advanceTimersByTime(ms));
  const deliver = () => act(async () => { if (!native.packets.length) native.takeRead(); native.deliver(); });
  const launch = async (raw: string | null = a) => {
    native.externalWrite(raw);
    native.connect();
    await tick(1);
    await deliver();
  };

  async function settle() {
    if (!native.listener) native.connect();
    native.locked = false;
    // The final game load gives outstanding external changes a native observation. Only the
    // screen's actual timers may request initial state or recover a lost save or status.
    native.read('Send');
    for (let pass = 0; pass < 12; pass++) {
      await act(async () => {
        native.pump();
        while (native.packets.length) native.deliver();
      });
      if (deadlines.size === 0 && !native.incoming.length && !native.deferredRequest && !native.deferredSend) break;
      const due = Math.min(...Array.from(deadlines.values(), timer => timer.at));
      if (Number.isFinite(due)) await tick(Math.max(1, due - Date.now()));
    }
    expect(native.violations, native.violations.join(', ')).toEqual([]);
  }

  function assertAgreement() {
    if (native.selfTest) return;
    expect(api.settingsReady).toBe(true);
    expect(['saving', 'retrying', 'unconfirmed']).not.toContain(api.settingsSyncState);
    expect(deadlines.size).toBe(0);
    const disk = effective(native.disk);
    const lastFailure = [...native.outcomes].reverse().find(({ result, save }) => (
      result === 'failed' && save.baseGen === native.state.gen
    ));
    const commit = native.state.lastCommit;
    if (lastFailure && commit !== undefined
      && (commit === lastFailure.save.rev || isNewerSettingsRevision(commit, lastFailure.save.rev))) {
      expect(api.settingsSyncState, 'G6: success evidence clears the failure warning').not.toBe('failed');
    }
    if (api.settingsSyncState === 'failed') {
      const last = native.outcomes[native.outcomes.length - 1];
      const prior = native.outcomes[native.outcomes.length - 2];
      expect(last?.result).toBe('failed');
      expect(prior?.result).toBe('failed');
      expect(prior?.save.rev).not.toBe(last?.save.rev);
      expect(prior.save.baseGen).toBe(last.save.baseGen);
      if (last.save.baseGen !== native.state.gen) {
        expect(last.save.baseGen).toBeLessThan(native.state.gen);
        expect(disk).toBeNull();
        expect(api.settingsFileNotice?.kind).toBe('loadFailed');
      }
      expect(projected(effective(last.save.payload)!)).toEqual(projected(effective(prior.save.payload)!));
    }
    if (!disk) {
      expect(api.settingsFileNotice?.kind).toBe('loadFailed');
      expect(native.loadFailures.map(({ gen }) => gen), 'the plugin hears of the file nobody could read').toContain(native.state.gen);
      return;
    }
    for (const field of ['settingsHotkey', 'visibilityHotkey', 'freeCameraDisplay'] as const) {
      expect(native.applied[field]).toBe(disk.general[field]);
    }
    if (api.settingsSyncState !== 'failed') expect(api.settings).toEqual(disk);
  }

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'Date'] });
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    deadlines = new Map();
    const browserTimers: Pick<Window, 'setTimeout' | 'setInterval' | 'clearTimeout' | 'clearInterval'> = window;
    const setTimeout = browserTimers.setTimeout.bind(window);
    const setInterval = browserTimers.setInterval.bind(window);
    const clearTimeout = browserTimers.clearTimeout.bind(window);
    const clearInterval = browserTimers.clearInterval.bind(window);
    vi.spyOn(browserTimers, 'setTimeout').mockImplementation((fn, ms = 0) => {
      if (typeof fn !== 'function') throw new TypeError('Expected a timeout callback');
      const id = setTimeout(() => { deadlines.delete(id); fn(); }, ms);
      deadlines.set(id, { at: Date.now() + ms, repeat: 0 });
      return id;
    });
    vi.spyOn(browserTimers, 'setInterval').mockImplementation((fn, ms = 0) => {
      if (typeof fn !== 'function') throw new TypeError('Expected an interval callback');
      const id = setInterval(() => { deadlines.set(id, { at: Date.now() + ms, repeat: ms }); fn(); }, ms);
      deadlines.set(id, { at: Date.now() + ms, repeat: ms });
      return id;
    });
    vi.spyOn(browserTimers, 'clearTimeout').mockImplementation(id => { if (id !== undefined) deadlines.delete(id); clearTimeout(id); });
    vi.spyOn(browserTimers, 'clearInterval').mockImplementation(id => { if (id !== undefined) deadlines.delete(id); clearInterval(id); });
    native = new FakeSettingsNative();
    host = document.createElement('div');
    await mount();
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    native.detachView();
    vi.restoreAllMocks();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('uses the same N, S, R and W vectors as g++', () => {
    const observation = (x: unknown) => x as Observation;
    for (const row of vectors.notice) {
      expect(noticeAction(observation(row.known), observation(row.observed)), row.label).toBe(row.action);
    }
    for (const row of vectors.read) {
      expect(readAction(row.request as ReadRequest, row.writeOutstanding)).toBe(row.action);
    }
    for (const row of vectors.write) {
      const lastCommit = row.lastCommit ?? undefined;
      expect(writeAction({ gen: row.gen, known: observation(row.known), lastWrite: record(row.lastWrite), lastCommit },
        observation(row.observed), { baseGen: row.baseGen, rev: row.rev, payload: row.payload }), row.label).toBe(row.action);
    }
    for (const row of vectors.failure) {
      const state = { gen: row.gen, known: null, lastWrite: record(row.lastWrite), lastCommit: row.lastCommit ?? undefined };
      recordFailure(state, row.baseGen, row.rev);
      expect(state.lastWrite, row.label).toEqual(record(row.expected));
      expect(state.lastCommit).toBe(row.lastCommit ?? undefined);
    }
    for (const row of vectors.revision) expect(readSaveRevision(row.payload), row.payload).toBe(row.expected ?? undefined);
  });

  it('preserves pending gameLoad across Request replies and later Send coalescing in fakeSettingsNative', () => {
    native.externalWrite(a);
    native.read('GameLoad');
    native.read('Send');
    native.read('Request');
    expect(native.takeRead()).toBe(true);
    expect(native.takeRead()).toBe(true);
    expect(native.takeRead()).toBe(false);
    const states = native.packets.map(packet => ('state' in packet ? packet.state : null));
    expect(states).toHaveLength(2);
    expect(states[0]?.trigger).toBeUndefined();
    expect(states[1]?.trigger).toBe('gameLoad');
  });

  it('retries the first request after the listener is registered and blocks early edits', async () => {
    await act(async () => {
      api.updateSetting('general.opacity', 11);
      api.dismissOnboarding();
      api.updateSetting('clusterLayouts.clusterMain.dx', 25);
    });
    await tick(1_100);
    expect(api.settingsReady).toBe(false);
    expect(api.settings.general.opacity).toBe(70);
    native.connect();
    await tick(1_000);
    await deliver();
    expect(api.settingsReady).toBe(true);
    expect(api.onboardingVisible).toBe(true);
    expect(native.incoming).toEqual([]);
  });

  it('keeps the first locked observation unconfirmed until unchanged bytes can be read', async () => {
    native.locked = true;
    await launch(a);
    expect([api.settingsReady, api.settingsReadRetrying, native.state.gen]).toEqual([false, true, 0]);
    expect(native.received.size).toBe(0);
    await act(async () => {
      api.setSettingsOpen(true);
      api.updateSetting('general.opacity', 84);
      window.importSettingsFromNative?.(file(90));
    });
    await tick(2_000);
    await deliver();
    expect(native.submitted).toHaveLength(0);
    native.locked = false;
    await tick(1_000);
    await deliver();
    expect([api.settingsReady, api.settingsReadRetrying, api.settings.general.opacity]).toEqual([true, false, 61]);
    await act(async () => api.updateSetting('general.opacity', 84));
    await settle();
    assertAgreement();
    expect(effective(native.disk)?.general.opacity).toBe(84);
  });

  it('requires a body and preserves recipient keys and slots after losing the first file before a lock', async () => {
    native.externalWrite(a);
    native.connect();
    await tick(1);
    native.takeRead();
    native.deliver(0, false, true);
    await act(async () => {
      window.settingsState?.(JSON.stringify({ gen: 1, kind: 'unreadable', external: false, lastWrite: { rev: 50, result: 'ok' } }));
      window.settingsState?.(JSON.stringify({ gen: 1, kind: 'file', external: false }));
      window.importSettingsFromNative?.(file(95));
    });
    expect(api.settingsReady).toBe(false);
    native.locked = true;
    await tick(1_000);
    await deliver();
    expect(api.settingsReady).toBe(true);
    expect(api.settings.general.settingsHotkey).toBe(60);
    const slots = api.settings.layoutSlots;
    expect(slots[0]?.savedAt).toBe(42);
    native.locked = false;
    await act(async () => window.importSettingsFromNative?.(file(95)));
    await settle();
    expect(native.submitted[0]).toMatchObject({ rev: 5, baseGen: 1, loadedFile: true, loadedRev: 4 });
    expect(effective(native.disk)?.layoutSlots).toEqual(slots);
    expect(native.applied.settingsHotkey).toBe(60);
  });

  it('adopts all new-install defaults after an external deletion', async () => {
    await launch(a);
    expect(api.settings.general.settingsHotkey).toBe(60);
    native.externalWrite(null);
    native.read('Send');
    await deliver();
    expect(api.settings).toEqual(defaultSettings);
    expect(api.settingsFileNotice?.kind).toBe('external');
    assertAgreement();
  });

  it.each(['dismisses onboarding', 'opens settings'])('recreates the deleted file when the user %s', async action => {
    await launch(a);
    native.externalWrite(null);
    native.read('Send');
    await deliver();
    expect(api.onboardingVisible).toBe(true);
    await act(async () => {
      if (action === 'dismisses onboarding') api.dismissOnboarding();
      else api.setSettingsOpen(true);
    });
    expect(native.submitted).toHaveLength(0);
    await tick(200);
    expect(native.submitted).toHaveLength(1);
    expect(native.submitted[0]).toMatchObject({ baseGen: 2, loadedFile: false });
    native.pump();
    await deliver();
    expect(effective(native.disk)?.general.onboardingSeen).toBe(true);
    assertAgreement();
  });

  it('keeps the loaded generation through a transient lock and observes new bytes after unlock', async () => {
    await launch(a);
    native.locked = true;
    native.externalWrite(b);
    native.read('Send');
    await deliver();
    expect(native.state.gen).toBe(1);
    expect(api.settings.general.opacity).toBe(61);
    expect(api.settingsFileNotice).toBeNull();
    native.locked = false;
    native.read('Send');
    await deliver();
    expect(native.state.gen).toBe(2);
    expect(api.settings.general.opacity).toBe(71);
    expect(api.settingsFileNotice?.kind).toBe('external');
  });

  it.each(['compact', 'classic'])('clears the %s F11 override only on same-generation game load', async hudStyle => {
    const raw = JSON.stringify({ schemaVersion: 8, general: { hudStyle, compactLayout: 'free', visible: true } });
    await launch(raw);
    await act(async () => window.toggleWidgetsVisibility?.());
    expect(api.visible).toBe(false);
    for (const source of ['Send', 'Request'] as const) {
      native.read(source);
      await deliver();
      expect(api.visible).toBe(false);
    }
    native.externalWrite(raw.replace('"visible":true', '"visible":true,"opacity":75'));
    native.read('Request');
    await deliver();
    expect(api.settings.general.opacity).toBe(75);
    expect(api.visible).toBe(false);
    await act(async () => window.settingsState?.(JSON.stringify({
      gen: native.state.gen, kind: 'file', external: true, body: native.disk, trigger: 'gameLoad',
    })));
    expect(api.visible).toBe(true);
    expect(native.submitted).toHaveLength(0);
  });

  it('keeps the applied keys and camera policy through invalid files and resets them on deletion', async () => {
    await launch(corrupt);
    expect(native.applied).toEqual({ settingsHotkey: 0xD2, visibilityHotkey: 0x57, freeCameraDisplay: 'hide' });
    const read = async (raw: string | null) => {
      native.externalWrite(raw);
      native.read('Send');
      await deliver();
    };
    await read(a);
    for (const raw of ['', oversize, corrupt, '[]']) {
      await read(raw);
      expect(api.settingsFileNotice).toEqual({ kind: 'loadFailed', retained: true });
      expect(native.applied).toEqual({ settingsHotkey: 60, visibilityHotkey: 88, freeCameraDisplay: 'all' });
      expect(api.settings.general).toMatchObject(native.applied);
    }
    await read(null);
    assertAgreement();
  });

  it('retains the notice card through two failed applications and does not mark recovery as loaded', async () => {
    await launch(legacy);
    await settle();
    await act(async () => api.setSettingsOpen(true));
    for (const raw of [corrupt, '']) {
      native.externalWrite(raw);
      native.read('Send');
      await deliver();
      expect(api.settingsFileNotice).toEqual({ kind: 'loadFailed', retained: true });
      expect(api.allowAutomaticSave).toBe(false);
      expect(api.clusterNoticeVisible).toBe(true);
    }
    await act(async () => api.handleClusterNotice('switch'));
    await settle();
    expect(native.submitted[native.submitted.length - 1]).toMatchObject({ baseGen: 3, loadedFile: false, loadedRev: null });
    expect(api.settings.general.compactLayout).toBe('cluster');
    expect(api.allowAutomaticSave).toBe(true);
  });

  it('recovers after two lost saves and a lost result without a failure warning', async () => {
    await launch();
    await act(async () => api.updateSetting('general.opacity', 82));
    await tick(200);
    const first = native.incoming[0]!.payload;
    for (let drop = 0; drop < 2; drop++) {
      native.accept(true);
      await tick(3_000);
      expect(api.settingsSyncState).toBe('unconfirmed');
      await deliver();
      expect(native.incoming[0]?.payload).toBe(first);
    }
    native.pump();
    expect(native.replacements.length).toBe(1);
    native.deliver(0, false, true);
    await tick(3_000);
    await deliver();
    expect(api.settingsSyncState).toBe('saved');
    assertAgreement();
  });

  it('adopts the last commit from a delayed same-generation state after a later write failed', async () => {
    await launch(a);
    await act(async () => api.updateSetting('general.opacity', 84));
    await tick(200);
    await remount();
    await tick(1);
    await deliver();
    expect(api.settings.general.opacity).toBe(61);
    native.pump();
    native.deliver(0, false, true);
    window.onSettingsChanged?.(JSON.stringify({ baseGen: 1, rev: 6, ...effective(b) }));
    native.writeProtected = true;
    native.pump();
    native.deliver(0, false, true);
    native.locked = true;
    native.read('Request');
    await deliver();
    expect(native.state.lastWrite).toEqual({ rev: 6, result: 'failed' });
    expect(native.state.lastCommit).toBe(5);
    expect(api.settings.general.opacity).toBe(84);
    expect(native.backups.map(copy => copy.name)).toEqual(['.prev']);
  });

  it('finishes a write already queued when the view is recreated', async () => {
    await launch(a);
    await act(async () => api.updateSetting('general.opacity', 84));
    await tick(200);
    native.accept();
    await remount();
    await tick(1);
    expect(native.deferredRequest).toBe(true);
    await settle();
    assertAgreement();
    expect(effective(native.disk)?.general.opacity).toBe(84);
  });

  it('retries a confirmed failure immediately and shows the final failure on the first state after remount', async () => {
    await launch(a);
    await act(async () => api.updateSetting('general.opacity', 84));
    await tick(200);
    native.writeProtected = true;
    native.pump();
    const before = Date.now();
    await deliver();
    expect(native.incoming[0]?.rev).toBe(6);
    expect(Date.now()).toBe(before);
    native.accept();
    await remount();
    await settle();
    expect(api.settingsSyncState).toBe('failed');
    expect(api.settings.general.opacity).toBe(61);
    expect(native.replacements).toHaveLength(0);
  });

  it('documents equal-revision results from different view lifetimes as outside G2 and G3', async () => {
    await launch(a);
    native.read('Request');
    native.takeRead();
    await act(async () => api.updateSetting('general.opacity', 84));
    await tick(200);
    native.accept();
    await remount();
    await deliver();
    await act(async () => api.updateSetting('general.opacity', 99));
    await tick(200);
    expect(native.incoming[0]?.rev).toBe(5);
    native.accept(true);
    native.pump();
    await deliver();
    expect(api.settingsSyncState).toBe('saved');
    expect(api.settings.general.opacity).toBe(99);
    expect(effective(native.disk)?.general.opacity).toBe(84);
  });

  it('retains a successful record and backup provenance through both a duplicate failure and a newer failure', async () => {
    await launch(null);
    await act(async () => api.updateSetting('general.opacity', 84));
    await tick(200);
    const first = native.incoming[0]!;
    native.pump();
    native.deliver(0, false, true);
    native.locked = true;
    window.onSettingsChanged?.(first.payload.replace('"opacity":84', '"opacity":85'));
    native.pump();
    native.deliver(0, false, true);
    native.locked = false;
    expect(native.state.lastWrite).toEqual({ rev: 1, result: 'ok' });
    window.onSettingsChanged?.(first.payload);
    native.pump();
    native.deliver(0, false, true);
    expect(native.replacements).toHaveLength(1);
    await act(async () => api.updateSetting('general.opacity', 92));
    await tick(200);
    native.writeProtected = true;
    native.pump();
    expect(native.state.lastCommit).toBe(1);
    native.writeProtected = false;
    await deliver();
    await settle();
    expect(native.backups).toEqual([]);
    expect(effective(native.disk)?.general.opacity).toBe(92);
  });

  it.each(['queued', 'sent'])('defers %s onboarding during a read failure and resumes it after a normal round trip', async phase => {
    await launch(a);
    await act(async () => api.setSettingsOpen(true));
    expect(api.settings.general.onboardingSeen).toBe(true);
    if (phase === 'sent') await tick(200);
    await act(async () => window.showSettingsLoadFailure?.());
    if (phase === 'sent') {
      native.locked = true;
      native.pump();
      await deliver();
      native.locked = false;
    }
    await tick(500);
    expect(native.submitted).toHaveLength(phase === 'sent' ? 1 : 0);
    expect(effective(native.disk)?.general.onboardingSeen).toBe(false);
    await act(async () => api.setSettingsOpen(false));
    native.read('Request');
    await deliver();
    await settle();
    assertAgreement();
    expect(effective(native.disk)?.general.onboardingSeen).toBe(true);
  });

  it('carries deferred onboarding to a new valid generation after a future file', async () => {
    await launch(a);
    await act(async () => api.setSettingsOpen(true));
    await act(async () => api.dismissOnboarding());
    expect(api.gameBarsOfferVisible).toBe(true);
    native.externalWrite(future);
    native.read('Send');
    await deliver();
    // Its buttons would write over a file this version cannot read.
    expect(api.gameBarsOfferVisible).toBe(false);
    await act(async () => api.setSettingsOpen(false));
    await tick(200);
    expect(native.submitted).toHaveLength(0);
    native.externalWrite(b);
    native.read('Send');
    await deliver();
    await settle();
    expect(effective(native.disk)?.general).toMatchObject({ opacity: 71, onboardingSeen: true });
  });

  it.each([Number.MAX_SAFE_INTEGER, 2.5, -1, 0xfffffffe])('stores edits with a uint32 after adopting revision %s', async rev => {
    await launch(a.replace('"rev":4', `"rev":${rev}`));
    for (const opacity of [80, 81, 82]) {
      await act(async () => api.updateSetting('general.opacity', opacity));
      await settle();
      expect(effective(native.disk)?.general.opacity).toBe(opacity);
    }
    expect(native.submitted.map(save => save.rev)).toEqual(rev === 0xfffffffe ? [0xffffffff, 0, 1] : [1, 2, 3]);
  });

  it('applies a revisionless failure to the latest dispatch and ignores an old generation result with the same rev', async () => {
    await launch(a);
    await act(async () => api.updateSetting('general.opacity', 81));
    await tick(200);
    native.accept(true);
    native.externalWrite(b);
    native.read('Send');
    await deliver();
    await act(async () => api.updateSetting('general.opacity', 90));
    await tick(200);
    await act(async () => window.onSettingsSyncResult?.(5, 'ok', 1));
    expect(api.settingsSyncState).toBe('saving');
    native.accept(true);
    await act(async () => window.onSettingsChanged?.('{"baseGen":2,"rev":4294967296}'));
    await deliver();
    expect(native.incoming[0]).toMatchObject({ rev: 6, baseGen: 2 });
    await settle();
    expect(effective(native.disk)?.general.opacity).toBe(90);
  });

  it('warns only on confirmed final failure and clears the warning after a same-value retry', async () => {
    await launch(a);
    native.writeProtected = true;
    await act(async () => api.updateSetting('general.opacity', 84));
    await tick(200);
    native.pump();
    await deliver();
    native.pump();
    await deliver();
    expect(native.failures).toBe(4);
    expect(api.settingsSyncState).toBe('failed');
    expect(effective(native.disk)?.general.opacity).toBe(61);
    native.writeProtected = false;
    await act(async () => api.updateSetting('general.opacity', 84));
    await settle();
    expect(api.settingsSyncState).toBe('saved');
    expect(effective(native.disk)?.general.opacity).toBe(84);
  });

  it.each([
    ['ok result', 'failure first'], ['lastCommit', 'failure first'],
    ['ok result', 'success first'], ['lastCommit', 'success first'],
  ] as const)('accepts same-revision success from %s with %s', async (evidence, order) => {
    await launch(a);
    native.writeProtected = true;
    await act(async () => api.updateSetting('general.opacity', 84));
    await tick(200);
    native.pump();
    native.read('Send');
    expect(native.takeRead()).toBe(true); // Hold the state containing failed(5).
    await deliver();
    expect(native.incoming[0]?.rev).toBe(6);
    const payload = native.incoming[0]!.payload;
    native.accept();
    native.take();
    await tick(3_000);
    expect(api.settingsSyncState).toBe('unconfirmed');
    await deliver(); // The delayed state triggers an identical resend of rev 6.
    expect(native.incoming[0]?.payload).toBe(payload);
    while (native.active) {
      native.decide();
      native.backup();
      native.replace();
    }
    expect(native.outcomes[native.outcomes.length - 1]).toMatchObject({ save: { rev: 6 }, result: 'failed' });
    if (order === 'failure first') {
      await deliver();
      expect(api.settingsSyncState).toBe('failed');
      await act(async () => {
        window.onSettingsSyncResult?.(5, 'ok', 1);
        window.onSettingsSyncResult?.(6, 'ok', 0);
      });
      expect(api.settingsSyncState).toBe('failed');
    }
    native.writeProtected = false;
    native.pump();
    expect(native.outcomes[native.outcomes.length - 1]).toMatchObject({ save: { rev: 6 }, result: 'ok' });
    const ok = native.packets.findIndex(packet => 'result' in packet && packet.result.result === 'ok');
    expect(ok).toBeGreaterThanOrEqual(0);
    if (evidence === 'lastCommit') native.deliver(ok, false, true);
    const success = evidence === 'ok result' ? ok : native.packets.findIndex(packet => 'state' in packet && packet.state.lastCommit === 6);
    expect(success).toBeGreaterThanOrEqual(0);
    await act(async () => native.deliver(success));
    expect(api.settingsSyncState).toBe('saved');
    if (order === 'success first') {
      await deliver();  // Now deliver failed(6), which was queued before the successful replay.
      expect(api.settingsSyncState).toBe('saved');
    }
    expect(effective(native.disk)?.general.opacity).toBe(84);
    assertAgreement();
  });

  it('ignores a late failure below the newest commit seen in the generation', async () => {
    await launch(a);
    native.writeProtected = true;
    await act(async () => api.updateSetting('general.opacity', 84));
    await tick(200);
    native.pump();
    await deliver();
    expect(native.incoming[0]?.rev).toBe(6);

    await act(async () => {
      const body = a.replace('"rev":4', '"rev":7');
      window.settingsState?.(JSON.stringify({ gen: 1, kind: 'file', external: false, body, lastCommit: 7 }));
      window.onSettingsSyncResult?.(5, 'ok', 1);
    });
    native.pump();
    expect(native.outcomes[native.outcomes.length - 1]).toMatchObject({ save: { rev: 6 }, result: 'failed' });
    await deliver();
    expect(api.settingsSyncState).toBe('retrying');
  });

  async function preset(revision: number | undefined, opacity: number) {
    const before = api.settings;
    const ready = api.settingsReady;
    await act(async () => window.importSettingsFromNative?.(JSON.stringify({
      rev: revision, general: { compactLayout: 'cluster', opacity, settingsHotkey: 59, visibilityHotkey: 63 },
      layoutSlots: [{ ...slot, savedAt: 99 }], cluster: { noticeState: 'dismissed' },
    })));
    if (!ready) return;
    expect(api.settings.general).toMatchObject({
      opacity, settingsHotkey: before.general.settingsHotkey, visibilityHotkey: before.general.visibilityHotkey,
    });
    expect(api.settings.layoutSlots).toEqual(before.layoutSlots);
    expect(api.settings.cluster.noticeState).toBe(before.cluster.noticeState === 'pending' ? 'switched' : before.cluster.noticeState);
  }

  it('preserves recipient hotkeys, slots and notice history on versioned and revisionless presets', async () => {
    await launch(JSON.stringify({ schemaVersion: 7, rev: 40, general: { settingsHotkey: 60, visibilityHotkey: 88 }, layoutSlots: [slot] }));
    expect(api.settings.layoutSlots[0]?.savedAt).toBe(42);
    expect(api.settings.cluster.noticeState).toBe('pending');
    for (const [rev, opacity] of [[1, 96], [undefined, 86]] as const) {
      await preset(rev, opacity);
      await settle();
      assertAgreement();
      expect(effective(native.disk)?.general.opacity).toBe(opacity);
    }
  });

  it('observes B before A returns and rejects a delayed write from the original A generation', async () => {
    await launch(a);
    await act(async () => api.updateSetting('general.opacity', 84));
    await tick(200);
    native.externalWrite(b);
    native.read('Send');
    native.takeRead();
    native.externalWrite(a);
    native.accept();
    native.pump();
    expect(native.state.gen).toBe(3);
    expect(native.outcomes[0]?.result).toBe('stale');
    expect(native.replacements).toHaveLength(0);
    await settle();
    assertAgreement();
  });

  it('resends previously announced bytes at the next game load after an external notification was lost', async () => {
    await launch(a);
    native.externalWrite(b);
    native.read('Send');
    native.takeRead();
    native.deliver(0, false, true);
    expect(api.settings.general.opacity).toBe(61);
    await settle();
    expect(api.settings.general.opacity).toBe(71);
    assertAgreement();
  });

  it('uses a synthetic first state and never accesses files in self-test', async () => {
    native.selfTest = true;
    await launch(a);
    await act(async () => api.updateSetting('general.opacity', 95));
    expect(native.accesses).toBe(0);
    expect(native.disk).toBe(a);
    expect(api.settingsReady).toBe(true);
  });

  const events = [
    'connect', 'tick initial', 'request', 'game', 'edit', 'hud', 'opening',
    'debounce', 'accept', 'take', 'observe', 'backup', 'replace', 'deliver',
    'late', 'duplicate', 'lose message', 'lose write', 'timeout', 'external A',
    'external B', 'corrupt', 'bom', 'empty', 'oversize', 'v7', 'future', 'delete',
    'lock', 'unlock', 'fail', 'restore', 'preset', 'preset legacy',
  ] as const;
  type Event = typeof events[number];
  type Field = keyof ReturnType<typeof projected>;
  type Edit = { expected: number | boolean | undefined; externalVersion: number; awaitingExternal: boolean };
  type Start = {
    label: string; raw: string | null; locked?: boolean; loseFirst?: boolean; ready?: boolean;
    writeProtected?: boolean; twoPackets?: boolean; lateListener?: boolean;
  };
  type TraceState = {
    edits: Partial<Record<Field, Edit>>; seenGen: number; retained: boolean; protectedOpening?: number;
  };

  const starts: Start[] = [
    { label: 'observed file', raw: a, ready: true },
    { label: 'observed write-protected file', raw: a, ready: true, writeProtected: true },
    { label: 'two startup packets', raw: a, twoPackets: true },
    { label: 'lost first response', raw: a, loseFirst: true },
    { label: 'initial lock', raw: a, locked: true },
    { label: 'missing', raw: null },
    { label: 'corrupt', raw: corrupt },
    { label: 'corrupt, read before the listener exists', raw: corrupt, lateListener: true },
    { label: 'zero bytes', raw: '' },
    { label: 'over limit', raw: oversize },
    { label: 'future', raw: future },
    { label: 'v7', raw: legacy },
    { label: 'BOM', raw: bom },
  ];

  async function start(scenario: Start) {
    native.externalWrite(scenario.raw);
    native.locked = Boolean(scenario.locked);
    native.writeProtected = Boolean(scenario.writeProtected);
    if (scenario.loseFirst) {
      await tick(1); // The first request is lost before the listener exists.
      native.read('Send');
      native.takeRead();
      native.deliver(0, false, true); // The unsolicited first state is also lost.
      return;
    }
    if (scenario.lateListener) {
      native.read('Send');
      await deliver();
      return;
    }
    native.connect();
    await tick(1);
    if (scenario.twoPackets) {
      native.takeRead();
      native.externalWrite(b);
      native.read('Send');
      native.takeRead();
    }
    if (scenario.ready) await deliver();
  }

  const editEvents: Event[] = ['edit', 'hud', 'opening', 'preset', 'preset legacy'];
  const fileEvents: Partial<Record<Event, string | null>> = {
    'external A': a, 'external B': b, corrupt, bom, empty: '', oversize, v7: legacy, future, delete: null,
  };

  async function run(event: Event) {
    if (event === 'tick initial') return tick(1_000);
    if (event === 'debounce') return tick(200);
    if (event === 'timeout') return tick(3_000);
    if (event === 'preset' || event === 'preset legacy') return preset(event === 'preset' ? 1 : undefined, event === 'preset' ? 76 : 86);
    if (event in fileEvents) {
      native.externalWrite(fileEvents[event]!);
      return;
    }
    await act(async () => {
      switch (event) {
        case 'connect': native.connect(); break;
        case 'request': native.read('Request'); break;
        case 'game': native.read('Send'); break;
        case 'edit': api.updateSetting('general.opacity', api.settings.general.opacity === 88 ? 83 : 88); break;
        case 'hud':
          if (usesCluster(api.settings)) api.updateSetting('clusterLayouts.clusterMain.dx', resolveClusterRow(api.settings, 'clusterMain').dx + 25);
          else api.updateSetting('itemLayouts.player.gold.x', (api.settings.itemLayouts['player.gold']?.x ?? 0) + 25);
          break;
        case 'opening': api.setSettingsOpen(true); break;
        case 'accept': native.accept(); break;
        case 'take': native.take(); break;
        case 'observe': native.decide(); break;
        case 'backup': native.backup(); break;
        case 'replace': native.replace(); break;
        case 'deliver': native.deliver(); break;
        case 'late': native.deliver(native.packets.length - 1); break;
        case 'duplicate': native.deliver(0, true); break;
        case 'lose message': native.deliver(0, false, true); break;
        case 'lose write': native.accept(true); break;
        case 'lock': native.locked = true; break;
        case 'unlock': native.locked = false; break;
        case 'fail': native.writeProtected = true; break;
        case 'restore': native.writeProtected = false; break;
      }
    });
  }

  function startTrace(): TraceState {
    // A first file that could not be read leaves nothing to keep.
    const retained = api.settingsReady && api.settingsFileNotice?.kind !== 'loadFailed';
    return { edits: {}, seenGen: api.settingsReady ? native.state.gen : -1, retained };
  }

  async function runTrace(trace: Event[], state = startTrace()) {
    for (const event of trace) {
      const before = projected(api.settings);
      const wasReady = api.settingsReady;
      const allowedOnOpen = api.allowAutomaticSave;
      const awaitingExternal = native.disk !== native.knownRaw
        || (native.state.gen > 0 && !native.received.has(native.state.gen));
      const submissions = native.submitted.length;
      const delivery = event === 'late' ? native.packets[native.packets.length - 1]
        : event === 'deliver' || event === 'duplicate' ? native.packets[0] : undefined;
      if (event !== 'opening' && editEvents.includes(event)) state.protectedOpening = undefined;
      await run(event);
      const after = projected(api.settings);
      if (event === 'hud' && wasReady) expect(after.hudX).not.toBe(before.hudX);
      if (event === 'opening' && wasReady && !allowedOnOpen) {
        expect(after.onboarding).toBe(before.onboarding);
        expect(native.submitted.length).toBe(submissions);
        if (deadlines.size === 0 && !native.active && !native.pending && !native.incoming.length) {
          state.protectedOpening = submissions;
        }
      }
      if (api.allowAutomaticSave) state.protectedOpening = undefined;
      if (state.protectedOpening !== undefined) expect(native.submitted.length).toBe(state.protectedOpening);
      if (editEvents.includes(event)) {
        for (const field of Object.keys(before) as Field[]) {
          if (before[field] !== after[field]) state.edits[field] = {
            expected: after[field], externalVersion: native.externalVersion, awaitingExternal,
          };
        }
      }
      if (delivery && 'state' in delivery && delivery.state.kind !== 'unreadable' && delivery.state.gen > state.seenGen) {
        const { gen, kind, body } = delivery.state;
        state.seenGen = gen;
        if (kind === 'missing') state.retained = false;
        else if (kind === 'file' && body && effective(body)) {
          state.retained = Number(JSON.parse(body).schemaVersion) <= 8;
        } else {
          expect(api.settingsFileNotice?.kind).toBe('loadFailed');
          expect(Boolean(api.settingsFileNotice?.kind === 'loadFailed' && api.settingsFileNotice.retained)).toBe(state.retained);
          expect(api.allowAutomaticSave).toBe(false);
          if (state.retained && api.settingsOpen && !usesCluster(api.settings) && api.settings.cluster.noticeState === 'pending') {
            expect(api.clusterNoticeVisible).toBe(true);
          }
        }
      } else if (delivery && 'result' in delivery && delivery.result.result === 'ok' && api.settingsSyncState === 'saved') {
        state.retained = true;
      }
      expect(native.violations, native.violations.join(', ')).toEqual([]);
    }
    return state;
  }

  async function assertSettledTrace(edits: Partial<Record<Field, Edit>>) {
    await settle();
    assertAgreement();
    const disk = effective(native.disk);
    if (api.settingsSyncState === 'failed') return;
    for (const [field, edit] of Object.entries(edits) as [Field, Edit][]) {
      // Actual byte changes after an edit can invoke policy P. A new edit made
      // against a disk change already awaiting adoption also has a stale base.
      if (edit.externalVersion !== native.externalVersion || edit.awaitingExternal) continue;
      expect(disk && projected(disk)[field], 'G2 ' + field).toBe(edit.expected);
    }
  }

  const signature = (traceState: TraceState, extra: number) => JSON.stringify({
    disk: native.disk, gen: native.state.gen, known: native.state.known,
    lastWrite: native.state.lastWrite, lastCommit: native.state.lastCommit,
    listener: native.listener, locked: native.locked, writeProtected: native.writeProtected,
    pending: native.pending, active: native.active, incoming: native.incoming,
    lastDispatched: native.submitted.slice(-2), lastOutcomes: native.outcomes.slice(-2),
    packets: native.packets, seen: [...native.received], traceState, extra, externalVersion: native.externalVersion,
    ready: api.settingsReady, waitingRead: api.settingsReadRetrying, open: api.settingsOpen, settings: api.settings,
    status: api.settingsSyncState, automatic: api.allowAutomaticSave, notice: api.settingsFileNotice,
    queuedPayload: [...deadlines.values()].some(timer => timer.repeat === 0 && api.settingsReady) ? api.settings : null,
    deferred: [native.deferredRequest, native.deferredSend],
    timers: [...deadlines.values()].map(timer => [timer.at - Date.now(), timer.repeat]),
    backups: native.backups, sessionCopyKept: native.sessionCopyKept, violations: native.violations, bindings: native.applied,
    lastReplacement: native.replacements[native.replacements.length - 1],
  });

  const normal = new Set<Event>([
    'connect', 'tick initial', 'edit', 'debounce', 'accept', 'take', 'observe', 'backup', 'replace', 'deliver',
  ]);
  const branching: Event[] = [
    ...normal, 'request', 'opening', 'hud', 'preset', 'lock', 'unlock', 'fail', 'restore',
    'lose message', 'late', 'duplicate', 'lose write', 'timeout', 'corrupt', 'external B', 'delete',
  ];

  function enabled(event: Event) {
    switch (event) {
      case 'connect': return !native.listener;
      case 'tick initial': return !api.settingsReady && !native.deferredRequest && !native.packets.length;
      case 'request': return !native.deferredRequest;
      case 'game': return !native.deferredSend;
      case 'edit':
      case 'hud':
      case 'preset':
      case 'preset legacy': return api.settingsReady;
      case 'opening': return !api.settingsOpen;
      case 'debounce': return api.settingsReady && [...deadlines.values()].some(timer => timer.repeat === 0);
      case 'accept':
      case 'lose write': return native.incoming.length > 0;
      case 'take': return !native.active && Boolean(native.pending || native.deferredRequest || native.deferredSend);
      case 'observe': return native.active && !native.active.approved;
      case 'backup': return native.active?.approved && !native.active.backedUp;
      case 'replace': return native.active?.backedUp;
      case 'deliver':
      case 'duplicate':
      case 'lose message': return native.packets.length > 0;
      case 'late': return native.packets.length > 1;
      case 'timeout': return [...deadlines.values()].some(timer => timer.repeat === 3_000);
      case 'lock': return !native.locked;
      case 'unlock': return native.locked;
      case 'fail': return !native.writeProtected;
      case 'restore': return native.writeProtected;
      default: return native.disk !== fileEvents[event];
    }
  }

  it('explores seven-event startup and write interleavings plus seeded traces', async () => {
    const started = process.hrtime.bigint();
    const depth = 7;
    const seed = 0x6072026;
    const trials = 480;
    const length = 28;
    let visits = 0;
    let random = seed;
    const exercised = new Set<Event>();
    const failures: string[] = [];

    for (const scenario of starts) {
      const queue: Array<{ trace: Event[]; extra: number }> = [{ trace: [], extra: 0 }];
      const visited = new Set<string>();
      for (let cursor = 0; cursor < queue.length; cursor++) {
        const { trace, extra } = queue[cursor];
        await reset();
        await start(scenario);
        try {
          const traceState = await runTrace(trace);
          const key = signature(traceState, extra);
          if (visited.has(key)) continue;
          visited.add(key);
          if (trace.length < depth) {
            for (const event of branching) {
              // Full write path plus one interference event. The seeded runs mix multiple disruptions.
              const cost = Number(!normal.has(event));
              if (extra + cost > 1 || !enabled(event) || (event === 'edit' && trace.includes('edit'))) continue;
              exercised.add(event);
              queue.push({ trace: [...trace, event], extra: extra + cost });
            }
          }
          await assertSettledTrace(traceState.edits);
        } catch (error) {
          throw new Error(`${scenario.label} BFS [${trace.join(', ')}]: ${error instanceof Error ? error.stack : error}`);
        }
      }
      visits += visited.size;
    }

    for (let trial = 0; trial < trials; trial++) {
      const scenario = starts[trial % starts.length];
      await reset();
      await start(scenario);
      const trace: Event[] = [];
      try {
        const traceState = startTrace();
        for (let step = 0; step < length; step++) {
          const choices = events.filter(enabled);
          random ^= random << 13;
          random ^= random >>> 17;
          random ^= random << 5;
          const event = choices[(random >>> 0) % choices.length];
          trace.push(event);
          await runTrace([event], traceState);
        }
        await assertSettledTrace(traceState.edits);
      } catch (error) {
        failures.push(`${scenario.label} trace ${trial} [${trace.join(', ')}]: ${error instanceof Error ? error.stack : error}`);
        if (failures.length === 5) break;
      }
    }
    console.info({
      depth, branchEvents: branching.length, exercised: exercised.size, visits, trials, length,
      seed: '0x' + seed.toString(16), ms: Number(process.hrtime.bigint() - started) / 1_000_000,
      failures: failures.length,
    });
    expect([...exercised].sort()).toEqual([...branching].sort());
    expect(failures).toEqual([]);
  }, 90_000);
});
