import { NotFoundException } from "@nestjs/common";
import { RouteEntity } from "./route.entity";
import { RoutesService } from "./routes.service";
import type { RouteVisibility } from "./route-visibility";

function createService(
  findUserById: jest.Mock,
  findFollow: jest.Mock = jest.fn(),
) {
  const service = Object.create(RoutesService.prototype) as RoutesService;
  Object.defineProperty(service, "users", {
    value: { findOneBy: findUserById },
  });
  Object.defineProperty(service, "follows", {
    value: { findOneBy: findFollow },
  });
  return service;
}

function makeRoute(
  visibility: RouteVisibility,
  isHidden = false,
): RouteEntity {
  return Object.assign(new RouteEntity(), {
    id: 8,
    authorId: 12,
    isPublic: visibility === "public",
    visibility,
    isHidden,
  });
}

describe("RoutesService.assertCanRead", () => {
  it("does not reveal a private or moderated route to a guest", async () => {
    const service = createService(jest.fn());

    await expect(
      service.assertCanRead(makeRoute("private"), undefined),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.assertCanRead(makeRoute("followers"), undefined),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.assertCanRead(makeRoute("public", true), undefined),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it("allows the owner and administrator to access non-public routes", async () => {
    const findUserById = jest.fn();
    const service = createService(findUserById);

    await expect(
      service.assertCanRead(makeRoute("private"), {
        sub: 12,
        role: "user",
        tokenUse: "access",
      }),
    ).resolves.toBeUndefined();
    await expect(
      service.assertCanRead(makeRoute("private"), {
        sub: 20,
        role: "admin",
        tokenUse: "access",
      }),
    ).resolves.toBeUndefined();
    expect(findUserById).not.toHaveBeenCalled();
  });

  it("does not expose a public route created by a blocked user", async () => {
    const service = createService(
      jest.fn().mockResolvedValue({ isBlocked: true }),
    );

    await expect(
      service.assertCanRead(makeRoute("public"), undefined),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it("allows followers, but not non-followers, to read followers-only routes", async () => {
    const findUserById = jest.fn().mockResolvedValue({ isBlocked: false });
    const findFollow = jest.fn().mockResolvedValue({ id: 1 });
    const service = createService(findUserById, findFollow);
    const follower = {
      sub: 22,
      role: "user" as const,
      tokenUse: "access" as const,
    };

    await expect(
      service.assertCanRead(makeRoute("followers"), follower),
    ).resolves.toBeUndefined();
    expect(findFollow).toHaveBeenCalledWith({
      followerId: 22,
      followedId: 12,
    });

    findFollow.mockResolvedValueOnce(null);
    await expect(
      service.assertCanRead(makeRoute("followers"), {
        ...follower,
        sub: 23,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe("RoutesService.findAll", () => {
  it("loads route points when listing routes", async () => {
    const route = Object.assign(new RouteEntity(), {
      id: 8,
      authorId: 12,
      title: "Test route",
      category: "walk",
      location: "Test location",
      budget: 0,
      duration: 1,
      description: "A test route description",
      format: "solo",
      isPublic: true,
      visibility: "public",
      isHidden: false,
      photoUrl: "",
      photoMimeType: null,
      publishedAt: new Date("2026-01-01T00:00:00.000Z"),
      coordinatesLatitude: null,
      coordinatesLongitude: null,
      routePoints: [
        {
          position: 0,
          address: "First stop",
          latitude: 55.75,
          longitude: 37.61,
        },
      ],
    });
    const queryBuilder = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([route]),
    };
    const service = Object.create(RoutesService.prototype) as RoutesService;
    Object.defineProperty(service, "routes", {
      value: {
        createQueryBuilder: jest.fn().mockReturnValue(queryBuilder),
      },
    });

    const records = await service.findAll();

    expect(queryBuilder.leftJoinAndSelect).toHaveBeenCalledWith(
      "route.routePoints",
      "routePoint",
    );
    expect(queryBuilder.orderBy).toHaveBeenCalledWith(
      "route.publishedAt",
      "DESC",
    );
    expect(queryBuilder.addOrderBy).toHaveBeenCalledWith("route.id", "DESC");
    expect(records[0].routePoints).toEqual([
      {
        address: "First stop",
        coordinates: { latitude: 55.75, longitude: 37.61 },
      },
    ]);
  });

  it("orders the administrator route list by newest publication first", async () => {
    const find = jest.fn().mockResolvedValue([]);
    const service = Object.create(RoutesService.prototype) as RoutesService;
    Object.defineProperty(service, "routes", { value: { find } });

    await service.findAll({
      sub: 1,
      role: "admin",
      tokenUse: "access",
    });

    expect(find).toHaveBeenCalledWith({
      order: { publishedAt: "DESC", id: "DESC" },
    });
  });
});
