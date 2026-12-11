import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { TypeOrmModule } from "@nestjs/typeorm";
import { JwtAuthGuard, OptionalJwtAuthGuard } from "../auth/jwt-auth.guard";
import { RoutesModule } from "../routes/routes.module";
import { RouteEntity } from "../routes/route.entity";
import { UserEntity } from "../users/user.entity";
import { RouteCommentEntity } from "./route-comment.entity";
import { RouteLikeEntity } from "./route-like.entity";
import { SavedRouteEntity } from "./saved-route.entity";
import {
  FavoritesController,
  SocialController,
} from "./social.controller";
import { SocialService } from "./social.service";

@Module({
  imports: [
    JwtModule.register({}),
    TypeOrmModule.forFeature([
      RouteLikeEntity,
      SavedRouteEntity,
      RouteCommentEntity,
      RouteEntity,
      UserEntity,
    ]),
    RoutesModule,
  ],
  controllers: [SocialController, FavoritesController],
  providers: [SocialService, JwtAuthGuard, OptionalJwtAuthGuard],
  exports: [SocialService],
})
export class SocialModule {}
