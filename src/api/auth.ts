import { getApiErrorMessage } from "./errors";

export const API_URL = import.meta.env.DEV
  ? `http://${window.location.hostname}:3000`
  : "/api";
const CSRF_STORAGE_KEY = "wayshare.csrfToken";
const USER_ID_STORAGE_KEY = "wayshare.userId";
const USER_ROLE_STORAGE_KEY = "wayshare.userRole";
const AUTH_CHANGED_EVENT = "wayshare:auth-changed";

export interface AuthUser {
  id: number;
  email: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  role: "user" | "admin";
}

export interface AuthSession {
  accessToken: string;
  csrfToken: string;
  user: AuthUser;
}

interface RegisterData {
  email: string;
  username: string;
  password: string;
  displayName: string;
}

let accessToken: string | null = null;
let refreshInProgress: Promise<AuthSession | null> | null = null;

function getCsrfToken(): string | null {
  if (typeof window === "undefined") {
    return null;
  }

  const cookieToken = document.cookie
    .split(";")
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith("csrf_token="))
    ?.slice("csrf_token=".length);

  if (cookieToken) {
    const decodedToken = decodeURIComponent(cookieToken);
    sessionStorage.setItem(CSRF_STORAGE_KEY, decodedToken);
    return decodedToken;
  }

  return sessionStorage.getItem(CSRF_STORAGE_KEY);
}

function saveSession(session: AuthSession): void {
  accessToken = session.accessToken;
  sessionStorage.setItem(CSRF_STORAGE_KEY, session.csrfToken);
  sessionStorage.setItem(USER_ID_STORAGE_KEY, String(session.user.id));
  sessionStorage.setItem(USER_ROLE_STORAGE_KEY, session.user.role);
  window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
}

function clearSession(): void {
  accessToken = null;
  sessionStorage.removeItem(CSRF_STORAGE_KEY);
  sessionStorage.removeItem(USER_ID_STORAGE_KEY);
  sessionStorage.removeItem(USER_ROLE_STORAGE_KEY);
  window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
}

async function fetchApi(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch {
    throw new Error(
      "Не удаётся связаться с сервером. Проверьте подключение и попробуйте снова.",
    );
  }
}

export function getCurrentUserRole(): AuthUser["role"] | null {
  if (typeof window === "undefined") {
    return null;
  }

  const role = sessionStorage.getItem(USER_ROLE_STORAGE_KEY);
  return role === "user" || role === "admin" ? role : null;
}

export function getCurrentUserId(): number | null {
  if (typeof window === "undefined") {
    return null;
  }

  const storedId = sessionStorage.getItem(USER_ID_STORAGE_KEY);

  if (storedId === null) {
    return null;
  }

  const userId = Number(storedId);
  return Number.isSafeInteger(userId) && userId > 0 ? userId : null;
}

export function subscribeToAuthChanges(
  listener: () => void,
): () => void {
  window.addEventListener(AUTH_CHANGED_EVENT, listener);

  return () => {
    window.removeEventListener(AUTH_CHANGED_EVENT, listener);
  };
}

function isAuthSession(value: unknown): value is AuthSession {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const data = value as Record<string, unknown>;
  const user = data.user;
  const userData =
    typeof user === "object" && user !== null
      ? (user as Record<string, unknown>)
      : null;

  return (
    typeof data.accessToken === "string" &&
    typeof data.csrfToken === "string" &&
    userData !== null &&
    typeof userData.id === "number" &&
    (userData.role === "user" || userData.role === "admin")
  );
}

async function parseResponse(response: Response): Promise<AuthSession> {
  if (!response.ok) {
    throw new Error(
      await getApiErrorMessage(response, "Не удалось выполнить запрос."),
    );
  }

  let data: unknown;

  try {
    data = await response.json();
  } catch {
    throw new Error("Сервер прислал некорректный ответ. Попробуйте ещё раз.");
  }

  if (!isAuthSession(data)) {
    throw new Error("Сервер вернул данные авторизации в неверном формате.");
  }

  saveSession(data);
  return data;
}

export async function login(
  email: string,
  password: string,
): Promise<AuthSession> {
  const response = await fetchApi(`${API_URL}/auth/login`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  return parseResponse(response);
}

export async function register(
  data: RegisterData,
): Promise<AuthSession> {
  const response = await fetchApi(`${API_URL}/auth/register`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

  return parseResponse(response);
}

export async function refreshSession(): Promise<AuthSession | null> {
  const csrfToken = getCsrfToken();

  if (!csrfToken) {
    return null;
  }

  const response = await fetchApi(`${API_URL}/auth/refresh`, {
    method: "POST",
    credentials: "include",
    headers: { "x-csrf-token": csrfToken },
  });

  if (response.status === 401 || response.status === 403) {
    clearSession();
    return null;
  }

  return parseResponse(response);
}

function refreshSessionOnce(): Promise<AuthSession | null> {
  if (!refreshInProgress) {
    refreshInProgress = refreshSession().finally(() => {
      refreshInProgress = null;
    });
  }

  return refreshInProgress;
}

export async function publicApiFetch(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  if (!accessToken && getCsrfToken()) {
    try {
      await refreshSessionOnce();
    } catch {
      // Public pages should remain available if a saved session cannot refresh.
    }
  }

  const sendRequest = () => {
    const headers = new Headers(init.headers);
    if (accessToken) {
      headers.set("Authorization", `Bearer ${accessToken}`);
    } else {
      headers.delete("Authorization");
    }

    return fetchApi(`${API_URL}${path}`, {
      ...init,
      headers,
      credentials: "include",
    });
  };

  let response = await sendRequest();

  if (response.status !== 401 || !getCsrfToken()) {
    return response;
  }

  const session = await refreshSessionOnce();
  if (!session) {
    return response;
  }

  response = await sendRequest();
  return response;
}

export async function logout(): Promise<void> {
  const csrfToken = getCsrfToken();

  if (!csrfToken) {
    clearSession();
    return;
  }

  const response = await fetchApi(`${API_URL}/auth/logout`, {
    method: "POST",
    credentials: "include",
    headers: { "x-csrf-token": csrfToken },
  });

  if (!response.ok) {
    throw new Error(await getApiErrorMessage(response, "Не удалось выйти."));
  }

  clearSession();
}

export async function authenticatedFetch(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  if (!accessToken) {
    const session = await refreshSessionOnce();

    if (!session) {
      throw new Error("Войдите в аккаунт, чтобы выполнить это действие.");
    }
  }

  const sendRequest = () => {
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${accessToken}`);

    return fetchApi(`${API_URL}${path}`, {
      ...init,
      headers,
      credentials: "include",
    });
  };

  let response = await sendRequest();

  if (response.status !== 401) {
    return response;
  }

  const refreshedSession = await refreshSessionOnce();

  if (!refreshedSession) {
    return response;
  }

  response = await sendRequest();
  return response;
}
