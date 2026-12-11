import { ApiProperty } from "@nestjs/swagger";
import { Transform, Type } from "class-transformer";
import {
  IsArray,
  IsDefined,
  IsIn,
  IsInt,
  IsString,
  ArrayMaxSize,
  ArrayMinSize,
  Max,
  MaxLength,
  Matches,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from "class-validator";
import { CoordinatesDto } from "./coordinates.dto";
import { CreateRoutePointDto } from "./create-route-point.dto";
import { ROUTE_VISIBILITIES, type RouteVisibility } from "../route-visibility";

export class CreateRouteDto {
  @ApiProperty({ example: "Прогулка по центру" })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @Matches(/\S/)
  @MinLength(5)
  @MaxLength(80)
  title!: string;

  @ApiProperty({
    enum: ["walk", "food", "culture", "nature"],
    example: "walk",
  })
  @IsIn(["walk", "food", "culture", "nature"])
  category!: "walk" | "food" | "culture" | "nature";

  @ApiProperty({ example: "Иркутск" })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @Matches(/\S/)
  @MinLength(2)
  @MaxLength(255)
  location!: string;

  @ApiProperty({ example: 500, minimum: 0, maximum: 50000 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(50000)
  budget!: number;

  @ApiProperty({ example: 2, minimum: 1, maximum: 24 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(24)
  duration!: number;

  @ApiProperty({
    example: "Прогуляйтесь по центральным улицам города.",
    minLength: 20,
    maxLength: 500,
  })
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @MinLength(20)
  @MaxLength(500)
  @Matches(/\S/)
  description!: string;

  @ApiProperty({
    enum: ["solo", "friends", "family"],
    example: "friends",
  })
  @IsIn(["solo", "friends", "family"])
  format!: "solo" | "friends" | "family";

  @ApiProperty({ enum: ROUTE_VISIBILITIES, example: "public" })
  @IsIn(ROUTE_VISIBILITIES)
  visibility!: RouteVisibility;

  @ApiProperty({ example: "/assets/images/center.jpg" })
  @IsString()
  photoUrl!: string;

  @ApiProperty({ type: () => CoordinatesDto, nullable: true })
  @IsDefined()
  @ValidateIf((_object, value) => value !== null)
  @ValidateNested()
  @Type(() => CoordinatesDto)
  coordinates!: CoordinatesDto | null;

  @ApiProperty({ type: () => CreateRoutePointDto, isArray: true })
  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => CreateRoutePointDto)
  routePoints!: CreateRoutePointDto[];
}