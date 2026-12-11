import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import type {
  AuthenticatedRequest,
  OptionalAuthenticatedRequest,
} from "../auth/jwt-auth.guard";
import {
  JwtAuthGuard,
  OptionalJwtAuthGuard,
} from "../auth/jwt-auth.guard";
import { CommentDto } from "./dto/comment.dto";
import type {
  RouteCommentRecord,
  RouteEngagement,
} from "./social.types";
import { SocialService } from "./social.service";

@ApiTags("Взаимодействия с маршрутами")
@Controller("routes/:routeId")
export class SocialController {
  constructor(private readonly social: SocialService) {}

  @Get("engagement")
  @UseGuards(OptionalJwtAuthGuard)
  getEngagement(
    @Param("routeId", ParseIntPipe) routeId: number,
    @Req() request: OptionalAuthenticatedRequest,
  ): Promise<RouteEngagement> {
    return this.social.getEngagement(routeId, request.user);
  }

  @Post("like")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth("access-token")
  setLike(
    @Param("routeId", ParseIntPipe) routeId: number,
    @Req() request: AuthenticatedRequest,
  ): Promise<RouteEngagement> {
    return this.social.setLike(routeId, request.user, true);
  }

  @Delete("like")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth("access-token")
  setUnlike(
    @Param("routeId", ParseIntPipe) routeId: number,
    @Req() request: AuthenticatedRequest,
  ): Promise<RouteEngagement> {
    return this.social.setLike(routeId, request.user, false);
  }

  @Post("favorite")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth("access-token")
  setFavorite(
    @Param("routeId", ParseIntPipe) routeId: number,
    @Req() request: AuthenticatedRequest,
  ): Promise<RouteEngagement> {
    return this.social.setSaved(routeId, request.user, true);
  }

  @Delete("favorite")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth("access-token")
  setUnfavorite(
    @Param("routeId", ParseIntPipe) routeId: number,
    @Req() request: AuthenticatedRequest,
  ): Promise<RouteEngagement> {
    return this.social.setSaved(routeId, request.user, false);
  }

  @Get("comments")
  @UseGuards(OptionalJwtAuthGuard)
  getComments(
    @Param("routeId", ParseIntPipe) routeId: number,
    @Req() request: OptionalAuthenticatedRequest,
  ): Promise<RouteCommentRecord[]> {
    return this.social.getComments(routeId, request.user);
  }

  @Post("comments")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth("access-token")
  createComment(
    @Param("routeId", ParseIntPipe) routeId: number,
    @Body() dto: CommentDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<RouteCommentRecord> {
    return this.social.createComment(routeId, dto.body, request.user);
  }

  @Patch("comments/:commentId")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth("access-token")
  updateComment(
    @Param("routeId", ParseIntPipe) routeId: number,
    @Param("commentId", ParseIntPipe) commentId: number,
    @Body() dto: CommentDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<RouteCommentRecord> {
    return this.social.updateComment(
      routeId,
      commentId,
      dto.body,
      request.user,
    );
  }

  @Delete("comments/:commentId")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth("access-token")
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteComment(
    @Param("routeId", ParseIntPipe) routeId: number,
    @Param("commentId", ParseIntPipe) commentId: number,
    @Req() request: AuthenticatedRequest,
  ): Promise<void> {
    return this.social.deleteComment(routeId, commentId, request.user);
  }
}

@ApiTags("Избранное")
@Controller("favorites")
export class FavoritesController {
  constructor(private readonly social: SocialService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth("access-token")
  getFavorites(
    @Req() request: AuthenticatedRequest,
  ) {
    return this.social.getSavedRoutes(request.user);
  }
}
