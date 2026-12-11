import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
} from "@nestjs/swagger";
import type { AuthenticatedRequest } from "../auth/jwt-auth.guard";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import type { FollowRecord } from "./follow.types";
import { FollowsService } from "./follows.service";

@ApiTags("Подписки")
@Controller("follows")
export class FollowsController {
  constructor(private readonly followsService: FollowsService) {}

  @Get()
  @ApiOkResponse({ description: "Список подписок" })
  findAll(): Promise<FollowRecord[]> {
    return this.followsService.findAll();
  }

  @Post(":followedId")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth("access-token")
  @ApiCreatedResponse({ description: "Подписка создана" })
  follow(
    @Param("followedId", ParseIntPipe) followedId: number,
    @Req() request: AuthenticatedRequest,
  ): Promise<FollowRecord> {
    return this.followsService.follow(request.user.sub, followedId);
  }

  @Delete(":followedId")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth("access-token")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: "Подписка удалена" })
  unfollow(
    @Param("followedId", ParseIntPipe) followedId: number,
    @Req() request: AuthenticatedRequest,
  ): Promise<void> {
    return this.followsService.unfollow(request.user.sub, followedId);
  }
}
