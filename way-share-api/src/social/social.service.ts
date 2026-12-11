import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import type { AccessTokenPayload } from "../auth/jwt-auth.guard";
import type { RouteEntity } from "../routes/route.entity";
import { RouteRecord } from "../routes/route.types";
import { RoutesService } from "../routes/routes.service";
import { RouteCommentEntity } from "./route-comment.entity";
import { RouteLikeEntity } from "./route-like.entity";
import { SavedRouteEntity } from "./saved-route.entity";
import type {
  RouteCommentRecord,
  RouteEngagement,
} from "./social.types";

@Injectable()
export class SocialService {
  constructor(
    @InjectRepository(RouteLikeEntity)
    private readonly likes: Repository<RouteLikeEntity>,
    @InjectRepository(SavedRouteEntity)
    private readonly savedRoutes: Repository<SavedRouteEntity>,
    @InjectRepository(RouteCommentEntity)
    private readonly comments: Repository<RouteCommentEntity>,
    private readonly routesService: RoutesService,
  ) {}

  async getEngagement(
    routeId: number,
    actor?: AccessTokenPayload,
  ): Promise<RouteEngagement> {
    await this.assertRouteReadable(routeId, actor);

    const [likesCount, commentsCount, currentLike, currentSave] =
      await Promise.all([
        this.likes.countBy({ routeId }),
        this.comments.countBy({ routeId }),
        actor
          ? this.likes.findOneBy({ routeId, userId: actor.sub })
          : Promise.resolve(null),
        actor
          ? this.savedRoutes.findOneBy({ routeId, userId: actor.sub })
          : Promise.resolve(null),
      ]);

    return {
      likesCount,
      commentsCount,
      isLiked: currentLike !== null,
      isSaved: currentSave !== null,
    };
  }

  async setLike(
    routeId: number,
    actor: AccessTokenPayload,
    liked: boolean,
  ): Promise<RouteEngagement> {
    await this.assertRouteReadable(routeId, actor);

    if (liked) {
      await this.likes
        .createQueryBuilder()
        .insert()
        .values({ routeId, userId: actor.sub })
        .orIgnore()
        .execute();
    } else {
      await this.likes.delete({ routeId, userId: actor.sub });
    }

    return this.getEngagement(routeId, actor);
  }

  async setSaved(
    routeId: number,
    actor: AccessTokenPayload,
    saved: boolean,
  ): Promise<RouteEngagement> {
    await this.assertRouteReadable(routeId, actor);

    if (saved) {
      await this.savedRoutes
        .createQueryBuilder()
        .insert()
        .values({ routeId, userId: actor.sub })
        .orIgnore()
        .execute();
    } else {
      await this.savedRoutes.delete({ routeId, userId: actor.sub });
    }

    return this.getEngagement(routeId, actor);
  }

  async getSavedRoutes(actor: AccessTokenPayload): Promise<RouteRecord[]> {
    const saved = await this.savedRoutes.find({
      where: { userId: actor.sub },
      order: { createdAt: "DESC" },
    });
    const visibleRoutes: RouteRecord[] = [];

    for (const item of saved) {
      try {
        visibleRoutes.push(await this.routesService.findOne(item.routeId, actor));
      } catch (error) {
        if (!(error instanceof NotFoundException)) {
          throw error;
        }
      }
    }

    return visibleRoutes;
  }

  async getComments(
    routeId: number,
    actor?: AccessTokenPayload,
  ): Promise<RouteCommentRecord[]> {
    await this.assertRouteReadable(routeId, actor);

    const comments = await this.comments.find({
      where: { routeId },
      relations: { author: true },
      order: { createdAt: "ASC", id: "ASC" },
    });

    return comments.map((comment) => this.toCommentRecord(comment));
  }

  async createComment(
    routeId: number,
    body: string,
    actor: AccessTokenPayload,
  ): Promise<RouteCommentRecord> {
    await this.assertRouteReadable(routeId, actor);
    const normalizedBody = body.trim();

    if (!normalizedBody) {
      throw new BadRequestException("Комментарий не может быть пустым.");
    }

    const comment = await this.comments.save(
      this.comments.create({
        routeId,
        authorId: actor.sub,
        body: normalizedBody,
      }),
    );

    return this.getCommentRecord(comment.id);
  }

  async updateComment(
    routeId: number,
    commentId: number,
    body: string,
    actor: AccessTokenPayload,
  ): Promise<RouteCommentRecord> {
    await this.assertRouteReadable(routeId, actor);
    const comment = await this.comments.findOneBy({ id: commentId, routeId });

    if (!comment) {
      throw new NotFoundException("Комментарий не найден.");
    }

    this.assertCanManageComment(comment, actor);
    const normalizedBody = body.trim();

    if (!normalizedBody) {
      throw new BadRequestException("Комментарий не может быть пустым.");
    }

    comment.body = normalizedBody;
    await this.comments.save(comment);
    return this.getCommentRecord(comment.id);
  }

  async deleteComment(
    routeId: number,
    commentId: number,
    actor: AccessTokenPayload,
  ): Promise<void> {
    await this.assertRouteReadable(routeId, actor);
    const comment = await this.comments.findOneBy({ id: commentId, routeId });

    if (!comment) {
      throw new NotFoundException("Комментарий не найден.");
    }

    this.assertCanManageComment(comment, actor);
    await this.comments.delete({ id: commentId });
  }

  async findComment(commentId: number): Promise<RouteCommentEntity> {
    const comment = await this.comments.findOneBy({ id: commentId });

    if (!comment) {
      throw new NotFoundException("Комментарий не найден.");
    }

    return comment;
  }

  private async assertRouteReadable(
    routeId: number,
    actor?: AccessTokenPayload,
  ): Promise<RouteEntity> {
    const route = await this.routesService.findEntity(routeId);
    await this.routesService.assertCanRead(route, actor);
    return route;
  }

  private assertCanManageComment(
    comment: RouteCommentEntity,
    actor: AccessTokenPayload,
  ): void {
    if (comment.authorId !== actor.sub) {
      throw new ForbiddenException(
        "Можно изменять и удалять только свой комментарий. Модерация выполняется через панель администратора.",
      );
    }
  }

  private async getCommentRecord(id: number): Promise<RouteCommentRecord> {
    const comment = await this.comments.findOne({
      where: { id },
      relations: { author: true },
    });

    if (!comment) {
      throw new NotFoundException("Комментарий не найден.");
    }

    return this.toCommentRecord(comment);
  }

  private toCommentRecord(comment: RouteCommentEntity): RouteCommentRecord {
    return {
      id: comment.id,
      routeId: comment.routeId,
      authorId: comment.authorId,
      author: {
        username: comment.author.username,
        displayName: comment.author.displayName,
      },
      body: comment.body,
      createdAt: comment.createdAt.toISOString(),
    };
  }
}
