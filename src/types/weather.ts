export type WeatherConditionKind =
  | 'clear'
  | 'partly-cloudy'
  | 'cloudy'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'snow'
  | 'thunderstorm';

export type TempUnit = 'c' | 'f';

export interface WeatherLocation {
  name: string;
  region?: string;
  country: string;
  lat: number;
  lon: number;
  timezone: string;
  localTimeIso: string;
}

export interface CurrentWeather {
  tempC: number;
  feelsLikeC: number;
  highC: number;
  lowC: number;
  conditionLabel: string;
  conditionSummary: string;
  kind: WeatherConditionKind;
  isDay: boolean;
  humidity: number;
  dewPointC: number;
  windKph: number;
  windGustKph: number;
  windDeg: number;
  pressureHpa: number;
  visibilityKm: number;
  uvIndex: number;
  cloudCover: number;
  precipChance: number;
  precipMm: number;
  sunriseIso: string;
  sunsetIso: string;
  aqi: number | null;
  aqiLabel: string;
  pm25: number | null;
}

export interface HourlyForecastItem {
  timeIso: string;
  hourLabel: string;
  tempC: number;
  kind: WeatherConditionKind;
  isDay: boolean;
  precipChance: number;
  windKph: number;
}

export interface DailyForecastItem {
  dateIso: string;
  dayLabel: string;
  conditionLabel: string;
  kind: WeatherConditionKind;
  minC: number;
  maxC: number;
  precipChance: number;
  uvMax: number;
  windMaxKph: number;
}

export interface WeatherResponse {
  location: WeatherLocation;
  current: CurrentWeather;
  hourly: HourlyForecastItem[];
  daily: DailyForecastItem[];
  updatedAtIso: string;
}

export interface LocationSearchResult {
  id: string;
  name: string;
  region?: string;
  country: string;
  lat: number;
  lon: number;
}
