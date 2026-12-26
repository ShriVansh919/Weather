/** Local storage that stays quiet in private windows and when full. */
export const store = {
  get<T>(key: string): T | null {
    try {
      return JSON.parse(localStorage.getItem(`skycast:${key}`) ?? 'null') as T | null;
    } catch {
      return null;
    }
  },
  set(key: string, value: unknown) {
    try {
      localStorage.setItem(`skycast:${key}`, JSON.stringify(value));
    } catch {
      /* a private window, or full: the app works without it */
    }
  },
};

export async function getJSON<T>(url: string, wait = 9000): Promise<T> {
  const r = await fetch(url, { signal: AbortSignal.timeout(wait) });
  if (!r.ok) throw new Error(`${r.status} from ${new URL(url, location.href).host}`);
  return r.json() as Promise<T>;
}
