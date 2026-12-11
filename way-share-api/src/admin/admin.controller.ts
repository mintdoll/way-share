import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import type { AuthenticatedRequest } from "../auth/jwt-auth.guard";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { ModerationStateDto } from "./dto/moderation-state.dto";
import { AdminRoleGuard } from "./admin-role.guard";
import { AdminService } from "./admin.service";

@ApiTags("Администрирование")
@ApiBearerAuth("access-token")
@UseGuards(JwtAuthGuard, AdminRoleGuard)
@Controller("admin")
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get("users")
  getUsers() {
    return this.admin.findUsers();
  }

  @Get("routes")
  getRoutes(@Req() request: AuthenticatedRequest) {
    return this.admin.findRoutes(request.user);
  }

  @Get("actions")
  getActions() {
    return this.admin.findActions();
  }

  @Patch("users/:id/block")
  setUserBlocked(
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: ModerationStateDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.admin.setUserBlocked(id, dto.value, request.user.sub);
  }

  @Delete("users/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteUser(
    @Param("id", ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ): Promise<void> {
    return this.admin.deleteUser(id, request.user.sub);
  }

  @Patch("routes/:id/hide")
  setRouteHidden(
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: ModerationStateDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.admin.setRouteHidden(id, dto.value, request.user.sub);
  }

  @Delete("routes/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteRoute(
    @Param("id", ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ): Promise<void> {
    return this.admin.deleteRoute(id, request.user);
  }

  @Delete("comments/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteComment(
    @Param("id", ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ): Promise<void> {
    return this.admin.deleteComment(id, request.user.sub);
  }
}
