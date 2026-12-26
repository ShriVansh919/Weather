/** The part of a Cloudflare request we use: roughly where it came from, worked out from the network, never stored. */
interface Where {
  city?: string;
  region?: string;
  country?: string;
  latitude?: string;
  longitude?: string;
}
interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

export function here(cf: Where | undefined) {
  const lat = Number(cf?.latitude ?? NaN), lon = Number(cf?.longitude ?? NaN);
  if (!cf?.city || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const country = cf.country && cf.country.length === 2 ? new Intl.DisplayNames(['en'], { type: 'region' }).of(cf.country) : undefined;
  return { name: cf.city, region: cf.region, country, lat: +lat.toFixed(2), lon: +lon.toFixed(2) };
}

export default {
  fetch(request: Request, env: Env) {
    if (new URL(request.url).pathname !== '/here') return env.ASSETS.fetch(request);
    return Response.json(here((request as Request & { cf?: Where }).cf), { headers: { 'cache-control': 'private, no-store' } });
  },
};
