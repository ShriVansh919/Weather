import { expect, it } from 'vitest';
import { linkTo, readLink } from '../src/ui/link.ts';
import { here } from '../worker/index.ts';

it('tells the page which city a request came from, and nothing finer than a kilometre', () => {
  expect(here({ city: 'Kanpur', region: 'Uttar Pradesh', country: 'IN', latitude: '26.44990', longitude: '80.33190' })).toEqual({ name: 'Kanpur', region: 'Uttar Pradesh', country: 'India', lat: 26.45, lon: 80.33 });
  expect(here({ country: 'IN' })).toBeNull();
  expect(here(undefined)).toBeNull();
});
it('makes links that open the same watch again', () => {
  const shared = { city: { name: 'São Paulo', lat: -23.55, lon: -46.63 }, look: 'ivory' as const, hour: 38.25 };
  const url = linkTo('https://example.com', shared);
  expect(readLink(url)).toEqual(shared);
  expect(readLink(linkTo('https://example.com', { ...shared, hour: null }))).toEqual({ ...shared, hour: null });
});
it('ignores links that make no sense', () => {
  for (const q of ['', '?city=X', '?city=X&at=99,0', '?city=X&at=a,b', '?at=1,2']) expect(readLink(`https://example.com/${q}`)).toBeNull();
  expect(readLink('https://example.com/?city=X&at=1,2&look=pink-rope&hour=9999')).toEqual({ city: { name: 'X', lat: 1, lon: 2 }, look: null, hour: null });
});
