import { authenticatedFetch, publicApiFetch } from "./auth";
import { getApiErrorMessage } from "./errors";
import { parseRoute } from "./feed";
import type { Route } from "../types/route";

export interface RouteEngagement {
  likesCount: number;
  commentsCount: number;
  isLiked: boolean;
  isSaved: boolean;
}

export interface RouteComment {
  id: number;
  routeId: number;
  authorId: number;
  author: {
    username: string;
    displayName: string;
  };
  body: string;
  createdAt: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseEngagement(value: unknown): RouteEngagement {
  if (
    !isRecord(value) ||
    typeof value.likesCount !== "number" ||
    typeof value.commentsCount !== "number" ||
    typeof value.isLiked !== "boolean" ||
    typeof value.isSaved !== "boolean"
  ) {
    throw new Error("Сервер вернул статистику маршрута в неверном формате.");
  }

  return {
    likesCount: value.likesCount,
    commentsCount: value.commentsCount,
    isLiked: value.isLiked,
    isSaved: value.isSaved,
  };
}

function parseComment(value: unknown): RouteComment {
  if (
    !isRecord(value) ||
    typeof value.id !== "number" ||
    typeof value.routeId !== "number" ||
    typeof value.authorId !== "number" ||
    !isRecord(value.author) ||
    typeof value.author.username !== "string" ||
    typeof value.author.displayName !== "string" ||
    typeof value.body !== "string" ||
    typeof value.createdAt !== "string"
  ) {
    throw new Error("Сервер вернул комментарий в неверном формате.");
  }

  return {
    id: value.id,
    routeId: value.routeId,
    authorId: value.authorId,
    author: {
      username: value.author.username,
      displayName: value.author.displayName,
    },
    body: value.body,
    createdAt: value.createdAt,
  };
}

async function ensureSuccess(response: Response, action: string): Promise<void> {
  if (!response.ok) {
    throw new Error(await getApiErrorMessage(response, action));
  }
}

export async function fetchRouteEngagement(
  routeId: number,
): Promise<RouteEngagement> {
  const response = await publicApiFetch(`/routes/${routeId}/engagement`);
  await ensureSuccess(response, "Не удалось загрузить статистику маршрута");
  return parseEngagement(await response.json());
}

export async function fetchRouteComments(
  routeId: number,
): Promise<RouteComment[]> {
  const response = await publicApiFetch(`/routes/${routeId}/comments`);
  await ensureSuccess(response, "Не удалось загрузить комментарии");
  const data: unknown = await response.json();

  if (!Array.isArray(data)) {
    throw new Error("Сервер вернул комментарии в неверном формате.");
  }

  return data.map(parseComment);
}

export async function setRouteLiked(
  routeId: number,
  liked: boolean,
): Promise<RouteEngagement> {
  const response = await authenticatedFetch(`/routes/${routeId}/like`, {
    method: liked ? "POST" : "DELETE",
  });
  await ensureSuccess(response, "Не удалось изменить оценку");
  return parseEngagement(await response.json());
}

export async function setRouteSaved(
  routeId: number,
  saved: boolean,
): Promise<RouteEngagement> {
  const response = await authenticatedFetch(`/routes/${routeId}/favorite`, {
    method: saved ? "POST" : "DELETE",
  });
  await ensureSuccess(response, "Не удалось изменить избранное");
  return parseEngagement(await response.json());
}

export async function createRouteComment(
  routeId: number,
  body: string,
): Promise<RouteComment> {
  const response = await authenticatedFetch(`/routes/${routeId}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ body }),
  });
  await ensureSuccess(response, "Не удалось добавить комментарий");
  return parseComment(await response.json());
}

export async function updateRouteComment(
  routeId: number,
  commentId: number,
  body: string,
): Promise<RouteComment> {
  const response = await authenticatedFetch(
    `/routes/${routeId}/comments/${commentId}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body }),
    },
  );
  await ensureSuccess(response, "Не удалось изменить комментарий");
  return parseComment(await response.json());
}

export async function deleteRouteComment(
  routeId: number,
  commentId: number,
): Promise<void> {
  const response = await authenticatedFetch(
    `/routes/${routeId}/comments/${commentId}`,
    { method: "DELETE" },
  );
  await ensureSuccess(response, "Не удалось удалить комментарий");
}

export async function fetchSavedRoutes(): Promise<Route[]> {
  const response = await authenticatedFetch("/favorites");
  await ensureSuccess(response, "Не удалось загрузить избранные маршруты");
  const data: unknown = await response.json();

  if (!Array.isArray(data)) {
    throw new Error("Сервер вернул избранное в неверном формате.");
  }

  return data.map(parseRoute);
}
