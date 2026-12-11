import type { RoutePoint } from "../types/route";
import { publicApiFetch } from "./auth";
import { getApiErrorMessage } from "./errors";

let apiPromise: Promise<YandexMapsApi> | null = null;

export function loadYandexMapsApi(): Promise<YandexMapsApi> {
  const existingApi = window.ymaps;

  if (existingApi) {
    return new Promise((resolve) => {
      existingApi.ready(() => resolve(existingApi));
    });
  }

  const apiKey = import.meta.env.VITE_YANDEX_MAPS_API_KEY;

  if (!apiKey) {
    return Promise.reject(
      new Error("Не задан ключ Яндекс Карт в файле .env.local."),
    );
  }

  if (!apiPromise) {
    apiPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");

      script.src =
        `https://api-maps.yandex.ru/2.1/?apikey=${encodeURIComponent(apiKey)}` +
        "&lang=ru_RU";
      script.async = true;

      script.onload = () => {
        const loadedApi = window.ymaps;

        if (!loadedApi) {
          apiPromise = null;
          reject(new Error("Скрипт загрузился, но API Яндекс Карт недоступен."));
          return;
        }

        loadedApi.ready(() => resolve(loadedApi));
      };

      script.onerror = () => {
        apiPromise = null;
        reject(new Error("Не удалось загрузить API Яндекс Карт."));
      };

      document.head.appendChild(script);
    });
  }

  return apiPromise;
}

interface GeosuggestResponse {
  results?: Array<{
    title?: { text?: string };
    subtitle?: { text?: string };
    address?: { formatted_address?: string };
  }>;
}

interface GeocoderResponse {
  response?: {
    GeoObjectCollection?: {
      featureMember?: Array<{
        GeoObject?: {
          Point?: { pos?: string };
        };
      }>;
    };
  };
}

async function geocodeAddress(
  address: string,
  apiKey: string,
): Promise<RoutePoint["coordinates"] | null> {
  const url = new URL("https://geocode-maps.yandex.ru/1.x/");
  url.searchParams.set("apikey", apiKey);
  url.searchParams.set("geocode", address);
  url.searchParams.set("format", "json");
  url.searchParams.set("results", "1");
  url.searchParams.set("lang", "ru_RU");

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Яндекс Геокодер вернул ошибку HTTP ${response.status}.`);
  }

  const data = (await response.json()) as GeocoderResponse;
  const position =
    data.response?.GeoObjectCollection?.featureMember?.[0]?.GeoObject?.Point
      ?.pos;

  if (!position) {
    return null;
  }

  const [longitudeText, latitudeText] = position.trim().split(/\s+/);
  const longitude = Number(longitudeText);
  const latitude = Number(latitudeText);

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return null;
  }

  return { latitude, longitude };
}

export async function searchAddresses(
  query: string,
): Promise<RoutePoint[]> {
  const normalizedQuery = query.trim();

  if (normalizedQuery.length < 2) {
    return [];
  }

  const response = await publicApiFetch(
    `/maps/search?text=${encodeURIComponent(normalizedQuery)}`,
  );

  if (!response.ok) {
    if (response.status === 500) {
      const body: unknown = await response.clone().json().catch(() => null);
      const message =
        typeof body === "object" && body !== null && "message" in body
          ? body.message
          : null;

      if (
        typeof message === "string" &&
        /не настроены ключи геосаджеста и геокодера/i.test(message)
      ) {
        throw new Error(
          "Точный поиск адресов не настроен. Добавьте ключи YANDEX_GEOSUGGEST_API_KEY и YANDEX_GEOCODER_API_KEY в корневой .env.",
        );
      }
    }

    throw new Error(
      await getApiErrorMessage(
        response,
        "Не удалось выполнить поиск адреса.",
      ),
    );
  }

  const points = (await response.json()) as RoutePoint[];

  if (!Array.isArray(points)) {
    throw new Error("Сервер поиска вернул неожиданный формат.");
  }

  return points;
}
