export type RouteCategory = "walk" | "food" | "culture" | "nature";
export type RouteFormat = "solo" | "friends" | "family";
export type RouteVisibility = "public" | "followers" | "private";

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface RoutePoint {
  address: string;
  coordinates: Coordinates;
}

export interface Route {
  id: number;
  authorId: number;
  title: string;
  category: RouteCategory;
  location: string;
  budget: number;
  duration: number;
  description: string;
  format: RouteFormat;
  visibility: RouteVisibility;
  isHidden: boolean;
  photoUrl: string;
  publishedAt: string;

  // Старое поле оставляем на переходный этап, чтобы не потерять совместимость.
  coordinates: Coordinates | null;

  // Точки идут в порядке следования: начало, остановки, конец.
  routePoints: RoutePoint[];
}

export type RouteInput = Omit<
  Route,
  "id" | "authorId" | "isHidden" | "publishedAt"
>;

export const CATEGORY_LABELS: Record<RouteCategory, string> = {
  walk: "Прогулка",
  food: "Еда",
  culture: "Культура",
  nature: "Природа",
};

export const FORMAT_LABELS: Record<RouteFormat, string> = {
  solo: "В одиночестве",
  friends: "С друзьями",
  family: "С семьёй",
};