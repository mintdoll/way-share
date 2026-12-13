import { useState } from "react";
import { Link } from "react-router-dom";
import { FeedState } from "../components/FeedState";
import { useFeed } from "../hooks/useFeed";
import {
  CATEGORY_LABELS,
  FORMAT_LABELS,
  type RouteFormat,
} from "../types/route";
import { YandexMapView } from "../components/YandexMapView";
import { getCurrentUserId } from "../api/auth";
export function MapPage() {
  const { routes, follows, loading, error, reload } = useFeed();
  const currentUserId = getCurrentUserId();
  const [searchText, setSearchText] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<
    "all" | "walk" | "food" | "culture" | "nature"
  >("all");
  const [minDuration, setMinDuration] = useState("");
  const [maxDuration, setMaxDuration] = useState("");
  const [minBudget, setMinBudget] = useState("");
  const [maxBudget, setMaxBudget] = useState("");
  const [selectedFormat, setSelectedFormat] = useState<RouteFormat | "all">(
    "all",
  );
  const [selectedRouteId, setSelectedRouteId] = useState<number | null>(null);

  if (loading || error) {
    return (
      <section className="map-page section">
        <FeedState
          loading={loading}
          error={error}
          isEmpty={false}
          onRetry={reload}
        />
      </section>
    );
  }

  const accessibleRoutes = routes.filter(
    (route) =>
      route.authorId === currentUserId ||
      (!route.isHidden &&
        (route.visibility === "public" ||
          (route.visibility === "followers" &&
            currentUserId !== null &&
            follows.some(
              (follow) =>
                follow.followerId === currentUserId &&
                follow.followedId === route.authorId,
            )))),
  );
  const normalizedSearch = searchText.trim().toLocaleLowerCase("ru-RU");

  const visibleRoutes = accessibleRoutes.filter((route) => {
    const matchesCategory =
      selectedCategory === "all" || route.category === selectedCategory;
    const matchesDuration =
      (minDuration === "" || route.duration >= Number(minDuration)) &&
      (maxDuration === "" || route.duration <= Number(maxDuration));
    const matchesBudget =
      (minBudget === "" || route.budget >= Number(minBudget)) &&
      (maxBudget === "" || route.budget <= Number(maxBudget));
    const matchesFormat =
      selectedFormat === "all" || route.format === selectedFormat;

    const searchableText =
      `${route.title} ${route.location} ${route.description}`.toLocaleLowerCase(
        "ru-RU",
      );
    const matchesSearch = searchableText.includes(normalizedSearch);

    return (
      matchesCategory &&
      matchesDuration &&
      matchesBudget &&
      matchesFormat &&
      matchesSearch
    );
  });

  const selectedRoute =
    visibleRoutes.find((route) => route.id === selectedRouteId) ?? null;

  const routesWithPath = visibleRoutes.filter(
    (route) => route.routePoints.length >= 2,
  ).length;

  return (
    <section className="map-page section">
      <h1>Карта маршрутов</h1>
      <p>Ищите маршруты сообщества и выбирайте, куда отправиться.</p>

      <div className="map-search-filters">
            <label>
              Поиск
              <input
                type="search"
                value={searchText}
                onChange={(event) => {
                  setSearchText(event.currentTarget.value);
                  setSelectedRouteId(null);
                }}
                placeholder="Название, место или описание"
              />
            </label>

            <label>
              Категория
              <select
                value={selectedCategory}
                onChange={(event) => {
                  const value = event.currentTarget.value;

                  if (
                    value === "all" ||
                    value === "walk" ||
                    value === "food" ||
                    value === "culture" ||
                    value === "nature"
                  )

                  {
                    setSelectedCategory(value);
                  }
                  setSelectedRouteId(null);
                }}
              >
                <option value="all">Все категории</option>
                <option value="walk">{CATEGORY_LABELS.walk}</option>
                <option value="food">{CATEGORY_LABELS.food}</option>
                <option value="culture">{CATEGORY_LABELS.culture}</option>
                <option value="nature">{CATEGORY_LABELS.nature}</option>
              </select>
            </label>

            <label>
              Длительность от, ч
              <input
                type="number"
                min="1"
                max="24"
                step="1"
                value={minDuration}
                onChange={(event) => {
                  setMinDuration(event.currentTarget.value);
                  setSelectedRouteId(null);
                }}
                placeholder="Любая"
              />
            </label>

            <label>
              Длительность до, ч
              <input
                type="number"
                min="1"
                max="24"
                step="1"
                value={maxDuration}
                onChange={(event) => {
                  setMaxDuration(event.currentTarget.value);
                  setSelectedRouteId(null);
                }}
                placeholder="Любая"
              />
            </label>

            <label>
              Бюджет от, ₽
              <input
                type="number"
                min="0"
                max="50000"
                step="1"
                value={minBudget}
                onChange={(event) => {
                  setMinBudget(event.currentTarget.value);
                  setSelectedRouteId(null);
                }}
                placeholder="Любой"
              />
            </label>

            <label>
              Бюджет до, ₽
              <input
                type="number"
                min="0"
                max="50000"
                step="1"
                value={maxBudget}
                onChange={(event) => {
                  setMaxBudget(event.currentTarget.value);
                  setSelectedRouteId(null);
                }}
                placeholder="Любой"
              />
            </label>

            <label>
              Формат прохождения
              <select
                value={selectedFormat}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  if (
                    value === "all" ||
                    value === "solo" ||
                    value === "friends" ||
                    value === "family"
                  ) {
                    setSelectedFormat(value);
                  }
                  setSelectedRouteId(null);
                }}
              >
                <option value="all">Любой формат</option>
                <option value="solo">{FORMAT_LABELS.solo}</option>
                <option value="friends">{FORMAT_LABELS.friends}</option>
                <option value="family">{FORMAT_LABELS.family}</option>
              </select>
            </label>

            <button
              className="secondary-button"
              type="button"
              onClick={() => {
                setSearchText("");
                setSelectedCategory("all");
                setMinDuration("");
                setMaxDuration("");
                setMinBudget("");
                setMaxBudget("");
                setSelectedFormat("all");
                setSelectedRouteId(null);
              }}
            >
              Сбросить фильтры
            </button>
      </div>

      <div className="map-layout">
        <aside aria-label="Список маршрутов">
          <p role="status">Найдено маршрутов: {visibleRoutes.length}</p>

          <div className="route-list">
            {visibleRoutes.length > 0 ? (
              visibleRoutes.map((route) => {
  const isSelected = selectedRoute?.id === route.id;

  return (
    <article
      className={`route-card map-route-select-card${isSelected ? " is-selected" : ""}`}
      key={route.id}
    >
      <button
        className="map-route-select"
        type="button"
        aria-pressed={isSelected}
        onClick={() => setSelectedRouteId(route.id)}
      >
        <h3>{route.title}</h3>
        <p>{route.location}</p>
        <p>Категория: {CATEGORY_LABELS[route.category]}</p>
        <p>
          {route.duration} ч · Бюджет:{" "}
          {route.budget === 0 ? "Бесплатно" : `${route.budget} ₽`} · Формат:{" "}
          {FORMAT_LABELS[route.format]}
        </p>
        <p>
          {route.routePoints.length >= 2
            ? `Точек в маршруте: ${route.routePoints.length}`
            : route.routePoints.length === 1
              ? "Указана одна точка — нужен пункт назначения"
              : route.coordinates
                ? `Координаты: ${route.coordinates.latitude.toFixed(4)}, ${route.coordinates.longitude.toFixed(4)}`
                : "Точки маршрута пока не заданы"}
        </p>
      </button>

      {isSelected && (
        <Link
  className="primary-button map-read-more"
  to={`/routes/${route.id}`}
  state={{ fromMap: true }}
>
  Читать подробнее
</Link>
      )}
    </article>
  );
})
            ) : (
              <p>
                {accessibleRoutes.length === 0
                  ? "Доступных маршрутов пока нет."
                  : "По вашему запросу маршруты не найдены."}
              </p>
            )}
          </div>
        </aside>

        <div className="map-panel">
            <YandexMapView
            routes={visibleRoutes}
            selectedRouteId={selectedRoute?.id ?? null}
            drawRouteLines={Boolean(selectedRoute)}
            />
            {selectedRoute ? (
  selectedRoute.routePoints.length < 2 && (
    <p role="status">
      У выбранного маршрута пока нет полной линии: добавьте минимум две точки.
    </p>
  )
) : (
  routesWithPath === 0 && (
    <p role="status">
      Выберите маршрут слева. Для отображения линии ему нужны как минимум две точки.
    </p>
  )
)}
        </div>
      </div>
    </section>
  );
}
