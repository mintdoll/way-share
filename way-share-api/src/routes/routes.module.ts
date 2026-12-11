import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { TypeOrmModule } from "@nestjs/typeorm";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { RouteEntity } from "./route.entity";
import { RoutePointEntity } from "./route-point.entity";
import { RoutesController } from "./routes.controller";
import { RoutesService } from "./routes.service";
import { UserEntity } from "../users/user.entity";
import { OptionalJwtAuthGuard } from "../auth/jwt-auth.guard";
import { AdminActionEntity } from "../admin/admin-action.entity";
import { FollowEntity } from "../follows/follow.entity";

@Module({
  imports: [
    JwtModule.register({}),
    TypeOrmModule.forFeature([
      RouteEntity,
      RoutePointEntity,
      UserEntity,
      AdminActionEntity,
      FollowEntity,
    ]),
  ],
  controllers: [RoutesController],
  providers: [RoutesService, JwtAuthGuard, OptionalJwtAuthGuard],
  exports: [RoutesService],
})
export class RoutesModule {}