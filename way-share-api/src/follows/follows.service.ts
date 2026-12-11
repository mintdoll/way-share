import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { QueryFailedError, Repository } from "typeorm";
import { UserEntity } from "../users/user.entity";
import { FollowEntity } from "./follow.entity";
import type { FollowRecord } from "./follow.types";

@Injectable()
export class FollowsService {
  constructor(
    @InjectRepository(FollowEntity)
    private readonly follows: Repository<FollowEntity>,
    @InjectRepository(UserEntity)
    private readonly users: Repository<UserEntity>,
  ) {}

  async findAll(): Promise<FollowRecord[]> {
    const records = await this.follows.find({ order: { id: "ASC" } });
    return records.map((record) => this.toRecord(record));
  }

  async follow(
    followerId: number,
    followedId: number,
  ): Promise<FollowRecord> {
    if (followedId < 1) {
      throw new BadRequestException("ID пользователя должен быть положительным.");
    }

    if (followerId === followedId) {
      throw new BadRequestException("Нельзя подписаться на самого себя.");
    }

    const followedUser = await this.users.findOneBy({ id: followedId });

    if (!followedUser || followedUser.isBlocked) {
      throw new NotFoundException(
        `Пользователь с id=${followedId} не найден.`,
      );
    }

    const existing = await this.follows.findOneBy({ followerId, followedId });

    if (existing) {
      throw new ConflictException("Вы уже подписаны на этого пользователя.");
    }

    try {
      const record = await this.follows.save(
        this.follows.create({ followerId, followedId }),
      );
      return this.toRecord(record);
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        throw new ConflictException("Вы уже подписаны на этого пользователя.");
      }

      throw error;
    }
  }

  async unfollow(followerId: number, followedId: number): Promise<void> {
    await this.follows.delete({ followerId, followedId });
  }

  private toRecord(record: FollowEntity): FollowRecord {
    return {
      id: record.id,
      followerId: record.followerId,
      followedId: record.followedId,
    };
  }

  private isUniqueViolation(error: unknown): boolean {
    if (!(error instanceof QueryFailedError)) {
      return false;
    }

    const driverError: unknown = error.driverError;

    return (
      typeof driverError === "object" &&
      driverError !== null &&
      "code" in driverError &&
      driverError.code === "23505"
    );
  }
}
