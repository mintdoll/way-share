import { ApiProperty } from "@nestjs/swagger";

export class UserResponseDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: "anna" })
  username!: string;

  @ApiProperty({ example: "Анна Смирнова" })
  displayName!: string;

  @ApiProperty({ example: "Люблю прогулки и новые маршруты." })
  bio!: string;

  @ApiProperty({ example: "" })
  avatarUrl!: string;
}