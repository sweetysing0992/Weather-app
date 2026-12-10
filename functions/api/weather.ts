import { getWeatherFromSearchParams, WeatherServiceError, type WeatherEnv } from '../../shared/weatherService.ts';

interface PagesContext {
  request: Request;
  env: WeatherEnv;
}

export async function onRequestGet(context: PagesContext): Promise<Response> {
  const url = new URL(context.request.url);

  try {
    const payload = await getWeatherFromSearchParams(url.searchParams, context.env);
    return Response.json(payload, {
      headers: { 'Cache-Control': 'public, max-age=180' },
    });
  } catch (err) {
    const status = err instanceof WeatherServiceError ? err.status : 502;
    const message = err instanceof Error ? err.message : 'Unable to fetch weather details.';
    return Response.json({ error: message }, { status });
  }
}
