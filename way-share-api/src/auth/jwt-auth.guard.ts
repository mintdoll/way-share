import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { InjectRepository } from "@nestjs/typeorm";
import type { Request } from "express";
import { Repository } from "typeorm";
import { UserEntity } from "../users/user.entity";

export type AccessTokenPayload = {
  sub: number;
  role: "user" | "admin";
  tokenUse: "access";
};

export type AuthenticatedRequest = Request & {
  user: AccessTokenPayload;
};

export type OptionalAuthenticatedRequest = Request & {
  user?: AccessTokenPayload;
};

function isAccessTokenPayload(value: unknown): value is AccessTokenPayload {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const payload = value as Record<string, unknown>;

  return (
    typeof payload.sub === "number" &&
    Number.isInteger(payload.sub) &&
    (payload.role === "user" || payload.role === "admin") &&
    payload.tokenUse === "access"
  );
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    @InjectRepository(UserEntity)
    private readonly users: Repository<UserEntity>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.get("authorization");

    if (!authorization) {
      throw new UnauthorizedException("Требуется access-токен.");
    }

    const [scheme, token, ...extra] = authorization.trim().split(/\s+/);

    if (scheme.toLowerCase() !== "bearer" || !token || extra.length > 0) {
      throw new UnauthorizedException("Некорректный заголовок Authorization.");
    }

    const secret = this.config.getOrThrow<string>("JWT_ACCESS_SECRET");
    let payload: unknown;

    try {
      payload = await this.jwt.verifyAsync<Record<string, unknown>>(token, {
  secret,
});
    } catch {
      throw new UnauthorizedException("Access-токен недействителен или истёк.");
    }

    if (!isAccessTokenPayload(payload)) {
      throw new UnauthorizedException("Некорректный access-токен.");
    }

    const user = await this.users.findOneBy({ id: payload.sub });

    if (!user) {
      throw new UnauthorizedException("Пользователь не найден.");
    }

    if (user.isBlocked) {
      throw new UnauthorizedException("Доступ к аккаунту заблокирован.");
    }

    request.user = { ...payload, role: user.role };
    return true;
  }
}

@Injectable()
export class OptionalJwtAuthGuard extends JwtAuthGuard {
  constructor(
    jwt: JwtService,
    config: ConfigService,
    @InjectRepository(UserEntity)
    users: Repository<UserEntity>,
  ) {
    super(jwt, config, users);
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request =
      context.switchToHttp().getRequest<OptionalAuthenticatedRequest>();

    if (!request.get("authorization")) {
      return true;
    }

    return super.canActivate(context);
  }
}