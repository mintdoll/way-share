import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from "typeorm";

@Entity({ name: "users" })
export class UserEntity {
  @PrimaryGeneratedColumn("identity", { type: "integer" })
  id!: number;

  @Column({ type: "varchar", length: 254 })
  email!: string;

  @Column({ type: "varchar", length: 30 })
  username!: string;

  @Column({
    name: "password_hash",
    type: "varchar",
    length: 255,
    select: false,
  })
  passwordHash!: string;

  @Column({ name: "display_name", type: "varchar", length: 80 })
  displayName!: string;

  @Column({ type: "varchar", length: 300, default: "" })
  bio!: string;

  @Column({ name: "avatar_url", type: "varchar", length: 500, default: "" })
  avatarUrl!: string;

  @Column({ type: "varchar", length: 10, default: "user" })
  role!: "user" | "admin";

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
}