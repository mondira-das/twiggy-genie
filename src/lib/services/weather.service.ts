import { RAIN_NOTIFICATION_MESSAGE } from "@/lib/constants";
import { getCityCoords } from "@/lib/geo";

export interface WeatherSnapshot {
  available: boolean;
  city: string;
  temperatureC?: number;
  condition?: string;
  weatherCode?: number;
  isRaining?: boolean;
  rainMessage?: string;
  mealHint?: string;
  suggestedCuisine?: string;
  source?: string;
  fetchedAt?: string;
}

const cache = new Map<string, { expires: number; data: WeatherSnapshot }>();

function describeWmoCode(code: number): {
  condition: string;
  isRaining: boolean;
  mealHint: string;
  suggestedCuisine: string;
} {
  if (code >= 51 && code <= 99) {
    return {
      condition: "Rainy & cosy",
      isRaining: true,
      mealHint: "Rainy weather calls for warm comfort bowls, crisp snacks, or aromatic biryani.",
      suggestedCuisine: "Street Food",
    };
  }
  if (code === 0 || code === 1) {
    return {
      condition: "Clear skies",
      isRaining: false,
      mealHint: "Bright day ahead — fresh salads, light South Indian meals, or chilled desserts fit nicely.",
      suggestedCuisine: "Healthy",
    };
  }
  return {
    condition: "Partly cloudy",
    isRaining: false,
    mealHint: "Great weather for something comforting like North Indian curry or a steaming dosa.",
    suggestedCuisine: "South Indian",
  };
}

/**
 * Fetches REAL weather from Open-Meteo (free, no API key needed).
 * Never fabricates temperatures or conditions if offline or disabled.
 */
export async function getCityWeather(city: string): Promise<WeatherSnapshot> {
  if (process.env.TWIGGY_ENABLE_WEATHER === "false") {
    return { available: false, city, isRaining: false };
  }

  // Explicit opt-in QA simulation hook only (never enabled by default)
  if (process.env.TWIGGY_SIMULATE_RAIN === "true") {
    return {
      available: true,
      city,
      temperatureC: 24,
      condition: "Rainy & cosy",
      weatherCode: 63,
      isRaining: true,
      rainMessage: RAIN_NOTIFICATION_MESSAGE,
      mealHint: "Rainy weather calls for warm comfort bowls, crisp snacks, or aromatic biryani.",
      suggestedCuisine: "Street Food",
      source: "Simulated rain (TWIGGY_SIMULATE_RAIN=true)",
      fetchedAt: new Date().toISOString(),
    };
  }

  const key = city.toLowerCase();
  const cached = cache.get(key);
  if (cached && cached.expires > Date.now()) {
    return cached.data;
  }

  const { lat, lng } = getCityCoords(city);
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,weather_code&timezone=Asia%2FKolkata`;
    const res = await fetch(url, { signal: controller.signal, cache: "no-store" });
    clearTimeout(timer);

    if (!res.ok) {
      return { available: false, city, isRaining: false };
    }
    const json = (await res.json()) as {
      current?: { temperature_2m?: number; weather_code?: number };
    };
    const temp = json.current?.temperature_2m;
    const code = json.current?.weather_code;
    if (typeof temp !== "number" || typeof code !== "number") {
      return { available: false, city, isRaining: false };
    }

    const described = describeWmoCode(code);
    const hotHint =
      temp >= 31 && !described.isRaining
        ? "Warm outside — chilled fruit custard, light salads, or crisp dosas feel refreshing."
        : described.mealHint;

    const snapshot: WeatherSnapshot = {
      available: true,
      city,
      temperatureC: Math.round(temp),
      condition: described.condition,
      weatherCode: code,
      isRaining: described.isRaining,
      rainMessage: described.isRaining ? RAIN_NOTIFICATION_MESSAGE : undefined,
      mealHint: hotHint,
      suggestedCuisine: temp >= 31 && !described.isRaining ? "Healthy" : described.suggestedCuisine,
      source: "Open-Meteo live weather",
      fetchedAt: new Date().toISOString(),
    };
    cache.set(key, { expires: Date.now() + 10 * 60 * 1000, data: snapshot });
    return snapshot;
  } catch {
    return { available: false, city, isRaining: false };
  }
}
