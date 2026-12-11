import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  Unique,
} from "typeorm";

@Entity({ name: "route_likes" })
@Unique("route_likes_user_route_unique", ["userId", "routeId"])
export class RouteLikeEntity {
  @PrimaryGeneratedColumn("identity", { type: "integer" })
  id!: number;

  @Column({ name: "user_id", type: "integer" })
  userId!: number;

  @Column({ name: "route_id", type: "integer" })
  routeId!: number;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
}
