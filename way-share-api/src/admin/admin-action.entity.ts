import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { UserEntity } from "../users/user.entity";

@Entity({ name: "admin_action_logs" })
export class AdminActionEntity {
  @PrimaryGeneratedColumn("identity", { type: "integer" })
  id!: number;

  @Column({ name: "actor_id", type: "integer" })
  actorId!: number;

  @Column({ type: "varchar", length: 50 })
  action!: string;

  @Column({ name: "target_type", type: "varchar", length: 30 })
  targetType!: string;

  @Column({ name: "target_id", type: "integer" })
  targetId!: number;

  @Column({ type: "jsonb", default: () => "'{}'::jsonb" })
  details!: Record<string, unknown>;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @ManyToOne(() => UserEntity, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "actor_id" })
  actor!: UserEntity;
}
