import type { Language } from '../types/settings';
import type { RuntimeDiagnostics } from '../types/runtime';
import { t } from '../i18n/translations';

interface RuntimeWarningBannerProps {
  text: string;
  runtimeDiagnostics: RuntimeDiagnostics;
  lang: Language;
}

export function RuntimeWarningBanner({
  text,
  runtimeDiagnostics,
  lang,
}: RuntimeWarningBannerProps) {
  return (
    <div style={{
      position: 'fixed',
      top: '14px',
      left: '50%',
      transform: 'translateX(-50%)',
      background: 'var(--tw-color-runtime-bg)',
      border: '1px solid var(--tw-color-runtime-border)',
      color: 'var(--tw-color-runtime-text)',
      borderRadius: 'var(--tw-radius-md)',
      padding: '10px 14px',
      zIndex: 1400,
      fontFamily: 'var(--tw-font-ui)',
      minWidth: '480px',
      maxWidth: '80vw',
      boxShadow: 'var(--tw-shadow-overlay-strong)',
      pointerEvents: 'none',
    }}>
      <div style={{ fontSize: '15px', fontWeight: 700, marginBottom: '2px' }}>{text}</div>
      <div style={{ fontSize: '12px', opacity: 0.95, wordBreak: 'break-all' }}>
        {t(lang, 'runtimeWarningDetails')}: runtime {runtimeDiagnostics.runtimeVersion}, SKSE {runtimeDiagnostics.skseVersion}, {runtimeDiagnostics.addressLibraryPath}
      </div>
    </div>
  );
}

interface SettingsSyncWarningBannerProps {
  text: string;
  hasRuntimeWarning: boolean;
  /** Set for a second banner shown while the save warning is up, so the two do not overlap. */
  stackBelowSyncWarning?: boolean;
  testId?: string;
}

export function SettingsSyncWarningBanner({
  text,
  hasRuntimeWarning,
  stackBelowSyncWarning = false,
  testId,
}: SettingsSyncWarningBannerProps) {
  const top = (hasRuntimeWarning ? 84 : 14) + (stackBelowSyncWarning ? 52 : 0);
  return (
    <div data-testid={testId} style={{
      position: 'fixed',
      top: `${top}px`,
      left: '50%',
      transform: 'translateX(-50%)',
      background: 'var(--tw-color-sync-bg)',
      border: '1px solid var(--tw-color-sync-border)',
      color: 'var(--tw-color-sync-text)',
      borderRadius: 'var(--tw-radius-md)',
      padding: '10px 14px',
      zIndex: 1390,
      fontFamily: 'var(--tw-font-ui)',
      minWidth: '380px',
      maxWidth: '80vw',
      boxShadow: 'var(--tw-shadow-overlay-soft)',
      pointerEvents: 'none',
      fontSize: '13px',
      fontWeight: 600,
      textAlign: 'center',
    }}>
      {text}
    </div>
  );
}

interface OnboardingPanelProps {
  lang: Language;
  settingsKeyLabel: string;
  visibilityKeyLabel: string;
}

// Shown while the settings are closed, when the view has no cursor in the game: text only, and opening
// the settings ends it.
export function OnboardingPanel({
  lang,
  settingsKeyLabel,
  visibilityKeyLabel,
}: OnboardingPanelProps) {
  return (
    <div data-testid="onboarding" style={{
      position: 'fixed',
      top: '28px',
      right: '28px',
      background: 'var(--tw-color-onboarding-bg)',
      border: '1px solid var(--tw-color-onboarding-border)',
      borderRadius: 'var(--tw-radius-lg)',
      padding: '18px 20px',
      zIndex: 1300,
      color: 'var(--tw-color-onboarding-text)',
      fontFamily: 'var(--tw-font-ui)',
      width: 'clamp(420px, 30vw, 560px)',
      boxShadow: 'var(--tw-shadow-overlay-panel)',
    }}>
      <div style={{ fontSize: '19px', fontWeight: 700, marginBottom: '10px' }}>
        {t(lang, 'onboardingTitle')}
      </div>
      <div style={{ fontSize: '15px', lineHeight: 1.55, opacity: 0.96 }}>
        <div>{t(lang, 'onboardingLine1').replace('{key}', settingsKeyLabel)}</div>
        <div>{t(lang, 'onboardingLine2').replace('{key}', visibilityKeyLabel)}</div>
        <div>{t(lang, 'onboardingLine5')}</div>
        <div>{t(lang, 'onboardingLine3')}</div>
        <div>{t(lang, 'onboardingLine4')}</div>
        <div style={{ marginTop: '10px', opacity: 0.8 }}>{t(lang, 'onboardingOnce')}</div>
      </div>
    </div>
  );
}
