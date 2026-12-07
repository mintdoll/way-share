import { CreateRouteDto } from "./dto/create-route.dto";

export type RouteRecord = Omit<CreateRouteDto, "authorId"> & {
  id: number;
  authorId: number;
};