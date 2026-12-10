import React from 'react';
import {
  CloudRain,
  Compass,
  Droplets,
  Eye,
  Gauge,
  Sun,
  Sunrise,
  Wind,
} from 'lucide-react';
import type { CurrentWeather, TempUnit } from '../types/weather';
import {
  formatClockTime,
  formatCompass,
  formatDistance,
  formatSpeed,
  formatTemp,
  getDaylightProgress,
  getPressureDescriptor,
  getUvDescriptor,
} from '../utils/weatherFormat';

interface WeatherDetailsGridProps {
  current: CurrentWeather;
  localTimeIso: string;
  unit: TempUnit;
}

export const WeatherDetailsGrid: React.FC<WeatherDetailsGridProps> = ({
  current,
  localTimeIso,
  unit,
}) => {
  const uvPercent = Math.min(100, Math.round((current.uvIndex / 11) * 100));
  const daylightRatio = getDaylightProgress(localTimeIso, current.sunriseIso, current.sunsetIso);
  const aqiPercent = current.aqi !== null ? Math.min(100, Math.round((current.aqi / 200) * 100)) : 0;

  return (
    <section aria-labelledby="weather-details-heading" className="h-full">
      <h2 id="weather-details-heading" className="sr-only">
        Atmospheric Details
      </h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 h-full">
        {/* Humidity & Dew Point */}
        <article className="m3-glass-card rounded-[24px] p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
            <span className="text-xs font-medium tracking-wide">Humidity</span>
            <Droplets className="w-4 h-4 text-blue-600 dark:text-sky-400" aria-hidden="true" />
          </div>
          <div>
            <p className="font-display text-3xl font-semibold tabular-nums text-slate-900 dark:text-white">
              {current.humidity}%
            </p>
            <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-900/10 dark:bg-white/12 overflow-hidden">
              <div
                className="h-full rounded-full bg-blue-600 dark:bg-sky-400 transition-all duration-300"
                style={{ width: `${current.humidity}%` }}
              />
            </div>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
            Dew point {formatTemp(current.dewPointC, unit)}
          </p>
        </article>

        {/* Wind & Gusts */}
        <article className="m3-glass-card rounded-[24px] p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
            <span className="text-xs font-medium tracking-wide">Wind</span>
            <Wind className="w-4 h-4 text-blue-600 dark:text-sky-400" aria-hidden="true" />
          </div>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-display text-3xl font-semibold tabular-nums text-slate-900 dark:text-white">
                {formatSpeed(current.windKph, unit)}
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                Gusts {formatSpeed(current.windGustKph, unit)}
              </p>
            </div>
            <div
              className="w-11 h-11 rounded-2xl bg-slate-900/5 dark:bg-white/10 flex flex-col items-center justify-center shrink-0"
              title={`Direction ${current.windDeg}°`}
            >
              <Compass
                className="w-5 h-5 text-blue-700 dark:text-sky-300 transition-transform duration-300"
                style={{ transform: `rotate(${current.windDeg}deg)` }}
                aria-hidden="true"
              />
            </div>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
            Direction {formatCompass(current.windDeg)} · {current.windDeg}°
          </p>
        </article>

        {/* UV Index */}
        <article className="m3-glass-card rounded-[24px] p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
            <span className="text-xs font-medium tracking-wide">UV Index</span>
            <Sun className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-baseline gap-2.5">
              <p className="font-display text-3xl font-semibold tabular-nums text-slate-900 dark:text-white">
                {current.uvIndex}
              </p>
              <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                {getUvDescriptor(current.uvIndex)}
              </span>
            </div>
            <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-900/10 dark:bg-white/12 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-amber-500 to-rose-500 transition-all duration-300"
                style={{ width: `${Math.max(6, uvPercent)}%` }}
              />
            </div>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {current.uvIndex >= 6 ? 'Sun protection recommended' : 'Low solar exposure risk'}
          </p>
        </article>

        {/* Air Quality */}
        <article className="m3-glass-card rounded-[24px] p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
            <span className="text-xs font-medium tracking-wide">Air Quality</span>
            <Gauge className="w-4 h-4 text-blue-600 dark:text-sky-400" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-baseline gap-2.5">
              <p className="font-display text-3xl font-semibold tabular-nums text-slate-900 dark:text-white">
                {current.aqi !== null ? current.aqi : '—'}
              </p>
              <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                {current.aqiLabel}
              </span>
            </div>
            <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-900/10 dark:bg-white/12 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-600 dark:bg-emerald-400 transition-all duration-300"
                style={{ width: `${current.aqi !== null ? Math.max(8, aqiPercent) : 0}%` }}
              />
            </div>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
            {current.pm25 !== null ? `PM2.5 · ${current.pm25} µg/m³` : 'Particulate sensor unavailable'}
          </p>
        </article>

        {/* Pressure */}
        <article className="m3-glass-card rounded-[24px] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
            <span className="text-xs font-medium tracking-wide">Pressure</span>
            <Gauge className="w-4 h-4 text-blue-600 dark:text-sky-400" aria-hidden="true" />
          </div>
          <p className="font-display text-3xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {current.pressureHpa} <span className="text-base font-medium text-slate-600 dark:text-slate-300">hPa</span>
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {getPressureDescriptor(current.pressureHpa)}
          </p>
        </article>

        {/* Visibility */}
        <article className="m3-glass-card rounded-[24px] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
            <span className="text-xs font-medium tracking-wide">Visibility</span>
            <Eye className="w-4 h-4 text-blue-600 dark:text-sky-400" aria-hidden="true" />
          </div>
          <p className="font-display text-3xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {formatDistance(current.visibilityKm, unit)}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {current.visibilityKm >= 10 ? 'Clear atmospheric range' : 'Haze or mist reducing range'}
          </p>
        </article>

        {/* Precipitation & Cloud Cover */}
        <article className="m3-glass-card rounded-[24px] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
            <span className="text-xs font-medium tracking-wide">Precipitation</span>
            <CloudRain className="w-4 h-4 text-blue-600 dark:text-sky-400" aria-hidden="true" />
          </div>
          <p className="font-display text-3xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {current.precipChance}%
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
            {current.precipMm.toFixed(1)} mm volume · {current.cloudCover}% cloud cover
          </p>
        </article>

        {/* Sunrise & Sunset */}
        <article className="m3-glass-card rounded-[24px] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
            <span className="text-xs font-medium tracking-wide">Daylight</span>
            <Sunrise className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          </div>
          <div className="py-1">
            <svg viewBox="0 0 180 46" className="w-full h-11 overflow-visible" aria-hidden="true">
              <path
                d="M 10 40 Q 90 -8 170 40"
                fill="none"
                stroke="currentColor"
                strokeOpacity="0.16"
                strokeWidth="2.5"
                strokeDasharray="4 4"
              />
              {(() => {
                const t = daylightRatio;
                const x = (1 - t) * (1 - t) * 10 + 2 * (1 - t) * t * 90 + t * t * 170;
                const y = (1 - t) * (1 - t) * 40 + 2 * (1 - t) * t * -8 + t * t * 40;
                return <circle cx={x} cy={y} r="5.5" fill="#F59E0B" />;
              })()}
            </svg>
          </div>
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 tabular-nums">
            <span>Rise {formatClockTime(current.sunriseIso)}</span>
            <span>Set {formatClockTime(current.sunsetIso)}</span>
          </div>
        </article>
      </div>
    </section>
  );
};
