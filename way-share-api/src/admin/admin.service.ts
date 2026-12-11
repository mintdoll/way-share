import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, EntityManager, IsNull, Repository } from "typeorm";
import { AuthSessionEntity } from "../auth/auth-session.entity";
import { RouteCommentEntity } from "../social/route-comment.entity";
import { RouteEntity } from "../routes/route.entity";
import type { RouteRecord } from "../routes/route.types";
import { RoutesService } from "../routes/routes.service";
import { UserEntity } from "../users/user.entity";
import { AdminActionEntity } from "./admin-action.entity";
import type { AccessTokenPayload } from "../auth/jwt-auth.guard";

export interface AdminUserRecord {
  id: number;
  email: string;
  username: string;
  displayName: string;
  role: "user" | "admin";
  isBlocked: boolean;
  createdAt: string;
}

export interface AdminActionRecord {
  id: number;
  actorId: number;
  actorUsername: string;
  action: string;
  targetType: string;
  targetId: number;
  details: Record<string, unknown>;
  createdAt: string;
}

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly users: Repository<UserEntity>,
    @InjectRepository(RouteCommentEntity)
    private readonly comments: Repository<RouteCommentEntity>,
    @InjectRepository(AdminActionEntity)
    private readonly actions: Repository<AdminActionEntity>,
    private readonly dataSource: DataSource,
    private readonly routesService: RoutesService,
  ) {}

  async findUsers(): Promise<AdminUserRecord[]> {
    const users = await this.users.find({ order: { id: "ASC" } });

    return users.map((user) => ({
      id: user.id,
      email: user.email,
      username: user.username,
      displayName: user.displayName,
      role: user.role,
      isBlocked: user.isBlocked,
      createdAt: user.createdAt.toISOString(),
    }));
  }

  findRoutes(actor: AccessTokenPayload): Promise<RouteRecord[]> {
    return this.routesService.findAll(actor);
  }

  deleteRoute(routeId: number, actor: AccessTokenPayload): Promise<void> {
    return this.routesService.remove(routeId, actor);
  }

  async findActions(): Promise<AdminActionRecord[]> {
    const actions = await this.actions.find({
      relations: { actor: true },
      order: { createdAt: "DESC", id: "DESC" },
      take: 100,
    });

    return actions.map((item) => ({
      id: item.id,
      actorId: item.actorId,
      actorUsername: item.actor.username,
      action: item.action,
      targetType: item.targetType,
      targetId: item.targetId,
      details: item.details,
      createdAt: item.createdAt.toISOString(),
    }));
  }

  async setUserBlocked(
    targetId: number,
    blocked: boolean,
    actorId: number,
  ): Promise<AdminUserRecord> {
    if (targetId === actorId) {
      throw new BadRequestException("Нельзя заблокировать свой аккаунт.");
    }

    return this.dataSource.transaction(async (manager) => {
      const users = manager.getRepository(UserEntity);
      const target = await users.findOneBy({ id: targetId });

      if (!target) {
        throw new NotFoundException("Пользователь не найден.");
      }

      if (target.role === "admin") {
        throw new BadRequestException(
          "Аккаунт администратора нельзя заблокировать.",
        );
      }

      if (target.isBlocked !== blocked) {
        target.isBlocked = blocked;
        await users.save(target);

        if (blocked) {
          await manager.getRepository(AuthSessionEntity).update(
            { userId: targetId, revokedAt: IsNull() },
            { revokedAt: new Date() },
          );
        }

        await this.recordAction(
          manager,
          actorId,
          blocked ? "user.blocked" : "user.unblocked",
          "user",
          targetId,
          { isBlocked: blocked },
        );
      }

      return {
        id: target.id,
        email: target.email,
        username: target.username,
        displayName: target.displayName,
        role: target.role,
        isBlocked: target.isBlocked,
        createdAt: target.createdAt.toISOString(),
      };
    });
  }

  async deleteUser(targetId: number, actorId: number): Promise<void> {
    if (targetId === actorId) {
      throw new BadRequestException("Нельзя удалить собственный аккаунт.");
    }

    await this.dataSource.transaction(async (manager) => {
      const users = manager.getRepository(UserEntity);
      const target = await users.findOneBy({ id: targetId });

      if (!target) {
        throw new NotFoundException("Пользователь не найден.");
      }

      if (target.role === "admin") {
        throw new BadRequestException(
          "Аккаунт администратора удалить нельзя.",
        );
      }

      const routes = manager.getRepository(RouteEntity);
      const deletedRoutes = await routes.countBy({ authorId: targetId });

      if (deletedRoutes > 0) {
        await routes.delete({ authorId: targetId });
      }

      await this.recordAction(
        manager,
        actorId,
        "user.deleted",
        "user",
        targetId,
        { username: target.username, deletedRoutes },
      );
      await users.delete({ id: targetId });
    });
  }

  async setRouteHidden(
    routeId: number,
    hidden: boolean,
    actorId: number,
  ): Promise<{ id: number; isHidden: boolean }> {
    return this.dataSource.transaction(async (manager) => {
      const routes = manager.getRepository(RouteEntity);
      const route = await routes.findOneBy({ id: routeId });

      if (!route) {
        throw new NotFoundException("Маршрут не найден.");
      }

      if (route.isHidden !== hidden) {
        route.isHidden = hidden;
        await routes.save(route);
        await this.recordAction(
          manager,
          actorId,
          hidden ? "route.hidden" : "route.unhidden",
          "route",
          routeId,
          { isHidden: hidden },
        );
      }

      return { id: route.id, isHidden: route.isHidden };
    });
  }

  async deleteComment(commentId: number, actorId: number): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const comments = manager.getRepository(RouteCommentEntity);
      const comment = await comments.findOneBy({ id: commentId });

      if (!comment) {
        throw new NotFoundException("Комментарий не найден.");
      }

      await comments.delete({ id: commentId });
      await this.recordAction(
        manager,
        actorId,
        "comment.deleted",
        "comment",
        commentId,
        { routeId: comment.routeId, authorId: comment.authorId },
      );
    });
  }

  private async recordAction(
    manager: EntityManager,
    actorId: number,
    action: string,
    targetType: string,
    targetId: number,
    details: Record<string, unknown>,
  ): Promise<void> {
    const repository = manager.getRepository(AdminActionEntity);
    await repository.save(
      repository.create({
        actorId,
        action,
        targetType,
        targetId,
        details,
      }),
    );
  }
}
