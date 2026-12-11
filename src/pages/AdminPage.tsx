import { useCallback, useEffect, useState } from "react";
import {
  fetchAdminData,
  removeAdminRoute,
  removeAdminUser,
  setRouteHidden,
  setUserBlocked,
} from "../api/admin";
import type { AdminData } from "../api/admin";
import { getCurrentUserId, getCurrentUserRole } from "../api/auth";
import { FeedState } from "../components/FeedState";

const ACTION_LABELS: Record<string, string> = {
  "user.blocked": "Заблокирован пользователь",
  "user.unblocked": "Разблокирован пользователь",
  "user.deleted": "Удалён аккаунт пользователя",
  "route.hidden": "Скрыт маршрут",
  "route.unhidden": "Маршрут снова опубликован",
  "route.updated": "Изменён маршрут",
  "route.deleted": "Удалён маршрут",
  "comment.deleted": "Удалён комментарий",
};

export function AdminPage() {
  const isAdmin = getCurrentUserRole() === "admin";
  const currentUserId = getCurrentUserId();
  const [data, setData] = useState<AdminData | null>(null);
  const [loading, setLoading] = useState(isAdmin);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadNumber, setReloadNumber] = useState(0);

  const reload = useCallback(() => {
    setReloadNumber((current) => current + 1);
  }, []);

  useEffect(() => {
    if (!isAdmin) {
      return;
    }

    let active = true;
    setLoading(true);
    setError(null);

    void fetchAdminData()
      .then((result) => {
        if (active) {
          setData(result);
        }
      })
      .catch((reason) => {
        if (active) {
          setError(
            reason instanceof Error
              ? reason.message
              : "Не удалось загрузить панель администратора.",
          );
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [isAdmin, reloadNumber]);

  async function handleBlockToggle(userId: number, blocked: boolean) {
    setBusyKey(`user-${userId}`);
    setError(null);

    try {
      await setUserBlocked(userId, blocked);
      reload();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Не удалось изменить блокировку пользователя.",
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleUserDelete(userId: number) {
    if (
      !window.confirm(
        "Удалить аккаунт вместе с его маршрутами, комментариями, лайками, подписками и избранным? Это действие нельзя отменить.",
      )
    ) {
      return;
    }

    setBusyKey(`user-${userId}`);
    setError(null);

    try {
      await removeAdminUser(userId);
      reload();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Не удалось удалить пользователя.",
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleRouteToggle(routeId: number, hidden: boolean) {
    setBusyKey(`route-${routeId}`);
    setError(null);

    try {
      await setRouteHidden(routeId, hidden);
      reload();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Не удалось изменить видимость маршрута.",
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleRouteDelete(routeId: number) {
    if (!window.confirm("Удалить маршрут без возможности восстановления?")) {
      return;
    }

    setBusyKey(`route-${routeId}`);
    setError(null);

    try {
      await removeAdminRoute(routeId);
      reload();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Не удалось удалить маршрут.",
      );
    } finally {
      setBusyKey(null);
    }
  }

  if (!isAdmin) {
    return (
      <section className="section admin-page">
        <h1>Доступ запрещён</h1>
        <p>Панель доступна только аккаунтам с ролью администратора.</p>
      </section>
    );
  }

  if (loading || error) {
    return (
      <section className="section admin-page">
        <h1>Панель администратора</h1>
        <FeedState
          loading={loading}
          error={error}
          isEmpty={false}
          onRetry={reload}
        />
      </section>
    );
  }

  if (!data) {
    return null;
  }

  return (
    <section className="section admin-page">
      <h1>Панель администратора</h1>
      <p className="muted">
        Управление доступом и видимостью публикаций. Изменения записываются в журнал.
      </p>

      {error && <p className="form-message" role="alert">{error}</p>}

      <section className="admin-section" aria-labelledby="admin-users-title">
        <h2 id="admin-users-title">Пользователи</h2>
        <div className="admin-record-list">
          {data.users.map((user) => (
            <article className="admin-record" key={user.id}>
              <div>
                <strong>{user.displayName} (@{user.username})</strong>
                <span>{user.email}</span>
                <span className={user.isBlocked ? "admin-status is-blocked" : "admin-status"}>
                  {user.role === "admin"
                    ? "Администратор"
                    : user.isBlocked
                      ? "Заблокирован"
                      : "Активен"}
                </span>
              </div>
              {user.role !== "admin" && user.id !== currentUserId && (
                <div className="admin-record-actions">
                  <button
                    className={user.isBlocked ? "secondary-button" : "danger-button"}
                    type="button"
                    disabled={busyKey === `user-${user.id}`}
                    onClick={() => void handleBlockToggle(user.id, !user.isBlocked)}
                  >
                    {user.isBlocked ? "Разблокировать" : "Заблокировать"}
                  </button>
                  <button
                    className="danger-button"
                    type="button"
                    disabled={busyKey === `user-${user.id}`}
                    onClick={() => void handleUserDelete(user.id)}
                  >
                    Удалить аккаунт
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="admin-section" aria-labelledby="admin-routes-title">
        <h2 id="admin-routes-title">Маршруты</h2>
        <div className="admin-record-list">
          {data.routes.map((route) => (
            <article className="admin-record" key={route.id}>
              <div>
                <strong>{route.title}</strong>
                <span>
                  Автор: {route.authorDisplayName} (@{route.authorUsername}) · ID {route.authorId} · {
                    route.visibility === "public"
                      ? "Открытый"
                      : route.visibility === "followers"
                        ? "Для подписчиков"
                        : "Личный"
                  }
                </span>
                <span className={route.isHidden ? "admin-status is-blocked" : "admin-status"}>
                  {route.isHidden ? "Скрыт модератором" : "Виден"}
                </span>
              </div>
              <div className="admin-record-actions">
                <button
                  className={route.isHidden ? "secondary-button" : "danger-button"}
                  type="button"
                  disabled={busyKey === `route-${route.id}`}
                  onClick={() => void handleRouteToggle(route.id, !route.isHidden)}
                >
                  {route.isHidden ? "Показать" : "Скрыть"}
                </button>
                <button
                  className="danger-button"
                  type="button"
                  disabled={busyKey === `route-${route.id}`}
                  onClick={() => void handleRouteDelete(route.id)}
                >
                  Удалить
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="admin-section" aria-labelledby="admin-actions-title">
        <h2 id="admin-actions-title">Последние действия</h2>
        {data.actions.length > 0 ? (
          <ol className="admin-audit-list">
            {data.actions.map((action) => (
              <li key={action.id}>
                <span>{ACTION_LABELS[action.action] ?? action.action}</span>
                <span>
                  {action.actorDisplayName} (@{action.actorUsername}) · {action.targetLabel}
                </span>
                <time dateTime={action.createdAt}>
                  {new Intl.DateTimeFormat("ru-RU", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  }).format(new Date(action.createdAt))}
                </time>
              </li>
            ))}
          </ol>
        ) : (
          <p className="muted">Записей пока нет.</p>
        )}
      </section>
    </section>
  );
}
