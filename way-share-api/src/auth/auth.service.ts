import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { InjectRepository } from "@nestjs/typeorm";
import * as bcrypt from "bcryptjs";
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { IsNull, QueryFailedError, Repository } from "typeorm";
import { AuthSessionEntity } from "./auth-session.entity";
import { LoginDto } from "./dto/login.dto";
import { RegisterDto } from "./dto/register.dto";
import { UserEntity } from "../users/user.entity";


const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;

type RefreshTokenPayload = {
  sub: number;
  sid: string;
  tokenUse: "refresh";
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly users: Repository<UserEntity>,
    @InjectRepository(AuthSessionEntity)
    private readonly sessions: Repository<AuthSessionEntity>,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(dto: RegisterDto) {
    if (Buffer.byteLength(dto.password, "utf8") > 72) {
      throw new ConflictException("Пароль слишком длинный.");
    }

    const email = dto.email.trim().toLowerCase();
    const username = dto.username.trim().toLowerCase();

    const existing = await this.users
      .createQueryBuilder("user")
      .where("LOWER(user.email) = LOWER(:email)", { email })
      .orWhere("LOWER(user.username) = LOWER(:username)", { username })
      .getOne();

    if (existing) {
      throw new ConflictException("Эта почта или имя пользователя уже заняты.");
    }

    try {
      const user = await this.users.save(
        this.users.create({
          email,
          username,
          passwordHash: await bcrypt.hash(dto.password, 12),
          displayName: dto.displayName.trim(),
          bio: dto.bio ?? "",
          avatarUrl: dto.avatarUrl ?? "",
          role: "user",
        }),
      );

      return this.createTokens(user);
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        throw new ConflictException("Эта почта или имя пользователя уже заняты.");
      }
      throw error;
    }
  }

  async login(dto: LoginDto) {
    const email = dto.email.trim().toLowerCase();

    const user = await this.users
      .createQueryBuilder("user")
      .addSelect("user.passwordHash")
      .where("LOWER(user.email) = LOWER(:email)", { email })
      .getOne();

    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException("Неверный email или пароль.");
    }

    if (user.isBlocked) {
      throw new ForbiddenException("Доступ к аккаунту заблокирован.");
    }

    return this.createTokens(user);
  }

    async refresh(refreshToken: string) {
    const payload = await this.verifyRefreshToken(refreshToken);

    const session = await this.sessions
      .createQueryBuilder("session")
      .addSelect("session.refreshTokenHash")
      .where("session.id = :sessionId", { sessionId: payload.sid })
      .andWhere("session.userId = :userId", { userId: payload.sub })
      .getOne();

    if (
      !session ||
      session.revokedAt ||
      session.expiresAt.getTime() <= Date.now()
    ) {
      throw new UnauthorizedException("Сессия истекла или отозвана.");
    }

    const storedHash = Buffer.from(session.refreshTokenHash.trim(), "hex");
    const providedHash = createHash("sha256").update(refreshToken).digest();

    if (
      storedHash.length !== providedHash.length ||
      !timingSafeEqual(storedHash, providedHash)
    ) {
      throw new UnauthorizedException("Недействительный токен обновления.");
    }

    const user = await this.users.findOneBy({ id: payload.sub });
    if (!user) {
      throw new UnauthorizedException("Пользователь не найден.");
    }

    if (user.isBlocked) {
      throw new ForbiddenException("Доступ к аккаунту заблокирован.");
    }

    const revokeResult = await this.sessions.update(
      { id: session.id, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );

    if (revokeResult.affected !== 1) {
      throw new UnauthorizedException("Сессия уже использована или отозвана.");
    }

    return this.createTokens(user);
  }

  async logout(refreshToken?: string): Promise<void> {
    if (!refreshToken) {
      return;
    }

    const refreshTokenHash = createHash("sha256")
      .update(refreshToken)
      .digest("hex");

    await this.sessions.update(
      { refreshTokenHash, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
  }

  private async verifyRefreshToken(
    refreshToken: string,
  ): Promise<RefreshTokenPayload> {
    const secret = this.config.getOrThrow<string>("JWT_REFRESH_SECRET");
    let payload: RefreshTokenPayload;

    try {
      payload = await this.jwt.verifyAsync<RefreshTokenPayload>(refreshToken, {
        secret,
      });
    } catch {
      throw new UnauthorizedException(
        "Недействительный или просроченный токен обновления.",
      );
    }

    if (
      !Number.isInteger(payload.sub) ||
      payload.sub <= 0 ||
      !UUID_PATTERN.test(payload.sid) ||
      payload.tokenUse !== "refresh"
    ) {
      throw new UnauthorizedException("Недействительный токен обновления.");
    }

    return payload;
  }

  private async createTokens(user: UserEntity) {
    const sessionId = randomUUID();
    const accessSecret =
      this.config.getOrThrow<string>("JWT_ACCESS_SECRET");
    const refreshSecret =
      this.config.getOrThrow<string>("JWT_REFRESH_SECRET");

    const accessToken = await this.jwt.signAsync(
      { sub: user.id, role: user.role, tokenUse: "access" },
      { secret: accessSecret, expiresIn: "15m" },
    );

    const refreshToken = await this.jwt.signAsync(
      { sub: user.id, sid: sessionId, tokenUse: "refresh" },
      { secret: refreshSecret, expiresIn: "7d" },
    );

    const refreshTokenHash = createHash("sha256")
      .update(refreshToken)
      .digest("hex");

    await this.sessions.save(
      this.sessions.create({
        id: sessionId,
        userId: user.id,
        refreshTokenHash,
        expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
        revokedAt: null,
      }),
    );

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        displayName: user.displayName,
        bio: user.bio,
        avatarUrl: user.avatarUrl,
        role: user.role,
      },
    };
  }

  private isUniqueViolation(error: unknown): boolean {
    if (!(error instanceof QueryFailedError)) {
      return false;
    }

    const driverError: unknown = error.driverError;

    return (
      typeof driverError === "object" &&
      driverError !== null &&
      "code" in driverError &&
      driverError.code === "23505"
    );
  }
}
