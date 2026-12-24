import { useState } from 'react';
import type { Language } from '../../types/settings';
import { t } from '../../i18n/translations';
import { hexToHsv, hsvToHex, type Hsv } from '../../utils/hsv';
import { SettingRow, SliderRow, SubSettings } from './SettingsControls';

const PRESET_COLORS = [
  '', '#6699cc', '#cc6666', '#66cc99', '#cc99cc', '#ccaa66', '#66cccc', '#ffffff',
];
// The tone the presets share, for a slider that cannot show on the current colour by itself.
const PRESET_TONE = { s: 50, v: 80 };
const HUE_TRACK = 'linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)';

const orTone = (part: 's' | 'v', value: number) => (Math.round(value) === 0 ? PRESET_TONE[part] : value);
const between = (from: Hsv, to: Hsv) => `linear-gradient(to right, ${hsvToHex(from)}, ${hsvToHex(to)})`;

// The row is near the end of its category, where opened sliders would start below the window's edge.
// (jsdom has no scrollIntoView.)
const bringIntoView = (sliders: HTMLElement | null) => sliders?.scrollIntoView?.({ block: 'nearest' });

interface AccentColorRowProps {
  lang: Language;
  /** The saved choice: a colour, or '' to follow the HUD. */
  value: string;
  /** The colour in use, whichever of the two it comes from. */
  shownColor: string;
  onChange: (color: string) => void;
}

// The custom colour is picked with sliders because the game's engine has no colour input: it turns
// <input type="color"> into a text box, which saved whatever was typed.
export function AccentColorRow({ lang, value, shownColor, onChange }: AccentColorRowProps) {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState(() => hexToHsv(shownColor));
  // Grey and black do not hold a hue, so the sliders keep their own position for as long as it
  // still gives the colour in use.
  const hsv = hsvToHex(picked) === shownColor.toLowerCase() ? picked : hexToHsv(shownColor);
  const { h, s, v } = hsv;
  const pick = (next: Hsv) => {
    setPicked(next);
    onChange(hsvToHex(next));
  };

  return (
    <>
      <SettingRow label={t(lang, 'accentColor')} help={value || t(lang, 'accentAuto')}>
        <span className="tw-p-swatches">
          {PRESET_COLORS.map(color => (
            <button
              key={color || 'auto'}
              type="button"
              className="tw-p-swatch"
              aria-pressed={value === color}
              aria-label={color || t(lang, 'accentAuto')}
              title={color || t(lang, 'accentAuto')}
              onClick={() => onChange(color)}
              style={{ background: color || 'linear-gradient(135deg, #6699cc, #cc6666, #66cc99)' }}
            />
          ))}
          <button
            type="button"
            className="tw-p-btn is-small"
            aria-expanded={open}
            aria-pressed={!PRESET_COLORS.includes(value)}
            onClick={() => setOpen(!open)}
          >
            <span className="tw-p-color-dot" style={{ background: shownColor }} aria-hidden="true" />
            {t(lang, 'accentCustom')}
            <span className="tw-p-select-caret" aria-hidden="true">▾</span>
          </button>
        </span>
      </SettingRow>
      {open && (
        <div ref={bringIntoView}>
          <SubSettings>
            <SliderRow
              label={t(lang, 'colorHue')}
              value={Math.round(h)}
              min={0}
              max={360}
              formatValue={degrees => `${degrees}°`}
              track={HUE_TRACK}
              onChange={hue => pick({ h: hue, s: orTone('s', s), v: orTone('v', v) })}
            />
            <SliderRow
              label={t(lang, 'colorSaturation')}
              value={Math.round(s)}
              min={0}
              max={100}
              formatValue={percent => `${percent}%`}
              track={between({ h, s: 0, v: orTone('v', v) }, { h, s: 100, v: orTone('v', v) })}
              onChange={saturation => pick({ h, s: saturation, v: orTone('v', v) })}
            />
            <SliderRow
              label={t(lang, 'colorBrightness')}
              value={Math.round(v)}
              min={0}
              max={100}
              formatValue={percent => `${percent}%`}
              track={between({ h, s, v: 0 }, { h, s, v: 100 })}
              onChange={brightness => pick({ h, s, v: brightness })}
            />
          </SubSettings>
        </div>
      )}
    </>
  );
}
