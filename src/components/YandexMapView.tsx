import { useEffect, useRef, useState } from "react";
import type { Route, RoutePoint } from "../types/route";
import { loadYandexMapsApi } from "../api/yandexMaps";
import { getWalkingRoute, reverseGeocodeCoordinates } from "../api/maps";

interface YandexMapViewProps {
  routes: Route[];
  selectedRouteId?: number | null;
  routePoints?: RoutePoint[];
  onMapPointSelect?: (point: RoutePoint) => void;
  suggestionPoints?: RoutePoint[];
  drawRouteLines?: boolean;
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
  const mapObjectsVersionRef = useRef(0);
  const suggestionPointsRef = useRef(suggestionPoints);
  const [routeError, setRouteError] = useState<string | null>(null);

  const routesRef = useRef(routes);
  const selectedRouteIdRef = useRef(selectedRouteId);
  const routePointsRef = useRef(routePoints);
  const onMapPointSelectRef = useRef(onMapPointSelect);
  const mapClickQueueRef = useRef(Promise.resolve());

  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mapClickStatus, setMapClickStatus] = useState<string | null>(null);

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
  version: number,
) {
  const map = mapRef.current;
  const api = apiRef.current;

  if (!map || !api || points.length === 0) {
    return;
  }

  if (drawRouteLines && points.length >= 2) {
    setRouteError(null);
    void getWalkingRoute(points)
      .then((coordinates) => {
        if (version !== mapObjectsVersionRef.current || mapRef.current !== map) return;
        map.geoObjects.add(
          new api.Polyline(
            coordinates,
            {},
            { strokeColor: color, strokeWidth: 5, strokeOpacity: 0.85 },
          ),
        );
        if (boundsAutoApply) centerMapOnPoints(points);
      })
      .catch((reason: unknown) => {
        if (version !== mapObjectsVersionRef.current) return;
        setRouteError(reason instanceof Error ? reason.message : "\u041d\u0435 \u0443\u0434\u0430\u043b\u043e\u0441\u044c \u043f\u043e\u0441\u0442\u0440\u043e\u0438\u0442\u044c \u043f\u0435\u0448\u0435\u0445\u043e\u0434\u043d\u044b\u0439 \u043c\u0430\u0440\u0448\u0440\u0443\u0442.");
      });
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

  if (boundsAutoApply && !(drawRouteLines && points.length >= 2)) {
    centerMapOnPoints(points);
  }
}

  function updateMapObjects() {
    const map = mapRef.current;

    if (!map) {
      return;
    }

    const version = ++mapObjectsVersionRef.current;
    map.geoObjects.removeAll();

    if (onMapPointSelectRef.current) {
      addPointsToMap(routePointsRef.current, "\u041d\u043e\u0432\u044b\u0439 \u043c\u0430\u0440\u0448\u0440\u0443\u0442", true, "#4b64d8", version);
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
        version,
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
        if (cancelled || !containerRef.current) {
          return;
        }

        apiRef.current = api;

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

          const pointCoordinates: [number, number] = [
            coordinates[0],
            coordinates[1],
          ];
          setMapClickStatus("Определяем адрес выбранной точки…");

          mapClickQueueRef.current = mapClickQueueRef.current.then(async () => {
            if (cancelled) {
              return;
            }

            try {
              const address = await reverseGeocodeCoordinates({
                latitude: pointCoordinates[0],
                longitude: pointCoordinates[1],
              });

              onMapPointSelectRef.current?.({
                address,
                coordinates: {
                  latitude: pointCoordinates[0],
                  longitude: pointCoordinates[1],
                },
              });
              setMapClickStatus(`Адрес точки: ${address}`);
            } catch {
              if (cancelled) {
                return;
              }

              onMapPointSelectRef.current?.({
                address: `Координаты ${pointCoordinates[0].toFixed(5)}, ${pointCoordinates[1].toFixed(5)}`,
                coordinates: {
                  latitude: pointCoordinates[0],
                  longitude: pointCoordinates[1],
                },
              });
              setMapClickStatus(
                "Не удалось определить адрес. Точка добавлена по координатам.",
              );
            }
          });
        });

        updateMapObjects();
        setReady(true);
      } catch (reason) {
        if (cancelled) {
          return;
        }

        const message =
          reason instanceof Error ? reason.message : String(reason);
        setError(
          /scriptError|invalid.*key|403/i.test(message)
            ? "Не удалось загрузить Яндекс Карты. Проверьте настройки доступа к API."
            : message || "Не удалось инициализировать карту.",
        );
      }
    }

    void initializeMap();

    return () => {
      cancelled = true;
      mapRef.current?.destroy();
      mapRef.current = null;
      apiRef.current = null;
      mapObjectsVersionRef.current += 1;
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
{routeError && (
  <p className="map-canvas-message" role="alert">
    {routeError}
  </p>
)}
      {mapClickStatus && onMapPointSelect && (
        <p className="map-point-status" role="status">
          {mapClickStatus}
        </p>
      )}
    </div>
  );
}
