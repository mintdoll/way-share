import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { TypeOrmModule } from "@nestjs/typeorm";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { UserEntity } from "../users/user.entity";
import { FollowEntity } from "./follow.entity";
import { FollowsController } from "./follows.controller";
import { FollowsService } from "./follows.service";

@Module({
  imports: [
    JwtModule.register({}),
    TypeOrmModule.forFeature([FollowEntity, UserEntity]),
  ],
  controllers: [FollowsController],
  providers: [FollowsService, JwtAuthGuard],
})
export class FollowsModule {}
