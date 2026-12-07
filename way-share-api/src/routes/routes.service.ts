import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";
import type { AccessTokenPayload } from "../auth/jwt-auth.guard";
import { CreateRouteDto } from "./dto/create-route.dto";
import { UpdateRouteDto } from "./dto/update-route.dto";
import { RouteEntity } from "./route.entity";
import { RoutePointEntity } from "./route-point.entity";
import type { RouteRecord } from "./route.types";

@Injectable()
export class RoutesService {
  constructor(
    @InjectRepository(RouteEntity)
    private readonly routes: Repository<RouteEntity>,
    @InjectRepository(RoutePointEntity)
    private readonly points: Repository<RoutePointEntity>,
    private readonly dataSource: DataSource,
  ) {}

  async findAll(): Promise<RouteRecord[]> {
    const routes = await this.routes.find({ order: { id: "ASC" } });
    return routes.map((route) => this.toRecord(route));
  }

  async findOne(id: number): Promise<RouteRecord> {
    return this.toRecord(await this.findEntity(id));
  }

  async create(
    dto: CreateRouteDto,
    actor: AccessTokenPayload,
  ): Promise<RouteRecord> {
    const route = this.routes.create({
      authorId: actor.sub,
      title: dto.title,
      category: dto.category,
      location: dto.location,
      budget: dto.budget,
      duration: dto.duration,
      description: dto.description,
      format: dto.format,
      isPublic: dto.isPublic,
      photoUrl: dto.photoUrl,
      publishedAt: new Date(dto.publishedAt),
      coordinatesLatitude: dto.coordinates?.latitude ?? null,
      coordinatesLongitude: dto.coordinates?.longitude ?? null,
      routePoints: dto.routePoints.map((point, position) =>
        this.points.create({
          position,
          address: point.address,
          latitude: point.coordinates.latitude,
          longitude: point.coordinates.longitude,
        }),
      ),
    });

    const savedRoute = await this.routes.save(route);
    return this.toRecord(savedRoute);
  }

  async update(
    id: number,
    dto: UpdateRouteDto,
    actor: AccessTokenPayload,
  ): Promise<RouteRecord> {
    return this.dataSource.transaction(async (manager) => {
      const routes = manager.getRepository(RouteEntity);
      const points = manager.getRepository(RoutePointEntity);
      const route = await routes.findOne({ where: { id } });

      if (!route) {
        throw new NotFoundException(`Маршрут с id=${id} не найден.`);
      }

      this.assertCanManage(route, actor);

      const changes = { ...dto };
      delete changes.authorId;
      delete changes.coordinates;
      delete changes.routePoints;
      delete changes.publishedAt;
      Object.assign(route, changes);

      if (dto.publishedAt !== undefined) {
        route.publishedAt = new Date(dto.publishedAt);
      }

      if (dto.coordinates !== undefined) {
        route.coordinatesLatitude = dto.coordinates?.latitude ?? null;
        route.coordinatesLongitude = dto.coordinates?.longitude ?? null;
      }

      if (dto.routePoints !== undefined) {
        await manager
          .createQueryBuilder()
          .delete()
          .from(RoutePointEntity)
          .where("route_id = :routeId", { routeId: id })
          .execute();

        route.routePoints = dto.routePoints.map((point, position) =>
          points.create({
            position,
            address: point.address,
            latitude: point.coordinates.latitude,
            longitude: point.coordinates.longitude,
          }),
        );
      }

      const updatedRoute = await routes.save(route);
      return this.toRecord(updatedRoute);
    });
  }

  async remove(id: number, actor: AccessTokenPayload): Promise<void> {
    const route = await this.findEntity(id);
    this.assertCanManage(route, actor);
    await this.routes.delete({ id });
  }

  private async findEntity(id: number): Promise<RouteEntity> {
    const route = await this.routes.findOne({ where: { id } });

    if (!route) {
      throw new NotFoundException(`Маршрут с id=${id} не найден.`);
    }

    return route;
  }

  private assertCanManage(
    route: RouteEntity,
    actor: AccessTokenPayload,
  ): void {
    if (route.authorId !== actor.sub && actor.role !== "admin") {
      throw new ForbiddenException("Можно изменять только свой маршрут.");
    }
  }

  private toRecord(route: RouteEntity): RouteRecord {
    const coordinates =
      route.coordinatesLatitude === null ||
      route.coordinatesLongitude === null
        ? null
        : {
            latitude: route.coordinatesLatitude,
            longitude: route.coordinatesLongitude,
          };

    return {
      id: route.id,
      authorId: route.authorId,
      title: route.title,
      category: route.category,
      location: route.location,
      budget: route.budget,
      duration: route.duration,
      description: route.description,
      format: route.format,
      isPublic: route.isPublic,
      photoUrl: route.photoUrl,
      publishedAt: route.publishedAt.toISOString(),
      coordinates,
      routePoints: [...route.routePoints]
        .sort((a, b) => a.position - b.position)
        .map((point) => ({
          address: point.address,
          coordinates: {
            latitude: point.latitude,
            longitude: point.longitude,
          },
        })),
    };
  }
}