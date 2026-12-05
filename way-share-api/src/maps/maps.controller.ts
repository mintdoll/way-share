import { BadRequestException, Controller, Get, Query } from "@nestjs/common";
import { MapsService } from "./maps.service";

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
}