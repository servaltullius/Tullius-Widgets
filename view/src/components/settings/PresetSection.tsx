import { useEffect, useRef, useState } from 'react';
import { prepareFreeLayout } from '../../hooks/freeLayoutMigration';
import { usesCluster } from '../../data/clusterRegistry';
import { BRIDGE_CALLBACKS } from '../../constants/bridge';
import { callNative } from '../../utils/nativeCalls';
import type { Language, WidgetSettings } from '../../types/settings';
import { t } from '../../i18n/translations';

interface PresetSectionProps {
  lang: Language;
  settings: WidgetSettings;
}

function buildPresetExportPayload(settings: WidgetSettings): string {
  const presetSettings: Partial<WidgetSettings> = { ...(usesCluster(settings) ? prepareFreeLayout(settings) : settings) };
  delete presetSettings.positions;
  delete presetSettings.layouts;
  delete presetSettings.groupScales;
  // Saved layout slots and key bindings belong to the player, not the preset.
  delete presetSettings.layoutSlots;
  const general: Partial<WidgetSettings['general']> = { ...settings.general };
  delete general.settingsHotkey;
  delete general.visibilityHotkey;
  presetSettings.general = general as WidgetSettings['general'];
  const cluster: Partial<WidgetSettings['cluster']> = { ...settings.cluster };
  delete cluster.noticeState;
  return JSON.stringify({ ...presetSettings, cluster });
}

export function PresetSection({ lang, settings }: PresetSectionProps) {
  const [message, setMessage] = useState<'exportDone' | 'importDone' | 'importFail' | null>(null);
  const [confirmImport, setConfirmImport] = useState(false);
  const messageTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const scheduleMessageClear = () => {
      if (messageTimerRef.current !== null) {
        window.clearTimeout(messageTimerRef.current);
      }
      messageTimerRef.current = window.setTimeout(() => {
        setMessage(null);
        messageTimerRef.current = null;
      }, 3000);
    };

    window[BRIDGE_CALLBACKS.onExportResult] = (success: boolean) => {
      if (success) {
        setMessage('exportDone');
        scheduleMessageClear();
      }
    };
    window[BRIDGE_CALLBACKS.onImportResult] = (success: boolean) => {
      setMessage(success ? 'importDone' : 'importFail');
      scheduleMessageClear();
    };
    return () => {
      delete window[BRIDGE_CALLBACKS.onExportResult];
      delete window[BRIDGE_CALLBACKS.onImportResult];
      if (messageTimerRef.current !== null) {
        window.clearTimeout(messageTimerRef.current);
        messageTimerRef.current = null;
      }
    };
  }, []);

  return (
    <>
      <div className="tw-p-button-row" style={{ marginTop: 'calc(4px * var(--ps))' }}>
        <button type="button" className="tw-p-btn" style={{ flex: 1 }} onClick={() => callNative(BRIDGE_CALLBACKS.onExportSettings, buildPresetExportPayload(settings))}>
          {t(lang, 'exportPreset')}
        </button>
        <button type="button" className="tw-p-btn" style={{ flex: 1 }} onClick={() => setConfirmImport(true)}>
          {t(lang, 'importPreset')}
        </button>
      </div>
      {confirmImport && (
        <>
          <p className="tw-p-note">{t(lang, 'presetImportConfirm')}</p>
          <div className="tw-p-button-row">
            <button type="button" className="tw-p-btn is-primary" data-testid="confirm-preset-import" onClick={() => {
              setConfirmImport(false);
              callNative(BRIDGE_CALLBACKS.onImportSettings, '');
            }}>
              {t(lang, 'importPreset')}
            </button>
            <button type="button" className="tw-p-btn" onClick={() => setConfirmImport(false)}>{t(lang, 'layoutModeCancel')}</button>
          </div>
        </>
      )}
      {message && (
        <p className={`tw-p-note tw-p-help ${message === 'importFail' ? 'is-warn' : 'is-good'}`} role="status">{t(lang, message)}</p>
      )}
      <p className="tw-p-note">{t(lang, 'presetHint')}</p>
    </>
  );
}
