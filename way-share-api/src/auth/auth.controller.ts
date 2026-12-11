import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Res,
  UnauthorizedException,
  Req,
  UseGuards,
  Get
} from "@nestjs/common";
import { ApiCreatedResponse, ApiOkResponse, ApiTags } from "@nestjs/swagger";
import type { Response } from "express";
import { randomBytes } from "node:crypto";
import { AuthService } from "./auth.service";
import { LoginDto } from "./dto/login.dto";
import { RegisterDto } from "./dto/register.dto";
import {ApiHeader, ApiNoContentResponse, ApiBearerAuth} from "@nestjs/swagger";
import { CsrfGuard } from "./csrf.guard";
import type { Request} from "express";
import type { AuthenticatedRequest } from "./jwt-auth.guard";
import { JwtAuthGuard } from "./jwt-auth.guard";

const cookieSecure =
  process.env.COOKIE_SECURE === "true" ||
  (process.env.COOKIE_SECURE !== "false" &&
    process.env.NODE_ENV === "production");

const COOKIE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

@ApiTags("Авторизация")
@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

    @Get("me")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth("access-token")
  @ApiOkResponse({ description: "Текущий пользователь" })
  me(@Req() request: AuthenticatedRequest) {
    return {
      id: request.user.sub,
      role: request.user.role,
    };
  }
  @Post("register")
  @ApiCreatedResponse({ description: "Аккаунт создан" })
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { refreshToken, ...result } = await this.authService.register(dto);
    const csrfToken = this.setCookies(response, refreshToken);

    return { ...result, csrfToken };
  }

  @Post("login")
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: "Вход выполнен" })
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { refreshToken, ...result } = await this.authService.login(dto);
    const csrfToken = this.setCookies(response, refreshToken);

    return { ...result, csrfToken };
  }

    @Post("refresh")
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.OK)
  @ApiHeader({
    name: "x-csrf-token",
    description: "CSRF-токен из ответа login, register или refresh",
    required: true,
  })
  @ApiOkResponse({ description: "Токены обновлены" })
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const refreshToken = request.cookies?.refresh_token;

    if (typeof refreshToken !== "string") {
      throw new UnauthorizedException("Refresh-токен отсутствует.");
    }

    const { refreshToken: rotatedToken, ...result } =
      await this.authService.refresh(refreshToken);
    const csrfToken = this.setCookies(response, rotatedToken);

    return { ...result, csrfToken };
  }

  @Post("logout")
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiHeader({
    name: "x-csrf-token",
    description: "CSRF-токен из ответа login, register или refresh",
    required: true,
  })
  @ApiNoContentResponse({ description: "Выход выполнен" })
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const refreshToken = request.cookies?.refresh_token;

    await this.authService.logout(
      typeof refreshToken === "string" ? refreshToken : undefined,
    );
    this.clearCookies(response);
  }

    private clearCookies(response: Response): void {
    const options = {
      path: "/auth",
      sameSite: "strict" as const,
      secure: cookieSecure,
    };

    response.clearCookie("refresh_token", {
      ...options,
      httpOnly: true,
    });
    response.clearCookie("csrf_token", {
      ...options,
      path: "/auth",
      httpOnly: false,
    });
    response.clearCookie("csrf_token", {
      ...options,
      path: "/",
      httpOnly: false,
    });
  }

  private setCookies(response: Response, refreshToken: string): string {
    const csrfToken = randomBytes(32).toString("hex");
    const options = {
      path: "/auth",
      sameSite: "strict" as const,
      secure: cookieSecure,
      maxAge: COOKIE_MAX_AGE,
    };

    response.cookie("refresh_token", refreshToken, {
      ...options,
      httpOnly: true,
    });
    response.clearCookie("csrf_token", {
      ...options,
      httpOnly: false,
    });
    response.cookie("csrf_token", csrfToken, {
      ...options,
      path: "/",
      httpOnly: false,
    });

    return csrfToken;
  }
}
