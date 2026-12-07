import { ApiProperty } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsDefined,
  IsIn,
  IsInt,
  IsString,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from "class-validator";
import { CoordinatesDto } from "./coordinates.dto";
import { CreateRoutePointDto } from "./create-route-point.dto";
import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional } from "class-validator";


export class CreateRouteDto {
    @ApiPropertyOptional({
    example: 1,
    minimum: 1,
    readOnly: true,
    description: "Определяется сервером из access-токена",
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  authorId?: number;

  @ApiProperty({ example: "Прогулка по центру" })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  title!: string;

  @ApiProperty({
    enum: ["walk", "food", "culture", "nature"],
    example: "walk",
  })
  @IsIn(["walk", "food", "culture", "nature"])
  category!: "walk" | "food" | "culture" | "nature";

  @ApiProperty({ example: "Иркутск" })
  @IsString()
  @MinLength(2)
  location!: string;

  @ApiProperty({ example: 500, minimum: 0 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  budget!: number;

  @ApiProperty({ example: 2, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  duration!: number;

  @ApiProperty({ example: "Прогуляйтесь по центральным улицам города." })
  @IsString()
  @MinLength(1)
  description!: string;

  @ApiProperty({
    enum: ["solo", "friends", "family"],
    example: "friends",
  })
  @IsIn(["solo", "friends", "family"])
  format!: "solo" | "friends" | "family";

  @ApiProperty({ example: true })
  @IsBoolean()
  isPublic!: boolean;

  @ApiProperty({ example: "/assets/images/center.jpg" })
  @IsString()
  photoUrl!: string;

  @ApiProperty({ example: "2026-12-02T08:00:00.000Z" })
  @IsDateString()
  publishedAt!: string;

  @ApiProperty({ type: () => CoordinatesDto, nullable: true })
  @IsDefined()
  @ValidateIf((_object, value) => value !== null)
  @ValidateNested()
  @Type(() => CoordinatesDto)
  coordinates!: CoordinatesDto | null;

  @ApiProperty({ type: () => CreateRoutePointDto, isArray: true })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateRoutePointDto)
  routePoints!: CreateRoutePointDto[];
}