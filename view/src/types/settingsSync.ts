export type SettingsResult = 'ok' | 'failed' | 'stale' | 'superseded';

export interface SettingsWriteRecord {
  rev: number;
  result: SettingsResult;
}

export interface SettingsStateMessage {
  gen: number;
  kind: 'file' | 'missing' | 'unreadable' | 'notSendable';
  external: boolean;
  trigger?: 'gameLoad';
  body?: string;
  lastWrite?: SettingsWriteRecord;
  lastCommit?: number;
}
