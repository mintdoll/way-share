import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import settingsIcon from "../../assets/images/icons8-настройки-50.png";
import { followUser, unfollowUser } from "../api/feed";
import { FeedState } from "../components/FeedState";
import { useFeed } from "../hooks/useFeed";
import { CATEGORY_LABELS } from "../types/route";
import { getCurrentUserId } from "../api/auth";
import { fetchSavedRoutes } from "../api/social";
import type { Route } from "../types/route";
import { RouteImage } from "../components/RouteImage";

export function ProfilePage() {
  const currentUserId = getCurrentUserId();
  const [followBusy, setFollowBusy] = useState(false);
  const [followError, setFollowError] = useState("");
  const [activeTab, setActiveTab] = useState<"posts" | "favorites">("posts");
  const [favoriteRoutes, setFavoriteRoutes] = useState<Route[]>([]);
  const [favoritesLoading, setFavoritesLoading] = useState(false);
  const [favoritesError, setFavoritesError] = useState("");
  const { userId } = useParams<{ userId: string }>();
  const parsedId = Number(userId);
  const profileId =
    Number.isInteger(parsedId) && parsedId > 0 ? parsedId : null;

  useEffect(() => {
    if (
      activeTab !== "favorites" ||
      currentUserId === null ||
      currentUserId !== profileId
    ) {
      return;
    }

    let active = true;
    setFavoritesLoading(true);
    setFavoritesError("");

    void fetchSavedRoutes()
      .then((savedRoutes) => {
        if (active) {
          setFavoriteRoutes(savedRoutes);
        }
      })
      .catch((reason) => {
        if (active) {
          setFavoritesError(
            reason instanceof Error
              ? reason.message
              : "Не удалось загрузить избранные маршруты.",
          );
        }
      })
      .finally(() => {
        if (active) {
          setFavoritesLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [activeTab, currentUserId, profileId]);

  const { routes, users, follows, loading, error, reload } = useFeed();

  if (loading || error) {
    return (
      <section className="profile-page section">
        <FeedState
          loading={loading}
          error={error}
          isEmpty={false}
          onRetry={reload}
        />
      </section>
    );
  }

  const user = users.find((item) => item.id === profileId);

  if (!user) {
    return (
      <section className="profile-page section">
        <h1>Профиль не найден</h1>
        <p>Проверьте ссылку или вернитесь к ленте.</p>
        <Link className="secondary-button" to="/">
          Перейти к ленте
        </Link>
      </section>
    );
  }

  const targetUserId = user.id;
  const isOwnProfile = currentUserId === user.id;
  const followersCount = follows.filter(
    (follow) => follow.followedId === user.id,
  ).length;
  const followingCount = follows.filter(
    (follow) => follow.followerId === user.id,
  ).length;
  const isFollowing =
    currentUserId !== null &&
    follows.some(
      (follow) =>
        follow.followerId === currentUserId && follow.followedId === user.id,
    );
  const userRoutes = routes.filter(
    (route) =>
      route.authorId === user.id &&
      (isOwnProfile ||
        (!route.isHidden &&
          (route.visibility === "public" ||
            (route.visibility === "followers" && isFollowing)))),
  );

  async function handleFollowToggle() {
    if (currentUserId === null || currentUserId === targetUserId) {
      return;
    }

    setFollowError("");
    setFollowBusy(true);

    try {
      if (isFollowing) {
        await unfollowUser(targetUserId);
      } else {
        await followUser(targetUserId);
      }

      reload();
    } catch (reason) {
      setFollowError(
        reason instanceof Error ? reason.message : "Не удалось изменить подписку.",
      );
    } finally {
      setFollowBusy(false);
    }
  }

  const initials = user.displayName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase("ru-RU") ?? "")
    .join("");

  return (
    <section className="profile-page section">
      <header className="profile-header">
        {user.avatarUrl ? (
          <img
            className="profile-avatar"
            src={user.avatarUrl}
            alt={`Аватар пользователя ${user.displayName}`}
          />
        ) : (
          <div className="profile-avatar profile-avatar-placeholder" aria-hidden="true">
            {initials || "?"}
          </div>
        )}

        <div className="profile-details">
          <div className="profile-title-row">
            <h1>{user.username}</h1>
            {currentUserId === user.id && (
  <Link
    className="profile-settings-icon"
    to="/settings"
    state={{ fromProfileUserId: user.id }}
    aria-label="Настройки профиля"
    title="Настройки профиля"
  >
    <img src={settingsIcon} alt="" aria-hidden="true" />
  </Link>
)}
            <Link className="profile-action" to="/routes/new">
              Создать маршрут
            </Link>
            {currentUserId === null && (
              <Link className="profile-action" to="/login">
                Войти, чтобы подписаться
              </Link>
            )}
            {currentUserId !== null && currentUserId !== user.id && (
              <button
                className={
                  isFollowing
                    ? "secondary-button profile-follow-button"
                    : "primary-button profile-follow-button"
                }
                type="button"
                onClick={handleFollowToggle}
                disabled={followBusy}
              >
                {followBusy
                  ? "Сохраняем..."
                  : isFollowing
                    ? "Отписаться"
                    : "Подписаться"}
              </button>
            )}
          </div>

          {followError && (
            <p className="profile-follow-error" role="alert">
              {followError}
            </p>
          )}

          <div className="profile-stats" aria-label="Статистика профиля">
            <span><strong>{userRoutes.length}</strong> публикаций</span>
            <span><strong>{followersCount}</strong> подписчиков</span>
            <span><strong>{followingCount}</strong> подписок</span>
          </div>

          <div className="profile-bio">
            <strong>{user.displayName}</strong>
            <p>{user.bio}</p>
          </div>
        </div>
      </header>

      <nav className="profile-tabs" aria-label="Разделы профиля">
        <button
          className={`profile-tab${activeTab === "posts" ? " profile-tab-active" : ""}`}
          type="button"
          onClick={() => setActiveTab("posts")}
        >
          Публикации
        </button>
        {isOwnProfile && (
          <button
            className={`profile-tab${activeTab === "favorites" ? " profile-tab-active" : ""}`}
            type="button"
            onClick={() => setActiveTab("favorites")}
          >
            Избранное
          </button>
        )}
      </nav>

      {activeTab === "favorites" && isOwnProfile ? (
        favoritesLoading ? (
          <p role="status">Загружаем избранные маршруты...</p>
        ) : favoritesError ? (
          <p role="alert">{favoritesError}</p>
        ) : favoriteRoutes.length > 0 ? (
          <div className="profile-post-grid">
            {favoriteRoutes.map((route) => (
              <Link
                className="profile-post"
                key={route.id}
                to={`/routes/${route.id}`}
                state={{ fromProfileUserId: user.id }}
                aria-label={`Избранный маршрут: ${route.title}`}
              >
                <RouteImage
                  className="profile-post-image"
                  src={route.photoUrl}
                  alt=""
                />
                <span className="profile-post-overlay">
                  <strong>{route.title}</strong>
                  <span>{CATEGORY_LABELS[route.category]}</span>
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="profile-empty">
            <h2>Избранных маршрутов пока нет</h2>
            <p>Сохраняйте маршруты, чтобы быстро находить их здесь.</p>
          </div>
        )
      ) : userRoutes.length > 0 ? (
        <div className="profile-post-grid">
          {userRoutes.map((route) => (
            <Link
              className="profile-post"
              key={route.id}
              to={`/routes/${route.id}`}
              state={{ fromProfileUserId: user.id }}
              aria-label={`${route.title}, категория ${CATEGORY_LABELS[route.category]}`}
            >
              <RouteImage
                className="profile-post-image"
                src={route.photoUrl}
                alt=""
              />
              <span className="profile-post-overlay">
                <strong>{route.title}</strong>
                <span>{CATEGORY_LABELS[route.category]}</span>
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <div className="profile-empty">
          <h2>Публикаций пока нет</h2>
          <p>Создайте первый маршрут и поделитесь им с сообществом.</p>
          <Link className="primary-button" to="/routes/new">
            Создать маршрут
          </Link>
        </div>
      )}
    </section>
  );
}