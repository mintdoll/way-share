import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { register } from "../api/auth";

export function RegisterPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Пароли не совпадают.");
      return;
    }

    setIsSubmitting(true);

    try {
      const session = await register({
        email: email.trim(),
        username: username.trim(),
        password,
        displayName: displayName.trim(),
      });

      navigate(`/profile/${session.user.id}`, { replace: true });
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Не удалось создать аккаунт.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="section form-section">
      <p className="eyebrow">WayShare</p>
      <h1>Создание аккаунта</h1>

      <form className="route-form" onSubmit={handleSubmit}>
        <label>
          Имя в профиле
          <input
            required
            minLength={2}
            maxLength={80}
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
          />
        </label>

        <label>
          Имя пользователя
          <input
            required
            minLength={3}
            maxLength={30}
            pattern="[A-Za-z0-9._-]{3,30}"
            title="Используй 3–30 латинских букв, цифр, точек, дефисов или подчёркиваний."
            autoComplete="username"
            value={username}
            onInvalid={(event) =>
              event.currentTarget.setCustomValidity(
                "Имя пользователя: от 3 до 30 латинских букв, цифр, точек, дефисов или подчёркиваний.",
              )
            }
            onChange={(event) => {
              event.currentTarget.setCustomValidity("");
              setUsername(event.target.value);
            }}
          />
        </label>

        <label>
          Email
          <input
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>

        <label>
          Пароль — минимум 12 символов
          <input
            type="password"
            required
            minLength={12}
            maxLength={72}
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>

        <label>
          Повтори пароль
          <input
            type="password"
            required
            minLength={12}
            maxLength={72}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
          />
        </label>

        {error && (
          <p className="form-message" role="alert">
            {error}
          </p>
        )}

        <button
          className="primary-button"
          type="submit"
          disabled={isSubmitting}
        >
          {isSubmitting ? "Создаём аккаунт..." : "Зарегистрироваться"}
        </button>
      </form>
    </section>
  );
}
