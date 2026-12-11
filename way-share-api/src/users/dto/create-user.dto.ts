import { ApiProperty } from "@nestjs/swagger";
import {
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";

export class CreateUserDto {
  @ApiProperty({ example: "anna", minLength: 3, maxLength: 30 })
  @IsString()
  @MinLength(3)
  @MaxLength(30)
  username!: string;

  @ApiProperty({ example: "Анна Смирнова", minLength: 2, maxLength: 80 })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  displayName!: string;

  @ApiProperty({
    example: "Люблю прогулки и новые маршруты.",
    maxLength: 300,
  })
  @IsString()
  @MaxLength(300)
  bio!: string;

  @ApiProperty({ example: "" })
  @IsString()
  @MaxLength(500)
  avatarUrl!: string;
}