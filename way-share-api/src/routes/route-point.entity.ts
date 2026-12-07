import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { RouteEntity } from "./route.entity";

@Entity({ name: "route_points" })
export class RoutePointEntity {
  @PrimaryGeneratedColumn("identity", { type: "integer" })
  id!: number;

  @Column({ type: "integer" })
  position!: number;

  @Column({ type: "text" })
  address!: string;

  @Column({ type: "double precision" })
  latitude!: number;

  @Column({ type: "double precision" })
  longitude!: number;

  @ManyToOne(() => RouteEntity, (route) => route.routePoints, {
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "route_id" })
  route!: RouteEntity;
}