import { BadRequestException, Body, Controller, Get, Post, Query } from "@nestjs/common";
import { MapsService } from "./maps.service";
import { RouteRequestDto } from "./dto/route-request.dto";
import { CoordinatesDto } from "../routes/dto/coordinates.dto";

@Controller("maps")
export class MapsController {
  constructor(private readonly mapsService: MapsService) {}

  @Get("search")
  search(@Query("text") text?: string) {
    if (!text || text.trim().length < 2) {
      throw new BadRequestException("Введите минимум два символа.");
    }

    return this.mapsService.searchAddresses(text.trim());
  }

  @Post("reverse-geocode")
  reverseGeocode(@Body() coordinates: CoordinatesDto) {
    return this.mapsService.reverseGeocodeCoordinates(coordinates);
  }

  @Post("route")
  buildWalkingRoute(@Body() dto: RouteRequestDto) {
    return this.mapsService.buildWalkingRoute(dto.points);
  }
}
