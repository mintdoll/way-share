import {
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class RegisterDto {
  @ApiProperty({ example: "user@example.com", format: "email" })
  // существующие валидаторы email

  @ApiProperty({ example: "arina_25" })
  // существующие валидаторы username

  @ApiProperty({ minLength: 12, maxLength: 72, writeOnly: true })
  // существующие валидаторы password

  @ApiProperty({ example: "Арина Бутакова" })
  // существующие валидаторы displayName

  @ApiPropertyOptional({ maxLength: 300 })
  // существующие валидаторы bio

  @ApiPropertyOptional({ maxLength: 500 })
  // существующие валидаторы avatarUrl


  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsString()
  @Matches(/^[a-zA-Z0-9._-]{3,30}$/, {
    message:
      "Имя пользователя должно содержать от 3 до 30 латинских букв, цифр, точек, дефисов или подчёркиваний.",
  })
  username!: string;

  @IsString()
  @MinLength(12)
  @MaxLength(72)
  password!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(80)
  displayName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  bio?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  avatarUrl?: string;
}
