import type {
  Coordinates,
  Route,
  RoutePoint,
  RouteCategory,
  RouteFormat,
  RouteInput,
  RouteVisibility,
} from "../types/route";
import type { Follow, User } from "../types/social";
import { API_URL, authenticatedFetch, publicApiFetch } from "./auth";
import { getApiErrorMessage } from "./errors";

export interface FeedData {
  routes: Route[];
  users: User[];
  follows: Follow[];
}

export interface RouteDetails {
  route: Route;
  author: User;
}

export interface UpdateProfileInput {
  username: string;
  displayName: string;
  bio: string;
  avatarDataUrl?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isCategory(value: unknown): value is RouteCategory {
  return (
    value === "walk" ||
    value === "food" ||
    value === "culture" ||
    value === "nature"
  );
}

function isFormat(value: unknown): value is RouteFormat {
  return value === "solo" || value === "friends" || value === "family";
}

function isVisibility(value: unknown): value is RouteVisibility {
  return value === "public" || value === "followers" || value === "private";
}

function isCoordinates(value: unknown): value is Coordinates | null {
  if (value === null) return true;

  return (
    isRecord(value) &&
    typeof value.latitude === "number" &&
    typeof value.longitude === "number"
  );
}

function isRoutePoint(value: unknown): value is RoutePoint {
  return (
    isRecord(value) &&
    typeof value.address === "string" &&
    isCoordinates(value.coordinates) &&
    value.coordinates !== null
  );
}

function isRoutePoints(value: unknown): value is RoutePoint[] {
  return Array.isArray(value) && value.every(isRoutePoint);
}

export function parseRoute(value: unknown): Route {
  if (
    !isRecord(value) ||
    typeof value.id !== "number" ||
    typeof value.authorId !== "number" ||
    typeof value.title !== "string" ||
    !isCategory(value.category) ||
    typeof value.location !== "string" ||
    typeof value.budget !== "number" ||
    typeof value.duration !== "number" ||
    typeof value.description !== "string" ||
    !isFormat(value.format) ||
    !isVisibility(value.visibility) ||
    typeof value.isHidden !== "boolean" ||
    typeof value.photoUrl !== "string" ||
    typeof value.publishedAt !== "string" ||
    !isCoordinates(value.coordinates) ||
    !isRoutePoints(value.routePoints)
  ) {
    throw new Error("Сервер вернул маршрут в неверном формате.");
  }

  return {
    id: value.id,
    authorId: value.authorId,
    title: value.title,
    category: value.category,
    location: value.location,
    budget: value.budget,
    duration: value.duration,
    description: value.description,
    format: value.format,
    visibility: value.visibility,
    isHidden: value.isHidden,
    photoUrl: value.photoUrl.startsWith("/")
      ? `${API_URL}${value.photoUrl}`
      : value.photoUrl,
    publishedAt: value.publishedAt,
    coordinates: value.coordinates,
    routePoints: value.routePoints,
  };
}

function parseUser(value: unknown): User {
  if (
    !isRecord(value) ||
    typeof value.id !== "number" ||
    typeof value.username !== "string" ||
    typeof value.displayName !== "string" ||
    typeof value.bio !== "string" ||
    typeof value.avatarUrl !== "string"
  ) {
    throw new Error("Сервер вернул пользователя в неверном формате.");
  }

  return {
    id: value.id,
    username: value.username,
    displayName: value.displayName,
    bio: value.bio,
    avatarUrl: value.avatarUrl.startsWith("/")
  ? `${API_URL}${value.avatarUrl}`
  : value.avatarUrl,
  };
}

function parseFollow(value: unknown): Follow {
  if (
    !isRecord(value) ||
    typeof value.id !== "number" ||
    typeof value.followerId !== "number" ||
    typeof value.followedId !== "number"
  ) {
    throw new Error("Сервер вернул подписку в неверном формате.");
  }

  return {
    id: value.id,
    followerId: value.followerId,
    followedId: value.followedId,
  };
}

async function getJson(path: string): Promise<unknown> {
  const response = await publicApiFetch(path);

  if (!response.ok) {
    throw new Error(await getApiErrorMessage(response, "Не удалось загрузить данные."));
  }

  return (await response.json()) as unknown;
}

async function getCollection(path: string): Promise<unknown[]> {
  const data = await getJson(path);

  if (!Array.isArray(data)) {
    throw new Error(`API вернул не список данных: ${path}`);
  }

  return data;
}

export async function fetchFeed(): Promise<FeedData> {
  const [routeData, userData, followData] = await Promise.all([
    getCollection("/routes"),
    getCollection("/users"),
    getCollection("/follows"),
  ]);
  const routes = routeData.map(parseRoute);
  const users = userData.map(parseUser);
  const follows = followData.map(parseFollow);

  routes.sort(
    (first, second) =>
      Date.parse(second.publishedAt) - Date.parse(first.publishedAt),
  );

  return { routes, users, follows };
}

export async function followUser(targetUserId: number): Promise<Follow> {
  const response = await authenticatedFetch(`/follows/${targetUserId}`, {
    method: "POST",
  });

  if (!response.ok) {
    throw new Error(
      await getApiErrorMessage(response, "Не удалось подписаться."),
    );
  }

  return parseFollow(await response.json());
}

export async function unfollowUser(targetUserId: number): Promise<void> {
  const response = await authenticatedFetch(`/follows/${targetUserId}`, {
    method: "DELETE",
  });

  if (!response.ok) {
    throw new Error(
      await getApiErrorMessage(response, "Не удалось отписаться."),
    );
  }
}

export async function fetchRouteDetails(
  routeId: number,
): Promise<RouteDetails> {
 const route = parseRoute(
   await getJson(`/routes/${routeId}`),
);
const author = parseUser(
   await getJson(`/users/${route.authorId}`),
);

  return { route, author };
}
export async function createRoute(
  input: RouteInput,
): Promise<Route> {
  const response = await authenticatedFetch("/routes", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw new Error(
      await getApiErrorMessage(response, "Не удалось создать маршрут."),
    );
  }

  const data: unknown = await response.json();
  return parseRoute(data);
}
export async function updateRoute(
  routeId: number,
  input: RouteInput,
): Promise<Route> {
  const response = await authenticatedFetch(`/routes/${routeId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw new Error(
      await getApiErrorMessage(response, "Не удалось обновить маршрут."),
    );
  }

  const data: unknown = await response.json();
  return parseRoute(data);
}

export async function deleteRoute(routeId: number): Promise<void> {
  const response = await authenticatedFetch(`/routes/${routeId}`, {
    method: "DELETE",
  });

  if (!response.ok) {
    throw new Error(
      await getApiErrorMessage(response, "Не удалось удалить маршрут."),
    );
  }
}

export async function fetchUser(userId: number): Promise<User> {
  const data = await getJson(`/users/${userId}`);
  return parseUser(data);
}

export async function updateCurrentUserProfile(
  input: UpdateProfileInput,
): Promise<User> {
  const response = await authenticatedFetch("/users/me", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw new Error(
      await getApiErrorMessage(response, "Не удалось сохранить профиль."),
    );
  }

  return parseUser(await response.json());
}