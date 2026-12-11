import { ApiProperty } from "@nestjs/swagger";
import { ArrayMaxSize, ArrayMinSize, IsArray, ValidateNested } from "class-validator";
import { Type } from "class-transformer";
import { CoordinatesDto } from "../../routes/dto/coordinates.dto";

export class RouteRequestDto {
  @ApiProperty({ type: () => CoordinatesDto, isArray: true, minItems: 2, maxItems: 20 })
  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => CoordinatesDto)
  points!: CoordinatesDto[];
}
