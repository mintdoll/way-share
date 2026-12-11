import { Column, Entity, Index, PrimaryGeneratedColumn } from "typeorm";

@Entity({ name: "follows" })
@Index("follows_followed_id_idx", ["followedId"])
export class FollowEntity {
  @PrimaryGeneratedColumn("identity", { type: "integer" })
  id!: number;

  @Column({ name: "follower_id", type: "integer" })
  followerId!: number;

  @Column({ name: "followed_id", type: "integer" })
  followedId!: number;
}
