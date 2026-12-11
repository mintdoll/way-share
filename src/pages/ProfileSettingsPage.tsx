import { useEffect, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { getCurrentUserId, logout } from "../api/auth";
import { fetchUser, updateCurrentUserProfile } from "../api/feed";
import type { User } from "../types/social";


const MAX_AVATAR_SIZE = 2 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];

function readImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Не удалось прочитать изображение."));
      }
    };

    reader.onerror = () => reject(new Error("Ошибка при чтении изображения."));
    reader.readAsDataURL(file);
  });
}

export function ProfileSettingsPage() {
  const navigate = useNavigate();
  const userId = getCurrentUserId();
  const location = useLocation();
  const navigationState = location.state;

  const openedFromOwnProfile =
    typeof navigationState === "object" &&
    navigationState !== null &&
    "fromProfileUserId" in navigationState &&
    navigationState.fromProfileUserId === userId;

  const [user, setUser] = useState<User | null>(null);
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [avatarDataUrl, setAvatarDataUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState("");
  const [logoutError, setLogoutError] = useState("");

  useEffect(() => {
    let active = true;

    if (userId === null || !openedFromOwnProfile) {
      setLoading(false);
      return;
    }

    fetchUser(userId)
      .then((loadedUser) => {
        if (!active) return;

        setUser(loadedUser);
        setUsername(loadedUser.username);
        setDisplayName(loadedUser.displayName);
        setBio(loadedUser.bio);
      })
      .catch((reason) => {
        if (active) {
          setError(
            reason instanceof Error
              ? reason.message
              : "Не удалось загрузить настройки.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [userId, openedFromOwnProfile]);

  if (userId === null) {
  return <Navigate to="/login" replace />;
}

if (!openedFromOwnProfile) {
  return <Navigate to={`/profile/${userId}`} replace />;
}

  async function handleAvatarChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];

    setError("");
    if (!file) return;

    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      setError("Выберите аватар в формате JPG, PNG или WebP.");
      event.currentTarget.value = "";
      return;
    }

    if (file.size > MAX_AVATAR_SIZE) {
      setError("Размер аватара не должен превышать 2 МБ.");
      event.currentTarget.value = "";
      return;
    }

    try {
      setAvatarDataUrl(await readImageAsDataUrl(file));
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Не удалось загрузить аватар.",
      );
      event.currentTarget.value = "";
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!user) return;

    setSaving(true);

    try {
      const updatedUser = await updateCurrentUserProfile({
        username: username.trim(),
        displayName: displayName.trim(),
        bio: bio.trim(),
        ...(avatarDataUrl ? { avatarDataUrl } : {}),
      });

      navigate(`/profile/${updatedUser.id}`, { replace: true });
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Не удалось сохранить профиль.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    setLogoutError("");
    setLoggingOut(true);

    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (reason) {
      setLogoutError(
        reason instanceof Error ? reason.message : "Не удалось выйти.",
      );
    } finally {
      setLoggingOut(false);
    }
  }

  if (loading) {
    return <section className="section">Загружаем настройки…</section>;
  }

  return (
    <section className="section form-section">
      <Link className="back-link" to={`/profile/${userId}`}>
        ← Вернуться в профиль
      </Link>

      <p className="eyebrow">Профиль</p>
      <h1>Настройки</h1>

      {user && (
        <form className="route-form" onSubmit={handleSubmit}>
          <label>
            Имя пользователя
            <input
              required
              minLength={3}
              maxLength={30}
              pattern="[A-Za-z0-9._-]{3,30}"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
            />
          </label>

          <label>
            Отображаемое имя
            <input
              required
              minLength={2}
              maxLength={80}
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
            />
          </label>

          <label>
            Описание профиля
            <textarea
              maxLength={300}
              value={bio}
              onChange={(event) => setBio(event.target.value)}
            />
          </label>

          <label>
            Аватар — JPG, PNG или WebP, не более 2 МБ
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleAvatarChange}
            />
          </label>

          {(avatarDataUrl || user.avatarUrl) && (
            <img
              className="settings-avatar-preview"
              src={avatarDataUrl || user.avatarUrl}
              alt="Предпросмотр аватара"
            />
          )}

          {error && <p className="form-message" role="alert">{error}</p>}

          <button className="primary-button" type="submit" disabled={saving}>
            {saving ? "Сохраняем…" : "Сохранить изменения"}
          </button>
        </form>
      )}

      <div className="profile-settings-actions">
        <button
          className="danger-button"
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
        >
          {loggingOut ? "Выходим…" : "Выйти из аккаунта"}
        </button>
        {logoutError && <p role="alert">{logoutError}</p>}
      </div>
    </section>
  );
}