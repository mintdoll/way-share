import { authenticatedFetch } from "./auth";
import { getApiErrorMessage } from "./errors";
import { parseRoute } from "./feed";
import type { Route } from "../types/route";

export interface AdminUser {
  id: number;
  email: string;
  username: string;
  displayName: string;
  role: "user" | "admin";
  isBlocked: boolean;
  createdAt: string;
}

export type AdminRoute = Route & {
  authorUsername: string;
  authorDisplayName: string;
};

export interface AdminAction {
  id: number;
  actorId: number;
  actorUsername: string;
  actorDisplayName: string;
  action: string;
  targetType: string;
  targetId: number;
  targetLabel: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface AdminData {
  users: AdminUser[];
  routes: AdminRoute[];
  actions: AdminAction[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseAdminUser(value: unknown): AdminUser {
  if (
    !isRecord(value) ||
    typeof value.id !== "number" ||
    typeof value.email !== "string" ||
    typeof value.username !== "string" ||
    typeof value.displayName !== "string" ||
    (value.role !== "user" && value.role !== "admin") ||
    typeof value.isBlocked !== "boolean" ||
    typeof value.createdAt !== "string"
  ) {
    throw new Error("Сервер вернул пользователя для панели в неверном формате.");
  }

  return {
    id: value.id,
    email: value.email,
    username: value.username,
    displayName: value.displayName,
    role: value.role,
    isBlocked: value.isBlocked,
    createdAt: value.createdAt,
  };
}

function parseAdminAction(value: unknown): AdminAction {
  if (
    !isRecord(value) ||
    typeof value.id !== "number" ||
    typeof value.actorId !== "number" ||
    typeof value.actorUsername !== "string" ||
    typeof value.actorDisplayName !== "string" ||
    typeof value.action !== "string" ||
    typeof value.targetType !== "string" ||
    typeof value.targetId !== "number" ||
    typeof value.targetLabel !== "string" ||
    !isRecord(value.details) ||
    typeof value.createdAt !== "string"
  ) {
    throw new Error("Сервер вернул запись аудита в неверном формате.");
  }

  return {
    id: value.id,
    actorId: value.actorId,
    actorUsername: value.actorUsername,
    actorDisplayName: value.actorDisplayName,
    action: value.action,
    targetType: value.targetType,
    targetId: value.targetId,
    targetLabel: value.targetLabel,
    details: value.details,
    createdAt: value.createdAt,
  };
}

function parseAdminRoute(value: unknown): AdminRoute {
  const route = parseRoute(value);
  if (
    !isRecord(value) ||
    typeof value.authorUsername !== "string" ||
    typeof value.authorDisplayName !== "string"
  ) {
    throw new Error("Сервер не вернул имя автора маршрута для панели администратора.");
  }

  return {
    ...route,
    authorUsername: value.authorUsername,
    authorDisplayName: value.authorDisplayName,
  };
}

async function getAdminCollection<T>(
  path: string,
  parse: (value: unknown) => T,
): Promise<T[]> {
  const response = await authenticatedFetch(path);

  if (!response.ok) {
    throw new Error(
      await getApiErrorMessage(
        response,
        "Не удалось загрузить панель администратора.",
      ),
    );
  }

  const data: unknown = await response.json();
  if (!Array.isArray(data)) {
    throw new Error("Сервер вернул список панели в неверном формате.");
  }

  return data.map(parse);
}

export async function fetchAdminData(): Promise<AdminData> {
  const [users, routes, actions] = await Promise.all([
    getAdminCollection("/admin/users", parseAdminUser),
    getAdminCollection("/admin/routes", parseAdminRoute),
    getAdminCollection("/admin/actions", parseAdminAction),
  ]);
  return { users, routes, actions };
}

async function setModerationState(
  path: string,
  value: boolean,
  action: string,
): Promise<void> {
  const response = await authenticatedFetch(path, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ value }),
  });

  if (!response.ok) {
    throw new Error(await getApiErrorMessage(response, action));
  }
}

export function setUserBlocked(userId: number, blocked: boolean): Promise<void> {
  return setModerationState(
    `/admin/users/${userId}/block`,
    blocked,
    "Не удалось изменить блокировку пользователя",
  );
}

export async function removeAdminUser(userId: number): Promise<void> {
  const response = await authenticatedFetch(`/admin/users/${userId}`, {
    method: "DELETE",
  });

  if (!response.ok) {
    throw new Error(
      await getApiErrorMessage(response, "Не удалось удалить пользователя."),
    );
  }
}

export function setRouteHidden(routeId: number, hidden: boolean): Promise<void> {
  return setModerationState(
    `/admin/routes/${routeId}/hide`,
    hidden,
    "Не удалось изменить видимость маршрута",
  );
}

export async function removeAdminRoute(routeId: number): Promise<void> {
  const response = await authenticatedFetch(`/admin/routes/${routeId}`, {
    method: "DELETE",
  });

  if (!response.ok) {
    throw new Error(
      await getApiErrorMessage(response, "Не удалось удалить маршрут."),
    );
  }
}

export async function removeAdminComment(commentId: number): Promise<void> {
  const response = await authenticatedFetch(`/admin/comments/${commentId}`, {
    method: "DELETE",
  });

  if (!response.ok) {
    throw new Error(
      await getApiErrorMessage(response, "Не удалось удалить комментарий."),
    );
  }
}
