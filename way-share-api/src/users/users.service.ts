import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { parseImageDataUrl } from "../common/image-data-url";
import { UpdateProfileDto } from "./dto/update-profile.dto";
import { UserEntity } from "./user.entity";
import type { UserRecord } from "./user.types";

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly users: Repository<UserEntity>,
  ) {}

  async findAll(): Promise<UserRecord[]> {
    const users = await this.users.find({
      where: { isBlocked: false },
      order: { id: "ASC" },
    });
    return users.map((user) => this.toRecord(user));
  }

  async findOne(id: number): Promise<UserRecord> {
    const user = await this.users.findOneBy({ id, isBlocked: false });

    if (!user) {
      throw new NotFoundException(`Пользователь с id=${id} не найден.`);
    }

    return this.toRecord(user);
  }

  async updateProfile(
    id: number,
    dto: UpdateProfileDto,
  ): Promise<UserRecord> {
    const user = await this.users.findOneBy({ id });

    if (!user) {
      throw new NotFoundException(`Пользователь с id=${id} не найден.`);
    }

    if (dto.username !== undefined) {
      const username = dto.username.trim().toLowerCase();
      const existingUser = await this.users
        .createQueryBuilder("user")
        .where("LOWER(user.username) = LOWER(:username)", { username })
        .andWhere("user.id <> :id", { id })
        .getOne();

      if (existingUser) {
        throw new ConflictException("Это имя пользователя уже занято.");
      }

      user.username = username;
    }

    if (dto.displayName !== undefined) {
      user.displayName = dto.displayName.trim();
    }

    if (dto.bio !== undefined) {
      user.bio = dto.bio.trim();
    }

    if (dto.avatarDataUrl !== undefined) {
      const avatar = parseImageDataUrl(dto.avatarDataUrl);
      user.avatarData = avatar.data;
      user.avatarMimeType = avatar.mimeType;
      user.avatarUrl = "";
    }

    return this.toRecord(await this.users.save(user));
  }

  async getAvatar(id: number): Promise<{ data: Buffer; mimeType: string }> {
    const user = await this.users
      .createQueryBuilder("user")
      .addSelect("user.avatarData")
      .where("user.id = :id", { id })
      .getOne();

    if (!user || user.isBlocked || !user.avatarData || !user.avatarMimeType) {
      throw new NotFoundException("Аватар пользователя не найден.");
    }

    return {
      data: user.avatarData,
      mimeType: user.avatarMimeType,
    };
  }

  private toRecord(user: UserEntity): UserRecord {
    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      bio: user.bio,
      avatarUrl: user.avatarMimeType
        ? `/users/${user.id}/avatar`
        : user.avatarUrl,
    };
  }
}