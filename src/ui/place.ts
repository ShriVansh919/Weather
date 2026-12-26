import { getJSON } from '../lib/store.ts';
import type { City } from '../weather/forecast.ts';

/** Asks the browser where the reader is, then finds the name of that place. */
export async function locate(): Promise<City> {
  const at = await new Promise<GeolocationPosition>((done, fail) =>
    navigator.geolocation
      ? navigator.geolocation.getCurrentPosition(done, (e) => fail(new Error(e.code === e.PERMISSION_DENIED ? 'Location is turned off for this site' : 'Could not find you')), { timeout: 12000, maximumAge: 6e5 })
      : fail(new Error('This browser can not tell where you are')),
  );
  // Two decimals are about a kilometre: enough for weather, and no more than is needed leaves the browser.
  const lat = +at.coords.latitude.toFixed(2), lon = +at.coords.longitude.toFixed(2);
  type Named = { city?: string; locality?: string; principalSubdivision?: string; countryName?: string };
  const named = await getJSON<Named>(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`).catch((): Named => ({}));
  return { name: named.city || named.locality || 'My location', region: named.principalSubdivision, country: named.countryName, lat, lon };
}

/** Our own server knows roughly where a request comes from, so the first visit can open on the reader's city. */
export async function nearby(): Promise<City | null> {
  const c = await getJSON<City | null>('/here', 1500).catch(() => null);
  return c && typeof c.name === 'string' && Number.isFinite(c.lat) && Number.isFinite(c.lon) ? c : null;
}
