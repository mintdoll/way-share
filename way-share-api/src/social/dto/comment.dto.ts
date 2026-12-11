import { ApiProperty } from "@nestjs/swagger";
import { IsString, MaxLength, MinLength } from "class-validator";

export class CommentDto {
  @ApiProperty({ example: "Красивый маршрут, особенно на закате!" })
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  body!: string;
}
