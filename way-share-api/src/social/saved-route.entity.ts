import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  Unique,
} from "typeorm";

@Entity({ name: "saved_routes" })
@Unique("saved_routes_user_id_route_id_key", ["userId", "routeId"])
export class SavedRouteEntity {
  @PrimaryGeneratedColumn("identity", { type: "integer" })
  id!: number;

  @Column({ name: "user_id", type: "integer" })
  userId!: number;

  @Column({ name: "route_id", type: "integer" })
  routeId!: number;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
}
