import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  createRouteComment,
  deleteRouteComment,
  fetchRouteComments,
  fetchRouteEngagement,
  setRouteLiked,
  setRouteSaved,
  updateRouteComment,
} from "../api/social";
import { removeAdminComment } from "../api/admin";
import { getCurrentUserId, getCurrentUserRole } from "../api/auth";
import type { RouteComment, RouteEngagement } from "../api/social";
import { CommentIcon, HeartIcon } from "./SocialIcons";

interface RouteSocialPanelProps {
  routeId: number;
}

export function RouteSocialPanel({ routeId }: RouteSocialPanelProps) {
  const currentUserId = getCurrentUserId();
  const currentUserRole = getCurrentUserRole();
  const [engagement, setEngagement] = useState<RouteEngagement | null>(null);
  const [comments, setComments] = useState<RouteComment[]>([]);
  const [commentBody, setCommentBody] = useState("");
  const [editingCommentId, setEditingCommentId] = useState<number | null>(null);
  const [editingBody, setEditingBody] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadSocialData() {
      setLoading(true);
      setError(null);

      try {
        const [nextEngagement, nextComments] = await Promise.all([
          fetchRouteEngagement(routeId),
          fetchRouteComments(routeId),
        ]);

        if (active) {
          setEngagement(nextEngagement);
          setComments(nextComments);
        }
      } catch (reason) {
        if (active) {
          setError(
            reason instanceof Error
              ? reason.message
              : "Не удалось загрузить оценки и комментарии.",
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadSocialData();

    return () => {
      active = false;
    };
  }, [routeId]);

  async function handleToggleLike() {
    if (!engagement) return;
    setBusy(true);
    setError(null);

    try {
      setEngagement(await setRouteLiked(routeId, !engagement.isLiked));
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Не удалось изменить оценку.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleSaved() {
    if (!engagement) return;
    setBusy(true);
    setError(null);

    try {
      setEngagement(await setRouteSaved(routeId, !engagement.isSaved));
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Не удалось изменить избранное.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleCommentSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = commentBody.trim();
    if (!body) {
      setError("Введите текст комментария.");
      return;
    }

    setBusy(true);
    setError(null);

    try {
      const created = await createRouteComment(routeId, body);
      setComments((current) => [...current, created]);
      setCommentBody("");
      setEngagement(await fetchRouteEngagement(routeId));
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Не удалось добавить комментарий.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateComment(commentId: number) {
    const body = editingBody.trim();
    if (!body) {
      setError("Комментарий не может быть пустым.");
      return;
    }

    setBusy(true);
    setError(null);

    try {
      const updated = await updateRouteComment(routeId, commentId, body);
      setComments((current) =>
        current.map((comment) => (comment.id === commentId ? updated : comment)),
      );
      setEditingCommentId(null);
      setEditingBody("");
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Не удалось изменить комментарий.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteComment(commentId: number) {
    setBusy(true);
    setError(null);

    try {
      if (currentUserRole === "admin") {
        await removeAdminComment(commentId);
      } else {
        await deleteRouteComment(routeId, commentId);
      }
      setComments((current) =>
        current.filter((comment) => comment.id !== commentId),
      );
      setEngagement(await fetchRouteEngagement(routeId));
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Не удалось удалить комментарий.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="route-social-panel"
      id="route-comments"
      aria-labelledby="route-social-title"
    >
      <h2 id="route-social-title">Оценки и комментарии</h2>

      {loading ? (
        <p role="status">Загружаем взаимодействия...</p>
      ) : (
        <>
          {engagement && (
            <div className="route-social-actions">
              <div className="social-primary-actions">
                {currentUserId !== null ? (
                  <button
                    className={`social-icon-action${engagement.isLiked ? " is-active" : ""}`}
                    type="button"
                    onClick={handleToggleLike}
                    disabled={busy}
                    aria-pressed={engagement.isLiked}
                    aria-label={
                      engagement.isLiked
                        ? `Убрать отметку «Нравится». Оценок: ${engagement.likesCount}`
                        : `Поставить отметку «Нравится». Оценок: ${engagement.likesCount}`
                    }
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
                <a
                  className="social-icon-action"
                  href="#route-comments"
                  aria-label={`Перейти к комментариям. Комментариев: ${engagement.commentsCount}`}
                >
                  <CommentIcon />
                  <span>{engagement.commentsCount}</span>
                </a>
              </div>
              {currentUserId !== null && (
                <button
                  className={`route-save-action ${engagement.isSaved ? "primary-button" : "secondary-button"}`}
                  type="button"
                  onClick={handleToggleSaved}
                  disabled={busy}
                  aria-pressed={engagement.isSaved}
                >
                  {engagement.isSaved ? "В избранном" : "В избранное"}
                </button>
              )}
            </div>
          )}

          {currentUserId !== null ? (
            <form className="route-comment-form" onSubmit={handleCommentSubmit}>
              <label>
                Ваш комментарий
                <textarea
                  value={commentBody}
                  onChange={(event) => setCommentBody(event.currentTarget.value)}
                  maxLength={1000}
                  required
                />
              </label>
              <button className="primary-button" type="submit" disabled={busy}>
                Отправить
              </button>
            </form>
          ) : (
            <p className="muted">
              <Link to="/login">Войдите</Link>, чтобы оставить комментарий.
            </p>
          )}

          {comments.length > 0 ? (
            <ol className="route-comments">
              {comments.map((comment) => {
                const canManage =
                  currentUserId === comment.authorId ||
                  currentUserRole === "admin";
                const canEdit = currentUserId === comment.authorId;
                const isEditing = editingCommentId === comment.id;

                return (
                  <li className="route-comment" key={comment.id}>
                    <header>
                      <Link to={`/profile/${comment.authorId}`}>
                        <strong>{comment.author.displayName}</strong>
                      </Link>
                      <span className="muted">@{comment.author.username}</span>
                      <time
                        className="muted"
                        dateTime={comment.createdAt}
                      >
                        {new Intl.DateTimeFormat("ru-RU", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        }).format(new Date(comment.createdAt))}
                      </time>
                    </header>

                    {isEditing ? (
                      <div className="route-comment-edit">
                        <textarea
                          value={editingBody}
                          onChange={(event) =>
                            setEditingBody(event.currentTarget.value)
                          }
                          maxLength={1000}
                        />
                        <button
                          className="primary-button"
                          type="button"
                          disabled={busy}
                          onClick={() => void handleUpdateComment(comment.id)}
                        >
                          Сохранить
                        </button>
                        <button
                          className="secondary-button"
                          type="button"
                          onClick={() => setEditingCommentId(null)}
                        >
                          Отмена
                        </button>
                      </div>
                    ) : (
                      <p>{comment.body}</p>
                    )}

                    {canManage && !isEditing && (
                      <div className="route-comment-actions">
                        {canEdit && (
                          <button
                            className="secondary-button"
                            type="button"
                            onClick={() => {
                              setEditingCommentId(comment.id);
                              setEditingBody(comment.body);
                            }}
                          >
                            Изменить
                          </button>
                        )}
                        <button
                          className="secondary-button"
                          type="button"
                          disabled={busy}
                          onClick={() => void handleDeleteComment(comment.id)}
                        >
                          Удалить
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="muted">Комментариев пока нет.</p>
          )}
        </>
      )}

      {error && <p className="form-message" role="alert">{error}</p>}
    </section>
  );
}
