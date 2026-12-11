interface YandexMapObject {
  geometry?: {
    getCoordinates(): unknown;
  };
  properties?: {
    get(name: string): unknown;
  };
}

interface YandexPlacemark extends YandexMapObject {}

interface YandexMapEvent {
  get(name: string): unknown;
}

interface YandexGeocodeResult {
  geoObjects: YandexGeoObjectCollection;
}

interface YandexMapInstance {
  geoObjects: {
    add(object: YandexMapObject): void;
    removeAll(): void;
  };
  events: {
    add(eventName: string, handler: (event: YandexMapEvent) => void): void;
  };
  destroy(): void;
  setCenter(coordinates: [number, number], zoom?: number): Promise<unknown>;
}

interface YandexMapsApi {
  ready(callback: () => void): void;

  geocode(
    query: string,
    options?: { results?: number },
  ): Promise<YandexGeocodeResult>;

  suggest(
  query: string,
  options?: { results?: number },
): Promise<YandexSuggestItem[]>;

  Map: new (
    container: HTMLElement,
    state: {
      center: [number, number];
      zoom: number;
      controls?: string[];
    },
  ) => YandexMapInstance;

  Placemark: new (
    coordinates: [number, number],
    properties: {
      balloonContent: string;
    },
  ) => YandexPlacemark;

  Polyline: new (
    coordinates: [number, number][],
    properties?: Record<string, unknown>,
    options?: {
      strokeColor?: string;
      strokeWidth?: number;
      strokeOpacity?: number;
    },
  ) => YandexMapObject;
}

interface Window {
  ymaps?: YandexMapsApi;
}

interface YandexGeoObjectCollection {
  get(index: number): YandexMapObject | undefined;
  getLength(): number;
}

interface YandexSuggestItem {
  value: string;
  displayName: string;
}
