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
} from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from "@nestjs/swagger";
import { CreateRouteDto } from "./dto/create-route.dto";
import { UpdateRouteDto } from "./dto/update-route.dto";
import type { RouteRecord } from "./route.types";
import { RoutesService } from "./routes.service";

@ApiTags("Маршруты")
@Controller("routes")
export class RoutesController {
  constructor(private readonly routesService: RoutesService) {}

  @Get()
  @ApiOkResponse({ description: "Список маршрутов" })
  findAll(): RouteRecord[] {
    return this.routesService.findAll();
  }

  @Get(":id")
  @ApiOkResponse({ description: "Маршрут найден" })
  @ApiNotFoundResponse({ description: "Маршрут не найден" })
  findOne(@Param("id", ParseIntPipe) id: number): RouteRecord {
    return this.routesService.findOne(id);
  }

  @Post()
  @ApiCreatedResponse({ description: "Маршрут создан" })
  @ApiBadRequestResponse({ description: "Поля маршрута не прошли проверку" })
  create(@Body() dto: CreateRouteDto): RouteRecord {
    return this.routesService.create(dto);
  }

  @Patch(":id")
  @ApiOkResponse({ description: "Маршрут обновлён" })
  @ApiBadRequestResponse({ description: "Поля маршрута не прошли проверку" })
  @ApiNotFoundResponse({ description: "Маршрут не найден" })
  update(
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: UpdateRouteDto,
  ): RouteRecord {
    return this.routesService.update(id, dto);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: "Маршрут удалён" })
  @ApiNotFoundResponse({ description: "Маршрут не найден" })
  remove(@Param("id", ParseIntPipe) id: number): void {
    this.routesService.remove(id);
  }
}