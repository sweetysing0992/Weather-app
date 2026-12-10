import { searchLocations, WeatherServiceError, type WeatherEnv } from '../../shared/weatherService';

interface PagesContext {
  request: Request;
  env?: WeatherEnv;
}

export async function onRequestGet(context: PagesContext): Promise<Response> {
  const url = new URL(context.request.url);
  const q = url.searchParams.get('q') ?? '';
  const env = context.env ?? {};

  if (q.trim().length < 2) {
    return Response.json({ results: [] }, {
      headers: { 'Cache-Control': 'public, max-age=300' },
    });
  }

  try {
    const results = await searchLocations(q, env);
    return Response.json({ results }, {
      headers: { 'Cache-Control': 'public, max-age=300' },
    });
  } catch (err) {
    const status = err instanceof WeatherServiceError ? err.status : 502;
    const message = err instanceof Error ? err.message : 'Location search failed.';
    return Response.json({ error: message }, { status });
  }
}
