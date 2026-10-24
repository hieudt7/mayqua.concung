import { skyOf, type Sky } from './greetings';

const KEY = 'kd.weather.v1';
const TTL = 30 * 60 * 1000;

/**
 * Current sky from Open-Meteo (free, no key). On by default (the parent can switch it off). The browser asks for the
 * location itself; it is rounded to 0.1° (about 11 km) before it leaves the device and is never stored. Gives up after
 * 2.5 s and returns null, in which case the greeting simply follows the time of day.
 */
export async function currentSky(): Promise<Sky | null> {
  try {
    const cached = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as { sky: Sky; at: number } | null;
    if (cached && Date.now() - cached.at < TTL) return cached.sky;
  } catch { /* no storage */ }
  if (typeof navigator === 'undefined' || !navigator.geolocation) return null;
  const run = async (): Promise<Sky | null> => {
    const pos = await new Promise<GeolocationPosition>((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { timeout: 2000, maximumAge: TTL, enableHighAccuracy: false }));
    const lat = pos.coords.latitude.toFixed(1);
    const lon = pos.coords.longitude.toFixed(1);
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code`);
    if (!r.ok) return null;
    const j = (await r.json()) as { current?: { temperature_2m: number; weather_code: number } };
    if (!j.current) return null;
    const sky = skyOf(j.current.weather_code, j.current.temperature_2m);
    try { sessionStorage.setItem(KEY, JSON.stringify({ sky, at: Date.now() })); } catch { /* ignore */ }
    return sky;
  };
  return Promise.race([run().catch(() => null), new Promise<null>((res) => setTimeout(() => res(null), 2500))]);
}
