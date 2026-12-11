import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Brackets, DataSource, EntityManager, Repository } from "typeorm";
import { AdminActionEntity } from "../admin/admin-action.entity";
import type { AccessTokenPayload } from "../auth/jwt-auth.guard";
import { FollowEntity } from "../follows/follow.entity";
import { parseImageDataUrl } from "../common/image-data-url";
import { UserEntity } from "../users/user.entity";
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
    @InjectRepository(UserEntity)
    private readonly users: Repository<UserEntity>,
    @InjectRepository(FollowEntity)
    private readonly follows: Repository<FollowEntity>,
    private readonly dataSource: DataSource,
  ) {}

  async findAll(actor?: AccessTokenPayload): Promise<RouteRecord[]> {
    if (actor?.role === "admin") {
      const routes = await this.routes.find({
        order: { publishedAt: "DESC", id: "DESC" },
      });
      return routes.map((route) => this.toRecord(route));
    }

    const accessibleVisibility = new Brackets((visibility) => {
      visibility.where("route.visibility = :publicVisibility", {
        publicVisibility: "public",
      });

      if (actor) {
        visibility.orWhere(
          "(route.visibility = :followersVisibility AND EXISTS (SELECT 1 FROM follows route_follow WHERE route_follow.follower_id = :viewerId AND route_follow.followed_id = route.author_id))",
          {
            followersVisibility: "followers",
            viewerId: actor.sub,
          },
        );
      }
    });

    const query = this.routes
      .createQueryBuilder("route")
      .leftJoinAndSelect("route.routePoints", "routePoint")
      .where(
        new Brackets((access) => {
          access.where(
            new Brackets((visible) => {
              visible
                .where(accessibleVisibility)
                .andWhere("route.is_hidden = FALSE")
                .andWhere(
                  "NOT EXISTS (SELECT 1 FROM users blocked_author WHERE blocked_author.id = route.author_id AND blocked_author.is_blocked = TRUE)",
                );
            }),
          );

          if (actor) {
            access.orWhere("route.author_id = :ownerId", {
              ownerId: actor.sub,
            });
          }
        }),
      );

    const routes = await query
      .orderBy("route.publishedAt", "DESC")
      .addOrderBy("route.id", "DESC")
      .getMany();
    return routes.map((route) => this.toRecord(route));
  }

  async findOne(
    id: number,
    actor?: AccessTokenPayload,
  ): Promise<RouteRecord> {
    const route = await this.findEntity(id);
    await this.assertCanRead(route, actor);
    return this.toRecord(route);
  }

   async create(
    dto: CreateRouteDto,
    actor: AccessTokenPayload,
  ): Promise<RouteRecord> {
     const photo = parseImageDataUrl(dto.photoUrl);

    const route = this.routes.create({
      authorId: actor.sub,
      title: dto.title,
      category: dto.category,
      location: dto.location,
      budget: dto.budget,
      duration: dto.duration,
      description: dto.description,
      format: dto.format,
      isPublic: dto.visibility === "public",
      visibility: dto.visibility,
      photoUrl: "",
      photoData: photo.data,
      photoMimeType: photo.mimeType,
      publishedAt: new Date(),
      isHidden: false,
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

      const changes = Object.assign({}, dto);
      delete changes.coordinates;
      delete changes.routePoints;
      delete changes.photoUrl;
      Object.assign(route, changes);
      if (dto.visibility !== undefined) {
        route.isPublic = dto.visibility === "public";
      }

      if (
        dto.photoUrl !== undefined &&
        dto.photoUrl !== route.photoUrl &&
        !dto.photoUrl.endsWith(`/routes/${id}/photo`)
      ) {
        const photo = parseImageDataUrl(dto.photoUrl);
        route.photoUrl = "";
        route.photoData = photo.data;
        route.photoMimeType = photo.mimeType;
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

      if (actor.role === "admin") {
        await this.recordAdminAction(
          manager,
          actor.sub,
          "route.updated",
          id,
          { title: updatedRoute.title },
        );
      }

      return this.toRecord(updatedRoute);
    });
  }

  async remove(id: number, actor: AccessTokenPayload): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const routes = manager.getRepository(RouteEntity);
      const route = await routes.findOne({ where: { id } });

      if (!route) {
        throw new NotFoundException(`Маршрут с id=${id} не найден.`);
      }

      this.assertCanManage(route, actor);
      await routes.delete({ id });

      if (actor.role === "admin") {
        await this.recordAdminAction(
          manager,
          actor.sub,
          "route.deleted",
          id,
          { title: route.title, authorId: route.authorId },
        );
      }
    });
  }

  async findEntity(id: number): Promise<RouteEntity> {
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

  private async recordAdminAction(
    manager: EntityManager,
    actorId: number,
    action: string,
    routeId: number,
    details: Record<string, unknown>,
  ): Promise<void> {
    const repository = manager.getRepository(AdminActionEntity);
    await repository.save(
      repository.create({
        actorId,
        action,
        targetType: "route",
        targetId: routeId,
        details,
      }),
    );
  }

  async assertCanRead(
    route: RouteEntity,
    actor?: AccessTokenPayload,
  ): Promise<void> {
    if (actor?.role === "admin" || actor?.sub === route.authorId) {
      return;
    }

    if (route.visibility === "private" || route.isHidden) {
      throw new NotFoundException(`Маршрут с id=${route.id} не найден.`);
    }

    const author = await this.users.findOneBy({ id: route.authorId });

    if (!author || author.isBlocked) {
      throw new NotFoundException(`Маршрут с id=${route.id} не найден.`);
    }

    if (route.visibility === "followers") {
      if (!actor) {
        throw new NotFoundException(`Маршрут с id=${route.id} не найден.`);
      }

      const follow = await this.follows.findOneBy({
        followerId: actor.sub,
        followedId: route.authorId,
      });

      if (!follow) {
        throw new NotFoundException(`Маршрут с id=${route.id} не найден.`);
      }
    }
  }

  async getPhoto(
    id: number,
    actor?: AccessTokenPayload,
  ): Promise<{ data: Buffer; mimeType: string }> {
    const route = await this.routes
      .createQueryBuilder("route")
      .addSelect("route.photoData")
      .where("route.id = :id", { id })
      .getOne();

    if (!route) {
      throw new NotFoundException("Фотография маршрута не найдена.");
    }

    await this.assertCanRead(route, actor);

    if (!route.photoData || !route.photoMimeType) {
      throw new NotFoundException("Фотография маршрута не найдена.");
    }

    return {
      data: route.photoData,
      mimeType: route.photoMimeType,
    };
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
      visibility: route.visibility,
      isHidden: route.isHidden,
      photoUrl: route.photoMimeType
        ? `/routes/${route.id}/photo`
        : route.photoUrl,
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