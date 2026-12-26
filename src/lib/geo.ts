import { CITY_COORDS, type City } from "./constants";

/**
 * Great-circle Haversine distance in kilometers between two lat/lng points.
 */
export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Delivery ETA = prep_minutes + travel time derived from restaurant lat/lng to user lat/lng.
 * Assumes ~20 km/h urban city speed + 4 min pickup buffer.
 */
export function estimateTravelMinutes(
  restLat: number,
  restLng: number,
  userLat: number,
  userLng: number
): number {
  const km = haversineKm(restLat, restLng, userLat, userLng);
  // Clamp unreasonable cross-city test coords politely while keeping realistic local estimates
  const effectiveKm = Math.min(Math.max(km, 0.8), 18);
  return Math.round(4 + (effectiveKm / 20) * 60);
}

export function estimateDeliveryEta(
  prepMinutes: number,
  restLat: number,
  restLng: number,
  userLat: number,
  userLng: number
): { etaMinutes: number; travelMinutes: number; distanceKm: number } {
  const distanceKm = Number(
    haversineKm(restLat, restLng, userLat, userLng).toFixed(1)
  );
  const travelMinutes = estimateTravelMinutes(restLat, restLng, userLat, userLng);
  return {
    etaMinutes: prepMinutes + travelMinutes,
    travelMinutes,
    distanceKm,
  };
}

export function getCityCoords(city: string): { lat: number; lng: number } {
  return CITY_COORDS[city as City] ?? CITY_COORDS.Bengaluru;
}
