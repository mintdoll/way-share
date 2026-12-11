import { ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from "class-validator";

export class UpdateProfileDto {
  @ApiPropertyOptional({ example: "arina_25" })
  @IsOptional()
  @IsString()
  @Matches(/^[a-zA-Z0-9._-]{3,30}$/)
  username?: string;

  @ApiPropertyOptional({ example: "Арина Бутакова" })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  displayName?: string;

  @ApiPropertyOptional({ example: "Люблю прогулки и новые маршруты." })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  bio?: string;

  @ApiPropertyOptional({
    description: "Изображение JPG, PNG или WebP в формате data URL",
  })
  @IsOptional()
  @IsString()
  avatarDataUrl?: string;
}