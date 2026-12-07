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
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiBearerAuth
} from "@nestjs/swagger";
import { CreateRouteDto } from "./dto/create-route.dto";
import { UpdateRouteDto } from "./dto/update-route.dto";
import type { RouteRecord } from "./route.types";
import { RoutesService } from "./routes.service";
import type { AuthenticatedRequest } from "../auth/jwt-auth.guard";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";


@ApiTags("Маршруты")
@Controller("routes")
export class RoutesController {
  constructor(private readonly routesService: RoutesService) {}

  @Get()
  @ApiOkResponse({ description: "Список маршрутов" })
  findAll(): Promise<RouteRecord[]> {
    return this.routesService.findAll();
  }

  @Get(":id")
  @ApiOkResponse({ description: "Маршрут найден" })
  @ApiNotFoundResponse({ description: "Маршрут не найден" })
  findOne(@Param("id", ParseIntPipe) id: number): Promise<RouteRecord> {
    return this.routesService.findOne(id);
  }

    @Post()
  @ApiCreatedResponse({ description: "Маршрут создан" })
  @ApiBadRequestResponse({ description: "Поля маршрута не прошли проверку" })
  @ApiBearerAuth("access-token")
  @UseGuards(JwtAuthGuard)
  create(
    @Body() dto: CreateRouteDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<RouteRecord> {
    return this.routesService.create(dto, request.user);
  }

  @Patch(":id")
  @ApiOkResponse({ description: "Маршрут обновлён" })
  @ApiBadRequestResponse({ description: "Поля маршрута не прошли проверку" })
  @ApiNotFoundResponse({ description: "Маршрут не найден" })
  @ApiBearerAuth("access-token")
  @UseGuards(JwtAuthGuard)
  update(
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: UpdateRouteDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<RouteRecord> {
    return this.routesService.update(id, dto, request.user);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: "Маршрут удалён" })
  @ApiNotFoundResponse({ description: "Маршрут не найден" })
  @ApiBearerAuth("access-token")
  @UseGuards(JwtAuthGuard)
  remove(
    @Param("id", ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ): Promise<void> {
    return this.routesService.remove(id, request.user);
  }
}