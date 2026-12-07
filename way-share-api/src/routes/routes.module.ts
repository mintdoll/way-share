import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { TypeOrmModule } from "@nestjs/typeorm";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { RouteEntity } from "./route.entity";
import { RoutePointEntity } from "./route-point.entity";
import { RoutesController } from "./routes.controller";
import { RoutesService } from "./routes.service";

@Module({
  imports: [
    JwtModule.register({}),
    TypeOrmModule.forFeature([RouteEntity, RoutePointEntity]),
  ],
  controllers: [RoutesController],
  providers: [RoutesService, JwtAuthGuard],
})
export class RoutesModule {}