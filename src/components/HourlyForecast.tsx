import React from 'react';
import type { HourlyForecastItem, TempUnit } from '../types/weather';
import { formatTemp } from '../utils/weatherFormat';
import { WeatherVisual } from './WeatherVisuals';

interface HourlyForecastProps {
  hourly: HourlyForecastItem[];
  unit: TempUnit;
}

export const HourlyForecast: React.FC<HourlyForecastProps> = ({ hourly, unit }) => {
  if (hourly.length === 0) return null;

  return (
    <section
      aria-labelledby="hourly-forecast-heading"
      className="m3-glass-card rounded-[28px] p-5 sm:p-6"
    >
      <div className="flex items-baseline justify-between gap-4 mb-4">
        <h2
          id="hourly-forecast-heading"
          className="font-display text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100"
        >
          Hourly Forecast
        </h2>
        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
          Next {hourly.length} intervals
        </span>
      </div>

      <div className="m3-scroll-strip flex items-stretch gap-2 overflow-x-auto pb-2">
        {hourly.map((item, idx) => (
          <div
            key={`${item.timeIso}-${idx}`}
            className={`flex flex-col items-center justify-between min-w-[76px] px-3 py-3 rounded-2xl transition-colors duration-150 ${
              idx === 0
                ? 'bg-blue-600/12 dark:bg-sky-400/15'
                : 'hover:bg-white/45 dark:hover:bg-white/8'
            }`}
          >
            <span className="text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
              {item.hourLabel}
            </span>

            <div className="my-2.5 flex flex-col items-center gap-1">
              <WeatherVisual kind={item.kind} isDay={item.isDay} size="sm" />
              <span className="text-[11px] font-medium tabular-nums text-blue-700 dark:text-sky-300 h-4 leading-4">
                {item.precipChance >= 5 ? `${item.precipChance}%` : ''}
              </span>
            </div>

            <span className="font-display text-base font-semibold tabular-nums text-slate-900 dark:text-white">
              {formatTemp(item.tempC, unit)}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
};
