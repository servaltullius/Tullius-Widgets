import { useCallback, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import type { Language, WidgetItemLayout, WidgetSettings } from '../../types/settings';
import type { TimedEffect } from '../../types/stats';
import { t } from '../../i18n/translations';
import { attachedEffectCapacity } from '../../utils/clusterPresentation';
import { FONTS_READY_EVENT } from '../../utils/fontsReady';
import { getCompactEffectRowLimit } from '../../utils/hudPresentation';
import { TimedEffectList } from '../TimedEffectList';

export function ClusterEffects({ attached, up, layout, settings, effects, lang, editing }: {
  attached: boolean; up: boolean; layout: WidgetItemLayout; settings: WidgetSettings;
  effects: TimedEffect[]; lang: Language; editing: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(Infinity);
  const measure = useCallback(() => {
    if (!attached || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    setRoom(attachedEffectCapacity(up ? rect.bottom : rect.top, layout.scale, window.innerHeight, up));
  }, [attached, up, layout.scale]);
  const onResize = useEffectEvent(measure);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!attached || !element) return;
    const update = () => onResize();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(update) : null;
    if (element.parentElement) observer?.observe(element.parentElement);
    window.addEventListener(FONTS_READY_EVENT, update);
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener(FONTS_READY_EVENT, update);
      window.removeEventListener('resize', update);
      observer?.disconnect();
    };
  }, [attached]);
  useLayoutEffect(() => { queueMicrotask(measure); }, [measure, layout.x, layout.y, editing]);
  const direction = up ? 'up' : 'down';
  const format = attached ? 'vertical' : settings.cluster.effectsLayout;
  return <div ref={ref} className="cluster-effects" data-attached={attached}>
    <TimedEffectList effects={effects} emptyLabel={t(lang, 'timedEffectsEmpty')} variant="compact" cluster
      previewEmpty={editing} availableRoom={attached ? room : undefined}
      growDirection={direction} layout={format} maxVisible={attached ? settings.timedEffects.maxVisible
        : Math.min(settings.timedEffects.maxVisible, getCompactEffectRowLimit(layout, format, window.innerHeight, direction))} />
  </div>;
}
