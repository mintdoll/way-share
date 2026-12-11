import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Body,
  Patch,
  Req,
  StreamableFile,
  UseGuards,
} from "@nestjs/common";
import {
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiParam,
  ApiTags,
} from "@nestjs/swagger";
import { UserResponseDto } from "./dto/user-response.dto";
import type { UserRecord } from "./user.types";
import { UsersService } from "./users.service";
import { ApiBearerAuth } from "@nestjs/swagger";
import type { AuthenticatedRequest } from "../auth/jwt-auth.guard";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { UpdateProfileDto } from "./dto/update-profile.dto";

@ApiTags("Пользователи")
@Controller("users")
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOkResponse({
    description: "Список пользователей",
    type: UserResponseDto,
    isArray: true,
  })
  findAll(): Promise<UserRecord[]> {
    return this.usersService.findAll();
  }

  @Get(":id/avatar")
  async getAvatar(
    @Param("id", ParseIntPipe) id: number,
  ): Promise<StreamableFile> {
    const avatar = await this.usersService.getAvatar(id);

    return new StreamableFile(avatar.data, {
      type: avatar.mimeType,
    });
  }

  @Get(":id")
  @ApiParam({ name: "id", example: 1 })
  @ApiOkResponse({
    description: "Пользователь найден",
    type: UserResponseDto,
  })
  @ApiNotFoundResponse({ description: "Пользователь не найден" })
  findOne(@Param("id", ParseIntPipe) id: number): Promise<UserRecord> {
    return this.usersService.findOne(id);
  }

    @Patch("me")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth("access-token")
  updateMe(
    @Body() dto: UpdateProfileDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<UserRecord> {
    return this.usersService.updateProfile(request.user.sub, dto);
  }

}