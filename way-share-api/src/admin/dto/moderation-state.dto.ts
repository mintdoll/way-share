import { ApiProperty } from "@nestjs/swagger";
import { IsBoolean } from "class-validator";

export class ModerationStateDto {
  @ApiProperty({ example: true })
  @IsBoolean()
  value!: boolean;
}
