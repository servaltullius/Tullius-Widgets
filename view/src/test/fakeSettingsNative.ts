import { isNewerSettingsRevision, isSettingsRevision } from '../hooks/settingsShared';
import type { SettingsResult, SettingsStateMessage, SettingsWriteRecord } from '../types/settingsSync';
import { sanitizeHotkeys } from '../utils/hotkeys';

export type Observation = null
  | { kind: 'missing' }
  | { kind: 'bytes'; raw: string }
  | { kind: 'notSendable'; size: number; hash: number | string };

type State = { gen: number; known: Observation; lastWrite?: SettingsWriteRecord; lastCommit?: number };
export type Save = { baseGen: number; rev: number; loadedFile: boolean; loadedRev: number | null; payload: string; seen?: string | null };

const same = (a: Observation, b: Observation) => JSON.stringify(a) === JSON.stringify(b);

export function noticeAction(known: Observation, observed: Observation) {
  if (!observed && !known) return 'InitialUnreadable';
  if (!observed || same(observed, known)) return 'Unchanged';
  return 'Adopt';
}

export type ReadRequest = 'Send' | 'Request' | 'GameLoad';

export function readAction(request: ReadRequest, busy: boolean) {
  if (busy) return request === 'Request' ? 'DeferRequest' : 'DeferSend';
  return request === 'Request' ? 'ObserveForRequest' : 'ObserveForSend';
}

export function writeAction(state: State, observed: Observation, save: Pick<Save, 'baseGen' | 'rev' | 'payload'>) {
  const { baseGen, rev, payload } = save;
  if (!observed) {
    if (baseGen === state.gen && rev === state.lastWrite?.rev && rev === state.lastCommit
      && state.known?.kind === 'bytes' && state.known.raw === payload) return 'AlreadyWritten';
    return 'Failed';
  }
  if (!same(observed, state.known)) return 'StaleAndObserve';
  if (baseGen !== state.gen) return 'StaleAndReply';
  if (state.lastWrite && rev !== state.lastWrite.rev && !isNewerSettingsRevision(rev, state.lastWrite.rev)) {
    return 'Superseded';
  }
  if (rev === state.lastCommit && observed.kind === 'bytes' && observed.raw === payload) return 'AlreadyWritten';
  return 'Write';
}

export function recordFailure(state: State, baseGen: number, rev: number) {
  if (baseGen === state.gen && (!state.lastWrite || isNewerSettingsRevision(rev, state.lastWrite.rev))) {
    state.lastWrite = { rev, result: 'failed' };
  }
}

export function readSaveRevision(payload: string): number | undefined {
  const rev = parseObject(payload)?.rev;
  return isSettingsRevision(rev) ? rev : undefined;
}

const limit = 256 * 1024;
const oversized = new Map<string, Observation>();
const stripBom = (raw: string) => raw.replace(/^\uFEFF/u, '');

function identify(raw: string | null): Observation {
  if (raw === null) return { kind: 'missing' };
  const bytes = new TextEncoder().encode(raw);
  if (bytes.length === 0) return { kind: 'notSendable', size: 0, hash: '0' };
  if (bytes.length <= limit) return { kind: 'bytes', raw };
  if (oversized.has(raw)) return oversized.get(raw)!;
  let hash = 14695981039346656037n;
  for (const byte of bytes) hash = BigInt.asUintN(64, (hash ^ BigInt(byte)) * 1099511628211n);
  const observed: Observation = { kind: 'notSendable', size: bytes.length, hash: String(hash) };
  oversized.set(raw, observed);
  return observed;
}

function parseObject(raw: string | null): Record<string, unknown> | null {
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(stripBom(raw));
    return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    return null;
  }
}

export function nativeBindings(raw: string | null) {
  const general = parseObject(raw)?.general as Record<string, unknown> | undefined;
  const display = general?.freeCameraDisplay;
  return {
    ...sanitizeHotkeys(general?.settingsHotkey, general?.visibilityHotkey),
    freeCameraDisplay: display === 'all' || display === 'vitals' ? display : 'hide',
  };
}

type Packet = { state: SettingsStateMessage; knownRaw: string | null; announcedRaw: string | null }
  | { result: { baseGen?: number; rev?: number; result: SettingsResult } };
type ActiveWrite = { save: Save; failures: number; backupBefore: string; approved?: Observation; backedUp?: boolean };

export class FakeSettingsNative {
  disk: string | null = null;
  externalVersion = 0;
  announcedRaw: string | null = null;
  knownRaw: string | null = null;
  readonly state: State = { gen: 0, known: null };
  readonly packets: Packet[] = [];
  readonly incoming: Save[] = [];
  readonly submitted: Save[] = [];
  readonly received = new Map<number, string | null>();
  readonly backups: Array<{ name: string; raw: string }> = [];
  readonly replacements: Array<{ gen: number; old: string | null; current: string }> = [];
  readonly outcomes: Array<{ save: Save; result: SettingsResult }> = [];
  readonly violations: string[] = [];
  /** What the plugin would log, for the view that is connected. */
  loadFailures: Array<{ gen: number; reason: string }> = [];
  applied = nativeBindings(null);
  locked = false;
  writeProtected = false;
  selfTest = false;
  accesses = 0;
  listener = false;
  lastAccepted?: Save;
  pending?: Save;
  active?: ActiveWrite;
  deferredRequest = false;
  deferredSend = false;
  deferredGameLoad = false;
  external = false;
  failures = 0;
  sessionCopyKept = false;
  private backupNumber = 0;

  externalWrite(raw: string | null) {
    if (this.disk !== raw) this.externalVersion++;
    this.disk = raw;
  }

  observe() {
    this.accesses++;
    return this.locked ? null : identify(this.disk);
  }

  notice(observed: Observation, gameLoad = false) {
    const action = noticeAction(this.state.known, observed);
    if (action === 'Adopt') {
      this.external = this.state.known !== null;
      this.state.gen++;
      this.announcedRaw = this.knownRaw = this.disk;
      this.state.known = observed;
      this.state.lastWrite = undefined;
      this.state.lastCommit = undefined;
      if (observed?.kind === 'missing') this.applied = nativeBindings(null);
      if (observed?.kind === 'bytes' && parseObject(observed.raw)) this.applied = nativeBindings(observed.raw);
    } else if (action === 'InitialUnreadable') {
      this.applied = nativeBindings(null);
    }
    const known = this.state.known;
    const kind = known?.kind === 'bytes' ? 'file' : known?.kind ?? 'unreadable';
    const body = known?.kind === 'bytes' ? stripBom(known.raw) : undefined;
    this.packets.push({
      state: {
        gen: this.state.gen, kind, external: this.external, body,
        lastWrite: this.state.lastWrite, lastCommit: this.state.lastCommit,
        ...(gameLoad ? { trigger: 'gameLoad' as const } : {}),
      },
      knownRaw: this.knownRaw, announcedRaw: this.announcedRaw,
    });
  }

  read(request: ReadRequest) {
    if (this.selfTest) return;
    const action = readAction(request, Boolean(this.active || this.pending));
    if (action === 'DeferRequest' || action === 'ObserveForRequest') this.deferredRequest = true;
    else {
      this.deferredSend = true;
      if (request === 'GameLoad') this.deferredGameLoad = true;
    }
  }

  takeRead() {
    if (this.active || this.pending || (!this.deferredRequest && !this.deferredSend)) return false;
    if (this.deferredRequest) {
      this.deferredRequest = false;
      if (!this.deferredGameLoad) this.deferredSend = false;
      this.notice(this.observe(), false);
      return true;
    }
    const gameLoad = this.deferredGameLoad;
    this.deferredSend = false;
    this.deferredGameLoad = false;
    this.notice(this.observe(), gameLoad);
    return true;
  }

  connect() {
    this.listener = true;
    window.onSettingsLoadFailed = failure => this.loadFailures.push(JSON.parse(failure));
    window.requestSettings = () => {
      if (this.selfTest) {
        this.packets.push({
          state: { gen: 1, kind: 'missing', external: false }, knownRaw: null, announcedRaw: null,
        });
      } else this.read('Request');
    };
    window.onSettingsChanged = payload => {
      if (this.selfTest) return;
      const rev = readSaveRevision(payload);
      const data = parseObject(payload);
      const baseGen = typeof data?.baseGen === 'number' && Number.isSafeInteger(data.baseGen) && data.baseGen >= 0
        ? data.baseGen : undefined;
      if (rev === undefined || baseGen === undefined) {
        this.packets.push({ result: { baseGen, rev, result: 'failed' } });
      } else {
        const save = { ...data, rev, baseGen, payload, seen: this.received.get(baseGen) } as Save;
        this.incoming.push(save);
        this.submitted.push(save);
      }
    };
  }

  detachView() {
    this.received.clear();
    this.loadFailures = [];
    delete window.onSettingsLoadFailed;
    delete window.requestSettings;
    delete window.onSettingsChanged;
    this.listener = false;
  }

  deliver(index = 0, duplicate = false, drop = false) {
    const entry = duplicate ? this.packets[index] : this.packets.splice(index, 1)[0];
    if (!entry || drop) return;
    if ('state' in entry) {
      if (!window.settingsState) return;
      const { state, knownRaw, announcedRaw } = entry;
      if (state.kind === 'file' && typeof state.body === 'string') {
        if (knownRaw === null || state.body !== stripBom(knownRaw)) this.violations.push('G1: wrong body for the disk observation');
        else this.received.set(state.gen, announcedRaw);
      } else if (state.kind === 'missing' || state.kind === 'notSendable') {
        const observed = identify(knownRaw);
        if (observed?.kind !== state.kind) this.violations.push('G1: wrong kind for the disk observation');
        else this.received.set(state.gen, announcedRaw);
      }
      window.settingsState(JSON.stringify(state));
    } else window.onSettingsSyncResult?.(entry.result.rev, entry.result.result, entry.result.baseGen);
  }

  accept(drop = false) {
    const next = this.incoming.shift();
    if (next && !drop) {
      this.lastAccepted = next;
      this.pending = next;
    }
  }

  take() {
    if (this.active) return;
    if (this.pending) {
      this.active = { save: this.pending, failures: 0, backupBefore: JSON.stringify(this.backups) };
      this.pending = undefined;
    } else this.takeRead();
  }

  finish(result: SettingsResult) {
    const { save } = this.active!;
    if (result === 'failed') recordFailure(this.state, save.baseGen, save.rev);
    else if (result === 'ok') this.state.lastWrite = { rev: save.rev, result };
    this.outcomes.push({ save, result });
    this.packets.push({ result: { baseGen: save.baseGen, rev: save.rev, result } });
    this.active = undefined;
  }

  decide() {
    if (!this.active || this.active.approved) return;
    const observed = this.observe();
    const { save, backupBefore } = this.active;
    if (JSON.stringify(this.backups) !== backupBefore) this.violations.push('G5: backup mutated before write permission');
    const action = new TextEncoder().encode(save.payload).length > limit ? 'Failed' : writeAction(this.state, observed, save);
    if (action === 'Write') this.active.approved = observed;
    else if (action === 'Failed') this.finish('failed');
    else if (action === 'Superseded') this.finish('superseded');
    else if (action === 'AlreadyWritten') this.finish('ok');
    else {
      this.notice(observed);
      this.finish('stale');
    }
  }

  backup() {
    const active = this.active;
    if (!active?.approved || active.backedUp) return;
    if (!same(this.observe(), active.approved)) {
      active.approved = undefined;
      return;
    }
    const { save } = active;
    if (this.disk !== null) {
      if (!this.sessionCopyKept) this.backups.push({ name: '.prev', raw: this.disk });
      const existing = active.approved.kind === 'bytes' ? parseObject(this.disk) : null;
      const existingRev = existing && isSettingsRevision(existing.rev) ? existing.rev : undefined;
      const legacy = existing && !Object.prototype.hasOwnProperty.call(existing, 'rev') && existing.general !== null
        && typeof existing.general === 'object' && !Array.isArray(existing.general);
      const unloaded = existingRev !== undefined
        ? existingRev !== this.state.lastCommit && !(save.loadedFile && save.loadedRev === existingRev)
        : !(legacy && save.loadedFile);
      if (unloaded || legacy) {
        this.backups.push({ name: `.unloaded-${++this.backupNumber}.bak`, raw: this.disk });
        if (this.backups.length > 5 + Number(this.backups.some(copy => copy.name === '.prev'))) {
          this.backups.splice(this.backups.findIndex(copy => copy.name !== '.prev'), 1);
        }
      }
    }
    // Backup permission failures and storage naming are exercised against real files in C++.
    this.sessionCopyKept = true;
    active.backedUp = true;
  }

  replace() {
    const active = this.active;
    if (!active?.approved || !active.backedUp) return;
    const { save } = active;
    if (!same(this.observe(), active.approved)) {
      active.approved = undefined;
      active.backedUp = false;
      active.backupBefore = JSON.stringify(this.backups);
      return;
    }
    if (this.writeProtected) {
      this.failures++;
      if (++active.failures === 2) this.finish('failed');
      else {
        active.approved = undefined;
        active.backedUp = false;
        active.backupBefore = JSON.stringify(this.backups);
      }
      return;
    }
    const last = this.replacements[this.replacements.length - 1];
    const expected = last?.gen === save.baseGen ? last.current : this.announcedRaw;
    if (save.seen === undefined || save.seen !== this.announcedRaw || this.disk !== expected) {
      this.violations.push(`G1: unseen external bytes for generation ${save.baseGen}`);
    }
    this.replacements.push({ gen: save.baseGen, old: this.disk, current: save.payload });
    this.disk = this.knownRaw = save.payload;
    this.state.known = { kind: 'bytes', raw: save.payload };
    this.state.lastCommit = save.rev;
    this.applied = nativeBindings(save.payload);
    this.finish('ok');
  }

  pump() {
    for (let pass = 0; pass < 32; pass++) {
      while (this.incoming.length) this.accept();
      if (!this.pending && !this.active && !this.deferredRequest && !this.deferredSend) return;
      this.take();
      this.decide();
      this.backup();
      this.replace();
    }
    throw new Error('Native writer did not become idle');
  }
}
