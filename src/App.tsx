import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  LocateFixed,
  MapPin,
  Moon,
  RefreshCw,
  Search,
  Sun,
  X,
} from 'lucide-react';
import type { LocationSearchResult, TempUnit, WeatherResponse } from './types/weather';
import {
  formatLocalDateHeader,
  formatTemp,
  getAtmosphericBackdrop,
} from './utils/weatherFormat';
import { WeatherVisual } from './components/WeatherVisuals';
import { HourlyForecast } from './components/HourlyForecast';
import { WeatherDetailsGrid } from './components/WeatherDetailsGrid';
import { DailyForecast } from './components/DailyForecast';
import { getWeatherFromSearchParams, searchLocations } from '../shared/weatherService';

const RECENT_STORAGE_KEY = 'skylens_recent_cities_v1';
const UNIT_STORAGE_KEY = 'skylens_temp_unit_v1';
const THEME_STORAGE_KEY = 'skylens_theme_v1';

function safeStorageGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or restricted-context errors
  }
}

interface SavedCity {
  name: string;
  region?: string;
  country: string;
  lat: number;
  lon: number;
}

export default function App() {
  const [unit, setUnit] = useState<TempUnit>(() => {
    const saved = safeStorageGet(UNIT_STORAGE_KEY);
    return saved === 'f' ? 'f' : 'c';
  });

  const [isDark, setIsDark] = useState<boolean>(() => {
    const saved = safeStorageGet(THEME_STORAGE_KEY);
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
    try {
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  const [weather, setWeather] = useState<WeatherResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<LocationSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const [recentCities, setRecentCities] = useState<SavedCity[]>(() => {
    try {
      const raw = safeStorageGet(RECENT_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.slice(0, 5) : [];
    } catch {
      return [];
    }
  });

  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const lastCoordsRef = useRef<{ lat: number; lon: number; name?: string; region?: string; country?: string } | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    safeStorageSet(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
  }, [isDark]);

  useEffect(() => {
    safeStorageSet(UNIT_STORAGE_KEY, unit);
  }, [unit]);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const saveRecentCity = useCallback((city: SavedCity) => {
    setRecentCities((prev) => {
      const filtered = prev.filter(
        (c) => !(Math.abs(c.lat - city.lat) < 0.05 && Math.abs(c.lon - city.lon) < 0.05)
      );
      const next = [city, ...filtered].slice(0, 5);
      safeStorageSet(RECENT_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const loadWeather = useCallback(
    async (
      params: { lat?: number; lon?: number; q?: string; name?: string; region?: string; country?: string },
      options?: { isRefresh?: boolean; saveRecent?: boolean }
    ) => {
      if (options?.isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const qs = new URLSearchParams();
        if (typeof params.lat === 'number' && typeof params.lon === 'number') {
          qs.set('lat', String(params.lat));
          qs.set('lon', String(params.lon));
        }
        if (params.q) qs.set('q', params.q);
        if (params.name) qs.set('name', params.name);
        if (params.region) qs.set('region', params.region);
        if (params.country) qs.set('country', params.country);

        let payload: WeatherResponse;
        const res = await fetch(`/api/weather?${qs.toString()}`);
        const contentType = res.headers.get('content-type') ?? '';

        if (contentType.includes('application/json')) {
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data?.error || 'Unable to load weather details.');
          }
          payload = data as WeatherResponse;
        } else {
          // Static-only hosting fallback: query CORS-enabled Open-Meteo directly
          payload = await getWeatherFromSearchParams(qs, {});
        }
        setWeather(payload);
        lastCoordsRef.current = {
          lat: payload.location.lat,
          lon: payload.location.lon,
          name: payload.location.name,
          region: payload.location.region,
          country: payload.location.country,
        };

        if (options?.saveRecent) {
          saveRecentCity({
            name: payload.location.name,
            region: payload.location.region,
            country: payload.location.country,
            lat: payload.location.lat,
            lon: payload.location.lon,
          });
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load weather details.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [saveRecentCity]
  );

  // Initial load
  useEffect(() => {
    const firstRecent = recentCities[0];
    if (firstRecent) {
      loadWeather(firstRecent);
    } else {
      loadWeather({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounced city search
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSearchResults([]);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        const contentType = res.headers.get('content-type') ?? '';
        if (contentType.includes('application/json')) {
          const data = await res.json();
          if (res.ok && Array.isArray(data.results)) {
            setSearchResults(data.results);
            setActiveIndex(-1);
          }
        } else {
          // Static-only hosting fallback: query CORS-enabled Open-Meteo geocoding directly
          const results = await searchLocations(trimmed, {});
          if (!controller.signal.aborted) {
            setSearchResults(results);
            setActiveIndex(-1);
          }
        }
      } catch {
        // Ignore aborted requests
      } finally {
        setSearching(false);
      }
    }, 240);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [searchQuery]);

  const handleSelectLocation = (loc: LocationSearchResult | SavedCity) => {
    setDropdownOpen(false);
    setSearchQuery('');
    setSearchResults([]);
    loadWeather(
      {
        lat: loc.lat,
        lon: loc.lon,
        name: loc.name,
        region: loc.region,
        country: loc.country,
      },
      { saveRecent: true }
    );
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    setLoading(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        loadWeather(
          {
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
          },
          { saveRecent: true }
        );
      },
      () => {
        setLoading(false);
        setError('Location access was denied. Search for a city above instead.');
      },
      { timeout: 10000 }
    );
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeIndex >= 0 && searchResults[activeIndex]) {
      handleSelectLocation(searchResults[activeIndex]);
      return;
    }
    if (searchResults.length > 0) {
      handleSelectLocation(searchResults[0]);
      return;
    }
    const q = searchQuery.trim();
    if (q.length >= 2) {
      setDropdownOpen(false);
      loadWeather({ q }, { saveRecent: true });
      setSearchQuery('');
    }
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setDropdownOpen(false);
      return;
    }
    if (!dropdownOpen || searchResults.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % searchResults.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? searchResults.length - 1 : prev - 1));
    }
  };

  const backdrop = getAtmosphericBackdrop(
    weather?.current.kind ?? 'clear',
    weather?.current.isDay ?? true
  );

  return (
    <div
      className={`min-h-screen relative overflow-x-hidden bg-gradient-to-br ${backdrop.light} ${backdrop.dark} transition-colors duration-500`}
    >
      {/* Subtle atmospheric ambient light fields */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div
          className={`absolute -top-32 -left-24 w-[460px] h-[460px] rounded-full blur-3xl ${backdrop.orbA}`}
        />
        <div
          className={`absolute top-1/3 -right-28 w-[420px] h-[420px] rounded-full blur-3xl ${backdrop.orbB}`}
        />
      </div>

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 flex flex-col gap-5">
        {/* Top Bar Contract: 1-row, 3-zone */}
        <header className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 sm:gap-8">
          <a
            href="/"
            className="font-display text-xl font-semibold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 rounded-lg"
          >
            Skylens
          </a>

          {/* City search input */}
          <div ref={searchContainerRef} className="relative w-full sm:max-w-md order-3 sm:order-2">
            <form onSubmit={handleSearchSubmit} role="search" aria-label="Search city weather">
              <div className="m3-glass-input rounded-full flex items-center gap-2.5 px-4 h-11 shadow-sm focus-within:ring-2 focus-within:ring-blue-600/40 dark:focus-within:ring-sky-400/40 transition-shadow">
                <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
                <input
                  type="text"
                  value={searchQuery}
                  onFocus={() => setDropdownOpen(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setDropdownOpen(true);
                  }}
                  onKeyDown={handleSearchKeyDown}
                  placeholder="Search city or region..."
                  aria-label="Search city or region"
                  aria-expanded={dropdownOpen}
                  className="w-full bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSearchResults([]);
                    }}
                    aria-label="Clear search"
                    className="p-1 rounded-full text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </form>

            {/* Glass Search Autocomplete / Recent Cities Dropdown */}
            {dropdownOpen && (searchQuery.trim().length >= 2 || recentCities.length > 0) && (
              <div className="absolute left-0 right-0 mt-2 m3-glass-card rounded-[24px] p-2 z-50 overflow-hidden">
                {searchQuery.trim().length >= 2 ? (
                  searching ? (
                    <div className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                      Searching locations...
                    </div>
                  ) : searchResults.length > 0 ? (
                    <ul role="listbox" aria-label="Matching cities">
                      {searchResults.map((item, idx) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => handleSelectLocation(item)}
                            className={`w-full text-left px-3.5 py-2.5 rounded-2xl flex items-center justify-between gap-3 transition-colors text-sm ${
                              idx === activeIndex
                                ? 'bg-blue-600/15 dark:bg-sky-400/20 text-slate-900 dark:text-white'
                                : 'hover:bg-slate-900/5 dark:hover:bg-white/10 text-slate-800 dark:text-slate-100'
                            }`}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <MapPin className="w-4 h-4 text-blue-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
                              <span className="truncate font-medium">{item.name}</span>
                            </span>
                            <span className="text-xs text-slate-600 dark:text-slate-400 truncate">
                              {[item.region, item.country].filter(Boolean).join(', ')}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                      No matching cities found. Press Enter to search anyway.
                    </div>
                  )
                ) : (
                  <div>
                    <p className="px-3.5 pt-2 pb-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                      Recent locations
                    </p>
                    <ul>
                      {recentCities.map((city) => (
                        <li key={`${city.lat}-${city.lon}`}>
                          <button
                            type="button"
                            onClick={() => handleSelectLocation(city)}
                            className="w-full text-left px-3.5 py-2.5 rounded-2xl flex items-center justify-between gap-3 hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors text-sm text-slate-800 dark:text-slate-100"
                          >
                            <span className="font-medium truncate">{city.name}</span>
                            <span className="text-xs text-slate-600 dark:text-slate-400 truncate">
                              {[city.region, city.country].filter(Boolean).join(', ')}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="order-2 sm:order-3 shrink-0">
            <button
              type="button"
              onClick={handleUseMyLocation}
              className="inline-flex items-center gap-2 px-4 h-11 rounded-full bg-blue-600 hover:bg-blue-700 dark:bg-sky-400 dark:hover:bg-sky-300 text-white dark:text-slate-950 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <LocateFixed className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>My Location</span>
            </button>
          </div>
        </header>

        {/* Inline Error Banner */}
        {error && (
          <div
            role="alert"
            className="m3-glass-card rounded-[20px] px-5 py-3.5 flex items-center justify-between gap-4 border-rose-500/30"
          >
            <p className="text-sm text-rose-800 dark:text-rose-200">{error}</p>
            <button
              type="button"
              onClick={() => loadWeather(lastCoordsRef.current ?? {})}
              className="px-3.5 py-1.5 rounded-full text-xs font-medium bg-rose-600 text-white hover:bg-rose-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* Main Weather Content */}
        {loading && !weather ? (
          <main className="flex flex-col gap-5" aria-busy="true" aria-label="Loading weather details">
            <div className="m3-glass-card rounded-[28px] p-6 sm:p-8 h-64 animate-pulse" />
            <div className="m3-glass-card rounded-[28px] p-6 h-40 animate-pulse" />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="m3-glass-card rounded-[24px] h-36 animate-pulse" />
                ))}
              </div>
              <div className="lg:col-span-5 m3-glass-card rounded-[28px] h-96 animate-pulse" />
            </div>
          </main>
        ) : weather ? (
          <main className="flex flex-col gap-5">
            {/* Hero Weather Glass Surface */}
            <section
              aria-labelledby="current-location-heading"
              className="m3-glass-card rounded-[28px] p-6 sm:p-8"
            >
              {/* Location header & utility controls */}
              <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-slate-900/8 dark:border-white/10">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                    <h1
                      id="current-location-heading"
                      className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white"
                    >
                      {weather.location.name}
                    </h1>
                    {(weather.location.region || weather.location.country) && (
                      <span className="text-sm text-slate-600 dark:text-slate-300">
                        {[weather.location.region, weather.location.country].filter(Boolean).join(', ')}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                    {formatLocalDateHeader(weather.location.localTimeIso)}
                    <span className="mx-2" aria-hidden="true">·</span>
                    <span>{weather.location.lat.toFixed(2)}°, {weather.location.lon.toFixed(2)}°</span>
                  </p>
                </div>

                {/* Interactive Unit, Refresh & Theme Controls */}
                <div className="flex items-center gap-2 shrink-0">
                  <div
                    role="group"
                    aria-label="Temperature unit"
                    className="inline-flex items-center p-1 rounded-full bg-slate-900/6 dark:bg-white/10"
                  >
                    <button
                      type="button"
                      onClick={() => setUnit('c')}
                      aria-pressed={unit === 'c'}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        unit === 'c'
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      °C
                    </button>
                    <button
                      type="button"
                      onClick={() => setUnit('f')}
                      aria-pressed={unit === 'f'}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        unit === 'f'
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      °F
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => loadWeather(lastCoordsRef.current ?? {}, { isRefresh: true })}
                    aria-label="Refresh weather"
                    title="Refresh weather"
                    className="w-10 h-10 rounded-full flex items-center justify-center bg-slate-900/6 dark:bg-white/10 hover:bg-slate-900/12 dark:hover:bg-white/16 text-slate-800 dark:text-slate-100 transition-colors cursor-pointer"
                  >
                    <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsDark((prev) => !prev)}
                    aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                    title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                    className="w-10 h-10 rounded-full flex items-center justify-center bg-slate-900/6 dark:bg-white/10 hover:bg-slate-900/12 dark:hover:bg-white/16 text-slate-800 dark:text-slate-100 transition-colors cursor-pointer"
                  >
                    {isDark ? (
                      <Sun className="w-4 h-4 text-amber-300" aria-hidden="true" />
                    ) : (
                      <Moon className="w-4 h-4 text-slate-700" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {/* Hero Temperature & Atmospheric Condition */}
              <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
                <div>
                  <div className="flex items-baseline gap-4 flex-wrap">
                    <span className="font-display text-6xl sm:text-7xl lg:text-8xl font-semibold tracking-tight tabular-nums text-slate-900 dark:text-white leading-none">
                      {formatTemp(weather.current.tempC, unit)}
                    </span>
                    <div className="flex flex-col">
                      <span className="font-display text-xl sm:text-2xl font-medium text-slate-900 dark:text-slate-100">
                        {weather.current.conditionLabel}
                      </span>
                      <span className="text-sm text-slate-600 dark:text-slate-300 tabular-nums mt-0.5">
                        Feels like {formatTemp(weather.current.feelsLikeC, unit)}
                        <span className="mx-2" aria-hidden="true">·</span>
                        High {formatTemp(weather.current.highC, unit)}
                        <span className="mx-2" aria-hidden="true">·</span>
                        Low {formatTemp(weather.current.lowC, unit)}
                      </span>
                    </div>
                  </div>
                  <p className="mt-4 text-sm sm:text-base text-slate-700 dark:text-slate-200 max-w-xl">
                    {weather.current.conditionSummary}
                  </p>
                </div>

                <div className="self-center sm:self-auto flex items-center justify-center rounded-full p-3 bg-white/35 dark:bg-white/5 shrink-0">
                  <WeatherVisual
                    kind={weather.current.kind}
                    isDay={weather.current.isDay}
                    size="hero"
                  />
                </div>
              </div>
            </section>

            {/* Hourly Strip */}
            <HourlyForecast hourly={weather.hourly} unit={unit} />

            {/* Details Grid + Daily Forecast Split */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              <div className="lg:col-span-7">
                <WeatherDetailsGrid
                  current={weather.current}
                  localTimeIso={weather.location.localTimeIso}
                  unit={unit}
                />
              </div>
              <div className="lg:col-span-5">
                <DailyForecast daily={weather.daily} unit={unit} />
              </div>
            </div>
          </main>
        ) : null}
      </div>
    </div>
  );
}
