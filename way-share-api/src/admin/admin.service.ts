import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, EntityManager, In, IsNull, Repository } from "typeorm";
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
  actorDisplayName: string;
  action: string;
  targetType: string;
  targetId: number;
  targetLabel: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export type AdminRouteRecord = RouteRecord & {
  authorUsername: string;
  authorDisplayName: string;
};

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

  async findRoutes(actor: AccessTokenPayload): Promise<AdminRouteRecord[]> {
    const routes = await this.routesService.findAll(actor);
    const authorIds = [...new Set(routes.map((route) => route.authorId))];
    const authors = authorIds.length
      ? await this.users.findBy({ id: In(authorIds) })
      : [];
    const authorsById = new Map(authors.map((user) => [user.id, user]));

    return routes.map((route) => {
      const author = authorsById.get(route.authorId);
      return {
        ...route,
        authorUsername: author?.username ?? `user-${route.authorId}`,
        authorDisplayName: author?.displayName ?? "Удалённый пользователь",
      };
    });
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

    const routeIds = [
      ...new Set([
        ...actions
          .filter((item) => item.targetType === "route")
          .map((item) => item.targetId),
        ...actions
          .map((item) => item.details.routeId)
          .filter((id): id is number => typeof id === "number"),
      ]),
    ];
    const commentIds = actions
      .filter((item) => item.targetType === "comment")
      .map((item) => item.targetId);
    const [routes, comments] = await Promise.all([
      routeIds.length
        ? this.dataSource.getRepository(RouteEntity).findBy({ id: In(routeIds) })
        : Promise.resolve([]),
      commentIds.length
        ? this.comments.find({
            where: { id: In(commentIds) },
            relations: { author: true },
          })
        : Promise.resolve([]),
    ]);

    const userIds = [
      ...new Set([
        ...actions
          .filter((item) => item.targetType === "user")
          .map((item) => item.targetId),
        ...routes.map((route) => route.authorId),
        ...comments.map((comment) => comment.authorId),
        ...actions
          .map((item) => item.details.authorId)
          .filter((id): id is number => typeof id === "number"),
      ]),
    ];
    const users = userIds.length
      ? await this.users.findBy({ id: In(userIds) })
      : [];
    const usersById = new Map(users.map((user) => [user.id, user]));
    const routesById = new Map(routes.map((route) => [route.id, route]));
    const commentsById = new Map(comments.map((comment) => [comment.id, comment]));

    return actions.map((item) => {
      const targetUser =
        item.targetType === "user" ? usersById.get(item.targetId) : undefined;
      const deletedUsername = item.details.username;
      const targetRoute =
        item.targetType === "route" ? routesById.get(item.targetId) : undefined;
      const routeAuthor = targetRoute
        ? usersById.get(targetRoute.authorId)
        : undefined;
      const deletedRouteTitle = item.details.title;
      const targetComment =
        item.targetType === "comment"
          ? commentsById.get(item.targetId)
          : undefined;
      const commentAuthor = targetComment
        ? usersById.get(targetComment.authorId)
        : typeof item.details.authorId === "number"
          ? usersById.get(item.details.authorId)
          : undefined;
      const routeId =
        targetComment?.routeId ??
        (typeof item.details.routeId === "number" ? item.details.routeId : null);
      const targetLabel =
        item.targetType === "user"
          ? targetUser
            ? `Пользователь: ${targetUser.displayName} (@${targetUser.username}), ID ${item.targetId}`
            : typeof deletedUsername === "string"
              ? `Удалённый пользователь @${deletedUsername}, ID ${item.targetId}`
              : `Пользователь, ID ${item.targetId}`
          : item.targetType === "route"
            ? targetRoute
              ? `Маршрут «${targetRoute.title}»${routeAuthor ? ` автора ${routeAuthor.displayName} (@${routeAuthor.username})` : ""}, ID ${item.targetId}`
              : typeof deletedRouteTitle === "string"
                ? `Удалённый маршрут «${deletedRouteTitle}», ID ${item.targetId}`
                : `Маршрут, ID ${item.targetId}`
            : item.targetType === "comment"
              ? `Комментарий${commentAuthor ? ` пользователя ${commentAuthor.displayName} (@${commentAuthor.username})` : ""}${routeId ? ` к маршруту ID ${routeId}` : ""}, ID ${item.targetId}`
              : `${item.targetType}, ID ${item.targetId}`;

      return {
        id: item.id,
        actorId: item.actorId,
        actorUsername: item.actor.username,
        actorDisplayName: item.actor.displayName,
        action: item.action,
        targetType: item.targetType,
        targetId: item.targetId,
        targetLabel,
        details: item.details,
        createdAt: item.createdAt.toISOString(),
      };
    });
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
