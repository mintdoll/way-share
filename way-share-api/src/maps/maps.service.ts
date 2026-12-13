import {
  BadGatewayException,
  Injectable,
  InternalServerErrorException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

export interface RoutePointResult {
  address: string;
  coordinates: {
    latitude: number;
    longitude: number;
  };
}

interface GeosuggestResponse {
  results?: Array<{
    uri?: string;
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
          metaDataProperty?: {
            GeocoderMetaData?: { text?: string };
          };
        };
      }>;
    };
  };
}

@Injectable()
export class MapsService {
  private readonly routeCache = new Map<
    string,
    { expiresAt: number; coordinates: [number, number][] }
  >();
  private readonly addressCache = new Map<
    string,
    { expiresAt: number; address: string }
  >();

  constructor(private readonly config: ConfigService) {}

  async buildWalkingRoute(
    points: RoutePointResult["coordinates"][],
  ): Promise<{ coordinates: [number, number][] }> {
    const cacheKey = JSON.stringify(points.map(({ latitude, longitude }) => [
      Number(latitude.toFixed(6)),
      Number(longitude.toFixed(6)),
    ]));
    const cached = this.routeCache.get(cacheKey);

    if (cached && cached.expiresAt > Date.now()) {
      return { coordinates: cached.coordinates };
    }

    const apiKey = this.config.get<string>("HEIGIT_API_KEY");
    if (!apiKey) {
      throw new InternalServerErrorException(
        "Добавьте HEIGIT_API_KEY в корневой .env и перезапустите API.",
      );
    }

    let response: Response;
    try {
      response = await fetch(
        "https://api.heigit.org/openrouteservice/v2/directions/foot-walking/geojson",
        {
          method: "POST",
          headers: {
            Authorization: apiKey,
            "Content-Type": "application/json",
            Accept: "application/geo+json, application/json",
          },
          body: JSON.stringify({
            coordinates: points.map(({ latitude, longitude }) => [longitude, latitude]),
            instructions: false,
          }),
        },
      );
    } catch {
      throw new BadGatewayException("Не удалось связаться с HeiGIT Directions API.");
    }

    if (!response.ok) {
      const details = (await response.text()).slice(0, 300);
      throw new BadGatewayException(
        `HeiGIT Directions API вернул HTTP ${response.status}${details ? `: ${details}` : "."}`,
      );
    }

    const data: unknown = await response.json();
    const geometry =
      typeof data === "object" && data !== null && "features" in data &&
      Array.isArray(data.features)
        ? data.features[0]?.geometry
        : null;
    const rawCoordinates =
      typeof geometry === "object" && geometry !== null &&
      "coordinates" in geometry && Array.isArray(geometry.coordinates)
        ? geometry.coordinates
        : null;

    if (!rawCoordinates || rawCoordinates.length < 2) {
      throw new BadGatewayException("HeiGIT не вернул геометрию маршрута.");
    }

    // GeoJSON uses [longitude, latitude]; Yandex Maps expects [latitude, longitude].
    const coordinates: [number, number][] = rawCoordinates
      .filter(
        (coordinate: unknown): coordinate is [number, number] =>
          Array.isArray(coordinate) &&
          typeof coordinate[0] === "number" &&
          typeof coordinate[1] === "number" &&
          Number.isFinite(coordinate[0]) &&
          Number.isFinite(coordinate[1]),
      )
      .map(([longitude, latitude]: [number, number]): [number, number] => [
        latitude,
        longitude,
      ]);

    if (coordinates.length < 2) {
      throw new BadGatewayException("HeiGIT вернул некорректную геометрию маршрута.");
    }

    if (this.routeCache.size >= 500) {
      const firstKey = this.routeCache.keys().next().value;
      if (firstKey) this.routeCache.delete(firstKey);
    }
    this.routeCache.set(cacheKey, {
      expiresAt: Date.now() + 24 * 60 * 60 * 1000,
      coordinates,
    });

    return { coordinates };
  }

  async searchAddresses(query: string): Promise<RoutePointResult[]> {
    const suggestKey = this.config.get<string>("YANDEX_GEOSUGGEST_API_KEY");
    const geocoderKey = this.config.get<string>("YANDEX_GEOCODER_API_KEY");

    if (!suggestKey || !geocoderKey) {
      throw new InternalServerErrorException(
        "На сервере не настроены ключи Геосаджеста и Геокодера.",
      );
    }

    const suggestUrl = new URL("https://suggest-maps.yandex.ru/v1/suggest");
    suggestUrl.searchParams.set("apikey", suggestKey);
    suggestUrl.searchParams.set("text", query);
    suggestUrl.searchParams.set("lang", "ru_RU");
    suggestUrl.searchParams.set("results", "5");
    suggestUrl.searchParams.set("print_address", "1");
    suggestUrl.searchParams.set("attrs", "uri");

    const suggestData = await this.fetchYandex<GeosuggestResponse>(
      suggestUrl,
      "Геосаджест",
    );

    if (!Array.isArray(suggestData.results)) {
      throw new BadGatewayException(
        "Геосаджест вернул ответ неожиданного формата.",
      );
    }

    const suggestions = suggestData.results
      .map((item) => {
        const fullAddress = item.address?.formatted_address?.trim();

        if (fullAddress) {
          return { address: fullAddress, uri: item.uri };
        }

        const address = [item.title?.text, item.subtitle?.text]
          .filter((part): part is string => Boolean(part?.trim()))
          .join(", ");

        return address ? { address, uri: item.uri } : null;
      })
      .filter(
        (suggestion): suggestion is { address: string; uri: string | undefined } =>
          suggestion !== null,
      );

    const points = await Promise.all(
      suggestions.map(async ({ address, uri }): Promise<RoutePointResult | null> => {
        const coordinates = await this.geocodeAddress(
          address,
          geocoderKey,
          uri,
        );

        return coordinates ? { address, coordinates } : null;
      }),
    );

    return points.filter(
      (point): point is RoutePointResult => point !== null,
    );
  }

  async reverseGeocodeCoordinates(coordinates: {
    latitude: number;
    longitude: number;
  }): Promise<{ address: string }> {
    const cacheKey = `${coordinates.latitude.toFixed(5)},${coordinates.longitude.toFixed(5)}`;
    const cached = this.addressCache.get(cacheKey);

    if (cached && cached.expiresAt > Date.now()) {
      return { address: cached.address };
    }

    const apiKey = this.config.get<string>("YANDEX_GEOCODER_API_KEY");
    if (!apiKey) {
      throw new InternalServerErrorException(
        "Добавьте YANDEX_GEOCODER_API_KEY в корневой .env.",
      );
    }

    const url = new URL("https://geocode-maps.yandex.ru/v1/");
    url.searchParams.set("apikey", apiKey);
    url.searchParams.set(
      "geocode",
      `${coordinates.longitude},${coordinates.latitude}`,
    );
    url.searchParams.set("format", "json");
    url.searchParams.set("results", "1");
    url.searchParams.set("lang", "ru_RU");

    const data = await this.fetchYandex<GeocoderResponse>(url, "Геокодер");
    const address = data.response?.GeoObjectCollection?.featureMember?.[0]
      ?.GeoObject?.metaDataProperty?.GeocoderMetaData?.text?.trim();

    if (!address) {
      throw new BadGatewayException(
        "Геокодер не вернул адрес для выбранных координат.",
      );
    }

    if (this.addressCache.size >= 500) {
      const firstKey = this.addressCache.keys().next().value;
      if (firstKey) this.addressCache.delete(firstKey);
    }
    this.addressCache.set(cacheKey, {
      expiresAt: Date.now() + 24 * 60 * 60 * 1000,
      address,
    });

    return { address };
  }

  private async geocodeAddress(
    address: string,
    apiKey: string,
    uri?: string,
  ): Promise<RoutePointResult["coordinates"] | null> {
    const url = new URL("https://geocode-maps.yandex.ru/v1/");
    url.searchParams.set("apikey", apiKey);
    url.searchParams.set(uri ? "uri" : "geocode", uri ?? address);
    url.searchParams.set("format", "json");
    url.searchParams.set("results", "1");
    url.searchParams.set("lang", "ru_RU");

    const data = await this.fetchYandex<GeocoderResponse>(url, "Геокодер");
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

  private async fetchYandex<T>(url: URL, serviceName: string): Promise<T> {
    let response: Response;

    try {
      response = await fetch(url);
    } catch {
      throw new BadGatewayException(
        `Не удалось связаться с сервисом «${serviceName}».`,
      );
    }

    if (!response.ok) {
      throw new BadGatewayException(
        `Сервис «${serviceName}» вернул HTTP ${response.status}.`,
      );
    }

    try {
      return (await response.json()) as T;
    } catch {
      throw new BadGatewayException(
        `Сервис «${serviceName}» вернул некорректный ответ.`,
      );
    }
  }
}
