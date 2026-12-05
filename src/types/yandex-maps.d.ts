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

interface YandexMultiRouteConstructor {
  new (
    model: {
      referencePoints: [number, number][];
      params: {
        routingMode: "pedestrian";
      };
    },
    options?: {
      boundsAutoApply?: boolean;
      routeActiveStrokeColor?: string;
      routeActiveStrokeWidth?: number;
      routeStrokeColor?: string;
      routeStrokeWidth?: number;
    },
  ): YandexMultiRoute;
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

  modules: {
    require(
      modules: string[],
      callback: (MultiRoute: YandexMultiRouteConstructor) => void,
    ): void;
  };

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
}

interface Window {
  ymaps?: YandexMapsApi;
}

interface YandexGeoObjectCollection {
  get(index: number): YandexMapObject | undefined;
  getLength(): number;
}

interface YandexMultiRoute extends YandexMapObject {
  model: {
    events: {
      add(eventName: string, handler: (event: YandexMapEvent) => void): void;
    };
  };
}
interface YandexSuggestItem {
  value: string;
  displayName: string;
}