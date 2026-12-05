import { CreateRouteDto } from "./dto/create-route.dto";

export type RouteRecord = CreateRouteDto & {
  id: number;
};