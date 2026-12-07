import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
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

}