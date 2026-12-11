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
        };
      }>;
    };
  };
}

@Injectable()
export class MapsService {
  constructor(private readonly config: ConfigService) {}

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
