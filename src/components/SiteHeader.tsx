import { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  getCurrentUserId,
  getCurrentUserRole,
  logout,
  subscribeToAuthChanges,
} from "../api/auth";

export function SiteHeader() {
  const navigate = useNavigate();
  const [userId, setUserId] = useState<number | null>(getCurrentUserId);
  const [userRole, setUserRole] = useState(getCurrentUserRole);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  useEffect(() => {
    return subscribeToAuthChanges(() => {
      setUserId(getCurrentUserId());
      setUserRole(getCurrentUserRole());
    });
  }, []);

  async function handleLogout() {
    setLogoutError("");
    setIsLoggingOut(true);

    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (reason) {
      setLogoutError(
        reason instanceof Error ? reason.message : "Не удалось выйти.",
      );
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <header className="site-header">
      <NavLink className="logo" to="/">WayShare</NavLink>

      <nav className="main-navigation" aria-label="Основная навигация">
        <NavLink to="/" end>Лента</NavLink>
        <NavLink to="/map">Карта</NavLink>
        <NavLink to="/routes/new">Создать маршрут</NavLink>

        {userId === null ? (
          <>
            <NavLink className="header-auth-button" to="/login">
              Войти
            </NavLink>
            <NavLink
              className="header-auth-button header-auth-button-secondary"
              to="/register"
            >
              Регистрация
            </NavLink>
          </>
        ) : (
          <>
            <NavLink
              className="account-profile-link"
              to={`/profile/${userId}`}
            >
              Мой профиль
            </NavLink>
            {userRole === "admin" && <NavLink to="/admin">Администрирование</NavLink>}
            <button
              className="header-logout-button"
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
            >
              {isLoggingOut ? "Выходим..." : "Выйти"}
            </button>
            {logoutError && (
              <span className="logout-error" role="alert">
                {logoutError} <NavLink to="/login">Войти снова</NavLink>
              </span>
            )}
          </>
        )}
      </nav>
    </header>
  );
}
