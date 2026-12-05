import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { MapsModule } from "./maps/maps.module";
import { RoutesModule } from './routes/routes.module';
import { UsersModule } from "./users/users.module";
@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), MapsModule, RoutesModule, UsersModule],
})
export class AppModule {}