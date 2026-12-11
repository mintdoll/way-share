export const ROUTE_VISIBILITIES = ["public", "followers", "private"] as const;

export type RouteVisibility = (typeof ROUTE_VISIBILITIES)[number];
