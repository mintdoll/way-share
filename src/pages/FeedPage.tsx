import { FeedList } from "../components/FeedList";
import { FeedState } from "../components/FeedState";
import { useFeed } from "../hooks/useFeed";
import { Link } from "react-router-dom";
import { getCurrentUserId } from "../api/auth";
import heroImage from "../../assets/images/hero-city.jpg";

export function FeedPage() {
  const { routes, users, follows, loading, error, reload } = useFeed();
  const currentUserId = getCurrentUserId();
  const visibleRoutes = routes.filter(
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

  return (
    <>
      <section className="home-hero" aria-labelledby="hero-title">
        <img
          className="home-hero-image"
          src={heroImage}
          alt="Вечерний городской пейзаж"
        />

        <div className="home-hero-overlay">
          <div className="home-hero-content">
            <p className="eyebrow">Социальная сеть маршрутов</p>
            <h1 id="hero-title">Открой город по-новому</h1>
            <p>Смотри идеи для прогулок и делись любимыми местами.</p>
            <Link className="primary-button" to="/routes/new">
              Создать маршрут
            </Link>
          </div>
        </div>
      </section>

      <section className="route-feed" aria-labelledby="feed-title">
        <div className="feed-heading">
          <p className="eyebrow">Сообщество WayShare</p>
          <h2 id="feed-title">Лента маршрутов</h2>
        </div>

        <FeedState
          loading={loading}
          error={error}
          isEmpty={visibleRoutes.length === 0}
          onRetry={reload}
        />

        {!loading && !error && visibleRoutes.length > 0 && (
          <FeedList routes={visibleRoutes} users={users} />
        )}
      </section>
    </>
  );
}
