import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import type { Request } from "express";
import { timingSafeEqual } from "node:crypto";

const ALLOWED_ORIGINS = new Set([
  "http://127.0.0.1:3000",
  "http://localhost:3000",
  "http://127.0.0.1:5173",
  "http://localhost:5173",
  "https://127.0.0.1:8443",
  "https://localhost:8443",
]);

@Injectable()
export class CsrfGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const origin = request.get("origin");

    if (!origin || !ALLOWED_ORIGINS.has(origin)) {
      throw new ForbiddenException("Недопустимый источник запроса.");
    }

    const cookieToken = request.cookies?.csrf_token;
    const headerToken = request.get("x-csrf-token");

    if (
      typeof cookieToken !== "string" ||
      typeof headerToken !== "string" ||
      headerToken.length === 0
    ) {
      throw new ForbiddenException("Отсутствует CSRF-токен.");
    }

    const cookieBuffer = Buffer.from(cookieToken, "utf8");
    const headerBuffer = Buffer.from(headerToken, "utf8");

    if (
      cookieBuffer.length !== headerBuffer.length ||
      !timingSafeEqual(cookieBuffer, headerBuffer)
    ) {
      throw new ForbiddenException("Некорректный CSRF-токен.");
    }

    return true;
  }
}