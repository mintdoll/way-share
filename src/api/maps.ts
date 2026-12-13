import { publicApiFetch } from "./auth";
import { getApiErrorMessage } from "./errors";
import type { Coordinates, RoutePoint } from "../types/route";

type MapCoordinates = [number, number][];

const routeCache = new Map<string, { expiresAt: number; coordinates: MapCoordinates }>();
const addressCache = new Map<string, string>();

export async function getWalkingRoute(points: RoutePoint[]): Promise<MapCoordinates> {
  const pointCoordinates = points.map(({ coordinates }) => coordinates);
  const cacheKey = JSON.stringify(
    pointCoordinates.map(({ latitude, longitude }) => [
      Number(latitude.toFixed(6)),
      Number(longitude.toFixed(6)),
    ]),
  );
  const cached = routeCache.get(cacheKey);

  if (cached && cached.expiresAt > Date.now()) {
    return cached.coordinates;
  }

  const response = await publicApiFetch("/maps/route", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ points: pointCoordinates }),
  });

  if (!response.ok) {
    throw new Error(
      await getApiErrorMessage(response, "Не удалось построить пешеходный маршрут."),
    );
  }

  const result: unknown = await response.json();
  if (
    typeof result !== "object" ||
    result === null ||
    !("coordinates" in result) ||
    !Array.isArray(result.coordinates) ||
    result.coordinates.length < 2
  ) {
    throw new Error("Сервис маршрутизации вернул некорректную линию.");
  }

  const coordinates = result.coordinates as MapCoordinates;
  if (routeCache.size >= 100) {
    const firstKey = routeCache.keys().next().value;
    if (firstKey) routeCache.delete(firstKey);
  }
  routeCache.set(cacheKey, {
    expiresAt: Date.now() + 24 * 60 * 60 * 1000,
    coordinates,
  });

  return coordinates;
}

export async function reverseGeocodeCoordinates(
  coordinates: Coordinates,
): Promise<string> {
  const cacheKey = `${coordinates.latitude.toFixed(5)},${coordinates.longitude.toFixed(5)}`;
  const cachedAddress = addressCache.get(cacheKey);

  if (cachedAddress) {
    return cachedAddress;
  }

  const response = await publicApiFetch("/maps/reverse-geocode", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(coordinates),
  });

  if (!response.ok) {
    throw new Error(
      await getApiErrorMessage(
        response,
        "Не удалось определить адрес выбранной точки.",
      ),
    );
  }

  const result: unknown = await response.json();
  if (
    typeof result !== "object" ||
    result === null ||
    !("address" in result) ||
    typeof result.address !== "string" ||
    !result.address.trim()
  ) {
    throw new Error("Сервис геокодирования не вернул адрес точки.");
  }

  if (addressCache.size >= 100) {
    const firstKey = addressCache.keys().next().value;
    if (firstKey) addressCache.delete(firstKey);
  }
  addressCache.set(cacheKey, result.address);

  return result.address;
}
