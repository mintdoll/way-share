import { CreateRouteDto } from "./dto/create-route.dto";

export type RouteRecord = Omit<
  CreateRouteDto,
  "coordinates" | "photoUrl"
> & {
  id: number;
  authorId: number;
  photoUrl: string;
  publishedAt: string;
  coordinates: CreateRouteDto["coordinates"];
  isHidden: boolean;
};