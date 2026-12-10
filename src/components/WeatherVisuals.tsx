import React from 'react';
import type { WeatherConditionKind } from '../types/weather';

interface WeatherIconProps {
  kind: WeatherConditionKind;
  isDay?: boolean;
  size?: 'sm' | 'md' | 'hero';
  className?: string;
}

export const WeatherVisual: React.FC<WeatherIconProps> = ({
  kind,
  isDay = true,
  size = 'md',
  className = '',
}) => {
  const dims =
    size === 'hero'
      ? 'w-28 h-28 sm:w-32 sm:h-32'
      : size === 'sm'
        ? 'w-6 h-6'
        : 'w-8 h-8';

  const floatClass = size === 'hero' ? 'animate-weather-float' : '';

  if (kind === 'clear') {
    if (isDay) {
      return (
        <svg viewBox="0 0 64 64" fill="none" className={`${dims} ${floatClass} ${className}`} aria-hidden="true">
          <defs>
            <radialGradient id="sunGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FDE047" />
              <stop offset="65%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#EA580C" />
            </radialGradient>
          </defs>
          <circle cx="32" cy="32" r="22" fill="#FBBF24" fillOpacity="0.18" />
          <g stroke="#F59E0B" strokeWidth="2.8" strokeLinecap="round">
            <line x1="32" y1="6" x2="32" y2="11" />
            <line x1="32" y1="53" x2="32" y2="58" />
            <line x1="6" y1="32" x2="11" y2="32" />
            <line x1="53" y1="32" x2="58" y2="32" />
            <line x1="13.6" y1="13.6" x2="17.2" y2="17.2" />
            <line x1="46.8" y1="46.8" x2="50.4" y2="50.4" />
            <line x1="50.4" y1="13.6" x2="46.8" y2="17.2" />
            <line x1="17.2" y1="46.8" x2="13.6" y2="50.4" />
          </g>
          <circle cx="32" cy="32" r="14" fill="url(#sunGlow)" />
        </svg>
      );
    }

    return (
      <svg viewBox="0 0 64 64" fill="none" className={`${dims} ${floatClass} ${className}`} aria-hidden="true">
        <defs>
          <linearGradient id="moonGrad" x1="18" y1="14" x2="48" y2="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E0E7FF" />
            <stop offset="100%" stopColor="#93C5FD" />
          </linearGradient>
        </defs>
        <circle cx="32" cy="32" r="22" fill="#93C5FD" fillOpacity="0.12" />
        <path
          d="M42.5 39.2A14.5 14.5 0 0 1 24.8 21.5a14.5 14.5 0 1 0 17.7 17.7Z"
          fill="url(#moonGrad)"
        />
        <circle cx="44" cy="18" r="1.6" fill="#E0E7FF" />
        <circle cx="50" cy="25" r="1.1" fill="#BFDBFE" />
      </svg>
    );
  }

  if (kind === 'partly-cloudy') {
    return (
      <svg viewBox="0 0 64 64" fill="none" className={`${dims} ${floatClass} ${className}`} aria-hidden="true">
        <defs>
          <linearGradient id="pcCloud" x1="16" y1="26" x2="46" y2="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#CBD5E1" />
          </linearGradient>
        </defs>
        {isDay ? (
          <circle cx="24" cy="24" r="10.5" fill="#FBBF24" />
        ) : (
          <path
            d="M31.5 27.5A9.5 9.5 0 0 1 20 16a9.5 9.5 0 1 0 11.5 11.5Z"
            fill="#BFDBFE"
          />
        )}
        <path
          d="M21 48h24a9 9 0 0 0 1.4-17.9A12 12 0 0 0 23 27.5 10.5 10.5 0 0 0 21 48Z"
          fill="url(#pcCloud)"
        />
      </svg>
    );
  }

  if (kind === 'cloudy') {
    return (
      <svg viewBox="0 0 64 64" fill="none" className={`${dims} ${floatClass} ${className}`} aria-hidden="true">
        <defs>
          <linearGradient id="cloudMain" x1="14" y1="22" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F8FAFC" />
            <stop offset="100%" stopColor="#94A3B8" />
          </linearGradient>
        </defs>
        <path
          d="M20 46h25a9.5 9.5 0 0 0 1.6-18.9 13 13 0 0 0-24.8-2.6A11 11 0 0 0 20 46Z"
          fill="url(#cloudMain)"
        />
      </svg>
    );
  }

  if (kind === 'fog') {
    return (
      <svg viewBox="0 0 64 64" fill="none" className={`${dims} ${floatClass} ${className}`} aria-hidden="true">
        <path
          d="M19 36h26a8.5 8.5 0 0 0 1.2-16.9A11.5 11.5 0 0 0 24.4 17 9.5 9.5 0 0 0 19 36Z"
          fill="#CBD5E1"
        />
        <g stroke="#94A3B8" strokeWidth="3" strokeLinecap="round">
          <line x1="14" y1="42" x2="50" y2="42" />
          <line x1="18" y1="49" x2="46" y2="49" />
        </g>
      </svg>
    );
  }

  if (kind === 'drizzle' || kind === 'rain') {
    const dropCount = kind === 'rain' ? 3 : 2;
    return (
      <svg viewBox="0 0 64 64" fill="none" className={`${dims} ${floatClass} ${className}`} aria-hidden="true">
        <path
          d="M19 39h26a8.5 8.5 0 0 0 1.3-16.9A12 12 0 0 0 23.5 20a10 10 0 0 0-4.5 19Z"
          fill="#CBD5E1"
        />
        <g stroke="#3B82F6" strokeWidth="3" strokeLinecap="round">
          <line x1="23" y1="44" x2="20" y2="52" />
          <line x1="33" y1="44" x2="30" y2="53" />
          {dropCount === 3 && <line x1="43" y1="44" x2="40" y2="52" />}
        </g>
      </svg>
    );
  }

  if (kind === 'snow') {
    return (
      <svg viewBox="0 0 64 64" fill="none" className={`${dims} ${floatClass} ${className}`} aria-hidden="true">
        <path
          d="M19 39h26a8.5 8.5 0 0 0 1.3-16.9A12 12 0 0 0 23.5 20a10 10 0 0 0-4.5 19Z"
          fill="#E2E8F0"
        />
        <g fill="#60A5FA">
          <circle cx="23" cy="48" r="2.6" />
          <circle cx="33" cy="52" r="2.6" />
          <circle cx="43" cy="47" r="2.6" />
        </g>
      </svg>
    );
  }

  // Thunderstorm
  return (
    <svg viewBox="0 0 64 64" fill="none" className={`${dims} ${floatClass} ${className}`} aria-hidden="true">
      <path
        d="M19 37h26a8.5 8.5 0 0 0 1.3-16.9A12 12 0 0 0 23.5 18a10 10 0 0 0-4.5 19Z"
        fill="#94A3B8"
      />
      <path d="M35 37l-7 11h6l-3 9 11-13h-6l4-7h-5Z" fill="#FBBF24" />
    </svg>
  );
};
