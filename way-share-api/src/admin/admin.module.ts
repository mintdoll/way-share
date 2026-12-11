import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AuthSessionEntity } from "../auth/auth-session.entity";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { RoutesModule } from "../routes/routes.module";
import { RouteEntity } from "../routes/route.entity";
import { RouteCommentEntity } from "../social/route-comment.entity";
import { UserEntity } from "../users/user.entity";
import { AdminActionEntity } from "./admin-action.entity";
import { AdminController } from "./admin.controller";
import { AdminRoleGuard } from "./admin-role.guard";
import { AdminService } from "./admin.service";

@Module({
  imports: [
    JwtModule.register({}),
    TypeOrmModule.forFeature([
      UserEntity,
      RouteEntity,
      RouteCommentEntity,
      AdminActionEntity,
      AuthSessionEntity,
    ]),
    RoutesModule,
  ],
  controllers: [AdminController],
  providers: [AdminService, JwtAuthGuard, AdminRoleGuard],
})
export class AdminModule {}
