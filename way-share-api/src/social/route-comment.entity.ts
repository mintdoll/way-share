import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { RouteEntity } from "../routes/route.entity";
import { UserEntity } from "../users/user.entity";

@Entity({ name: "route_comments" })
export class RouteCommentEntity {
  @PrimaryGeneratedColumn("identity", { type: "integer" })
  id!: number;

  @Column({ name: "route_id", type: "integer" })
  routeId!: number;

  @Column({ name: "author_id", type: "integer" })
  authorId!: number;

  @Column({ type: "varchar", length: 1000 })
  body!: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @ManyToOne(() => RouteEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "route_id" })
  route!: RouteEntity;

  @ManyToOne(() => UserEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "author_id" })
  author!: UserEntity;
}
