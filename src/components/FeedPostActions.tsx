import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getCurrentUserId, subscribeToAuthChanges } from "../api/auth";
import {
  fetchRouteEngagement,
  setRouteLiked,
} from "../api/social";
import type { RouteEngagement } from "../api/social";
import { CommentIcon, HeartIcon } from "./SocialIcons";

interface FeedPostActionsProps {
  routeId: number;
}

export function FeedPostActions({ routeId }: FeedPostActionsProps) {
  const [userId, setUserId] = useState(getCurrentUserId);
  const [engagement, setEngagement] = useState<RouteEngagement | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return subscribeToAuthChanges(() => setUserId(getCurrentUserId()));
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    void fetchRouteEngagement(routeId)
      .then((result) => {
        if (active) setEngagement(result);
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(
            reason instanceof Error
              ? reason.message
              : "Не удалось загрузить реакции к маршруту.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [routeId]);

  async function toggleLike() {
    if (!engagement || busy) return;
    setBusy(true);
    setError(null);

    try {
      setEngagement(await setRouteLiked(routeId, !engagement.isLiked));
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Не удалось изменить отметку «Нравится».",
      );
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <p className="feed-post-actions-status" role="status">
        Загружаем оценки и комментарии...
      </p>
    );
  }

  if (!engagement) {
    return (
      <p className="feed-post-actions-status" role="alert">
        {error ?? "Не удалось загрузить оценки и комментарии."}
      </p>
    );
  }

  return (
    <div className="feed-post-social">
      <div className="social-action-bar">
        {userId !== null ? (
          <button
            className={`social-icon-action${engagement.isLiked ? " is-active" : ""}`}
            type="button"
            onClick={() => void toggleLike()}
            disabled={busy}
            aria-label={
              engagement.isLiked
                ? `Убрать отметку «Нравится». Оценок: ${engagement.likesCount}`
                : `Поставить отметку «Нравится». Оценок: ${engagement.likesCount}`
            }
            aria-pressed={engagement.isLiked}
          >
            <HeartIcon filled={engagement.isLiked} />
            <span>{engagement.likesCount}</span>
          </button>
        ) : (
          <Link
            className="social-icon-action"
            to="/login"
            aria-label={`Войдите, чтобы оценить маршрут. Оценок: ${engagement.likesCount}`}
          >
            <HeartIcon />
            <span>{engagement.likesCount}</span>
          </Link>
        )}
        <Link
          className="social-icon-action"
          to={`/routes/${routeId}`}
          aria-label={`Открыть комментарии. Комментариев: ${engagement.commentsCount}`}
        >
          <CommentIcon />
          <span>{engagement.commentsCount}</span>
        </Link>
      </div>
      {error && (
        <p className="form-message social-action-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
