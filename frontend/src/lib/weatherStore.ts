import { getApiUrl } from '@/lib/api';

export type Weather = {
  temp: number;
  feelsLike: number | null;
  humidity: number | null;
  condition: string;
  icon: string;
  cloud: number | null;
  isDay: boolean;
  sunrise: string | null;
  sunset: string | null;
  timezone: string | null;
  solarPeak: number | null;
  location: string;
  source: 'station-observation' | 'forecast-model';
  updatedAt: string | null;
  stationDistanceKm: number | null;
  observationText: string | null;
  city: string | null;
  region: string | null;
  country: string | null;
  latitude: number;
  longitude: number;
  locationAccuracyM: number | null;
  precipitationMm: number | null;
  rainMm: number | null;
  rainProbability: number | null;
  windSpeedKmh: number | null;
  windDirection: number | null;
  uvIndex: number | null;
  hourlyForecast: Array<{ time: string | null; temperature: number | null; rain_probability: number | null; precipitation_mm: number | null; wind_kmh: number | null; uv_index: number | null; weather_code: number | null }>;
  dailyForecast: Array<{ date: string | null; min_c: number | null; max_c: number | null; rain_probability: number | null; precipitation_mm: number | null; wind_kmh: number | null; wind_direction: number | null; uv_index: number | null; weather_code: number | null }>;
};

export type WeatherLocation = {
  lat: number;
  lon: number;
  city: string;
  region: string | null;
  country: string | null;
};
type Coordinates = {
  lat: number;
  lon: number;
  accuracy: number | null;
  city?: string;
  region?: string | null;
  country?: string | null;
};
type WeatherApiResponse = { status?: string; weather?: Weather; message?: string };
type ReverseGeocodeResponse = {
  city?: string;
  locality?: string;
  principalSubdivision?: string;
  countryName?: string;
};

let cachedWeather: { key: string; value: Weather; expiresAt: number } | null = null;
let pendingWeather: { key: string; promise: Promise<Weather> } | null = null;
const WEATHER_LOCATION_KEY = 'pnapana.weatherLocation';
const WEATHER_LOCATION_MODE_KEY = 'pnapana.weatherLocationMode';

function savedLocation(): Coordinates | null {
  try {
    const value = JSON.parse(localStorage.getItem(WEATHER_LOCATION_KEY) || 'null') as Partial<WeatherLocation> | null;
    if (!value || !Number.isFinite(value.lat) || Math.abs(Number(value.lat)) > 90 || !Number.isFinite(value.lon) || Math.abs(Number(value.lon)) > 180 || typeof value.city !== 'string' || !value.city.trim()) return null;
    return {
      lat: Number(value.lat),
      lon: Number(value.lon),
      accuracy: null,
      city: value.city.trim(),
      region: typeof value.region === 'string' ? value.region : null,
      country: typeof value.country === 'string' ? value.country : null,
    };
  } catch {
    return null;
  }
}

function requestDeviceLocation(options: PositionOptions): Promise<Coordinates> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Location access is unavailable on this device. Search for your city instead.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      position => resolve({
        lat: position.coords.latitude,
        lon: position.coords.longitude,
        accuracy: Number.isFinite(position.coords.accuracy) ? Math.round(position.coords.accuracy) : null,
      }),
      error => {
        const message = error.code === error.PERMISSION_DENIED
          ? 'Location permission is blocked. Allow location for pnapana.live in your browser settings, then try again.'
          : error.code === error.POSITION_UNAVAILABLE
            ? 'Your device could not determine a location. Turn on Location Services, then try again.'
            : 'Location request timed out. Try again outdoors or search for your city.';
        reject(new Error(message));
      },
      options,
    );
  });
}

async function bestDeviceLocation(force = false): Promise<Coordinates> {
  // A single getCurrentPosition call is reliably tied to the customer’s tap
  // on “Use my current location”. The previous watchPosition flow could wait
  // indefinitely for a sub-250 m reading even when a usable weather location
  // was already available.
  try {
    return await requestDeviceLocation({ enableHighAccuracy: true, timeout: 12_000, maximumAge: force ? 0 : 60_000 });
  } catch (error) {
    // GPS can be slow indoors. Once permission is granted, a short network-
    // assisted fallback still gives a city-level result for weather rather
    // than leaving the customer on a loading state.
    if (error instanceof Error && error.message.startsWith('Location request timed out')) {
      try {
        return await requestDeviceLocation({ enableHighAccuracy: false, timeout: 7_000, maximumAge: force ? 0 : 300_000 });
      } catch { /* Surface the original timeout; never guess a city. */ }
    }
    throw error;
  }
}

function locationKey({ lat, lon }: Coordinates) {
  return `${lat.toFixed(4)},${lon.toFixed(4)}`;
}

async function reverseGeocode({ lat, lon }: Coordinates) {
  const query = new URLSearchParams({
    latitude: lat.toFixed(5),
    longitude: lon.toFixed(5),
    localityLanguage: 'en',
  });
  try {
    const response = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?${query}`, { cache: 'no-store', signal: AbortSignal.timeout(12000) });
    if (!response.ok) return { city: null, region: null, country: null };
    const data: ReverseGeocodeResponse = await response.json();
    return {
      city: data.city?.trim() || data.locality?.trim() || null,
      region: data.principalSubdivision?.trim() || null,
      country: data.countryName?.trim() || null,
    };
  } catch {
    return { city: null, region: null, country: null };
  }
}

function clockMinutes(value?: string | null) {
  if (!value) return null;
  const match = value.match(/(?:T)?(\d{1,2}):(\d{2})/);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

function isDayAtLocation(timezone?: string | null, sunrise?: string | null, sunset?: string | null, fallback = true) {
  const rise = clockMinutes(sunrise);
  const set = clockMinutes(sunset);
  let localMinutes: number | null = null;
  try {
    const localTime = timezone
      ? new Intl.DateTimeFormat('en-GB', { timeZone: timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date())
      : null;
    localMinutes = clockMinutes(localTime);
  } catch { /* Fall back to the provider's day/night flag if the zone is invalid. */ }
  return localMinutes !== null && rise !== null && set !== null
    ? localMinutes >= rise && localMinutes < set
    : fallback;
}

async function fetchWeather(position: Coordinates, force = false): Promise<Weather> {
  const key = locationKey(position);
  if (pendingWeather?.key === key) return pendingWeather.promise;
  if (!force && cachedWeather?.key === key && cachedWeather.expiresAt > Date.now()) return cachedWeather.value;

  // Send rounded coordinates in the request body so precise location is not
  // embedded in the endpoint URL or routine access logs.
  const url = getApiUrl('weather.php');
  const promise = (async () => {
    const [response, place] = await Promise.all([
      fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lat: Number(position.lat.toFixed(4)), lon: Number(position.lon.toFixed(4)) }), cache: 'no-store', signal: AbortSignal.timeout(15000) }),
      position.city
        ? Promise.resolve({ city: position.city, region: position.region || null, country: position.country || null })
        : reverseGeocode(position),
    ]);
    if (!response.ok) throw new Error('Weather unavailable');
    const data: WeatherApiResponse = await response.json();
    if (data.status !== 'success' || !data.weather || typeof data.weather.temp !== 'number') {
      throw new Error(data.message || 'Weather unavailable');
    }
    return {
      ...data.weather,
      ...place,
      latitude: position.lat,
      longitude: position.lon,
      locationAccuracyM: position.accuracy,
    };
  })();

  pendingWeather = { key, promise };
  try {
    const value = await promise;
    cachedWeather = { key, value, expiresAt: Date.now() + 5 * 60 * 1000 };
    return value;
  } finally {
    if (pendingWeather?.promise === promise) pendingWeather = null;
  }
}

export function describeWeather(condition: string) {
  return condition || 'Conditions unavailable';
}

// One browser-wide store: all cards and request consumers observe the same selection.
export const LOCATION_ACCURACY_LIMIT_M = Number(process.env.NEXT_PUBLIC_LOCATION_ACCURACY_LIMIT_M) > 0
  ? Number(process.env.NEXT_PUBLIC_LOCATION_ACCURACY_LIMIT_M) : 5000;
type Selection = WeatherLocation & { accuracy: number | null };
type State = { weather: Weather | null; selectedLocation: Selection | null; locationMode: 'manual' | 'device'; loading: boolean; error: string | null; revision: number };
const initialState: State = { weather: null, selectedLocation: null, locationMode: 'manual', loading: true, error: null, revision: 0 };
let state = initialState;
let initialized = false;
let dayNightTimer: ReturnType<typeof setInterval> | undefined;
let requestId = 0;
const listeners = new Set<() => void>();
export const getWeatherSnapshot = () => state;
export const getServerWeatherSnapshot = () => initialState;
function publish(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach(listener => listener());
}
export function subscribeWeather(listener: () => void) {
  listeners.add(listener);
  if (!dayNightTimer) dayNightTimer = setInterval(() => {
    const weather = state.weather;
    if (!weather) return;
    const isDay = isDayAtLocation(weather.timezone, weather.sunrise, weather.sunset, weather.isDay);
    if (isDay !== weather.isDay) publish({ weather: { ...weather, isDay } });
  }, 60_000);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) { clearInterval(dayNightTimer); dayNightTimer = undefined; }
  };
}
function message(cause: unknown) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'You are offline. Reconnect and retry. Your selected location has been kept.';
  return cause instanceof Error ? cause.message : 'Weather unavailable. Please retry.';
}
function persist(location: Selection, mode: State['locationMode']) {
  try {
    // Store one atomic record, while keeping the legacy mode key compatible.
    localStorage.setItem(WEATHER_LOCATION_KEY, JSON.stringify({ ...location, mode }));
    localStorage.setItem(WEATHER_LOCATION_MODE_KEY, mode);
  } catch { publish({ error: 'Location updated for this session, but could not be saved on this device.' }); }
}
function validCoordinates(location: Coordinates) {
  return Number.isFinite(location.lat) && Math.abs(location.lat) <= 90 && Number.isFinite(location.lon) && Math.abs(location.lon) <= 180;
}
async function loadWeather(location: Selection, id: number, force: boolean) {
  try {
    const weather = await fetchWeather(location, force);
    if (id !== requestId) return;
    publish({ weather: { ...weather, city: location.city, region: location.region, country: location.country, locationAccuracyM: location.accuracy,
      isDay: isDayAtLocation(weather.timezone, weather.sunrise, weather.sunset, weather.isDay) } });
  } catch (cause) {
    if (id === requestId) publish({ error: message(cause) });
  } finally {
    if (id === requestId) publish({ loading: false });
  }
}
function select(location: Selection, mode: State['locationMode'], id: number) {
  publish({ selectedLocation: location, locationMode: mode, weather: null, revision: state.revision + 1 });
  persist(location, mode);
  return loadWeather(location, id, true);
}
export async function refreshWeather() {
  if (!state.selectedLocation) {
    publish({ loading: false, error: 'Choose a city or use your current location first.' });
    return;
  }
  const id = ++requestId;
  publish({ loading: true, error: null });
  await loadWeather(state.selectedLocation, id, true);
}
export async function chooseWeatherLocation(location: WeatherLocation) {
  const id = ++requestId;
  if (!validCoordinates({ ...location, accuracy: null }) || !location.city?.trim()) {
    publish({ loading: false, error: 'Invalid city coordinates. Please select another search result.' });
    return;
  }
  publish({ loading: true, error: null });
  await select({ ...location, city: location.city.trim(), accuracy: null }, 'manual', id);
}
export async function useDeviceWeatherLocation() {
  const id = ++requestId;
  publish({ loading: true, error: null });
  try {
    const coordinates = await bestDeviceLocation(true);
    if (id !== requestId) return;
    if (!validCoordinates(coordinates) || coordinates.accuracy === null || coordinates.accuracy < 0 || coordinates.accuracy > LOCATION_ACCURACY_LIMIT_M) {
      throw new Error('Device location is too approximate. Your selected city is unchanged. Retry or choose a city manually.');
    }
    const place = await reverseGeocode(coordinates);
    if (id !== requestId) return;
    if (!place.city) throw new Error('Could not resolve your device location to a city. Your selected city is unchanged. Retry or choose a city manually.');
    await select({ ...coordinates, ...place, city: place.city }, 'device', id);
  } catch (cause) {
    if (id === requestId) publish({ error: message(cause) });
  } finally {
    if (id === requestId) publish({ loading: false });
  }
}
// Someone who chose "current location" expects it to follow them. A manually
// searched city is never changed.
const MOVED_DISTANCE_M = 2000;
const LOCATION_CHECK_MS = 10 * 60 * 1000;
let lastLocationCheck = 0;

function distanceMetres(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const rad = Math.PI / 180;
  const h = Math.sin((b.lat - a.lat) * rad / 2) ** 2
    + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lon - a.lon) * rad / 2) ** 2;
  return 12_742_000 * Math.asin(Math.sqrt(h));
}

/** Silent check: never prompts for permission and never shows an error. */
export async function followDeviceLocation() {
  if (state.locationMode !== 'device' || !state.selectedLocation) return;
  if (Date.now() - lastLocationCheck < LOCATION_CHECK_MS / 2) return;
  lastLocationCheck = Date.now();
  const startedAt = requestId;
  try {
    const permission = await navigator.permissions?.query({ name: 'geolocation' });
    if (permission?.state !== 'granted') return;
    const current = await requestDeviceLocation({ enableHighAccuracy: false, timeout: 15_000, maximumAge: 300_000 });
    const saved = state.selectedLocation;
    // Any newer choice made meanwhile (search, button, clear) wins.
    if (startedAt !== requestId || !saved) return;
    if (!validCoordinates(current) || current.accuracy === null || current.accuracy > LOCATION_ACCURACY_LIMIT_M) return;
    // A move smaller than the reading's own uncertainty is just GPS drift.
    if (distanceMetres(saved, current) <= Math.max(MOVED_DISTANCE_M, current.accuracy)) return;
    const place = await reverseGeocode(current);
    if (startedAt !== requestId || !place.city) return;
    const id = ++requestId;
    publish({ loading: true, error: null });
    await select({ ...current, ...place, city: place.city }, 'device', id);
  } catch { /* Keep the saved location; the next check will try again. */ }
}

export function clearWeatherLocation() {
  ++requestId;
  try { localStorage.removeItem(WEATHER_LOCATION_KEY); localStorage.removeItem(WEATHER_LOCATION_MODE_KEY); } catch { /* Session state remains usable. */ }
  publish({ selectedLocation: null, weather: null, loading: false, error: 'Choose a city or use your current location.', revision: state.revision + 1 });
}
function restore() {
  const id = ++requestId;
  const location = savedLocation();
  let mode: State['locationMode'] = 'manual';
  try {
    const record = JSON.parse(localStorage.getItem(WEATHER_LOCATION_KEY) || 'null');
    mode = (record?.mode || localStorage.getItem(WEATHER_LOCATION_MODE_KEY)) === 'device' ? 'device' : 'manual';
  } catch { /* Ignore unavailable or invalid storage. */ }
  const selectedLocation = location?.city ? { ...location, city: location.city, region: location.region || null, country: location.country || null } : null;
  publish({ selectedLocation, locationMode: mode, weather: null, loading: !!selectedLocation, error: selectedLocation ? null : 'Choose a city or use your current location.', revision: state.revision + 1 });
  if (selectedLocation) void loadWeather(selectedLocation, id, false);
}
export function initializeWeather() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  restore();
  window.addEventListener('storage', event => {
    if (event.key === WEATHER_LOCATION_KEY || event.key === null) restore();
  });
  const check = () => { if (typeof document === 'undefined' || document.visibilityState === 'visible') void followDeviceLocation(); };
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', check);
  setInterval(check, LOCATION_CHECK_MS);
  check();
}
