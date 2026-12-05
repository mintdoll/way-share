import { Injectable, NotFoundException } from "@nestjs/common";
import { CreateUserDto } from "./dto/create-user.dto";
import type { UserRecord } from "./user.types";

@Injectable()
export class UsersService {
  private readonly users: UserRecord[] = [
    {
      id: 1,
      username: "anna",
      displayName: "Анна Смирнова",
      bio: "Люблю прогулки, интересные места и новые маршруты.",
      avatarUrl: "",
    },
    {
      id: 2,
      username: "maria",
      displayName: "Мария Иванова",
      bio: "Ищу красивые места и делюсь маршрутами по городу.",
      avatarUrl: "",
    },
  ];

  findAll(): UserRecord[] {
    return this.users;
  }

  findOne(id: number): UserRecord {
    const user = this.users.find((item) => item.id === id);

    if (!user) {
      throw new NotFoundException(`Пользователь с id=${id} не найден.`);
    }

    return user;
  }

  create(dto: CreateUserDto): UserRecord {
    const nextId =
      this.users.reduce(
        (maximumId, user) => Math.max(maximumId, user.id),
        0,
      ) + 1;

    const user: UserRecord = {
      id: nextId,
      ...dto,
    };

    this.users.push(user);
    return user;
  }
}