import React from 'react';
import type { DailyForecastItem, TempUnit } from '../types/weather';
import { formatTemp } from '../utils/weatherFormat';
import { WeatherVisual } from './WeatherVisuals';

interface DailyForecastProps {
  daily: DailyForecastItem[];
  unit: TempUnit;
}

export const DailyForecast: React.FC<DailyForecastProps> = ({ daily, unit }) => {
  if (daily.length === 0) return null;

  const weekMin = Math.min(...daily.map((d) => d.minC));
  const weekMax = Math.max(...daily.map((d) => d.maxC));
  const span = Math.max(1, weekMax - weekMin);

  return (
    <section
      aria-labelledby="daily-forecast-heading"
      className="m3-glass-card rounded-[28px] p-5 sm:p-6 h-full flex flex-col"
    >
      <div className="flex items-baseline justify-between gap-4 mb-4">
        <h2
          id="daily-forecast-heading"
          className="font-display text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100"
        >
          {daily.length}-Day Forecast
        </h2>
        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
          Daily range
        </span>
      </div>

      <div className="divide-y divide-slate-900/8 dark:divide-white/10 flex-1 flex flex-col justify-between">
        {daily.map((day) => {
          const leftPct = ((day.minC - weekMin) / span) * 100;
          const widthPct = Math.max(8, ((day.maxC - day.minC) / span) * 100);

          return (
            <div
              key={day.dateIso}
              className="py-3 first:pt-1 last:pb-1 grid grid-cols-[62px_1fr_auto] items-center gap-3"
            >
              <span className="text-sm font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                {day.dayLabel}
              </span>

              <div className="flex items-center gap-2.5 min-w-0">
                <WeatherVisual kind={day.kind} isDay={true} size="sm" className="shrink-0" />
                <div className="min-w-0 flex items-center gap-2">
                  <span className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 truncate">
                    {day.conditionLabel}
                  </span>
                  {day.precipChance >= 10 && (
                    <span className="text-xs font-medium tabular-nums text-blue-700 dark:text-sky-300 shrink-0">
                      {day.precipChance}%
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <span className="text-xs sm:text-sm tabular-nums text-slate-600 dark:text-slate-400 w-8 text-right">
                  {formatTemp(day.minC, unit)}
                </span>
                <div
                  className="hidden sm:block w-20 h-1.5 rounded-full bg-slate-900/10 dark:bg-white/12 relative overflow-hidden"
                  aria-hidden="true"
                >
                  <div
                    className="absolute top-0 bottom-0 rounded-full bg-gradient-to-r from-sky-500 to-amber-500 dark:from-sky-400 dark:to-amber-400"
                    style={{ left: `${leftPct}%`, width: `${Math.min(100 - leftPct, widthPct)}%` }}
                  />
                </div>
                <span className="text-xs sm:text-sm font-semibold tabular-nums text-slate-900 dark:text-white w-8 text-right">
                  {formatTemp(day.maxC, unit)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
