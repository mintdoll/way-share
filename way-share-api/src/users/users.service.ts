import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { UserEntity } from "./user.entity";
import type { UserRecord } from "./user.types";

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly users: Repository<UserEntity>,
  ) {}

  async findAll(): Promise<UserRecord[]> {
    const users = await this.users.find({ order: { id: "ASC" } });
    return users.map((user) => this.toRecord(user));
  }

  async findOne(id: number): Promise<UserRecord> {
    const user = await this.users.findOneBy({ id });

    if (!user) {
      throw new NotFoundException(`Пользователь с id=${id} не найден.`);
    }

    return this.toRecord(user);
  }

  private toRecord(user: UserEntity): UserRecord {
    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      bio: user.bio,
      avatarUrl: user.avatarUrl,
    };
  }
}