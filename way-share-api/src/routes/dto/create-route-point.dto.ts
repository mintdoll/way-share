import { ApiProperty } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  IsDefined,
  IsString,
  MinLength,
  ValidateNested,
} from "class-validator";
import { CoordinatesDto } from "./coordinates.dto";

export class CreateRoutePointDto {
  @ApiProperty({ example: "Площадь Ленина" })
  @IsString()
  @MinLength(2)
  address!: string;

  @ApiProperty({ type: () => CoordinatesDto })
  @IsDefined()
  @ValidateNested()
  @Type(() => CoordinatesDto)
  coordinates!: CoordinatesDto;
}