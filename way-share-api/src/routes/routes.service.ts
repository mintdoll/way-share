import { Injectable, NotFoundException } from "@nestjs/common";
import { CreateRouteDto } from "./dto/create-route.dto";
import { UpdateRouteDto } from "./dto/update-route.dto";
import type { RouteRecord } from "./route.types";

@Injectable()
export class RoutesService {
  private readonly routes: RouteRecord[] = [];

  findAll(): RouteRecord[] {
    return this.routes;
  }

  findOne(id: number): RouteRecord {
    const route = this.routes.find((item) => item.id === id);

    if (!route) {
      throw new NotFoundException(`Маршрут с id=${id} не найден.`);
    }

    return route;
  }

  create(dto: CreateRouteDto): RouteRecord {
    const nextId =
      this.routes.reduce(
        (maximumId, route) => Math.max(maximumId, route.id),
        0,
      ) + 1;

    const route: RouteRecord = {
      id: nextId,
      ...dto,
    };

    this.routes.push(route);
    return route;
  }

  update(id: number, dto: UpdateRouteDto): RouteRecord {
    const route = this.findOne(id);
    Object.assign(route, dto);
    return route;
  }

  remove(id: number): void {
    const index = this.routes.findIndex((route) => route.id === id);

    if (index === -1) {
      throw new NotFoundException(`Маршрут с id=${id} не найден.`);
    }

    this.routes.splice(index, 1);
  }
}