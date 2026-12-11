import { BadRequestException } from "@nestjs/common";
import type { EntityManager } from "typeorm";
import { AdminActionEntity } from "./admin-action.entity";
import { AdminService } from "./admin.service";
import { RouteEntity } from "../routes/route.entity";
import { UserEntity } from "../users/user.entity";

function createService(
  target: { id: number; username: string; role: "user" | "admin" },
  routeCount: number,
) {
  const userRepository = {
    findOneBy: jest.fn().mockResolvedValue(target),
    delete: jest.fn().mockResolvedValue({ affected: 1 }),
  };
  const routeRepository = {
    countBy: jest.fn().mockResolvedValue(routeCount),
    delete: jest.fn().mockResolvedValue({ affected: routeCount }),
  };
  const actionRepository = {
    create: jest.fn((action) => action),
    save: jest.fn().mockImplementation(async (action) => action),
  };
  const manager = {
    getRepository: jest.fn((entity: unknown) => {
      if (entity === UserEntity) return userRepository;
      if (entity === RouteEntity) return routeRepository;
      if (entity === AdminActionEntity) return actionRepository;
      throw new Error("Unexpected repository requested.");
    }),
  };
  const transaction = jest.fn(
    async (callback: (manager: EntityManager) => Promise<void>) =>
      callback(manager as unknown as EntityManager),
  );
  const service = Object.create(AdminService.prototype) as AdminService;
  Object.defineProperty(service, "dataSource", {
    value: { transaction },
  });

  return {
    service,
    transaction,
    userRepository,
    routeRepository,
    actionRepository,
  };
}

describe("AdminService.deleteUser", () => {
  it("deletes the user's routes and records the deletion in one transaction", async () => {
    const { service, transaction, userRepository, routeRepository, actionRepository } =
      createService({ id: 8, username: "traveler", role: "user" }, 2);

    await service.deleteUser(8, 1);

    expect(transaction).toHaveBeenCalledTimes(1);
    expect(routeRepository.delete).toHaveBeenCalledWith({ authorId: 8 });
    expect(actionRepository.save).toHaveBeenCalledWith({
      actorId: 1,
      action: "user.deleted",
      targetType: "user",
      targetId: 8,
      details: { username: "traveler", deletedRoutes: 2 },
    });
    expect(userRepository.delete).toHaveBeenCalledWith({ id: 8 });
  });

  it("prevents deleting the acting administrator or another administrator", async () => {
    const selfDeletion = createService(
      { id: 1, username: "admin", role: "admin" },
      0,
    );
    await expect(selfDeletion.service.deleteUser(1, 1)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(selfDeletion.transaction).not.toHaveBeenCalled();

    const adminDeletion = createService(
      { id: 2, username: "other-admin", role: "admin" },
      0,
    );
    await expect(adminDeletion.service.deleteUser(2, 1)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(adminDeletion.userRepository.delete).not.toHaveBeenCalled();
  });
});
