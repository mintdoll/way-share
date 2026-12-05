import { useEffect, useRef, useState } from "react";
import type { Route, RoutePoint } from "../types/route";
import { loadYandexMapsApi } from "../api/yandexMaps";

interface YandexMapViewProps {
  routes: Route[];
  selectedRouteId?: number | null;
  routePoints?: RoutePoint[];
  onMapPointSelect?: (point: RoutePoint) => void;
  suggestionPoints?: RoutePoint[];
  drawRouteLines?: boolean;
}

let multiRoutePromise: Promise<YandexMultiRouteConstructor> | null = null;

function loadMultiRouteConstructor(
  api: YandexMapsApi,
): Promise<YandexMultiRouteConstructor> {
  if (!multiRoutePromise) {
    multiRoutePromise = new Promise((resolve, reject) => {
      try {
        api.modules.require(
          ["multiRouter.MultiRoute"],
          (MultiRoute) => resolve(MultiRoute),
        );
      } catch (reason) {
        multiRoutePromise = null;
        reject(
          reason instanceof Error
            ? reason
            : new Error("Не удалось загрузить модуль построения маршрутов."),
        );
      }
    });
  }

  return multiRoutePromise;
}

function escapeHtml(value: string): string {
  const entities: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };

  return value.replace(/[&<>"']/g, (character) => entities[character]);
}

export function YandexMapView({
  routes,
  selectedRouteId = null,
  routePoints = [],
  suggestionPoints = [],
  onMapPointSelect,
  drawRouteLines = false,
}: YandexMapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<YandexMapInstance | null>(null);
  const apiRef = useRef<YandexMapsApi | null>(null);
  const multiRouteRef = useRef<YandexMultiRouteConstructor | null>(null);
  const suggestionPointsRef = useRef(suggestionPoints);
  const [routeError, setRouteError] = useState<string | null>(null);

  const routesRef = useRef(routes);
  const selectedRouteIdRef = useRef(selectedRouteId);
  const routePointsRef = useRef(routePoints);
  const onMapPointSelectRef = useRef(onMapPointSelect);

  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function centerMapOnPoints(points: RoutePoint[]) {
  const map = mapRef.current;

  if (!map || points.length === 0) {
    return;
  }

  const total = points.reduce(
    (sum, point) => ({
      latitude: sum.latitude + point.coordinates.latitude,
      longitude: sum.longitude + point.coordinates.longitude,
    }),
    { latitude: 0, longitude: 0 },
  );

  void map.setCenter(
    [
      total.latitude / points.length,
      total.longitude / points.length,
    ],
    points.length === 1 ? 15 : 13,
  );
}

function addPointsToMap(
  points: RoutePoint[],
  title: string,
  boundsAutoApply: boolean,
  color: string,
) {
  const map = mapRef.current;
  const api = apiRef.current;

  if (!map || !api || points.length === 0) {
    return;
  }

  if (drawRouteLines && points.length >= 2) {
    const MultiRoute = multiRouteRef.current;

    if (!MultiRoute) {
      return;
    }

    const referencePoints: [number, number][] = points.map((point) => [
      point.coordinates.latitude,
      point.coordinates.longitude,
    ]);

    const multiRoute = new MultiRoute(
      {
        referencePoints,
        params: {
          routingMode: "pedestrian",
        },
      },
      {
        boundsAutoApply,
        routeActiveStrokeColor: color,
        routeActiveStrokeWidth: 6,
        routeStrokeColor: color,
        routeStrokeWidth: 4,
      },
    );

    multiRoute.model.events.add("requestsuccess", () => {
      setRouteError(null);
    });

    multiRoute.model.events.add("requestfail", (event) => {
      const reason = event.get("error");
      console.error("Ошибка построения маршрута Yandex MultiRoute:", event, reason);
      setRouteError(
        reason instanceof Error
          ? `Яндекс Карты: ${reason.message}`
          : "Яндекс Карты не построили маршрут.",
      );
    });

    map.geoObjects.add(multiRoute);
    return;
  }

  points.forEach((point, index) => {
    const pointLabel =
      index === 0
        ? "Начало"
        : index === points.length - 1
          ? "Конец"
          : `Остановка ${index}`;

    const placemark = new api.Placemark(
      [point.coordinates.latitude, point.coordinates.longitude],
      {
        balloonContent:
          `<strong>${escapeHtml(title)} — ${escapeHtml(pointLabel)}</strong><br>` +
          escapeHtml(point.address),
      },
    );

    map.geoObjects.add(placemark);
  });

  if (boundsAutoApply) {
    centerMapOnPoints(points);
  }
}

  function updateMapObjects() {
    const map = mapRef.current;

    if (!map) {
      return;
    }

    map.geoObjects.removeAll();

    if (onMapPointSelectRef.current) {
      addPointsToMap(routePointsRef.current, "Новый маршрут", true, "#4b64d8");
      const api = apiRef.current;

if (api) {
  suggestionPointsRef.current.forEach((point, index) => {
    const marker = new api.Placemark(
      [point.coordinates.latitude, point.coordinates.longitude],
      {
        balloonContent:
          `<strong>Вариант ${index + 1}</strong><br>` +
          escapeHtml(point.address),
      },
    );

    map.geoObjects.add(marker);
  });
}
      return;
    }

    const allRoutes = routesRef.current;
    const selectedId = selectedRouteIdRef.current;
    const selectedRoute = allRoutes.find((route) => route.id === selectedId);
    const routesToShow = selectedRoute ? [selectedRoute] : allRoutes;

    routesToShow.forEach((route) => {
      const points =
        route.routePoints.length > 0
          ? route.routePoints
          : route.coordinates
            ? [
                {
                  address: route.location,
                  coordinates: route.coordinates,
                },
              ]
            : [];

      addPointsToMap(
        points,
        route.title,
        Boolean(selectedRoute),
        selectedRoute ? "#4b64d8" : "#7f8ba3",
      );
    });
  }

  useEffect(() => {
    routesRef.current = routes;
    selectedRouteIdRef.current = selectedRouteId;
    routePointsRef.current = routePoints;
    onMapPointSelectRef.current = onMapPointSelect;
    suggestionPointsRef.current = suggestionPoints;

    updateMapObjects();
  }, [routes, selectedRouteId, routePoints, onMapPointSelect, suggestionPoints]);

  useEffect(() => {
    let cancelled = false;

    async function initializeMap() {
      try {
        const api = await loadYandexMapsApi();
        const MultiRoute = drawRouteLines
        ? await loadMultiRouteConstructor(api) : null;

        if (cancelled || !containerRef.current) {
          return;
        }

        apiRef.current = api;
        multiRouteRef.current = MultiRoute;

        const map = new api.Map(containerRef.current, {
          center: [52.286974, 104.305018],
          zoom: 12,
          controls: ["zoomControl"],
        });

        mapRef.current = map;

        map.events.add("click", (event) => {
          const callback = onMapPointSelectRef.current;
          const coordinates = event.get("coords");

          if (
            !callback ||
            !Array.isArray(coordinates) ||
            typeof coordinates[0] !== "number" ||
            typeof coordinates[1] !== "number"
          ) {
            return;
          }

          callback({
            address: `Точка с карты ${routePointsRef.current.length + 1}`,
            coordinates: {
              latitude: coordinates[0],
              longitude: coordinates[1],
            },
          });
        });

        updateMapObjects();
        drawRouteLines;
        setReady(true);
      } catch (reason) {
        if (cancelled) {
          return;
        }

        setError(
          reason instanceof Error
            ? reason.message
            : "Не удалось инициализировать карту.",
        );
      }
    }

    void initializeMap();

    return () => {
      cancelled = true;
      mapRef.current?.destroy();
      mapRef.current = null;
      apiRef.current = null;
      multiRouteRef.current = null;
    };
  }, []);

  return (
    <div
      className="map-canvas"
      ref={containerRef}
      role="region"
      aria-label={
        onMapPointSelect
          ? "Карта для выбора точек маршрута"
          : "Интерактивная карта маршрутов"
      }
    >
      {error && (
        <p className="map-canvas-message" role="alert">
          {error}
        </p>
      )}

      {!error && !ready && (
        <p className="map-canvas-message" role="status">
          Загружаем карту...
        </p>
      )}
      {!error && !ready && (
  <p className="map-canvas-message" role="status">
    Загружаем карту...
  </p>
)}

{routeError && (
  <p className="map-canvas-message" role="alert">
    {routeError}
  </p>
)}
    </div>
  );
}