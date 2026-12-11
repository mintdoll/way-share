import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { MapsModule } from "./maps/maps.module";
import { RoutesModule } from "./routes/routes.module";
import { UsersModule } from "./users/users.module";
import { AuthModule } from "./auth/auth.module";
import { FollowsModule } from "./follows/follows.module";
import { SocialModule } from "./social/social.module";
import { AdminModule } from "./admin/admin.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const port = Number(configService.getOrThrow<string>("DB_PORT"));

        if (!Number.isInteger(port) || port < 1 || port > 65535) {
          throw new Error("DB_PORT must be a valid port number.");
        }

        return {
          type: "postgres" as const,
          host: configService.getOrThrow<string>("DB_HOST"),
          port,
          username: configService.getOrThrow<string>("DB_USER"),
          password: configService.getOrThrow<string>("DB_PASSWORD"),
          database: configService.getOrThrow<string>("DB_NAME"),
          autoLoadEntities: true,
          synchronize: false,
        };
      },
    }),
    MapsModule,
    RoutesModule,
    UsersModule,
    AuthModule,
    FollowsModule,
    SocialModule,
    AdminModule,
  ],
})
export class AppModule {}