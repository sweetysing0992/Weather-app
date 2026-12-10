import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import type {
  DailyForecastItem,
  HourlyForecastItem,
  LocationSearchResult,
  WeatherConditionKind,
  WeatherResponse,
} from './src/types/weather.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function calcDewPointC(tempC: number, humidity: number): number {
  const safeRh = Math.max(1, Math.min(100, humidity));
  const a = 17.625;
  const b = 243.04;
  const alpha = Math.log(safeRh / 100) + (a * tempC) / (b + tempC);
  return Math.round(((b * alpha) / (a - alpha)) * 10) / 10;
}

function getAqiLabel(aqi: number | null): string {
  if (aqi === null) return 'Unavailable';
  if (aqi <= 50) return 'Good';
  if (aqi <= 100) return 'Moderate';
  if (aqi <= 150) return 'Sensitive';
  if (aqi <= 200) return 'Unhealthy';
  return 'Very Unhealthy';
}

function summarizeCondition(kind: WeatherConditionKind, windKph: number, humidity: number): string {
  if (kind === 'thunderstorm') return 'Thunderstorms in the area — plan indoor cover.';
  if (kind === 'snow') return 'Snowy conditions with crisp, cold air.';
  if (kind === 'rain') return 'Steady rainfall expected — carry a waterproof layer.';
  if (kind === 'drizzle') return 'Light passing drizzle with damp air.';
  if (kind === 'fog') return 'Reduced visibility due to mist or coastal fog.';
  if (windKph >= 35) return 'Breezy gusts across open areas today.';
  if (humidity >= 80 && kind !== 'clear') return 'Humid and overcast skies.';
  if (kind === 'clear') return 'Clear skies with comfortable visibility.';
  if (kind === 'partly-cloudy') return 'Broken clouds with bright intervals.';
  return 'Overcast cloud cover holding steady.';
}

function mapWmoToCondition(code: number): { kind: WeatherConditionKind; label: string } {
  if (code === 0) return { kind: 'clear', label: 'Clear Sky' };
  if (code === 1 || code === 2) return { kind: 'partly-cloudy', label: code === 1 ? 'Mainly Clear' : 'Partly Cloudy' };
  if (code === 3) return { kind: 'cloudy', label: 'Overcast' };
  if (code === 45 || code === 48) return { kind: 'fog', label: 'Foggy' };
  if (code >= 51 && code <= 57) return { kind: 'drizzle', label: 'Light Drizzle' };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return { kind: 'rain', label: 'Rain' };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { kind: 'snow', label: 'Snow' };
  if (code >= 95) return { kind: 'thunderstorm', label: 'Thunderstorm' };
  return { kind: 'cloudy', label: 'Cloudy' };
}

function mapOwmToCondition(id: number, description?: string): { kind: WeatherConditionKind; label: string } {
  const formatted = description
    ? description.replace(/\b\w/g, (c) => c.toUpperCase())
    : 'Clear';
  if (id >= 200 && id < 300) return { kind: 'thunderstorm', label: formatted };
  if (id >= 300 && id < 400) return { kind: 'drizzle', label: formatted };
  if (id >= 500 && id < 600) return { kind: 'rain', label: formatted };
  if (id >= 600 && id < 700) return { kind: 'snow', label: formatted };
  if (id >= 700 && id < 800) return { kind: 'fog', label: formatted };
  if (id === 800) return { kind: 'clear', label: formatted };
  if (id === 801 || id === 802) return { kind: 'partly-cloudy', label: formatted };
  return { kind: 'cloudy', label: formatted };
}

function mapWeatherApiToCondition(code: number, text: string): { kind: WeatherConditionKind; label: string } {
  if (code === 1000) return { kind: 'clear', label: text };
  if (code === 1003) return { kind: 'partly-cloudy', label: text };
  if (code === 1006 || code === 1009) return { kind: 'cloudy', label: text };
  if (code === 1030 || code === 1135 || code === 1147) return { kind: 'fog', label: text };
  if (code >= 1087 && code <= 1087 || code >= 1273) return { kind: 'thunderstorm', label: text };
  if (
    (code >= 1066 && code <= 1072) ||
    (code >= 1114 && code <= 1117) ||
    (code >= 1210 && code <= 1237) ||
    (code >= 1255 && code <= 1264)
  ) {
    return { kind: 'snow', label: text };
  }
  if (code >= 1150 && code <= 1171) return { kind: 'drizzle', label: text };
  if (code >= 1180 && code <= 1207 || (code >= 1240 && code <= 1252) || code === 1063) {
    return { kind: 'rain', label: text };
  }
  return { kind: 'cloudy', label: text };
}

function formatHourShort(isoOrEpoch: string | number, timeZone?: string): string {
  const d = typeof isoOrEpoch === 'number' ? new Date(isoOrEpoch * 1000) : new Date(isoOrEpoch);
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    hour12: true,
    ...(timeZone ? { timeZone } : {}),
  }).format(d);
}

function formatDayShort(dateStr: string, index: number): string {
  if (index === 0) return 'Today';
  const [y, m, d] = dateStr.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' }).format(utc);
}

async function fetchJson<T>(url: string): Promise<{ ok: boolean; status: number; data?: T; errorText?: string }> {
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    return { ok: false, status: res.status, errorText: text };
  }
  const data = (await res.json()) as T;
  return { ok: true, status: res.status, data };
}

async function searchLocations(query: string): Promise<LocationSearchResult[]> {
  const weatherApiKey = process.env.WEATHERAPI_KEY?.trim();
  const owmKey = (process.env.OPENWEATHER_API_KEY || process.env.WEATHER_API_KEY)?.trim();

  if (weatherApiKey) {
    const url = `https://api.weatherapi.com/v1/search.json?key=${encodeURIComponent(weatherApiKey)}&q=${encodeURIComponent(query)}`;
    const res = await fetchJson<Array<{ id?: number; name: string; region?: string; country: string; lat: number; lon: number }>>(url);
    if (!res.ok || !res.data) {
      throw new Error(res.status === 401 || res.status === 403 ? 'WeatherAPI key was rejected.' : 'Failed to search locations.');
    }
    return res.data.slice(0, 6).map((item, idx) => ({
      id: String(item.id ?? `${item.lat},${item.lon},${idx}`),
      name: item.name,
      region: item.region || undefined,
      country: item.country,
      lat: item.lat,
      lon: item.lon,
    }));
  }

  if (owmKey) {
    const url = `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(query)}&limit=6&appid=${encodeURIComponent(owmKey)}`;
    const res = await fetchJson<Array<{ name: string; state?: string; country: string; lat: number; lon: number }>>(url);
    if (!res.ok || !res.data) {
      throw new Error(res.status === 401 ? 'OpenWeatherMap API key was rejected.' : 'Failed to search locations.');
    }
    return res.data.map((item, idx) => ({
      id: `${item.lat.toFixed(4)},${item.lon.toFixed(4)},${idx}`,
      name: item.name,
      region: item.state || undefined,
      country: item.country,
      lat: item.lat,
      lon: item.lon,
    }));
  }

  // Open-Meteo live geocoding fallback
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=6&language=en&format=json`;
  const res = await fetchJson<{
    results?: Array<{ id: number; name: string; admin1?: string; country?: string; country_code?: string; latitude: number; longitude: number }>;
  }>(url);
  if (!res.ok) {
    throw new Error('Failed to search locations.');
  }
  return (res.data?.results ?? []).map((item) => ({
    id: String(item.id),
    name: item.name,
    region: item.admin1 || undefined,
    country: item.country || item.country_code || '',
    lat: item.latitude,
    lon: item.longitude,
  }));
}

async function reverseGeocodeOpenMeteo(lat: number, lon: number): Promise<{ name: string; region?: string; country: string }> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=10`;
    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'SkylensWeatherApp/1.0',
      },
    });
    if (res.ok) {
      const data = (await res.json()) as {
        address?: {
          city?: string;
          town?: string;
          village?: string;
          municipality?: string;
          state?: string;
          country?: string;
          country_code?: string;
        };
      };
      const addr = data.address;
      if (addr) {
        const name = addr.city || addr.town || addr.village || addr.municipality || 'Current Location';
        return {
          name,
          region: addr.state,
          country: addr.country || addr.country_code?.toUpperCase() || '',
        };
      }
    }
  } catch {
    // Fallback cleanly if reverse lookup fails
  }
  return { name: `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`, country: 'Coordinates' };
}

async function fetchFromWeatherApi(lat: number, lon: number, key: string): Promise<WeatherResponse> {
  const url = `https://api.weatherapi.com/v1/forecast.json?key=${encodeURIComponent(key)}&q=${lat},${lon}&days=7&aqi=yes&alerts=no`;
  const res = await fetchJson<{
    location: { name: string; region: string; country: string; lat: number; lon: number; tz_id: string; localtime: string; localtime_epoch: number };
    current: {
      temp_c: number;
      feelslike_c: number;
      is_day: number;
      condition: { text: string; code: number };
      wind_kph: number;
      gust_kph: number;
      wind_degree: number;
      pressure_mb: number;
      vis_km: number;
      humidity: number;
      dewpoint_c?: number;
      cloud: number;
      uv: number;
      precip_mm: number;
      air_quality?: { pm2_5?: number; 'us-epa-index'?: number };
    };
    forecast: {
      forecastday: Array<{
        date: string;
        day: {
          maxtemp_c: number;
          mintemp_c: number;
          maxwind_kph: number;
          daily_chance_of_rain: number;
          daily_chance_of_snow: number;
          uv: number;
          condition: { text: string; code: number };
        };
        astro: { sunrise: string; sunset: string };
        hour: Array<{
          time_epoch: number;
          time: string;
          temp_c: number;
          is_day: number;
          condition: { text: string; code: number };
          chance_of_rain: number;
          chance_of_snow: number;
          wind_kph: number;
        }>;
      }>;
    };
  }>(url);

  if (!res.ok || !res.data) {
    throw new Error(res.status === 401 || res.status === 403 ? 'WeatherAPI key was rejected.' : 'Failed to fetch weather from WeatherAPI.');
  }

  const d = res.data;
  const cond = mapWeatherApiToCondition(d.current.condition.code, d.current.condition.text);
  const today = d.forecast.forecastday[0];
  const epa = d.current.air_quality?.['us-epa-index'];
  const approxAqi = epa ? [25, 70, 120, 170, 230, 320][Math.min(5, Math.max(0, epa - 1))] : null;

  const parseAstroTime = (dateStr: string, time12: string): string => {
    const match = time12.match(/(\d+):(\d+)\s*(AM|PM)/i);
    if (!match) return `${dateStr}T06:00:00`;
    let h = Number(match[1]);
    const m = Number(match[2]);
    const ampm = match[3].toUpperCase();
    if (ampm === 'PM' && h < 12) h += 12;
    if (ampm === 'AM' && h === 12) h = 0;
    return `${dateStr}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;
  };

  const nowEpoch = d.location.localtime_epoch;
  const allHours = d.forecast.forecastday.flatMap((fd) => fd.hour);
  const upcomingHours = allHours.filter((h) => h.time_epoch >= nowEpoch - 1800).slice(0, 24);

  const hourly: HourlyForecastItem[] = upcomingHours.map((h, i) => {
    const hc = mapWeatherApiToCondition(h.condition.code, h.condition.text);
    return {
      timeIso: new Date(h.time_epoch * 1000).toISOString(),
      hourLabel: i === 0 ? 'Now' : formatHourShort(h.time_epoch, d.location.tz_id),
      tempC: Math.round(h.temp_c * 10) / 10,
      kind: hc.kind,
      isDay: h.is_day === 1,
      precipChance: Math.max(h.chance_of_rain || 0, h.chance_of_snow || 0),
      windKph: Math.round(h.wind_kph),
    };
  });

  const daily: DailyForecastItem[] = d.forecast.forecastday.map((fd, i) => {
    const dc = mapWeatherApiToCondition(fd.day.condition.code, fd.day.condition.text);
    return {
      dateIso: fd.date,
      dayLabel: formatDayShort(fd.date, i),
      conditionLabel: dc.label,
      kind: dc.kind,
      minC: Math.round(fd.day.mintemp_c * 10) / 10,
      maxC: Math.round(fd.day.maxtemp_c * 10) / 10,
      precipChance: Math.max(fd.day.daily_chance_of_rain || 0, fd.day.daily_chance_of_snow || 0),
      uvMax: Math.round(fd.day.uv * 10) / 10,
      windMaxKph: Math.round(fd.day.maxwind_kph),
    };
  });

  return {
    location: {
      name: d.location.name,
      region: d.location.region || undefined,
      country: d.location.country,
      lat: d.location.lat,
      lon: d.location.lon,
      timezone: d.location.tz_id,
      localTimeIso: new Date(d.location.localtime_epoch * 1000).toISOString(),
    },
    current: {
      tempC: Math.round(d.current.temp_c * 10) / 10,
      feelsLikeC: Math.round(d.current.feelslike_c * 10) / 10,
      highC: Math.round((today?.day.maxtemp_c ?? d.current.temp_c) * 10) / 10,
      lowC: Math.round((today?.day.mintemp_c ?? d.current.temp_c) * 10) / 10,
      conditionLabel: cond.label,
      conditionSummary: summarizeCondition(cond.kind, d.current.wind_kph, d.current.humidity),
      kind: cond.kind,
      isDay: d.current.is_day === 1,
      humidity: d.current.humidity,
      dewPointC: d.current.dewpoint_c ?? calcDewPointC(d.current.temp_c, d.current.humidity),
      windKph: Math.round(d.current.wind_kph),
      windGustKph: Math.round(d.current.gust_kph),
      windDeg: d.current.wind_degree,
      pressureHpa: Math.round(d.current.pressure_mb),
      visibilityKm: Math.round(d.current.vis_km * 10) / 10,
      uvIndex: d.current.uv,
      cloudCover: d.current.cloud,
      precipChance: today ? Math.max(today.day.daily_chance_of_rain, today.day.daily_chance_of_snow) : 0,
      precipMm: d.current.precip_mm,
      sunriseIso: today ? parseAstroTime(today.date, today.astro.sunrise) : '',
      sunsetIso: today ? parseAstroTime(today.date, today.astro.sunset) : '',
      aqi: approxAqi,
      aqiLabel: getAqiLabel(approxAqi),
      pm25: d.current.air_quality?.pm2_5 ? Math.round(d.current.air_quality.pm2_5 * 10) / 10 : null,
    },
    hourly,
    daily,
    updatedAtIso: new Date().toISOString(),
  };
}

async function fetchFromOpenWeatherMap(
  lat: number,
  lon: number,
  key: string,
  hint?: { name?: string; region?: string; country?: string }
): Promise<WeatherResponse> {
  const currentUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=metric&appid=${encodeURIComponent(key)}`;
  const forecastUrl = `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&units=metric&appid=${encodeURIComponent(key)}`;
  const aqiUrl = `https://api.openweathermap.org/data/2.5/air_pollution?lat=${lat}&lon=${lon}&appid=${encodeURIComponent(key)}`;

  const [currRes, fcRes, aqiRes] = await Promise.all([
    fetchJson<{
      name: string;
      sys: { country: string; sunrise: number; sunset: number };
      timezone: number;
      dt: number;
      main: { temp: number; feels_like: number; temp_min: number; temp_max: number; pressure: number; humidity: number };
      visibility: number;
      wind: { speed: number; deg: number; gust?: number };
      clouds: { all: number };
      rain?: { '1h'?: number };
      snow?: { '1h'?: number };
      weather: Array<{ id: number; description: string; icon: string }>;
    }>(currentUrl),
    fetchJson<{
      list: Array<{
        dt: number;
        main: { temp: number; temp_min: number; temp_max: number };
        weather: Array<{ id: number; description: string; icon: string }>;
        wind: { speed: number };
        pop: number;
        sys: { pod: string };
      }>;
    }>(forecastUrl),
    fetchJson<{
      list: Array<{ main: { aqi: number }; components: { pm2_5: number } }>;
    }>(aqiUrl),
  ]);

  if (!currRes.ok || !currRes.data) {
    throw new Error(currRes.status === 401 ? 'OpenWeatherMap API key was rejected. Please verify your key.' : 'Failed to fetch weather from OpenWeatherMap.');
  }

  const c = currRes.data;
  const w0 = c.weather[0] ?? { id: 800, description: 'Clear', icon: '01d' };
  const cond = mapOwmToCondition(w0.id, w0.description);
  const isDay = c.dt >= c.sys.sunrise && c.dt < c.sys.sunset;
  const windKph = Math.round(c.wind.speed * 3.6);
  const windGustKph = Math.round((c.wind.gust ?? c.wind.speed * 1.3) * 3.6);

  const tzOffsetSec = c.timezone;
  const toLocalIso = (epochSec: number) => new Date((epochSec + tzOffsetSec) * 1000).toISOString().replace('Z', '');
  const formatOffsetHour = (epochSec: number) => {
    const shifted = new Date((epochSec + tzOffsetSec) * 1000);
    return new Intl.DateTimeFormat('en-US', { hour: 'numeric', hour12: true, timeZone: 'UTC' }).format(shifted);
  };

  const fcList = fcRes.ok && fcRes.data ? fcRes.data.list : [];
  const hourly: HourlyForecastItem[] = [
    {
      timeIso: new Date(c.dt * 1000).toISOString(),
      hourLabel: 'Now',
      tempC: Math.round(c.main.temp * 10) / 10,
      kind: cond.kind,
      isDay,
      precipChance: fcList[0] ? Math.round((fcList[0].pop || 0) * 100) : 0,
      windKph,
    },
    ...fcList.slice(0, 15).map((item) => {
      const iw = item.weather[0] ?? { id: 800, description: 'Clear' };
      const ic = mapOwmToCondition(iw.id, iw.description);
      return {
        timeIso: new Date(item.dt * 1000).toISOString(),
        hourLabel: formatOffsetHour(item.dt),
        tempC: Math.round(item.main.temp * 10) / 10,
        kind: ic.kind,
        isDay: item.sys?.pod !== 'n',
        precipChance: Math.round((item.pop || 0) * 100),
        windKph: Math.round(item.wind.speed * 3.6),
      };
    }),
  ];

  // Aggregate daily buckets from forecast list
  const dayMap = new Map<string, typeof fcList>();
  for (const item of fcList) {
    const dateKey = new Date((item.dt + tzOffsetSec) * 1000).toISOString().slice(0, 10);
    const bucket = dayMap.get(dateKey) ?? [];
    bucket.push(item);
    dayMap.set(dateKey, bucket);
  }

  const daily: DailyForecastItem[] = Array.from(dayMap.entries())
    .slice(0, 7)
    .map(([dateKey, items], idx) => {
      const minC = Math.min(...items.map((x) => x.main.temp_min));
      const maxC = Math.max(...items.map((x) => x.main.temp_max));
      const precipChance = Math.round(Math.max(...items.map((x) => x.pop || 0)) * 100);
      const windMaxKph = Math.round(Math.max(...items.map((x) => x.wind.speed * 3.6)));
      const mid = items[Math.floor(items.length / 2)] ?? items[0];
      const mw = mid.weather[0] ?? { id: 800, description: 'Clear' };
      const dc = mapOwmToCondition(mw.id, mw.description);
      return {
        dateIso: dateKey,
        dayLabel: formatDayShort(dateKey, idx),
        conditionLabel: dc.label,
        kind: dc.kind,
        minC: Math.round(minC * 10) / 10,
        maxC: Math.round(maxC * 10) / 10,
        precipChance,
        uvMax: 0,
        windMaxKph,
      };
    });

  const aqiEntry = aqiRes.ok ? aqiRes.data?.list?.[0] : undefined;
  const owmAqi = aqiEntry ? aqiEntry.main.aqi : null;
  const approxAqi = owmAqi ? [25, 65, 115, 165, 225][Math.min(4, Math.max(0, owmAqi - 1))] : null;
  const pm25 = aqiEntry?.components?.pm2_5 !== undefined ? Math.round(aqiEntry.components.pm2_5 * 10) / 10 : null;

  const todayHigh = daily[0] ? Math.max(daily[0].maxC, c.main.temp_max) : c.main.temp_max;
  const todayLow = daily[0] ? Math.min(daily[0].minC, c.main.temp_min) : c.main.temp_min;

  return {
    location: {
      name: hint?.name || c.name || 'Location',
      region: hint?.region,
      country: hint?.country || c.sys.country || '',
      lat,
      lon,
      timezone: 'UTC',
      localTimeIso: toLocalIso(c.dt),
    },
    current: {
      tempC: Math.round(c.main.temp * 10) / 10,
      feelsLikeC: Math.round(c.main.feels_like * 10) / 10,
      highC: Math.round(todayHigh * 10) / 10,
      lowC: Math.round(todayLow * 10) / 10,
      conditionLabel: cond.label,
      conditionSummary: summarizeCondition(cond.kind, windKph, c.main.humidity),
      kind: cond.kind,
      isDay,
      humidity: c.main.humidity,
      dewPointC: calcDewPointC(c.main.temp, c.main.humidity),
      windKph,
      windGustKph,
      windDeg: c.wind.deg ?? 0,
      pressureHpa: c.main.pressure,
      visibilityKm: Math.round(((c.visibility ?? 10000) / 1000) * 10) / 10,
      uvIndex: 0,
      cloudCover: c.clouds.all,
      precipChance: daily[0]?.precipChance ?? 0,
      precipMm: c.rain?.['1h'] ?? c.snow?.['1h'] ?? 0,
      sunriseIso: toLocalIso(c.sys.sunrise),
      sunsetIso: toLocalIso(c.sys.sunset),
      aqi: approxAqi,
      aqiLabel: getAqiLabel(approxAqi),
      pm25,
    },
    hourly,
    daily,
    updatedAtIso: new Date().toISOString(),
  };
}

async function fetchFromOpenMeteo(
  lat: number,
  lon: number,
  hint?: { name?: string; region?: string; country?: string }
): Promise<WeatherResponse> {
  const forecastUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m` +
    `&hourly=temperature_2m,precipitation_probability,weather_code,wind_speed_10m,is_day,visibility,uv_index,dew_point_2m` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max,wind_speed_10m_max` +
    `&timezone=auto&forecast_days=7`;

  const aqiUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi,pm2_5&timezone=auto`;

  const [wxRes, aqiRes, geoInfo] = await Promise.all([
    fetchJson<{
      timezone: string;
      current: {
        time: string;
        temperature_2m: number;
        relative_humidity_2m: number;
        apparent_temperature: number;
        is_day: number;
        precipitation: number;
        weather_code: number;
        cloud_cover: number;
        surface_pressure: number;
        wind_speed_10m: number;
        wind_direction_10m: number;
        wind_gusts_10m: number;
      };
      hourly: {
        time: string[];
        temperature_2m: number[];
        precipitation_probability: number[];
        weather_code: number[];
        wind_speed_10m: number[];
        is_day: number[];
        visibility: number[];
        uv_index: number[];
        dew_point_2m: number[];
      };
      daily: {
        time: string[];
        weather_code: number[];
        temperature_2m_max: number[];
        temperature_2m_min: number[];
        sunrise: string[];
        sunset: string[];
        uv_index_max: number[];
        precipitation_probability_max: number[];
        wind_speed_10m_max: number[];
      };
    }>(forecastUrl),
    fetchJson<{
      current?: { us_aqi?: number; pm2_5?: number };
    }>(aqiUrl),
    hint?.name
      ? Promise.resolve({ name: hint.name, region: hint.region, country: hint.country ?? '' })
      : reverseGeocodeOpenMeteo(lat, lon),
  ]);

  if (!wxRes.ok || !wxRes.data) {
    throw new Error('Unable to load live weather forecast.');
  }

  const w = wxRes.data;
  const cond = mapWmoToCondition(w.current.weather_code);
  const currentHourPrefix = w.current.time.slice(0, 13);
  let startIdx = w.hourly.time.findIndex((t) => t.startsWith(currentHourPrefix));
  if (startIdx < 0) startIdx = 0;

  const currentVisibilityM = w.hourly.visibility?.[startIdx] ?? 16000;
  const currentUv = w.hourly.uv_index?.[startIdx] ?? 0;
  const currentDew = w.hourly.dew_point_2m?.[startIdx] ?? calcDewPointC(w.current.temperature_2m, w.current.relative_humidity_2m);
  const currentPrecipProb = w.hourly.precipitation_probability?.[startIdx] ?? w.daily.precipitation_probability_max?.[0] ?? 0;

  const hourly: HourlyForecastItem[] = [];
  for (let i = 0; i < 24 && startIdx + i < w.hourly.time.length; i++) {
    const idx = startIdx + i;
    const hc = mapWmoToCondition(w.hourly.weather_code[idx]);
    const timeStr = w.hourly.time[idx];
    const hourNum = Number(timeStr.slice(11, 13));
    const hourLabel =
      i === 0 ? 'Now' : `${hourNum === 0 ? 12 : hourNum > 12 ? hourNum - 12 : hourNum} ${hourNum >= 12 ? 'PM' : 'AM'}`;

    hourly.push({
      timeIso: timeStr,
      hourLabel,
      tempC: Math.round(w.hourly.temperature_2m[idx] * 10) / 10,
      kind: hc.kind,
      isDay: w.hourly.is_day[idx] === 1,
      precipChance: w.hourly.precipitation_probability[idx] ?? 0,
      windKph: Math.round(w.hourly.wind_speed_10m[idx]),
    });
  }

  const daily: DailyForecastItem[] = w.daily.time.map((dateStr, i) => {
    const dc = mapWmoToCondition(w.daily.weather_code[i]);
    return {
      dateIso: dateStr,
      dayLabel: formatDayShort(dateStr, i),
      conditionLabel: dc.label,
      kind: dc.kind,
      minC: Math.round(w.daily.temperature_2m_min[i] * 10) / 10,
      maxC: Math.round(w.daily.temperature_2m_max[i] * 10) / 10,
      precipChance: w.daily.precipitation_probability_max[i] ?? 0,
      uvMax: Math.round((w.daily.uv_index_max[i] ?? 0) * 10) / 10,
      windMaxKph: Math.round(w.daily.wind_speed_10m_max[i] ?? 0),
    };
  });

  const aqiVal = aqiRes.ok && aqiRes.data?.current?.us_aqi !== undefined ? Math.round(aqiRes.data.current.us_aqi) : null;
  const pm25Val = aqiRes.ok && aqiRes.data?.current?.pm2_5 !== undefined ? Math.round(aqiRes.data.current.pm2_5 * 10) / 10 : null;

  return {
    location: {
      name: geoInfo.name,
      region: geoInfo.region,
      country: geoInfo.country,
      lat,
      lon,
      timezone: w.timezone,
      localTimeIso: w.current.time,
    },
    current: {
      tempC: Math.round(w.current.temperature_2m * 10) / 10,
      feelsLikeC: Math.round(w.current.apparent_temperature * 10) / 10,
      highC: Math.round((w.daily.temperature_2m_max[0] ?? w.current.temperature_2m) * 10) / 10,
      lowC: Math.round((w.daily.temperature_2m_min[0] ?? w.current.temperature_2m) * 10) / 10,
      conditionLabel: cond.label,
      conditionSummary: summarizeCondition(cond.kind, w.current.wind_speed_10m, w.current.relative_humidity_2m),
      kind: cond.kind,
      isDay: w.current.is_day === 1,
      humidity: Math.round(w.current.relative_humidity_2m),
      dewPointC: Math.round(currentDew * 10) / 10,
      windKph: Math.round(w.current.wind_speed_10m),
      windGustKph: Math.round(w.current.wind_gusts_10m),
      windDeg: Math.round(w.current.wind_direction_10m),
      pressureHpa: Math.round(w.current.surface_pressure),
      visibilityKm: Math.round((currentVisibilityM / 1000) * 10) / 10,
      uvIndex: Math.round(currentUv * 10) / 10,
      cloudCover: Math.round(w.current.cloud_cover),
      precipChance: currentPrecipProb,
      precipMm: Math.round(w.current.precipitation * 10) / 10,
      sunriseIso: w.daily.sunrise[0] ?? '',
      sunsetIso: w.daily.sunset[0] ?? '',
      aqi: aqiVal,
      aqiLabel: getAqiLabel(aqiVal),
      pm25: pm25Val,
    },
    hourly,
    daily,
    updatedAtIso: new Date().toISOString(),
  };
}

async function startServer() {
  const app = express();

  app.get('/api/search', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
    if (q.length < 2) {
      res.json({ results: [] });
      return;
    }
    try {
      const results = await searchLocations(q);
      res.json({ results });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Location search failed.';
      res.status(502).json({ error: message });
    }
  });

  app.get('/api/weather', async (req, res) => {
    try {
      let lat = typeof req.query.lat === 'string' ? Number(req.query.lat) : NaN;
      let lon = typeof req.query.lon === 'string' ? Number(req.query.lon) : NaN;
      let name = typeof req.query.name === 'string' ? req.query.name.trim().slice(0, 100) : undefined;
      let region = typeof req.query.region === 'string' ? req.query.region.trim().slice(0, 100) : undefined;
      let country = typeof req.query.country === 'string' ? req.query.country.trim().slice(0, 100) : undefined;
      const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';

      if ((!Number.isFinite(lat) || !Number.isFinite(lon)) && q) {
        const matches = await searchLocations(q);
        if (matches.length === 0) {
          res.status(404).json({ error: `No location found matching "${q}".` });
          return;
        }
        lat = matches[0].lat;
        lon = matches[0].lon;
        name = matches[0].name;
        region = matches[0].region;
        country = matches[0].country;
      }

      if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
        // Default initial city: San Francisco
        lat = 37.7749;
        lon = -122.4194;
        name = 'San Francisco';
        region = 'California';
        country = 'United States';
      }

      if (lat < -90 || lat > 90 || lon < -180 || lon > 180) {
        res.status(400).json({ error: 'Invalid geographic coordinates.' });
        return;
      }

      const weatherApiKey = process.env.WEATHERAPI_KEY?.trim();
      const owmKey = (process.env.OPENWEATHER_API_KEY || process.env.WEATHER_API_KEY)?.trim();

      let payload: WeatherResponse;
      if (weatherApiKey) {
        payload = await fetchFromWeatherApi(lat, lon, weatherApiKey);
      } else if (owmKey) {
        payload = await fetchFromOpenWeatherMap(lat, lon, owmKey, { name, region, country });
      } else {
        payload = await fetchFromOpenMeteo(lat, lon, { name, region, country });
      }

      res.json(payload);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to fetch weather details.';
      res.status(502).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Skylens server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
