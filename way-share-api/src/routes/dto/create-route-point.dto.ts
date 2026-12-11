import { ApiProperty } from "@nestjs/swagger";
import { Transform, Type } from "class-transformer";
import {
  IsDefined,
  Matches,
  IsString,
  MinLength,
  ValidateNested,
} from "class-validator";
import { CoordinatesDto } from "./coordinates.dto";

export class CreateRoutePointDto {
  @ApiProperty({ example: "Площадь Ленина" })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @Matches(/\S/)
  @MinLength(2)
  address!: string;

  @ApiProperty({ type: () => CoordinatesDto })
  @IsDefined()
  @ValidateNested()
  @Type(() => CoordinatesDto)
  coordinates!: CoordinatesDto;
}