import { useState } from "react";
import { Link } from "react-router-dom";
import { FeedState } from "../components/FeedState";
import { useFeed } from "../hooks/useFeed";
import { CATEGORY_LABELS } from "../types/route";
import { YandexMapView } from "../components/YandexMapView";
import { getCurrentUserId } from "../api/auth";
export function MapPage() {
  const { routes, follows, loading, error, reload } = useFeed();
  const currentUserId = getCurrentUserId();
  const [searchText, setSearchText] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<
    "all" | "walk" | "food" | "culture" | "nature"
  >("all");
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
      !route.isHidden &&
      (route.visibility === "public" ||
        (route.visibility === "followers" &&
          currentUserId !== null &&
          follows.some(
            (follow) =>
              follow.followerId === currentUserId &&
              follow.followedId === route.authorId,
          ))),
  );
  const normalizedSearch = searchText.trim().toLocaleLowerCase("ru-RU");

  const visibleRoutes = accessibleRoutes.filter((route) => {
    const matchesCategory =
      selectedCategory === "all" || route.category === selectedCategory;

    const searchableText =
      `${route.title} ${route.location} ${route.description}`.toLocaleLowerCase(
        "ru-RU",
      );
    const matchesSearch = searchableText.includes(normalizedSearch);

    return matchesCategory && matchesSearch;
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

      <div className="map-layout">
        <aside aria-label="Поиск и список маршрутов">
          <div className="filters">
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
          </div>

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
