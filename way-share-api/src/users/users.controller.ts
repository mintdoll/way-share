import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
} from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiParam,
  ApiTags,
} from "@nestjs/swagger";
import { CreateUserDto } from "./dto/create-user.dto";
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
  findAll(): UserRecord[] {
    return this.usersService.findAll();
  }

  @Get(":id")
  @ApiParam({ name: "id", example: 1 })
  @ApiOkResponse({
    description: "Пользователь найден",
    type: UserResponseDto,
  })
  @ApiNotFoundResponse({ description: "Пользователь не найден" })
  findOne(@Param("id", ParseIntPipe) id: number): UserRecord {
    return this.usersService.findOne(id);
  }

  @Post()
  @ApiCreatedResponse({
    description: "Пользователь создан",
    type: UserResponseDto,
  })
  @ApiBadRequestResponse({ description: "Данные не прошли проверку" })
  create(@Body() dto: CreateUserDto): UserRecord {
    return this.usersService.create(dto);
  }
}