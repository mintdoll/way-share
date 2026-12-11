import {
  Column,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
} from "typeorm";
import { RoutePointEntity } from "./route-point.entity";
import type { RouteVisibility } from "./route-visibility";

@Entity({ name: "routes" })
@Index("routes_author_id_idx", ["authorId"])
@Index("routes_published_at_idx", ["publishedAt"])
export class RouteEntity {
  @PrimaryGeneratedColumn("identity", { type: "integer" })
  id!: number;

  @Column({ name: "author_id", type: "integer" })
  authorId!: number;

  @Column({ type: "varchar", length: 120 })
  title!: string;

  @Column({ type: "varchar", length: 20 })
  category!: "walk" | "food" | "culture" | "nature";

  @Column({ type: "varchar", length: 255 })
  location!: string;

  @Column({ type: "integer" })
  budget!: number;

  @Column({ type: "integer" })
  duration!: number;

  @Column({ type: "text" })
  description!: string;

  @Column({ type: "varchar", length: 20 })
  format!: "solo" | "friends" | "family";

  @Column({ name: "is_public", type: "boolean", default: true })
  isPublic!: boolean;

  @Column({ type: "varchar", length: 20, default: "public" })
  visibility!: RouteVisibility;

  @Column({ name: "is_hidden", type: "boolean", default: false })
  isHidden!: boolean;

  @Column({ name: "photo_url", type: "varchar", length: 500 })
  photoUrl!: string;
    @Column({
    name: "photo_data",
    type: "bytea",
    nullable: true,
    select: false,
  })
  photoData!: Buffer | null;

  @Column({
    name: "photo_mime_type",
    type: "varchar",
    length: 30,
    nullable: true,
  })
  photoMimeType!: string | null;

  @Column({ name: "published_at", type: "timestamptz" })
  publishedAt!: Date;

  @Column({
    name: "coordinates_latitude",
    type: "double precision",
    nullable: true,
  })
  coordinatesLatitude!: number | null;

  @Column({
    name: "coordinates_longitude",
    type: "double precision",
    nullable: true,
  })
  coordinatesLongitude!: number | null;

  @OneToMany(() => RoutePointEntity, (point) => point.route, {
    cascade: ["insert", "update"],
    eager: true,
  })
  routePoints!: RoutePointEntity[];
}