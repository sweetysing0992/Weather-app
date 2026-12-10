import type { TempUnit, WeatherConditionKind } from '../types/weather';

export function formatTemp(tempC: number, unit: TempUnit, includeUnit = false): string {
  const value = unit === 'f' ? (tempC * 9) / 5 + 32 : tempC;
  const rounded = Math.round(value);
  return includeUnit ? `${rounded}°${unit.toUpperCase()}` : `${rounded}°`;
}

export function formatSpeed(kph: number, unit: TempUnit): string {
  if (unit === 'f') {
    return `${Math.round(kph * 0.621371)} mph`;
  }
  return `${Math.round(kph)} km/h`;
}

export function formatDistance(km: number, unit: TempUnit): string {
  if (unit === 'f') {
    return `${(km * 0.621371).toFixed(1)} mi`;
  }
  return `${km.toFixed(1)} km`;
}

export function formatCompass(deg: number): string {
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const idx = Math.round((((deg % 360) + 360) % 360) / 22.5) % 16;
  return dirs[idx];
}

export function getUvDescriptor(uv: number): string {
  if (uv < 3) return 'Low';
  if (uv < 6) return 'Moderate';
  if (uv < 8) return 'High';
  if (uv < 11) return 'Very High';
  return 'Extreme';
}

export function getPressureDescriptor(hpa: number): string {
  if (hpa < 1005) return 'Low pressure';
  if (hpa <= 1022) return 'Steady normal';
  return 'High pressure';
}

export function formatClockTime(iso: string): string {
  if (!iso) return '—';
  const match = iso.match(/T(\d{2}):(\d{2})/);
  if (match) {
    const h24 = Number(match[1]);
    const min = match[2];
    const h12 = h24 === 0 ? 12 : h24 > 12 ? h24 - 12 : h24;
    const ampm = h24 >= 12 ? 'PM' : 'AM';
    return `${h12}:${min} ${ampm}`;
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(d);
}

export function formatLocalDateHeader(iso: string): string {
  if (!iso) return '';
  const datePart = iso.slice(0, 10);
  const [y, m, day] = datePart.split('-').map(Number);
  if (y && m && day) {
    const utc = new Date(Date.UTC(y, m - 1, day, 12, 0, 0));
    const dateLabel = new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(utc);
    const timeLabel = formatClockTime(iso);
    return timeLabel !== '—' ? `${dateLabel} · ${timeLabel}` : dateLabel;
  }
  return '';
}

export function getDaylightProgress(localIso: string, sunriseIso: string, sunsetIso: string): number {
  const toMinutes = (s: string): number | null => {
    const m = s.match(/T(\d{2}):(\d{2})/);
    if (!m) return null;
    return Number(m[1]) * 60 + Number(m[2]);
  };
  const nowMin = toMinutes(localIso);
  const riseMin = toMinutes(sunriseIso);
  const setMin = toMinutes(sunsetIso);
  if (nowMin === null || riseMin === null || setMin === null || setMin <= riseMin) return 0.5;
  return Math.max(0, Math.min(1, (nowMin - riseMin) / (setMin - riseMin)));
}

export function getAtmosphericBackdrop(kind: WeatherConditionKind, isDay: boolean): {
  light: string;
  dark: string;
  orbA: string;
  orbB: string;
} {
  if (!isDay) {
    return {
      light: 'from-slate-200 via-indigo-100 to-sky-100',
      dark: 'dark:from-[#060b16] dark:via-[#0d1930] dark:to-[#13223e]',
      orbA: 'bg-indigo-400/25 dark:bg-indigo-500/20',
      orbB: 'bg-sky-400/20 dark:bg-sky-500/15',
    };
  }

  switch (kind) {
    case 'clear':
      return {
        light: 'from-sky-100 via-blue-50 to-amber-50/70',
        dark: 'dark:from-[#091529] dark:via-[#0f2442] dark:to-[#183153]',
        orbA: 'bg-sky-300/35 dark:bg-sky-500/20',
        orbB: 'bg-amber-200/35 dark:bg-amber-400/10',
      };
    case 'partly-cloudy':
      return {
        light: 'from-sky-100 via-slate-100 to-blue-100',
        dark: 'dark:from-[#091322] dark:via-[#112038] dark:to-[#1b2e4b]',
        orbA: 'bg-blue-300/30 dark:bg-blue-500/20',
        orbB: 'bg-cyan-200/30 dark:bg-cyan-500/12',
      };
    case 'rain':
    case 'drizzle':
    case 'thunderstorm':
      return {
        light: 'from-slate-200 via-sky-100 to-indigo-100',
        dark: 'dark:from-[#070d18] dark:via-[#101c2e] dark:to-[#17253b]',
        orbA: 'bg-sky-400/25 dark:bg-sky-600/18',
        orbB: 'bg-slate-400/25 dark:bg-indigo-500/15',
      };
    case 'snow':
      return {
        light: 'from-slate-100 via-sky-50 to-indigo-100/80',
        dark: 'dark:from-[#0b1526] dark:via-[#14233c] dark:to-[#1d314f]',
        orbA: 'bg-sky-200/40 dark:bg-sky-300/15',
        orbB: 'bg-indigo-200/30 dark:bg-indigo-400/15',
      };
    default:
      return {
        light: 'from-slate-200/90 via-slate-100 to-blue-100/80',
        dark: 'dark:from-[#0b1220] dark:via-[#131e33] dark:to-[#1b2942]',
        orbA: 'bg-slate-300/35 dark:bg-slate-500/18',
        orbB: 'bg-blue-200/30 dark:bg-blue-500/15',
      };
  }
}
