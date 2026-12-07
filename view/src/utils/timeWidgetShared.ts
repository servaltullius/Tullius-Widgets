import { useEffect, useState } from 'react';
import { DAYS_IN_MONTH } from '../data/constants';
import { formatSkyrimDateTime, getLanguageLocale } from '../i18n/translations';
import type { Language } from '../types/settings';
import type { GameTimeInfo } from '../types/stats';
import { formatThousands } from './hudPresentation';

export const TIME_WIDGET_VALUE_MAX_WIDTH = 320;

interface NormalizedGameTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function pad2(value: number): string {
  return value.toString().padStart(2, '0');
}

function normalizeGameTime(gameTime: GameTimeInfo): NormalizedGameTime {
  const month = clamp(Math.trunc(gameTime.month), 0, 11);
  const maxDay = DAYS_IN_MONTH[month] ?? 31;
  return {
    year: Math.max(1, Math.trunc(gameTime.year)),
    month,
    day: clamp(Math.trunc(gameTime.day), 1, maxDay),
    hour: clamp(Math.trunc(gameTime.hour), 0, 23),
    minute: clamp(Math.trunc(gameTime.minute), 0, 59),
  };
}

function addGameMinutes(base: NormalizedGameTime, minutesToAdd: number): NormalizedGameTime {
  if (minutesToAdd <= 0) {
    return base;
  }

  let year = base.year;
  let month = base.month;
  let day = base.day;
  const totalMinutes = base.hour * 60 + base.minute + minutesToAdd;
  let minuteOfDay = totalMinutes % 1440;
  let dayCarry = Math.floor(totalMinutes / 1440);

  while (dayCarry > 0) {
    const daysInCurrentMonth = DAYS_IN_MONTH[month] ?? 31;
    const remainingDaysThisMonth = daysInCurrentMonth - day;
    if (dayCarry <= remainingDaysThisMonth) {
      day += dayCarry;
      dayCarry = 0;
      break;
    }

    dayCarry -= remainingDaysThisMonth + 1;
    day = 1;
    month += 1;
    if (month >= 12) {
      month = 0;
      year += 1;
    }
  }

  if (minuteOfDay < 0) {
    minuteOfDay += 1440;
  }

  const hour = Math.floor(minuteOfDay / 60);
  const minute = minuteOfDay % 60;

  return { year, month, day, hour, minute };
}

function advanceGameTime(gameTime: GameTimeInfo, nowMs: number): NormalizedGameTime {
  const base = normalizeGameTime(gameTime);
  const elapsedMs = Math.max(0, nowMs - gameTime.snapshotAtMs);
  const timeScale = Number.isFinite(gameTime.timeScale) ? Math.max(0, gameTime.timeScale) : 0;
  const elapsedGameMinutes = Math.floor((elapsedMs / 60000) * timeScale);
  return addGameMinutes(base, elapsedGameMinutes);
}

const cachedDateTimeFormatters: Record<string, Intl.DateTimeFormat> = {};
const cachedTimeOnlyFormatters: Record<string, Intl.DateTimeFormat> = {};

function createDateTimeFormatter(locale: string): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

function createTimeOnlyFormatter(locale: string): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

function getCachedDateTimeFormatter(lang: Language): Intl.DateTimeFormat {
  const locale = getLanguageLocale(lang);
  if (cachedDateTimeFormatters[locale]) {
    return cachedDateTimeFormatters[locale];
  }

  try {
    cachedDateTimeFormatters[locale] = createDateTimeFormatter(locale);
  } catch {
    cachedDateTimeFormatters[locale] = createDateTimeFormatter('en-US');
  }

  return cachedDateTimeFormatters[locale];
}

function getCachedTimeOnlyFormatter(lang: Language): Intl.DateTimeFormat {
  const locale = getLanguageLocale(lang);
  if (cachedTimeOnlyFormatters[locale]) {
    return cachedTimeOnlyFormatters[locale];
  }

  try {
    cachedTimeOnlyFormatters[locale] = createTimeOnlyFormatter(locale);
  } catch {
    cachedTimeOnlyFormatters[locale] = createTimeOnlyFormatter('en-US');
  }

  return cachedTimeOnlyFormatters[locale];
}

export function useSharedTimeWidgetClock(snapshotAtMs: number, enabled = true, refreshOnEnable = false): number {
  const [nowMs, setNowMs] = useState<number>(snapshotAtMs);

  useEffect(() => {
    setNowMs(snapshotAtMs);
  }, [snapshotAtMs]);

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    if (refreshOnEnable) setNowMs(Date.now());
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [enabled, refreshOnEnable]);

  return nowMs;
}

export function formatGameDateTime(gameTime: GameTimeInfo, nowMs: number, lang: Language): string {
  const current = advanceGameTime(gameTime, nowMs);
  const hhmm = `${pad2(current.hour)}:${pad2(current.minute)}`;
  return formatSkyrimDateTime(lang, {
    year: current.year,
    month: current.month,
    day: current.day,
    time: hhmm,
  });
}

export function formatGameTimeOnly(gameTime: GameTimeInfo, nowMs: number): string {
  const current = advanceGameTime(gameTime, nowMs);
  return `${pad2(current.hour)}:${pad2(current.minute)}`;
}

export function formatRealDateTime(nowMs: number, lang: Language): string {
  return getCachedDateTimeFormatter(lang).format(new Date(nowMs));
}

export function formatRealTimeOnly(nowMs: number, lang: Language): string {
  return getCachedTimeOnlyFormatter(lang).format(new Date(nowMs));
}

export function formatPlaytime(hours: number, template: string): string {
  const totalMinutes = Math.max(0, Math.floor(hours * 60));
  return template
    .replace('{h}', formatThousands(Math.floor(totalMinutes / 60)))
    .replace('{m}', String(totalMinutes % 60).padStart(2, '0'));
}

/** Whole game days, as the vanilla stats menu counts them; `one` is used for exactly one day. */
export function formatDaysPassed(days: number, one: string, many: string): string {
  const whole = Number.isFinite(days) ? Math.max(0, Math.floor(days)) : 0;
  return (whole === 1 ? one : many).replace('{n}', formatThousands(whole));
}

// Compact HUD formats: short enough to sit in a single HUD line.
export function formatGameCompact(gameTime: GameTimeInfo, nowMs: number, withDate: boolean): string {
  const current = advanceGameTime(gameTime, nowMs);
  const hhmm = `${pad2(current.hour)}:${pad2(current.minute)}`;
  return withDate ? `${current.month + 1}/${current.day} ${hhmm}` : hhmm;
}

export function formatRealCompact(nowMs: number, withDate: boolean): string {
  const date = new Date(nowMs);
  const hhmm = `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
  return withDate ? `${date.getMonth() + 1}/${date.getDate()} ${hhmm}` : hhmm;
}
