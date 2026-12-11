import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { CreateRouteDto } from "./create-route.dto";
import { UpdateRouteDto } from "./update-route.dto";

function validRouteData() {
  return {
    title: "Тропа у реки",
    category: "walk",
    location: "Иркутск",
    budget: 50000,
    duration: 24,
    description: "Описание маршрута длиной не менее двадцати знаков.",
    format: "friends",
    visibility: "public",
    photoUrl: "data:image/png;base64,AA==",
    coordinates: null,
    routePoints: [
      {
        address: "Начало маршрута",
        coordinates: { latitude: 52.28, longitude: 104.28 },
      },
      {
        address: "Конец маршрута",
        coordinates: { latitude: 52.29, longitude: 104.29 },
      },
    ],
  };
}

describe("CreateRouteDto", () => {
  it("accepts the documented field boundaries and 2–20 route points", async () => {
    const dto = plainToInstance(CreateRouteDto, validRouteData());

    await expect(
      validate(dto, { whitelist: true, forbidNonWhitelisted: true }),
    ).resolves.toHaveLength(0);

    const data = validRouteData();
    const point = data.routePoints[0];
    data.routePoints = Array.from({ length: 20 }, () => point);
    await expect(
      validate(plainToInstance(CreateRouteDto, data)),
    ).resolves.toHaveLength(0);

    data.routePoints.push(point);
    const overLimitErrors = await validate(
      plainToInstance(CreateRouteDto, data),
    );
    expect(overLimitErrors.map((error) => error.property)).toContain(
      "routePoints",
    );
  });

  it("rejects values outside route limits and client-supplied publication fields", async () => {
    const data = {
      ...validRouteData(),
      title: "Four",
      budget: 50001,
      duration: 25,
      publishedAt: new Date().toISOString(),
      authorId: 99,
      routePoints: [
        {
          address: "Only one point",
          coordinates: { latitude: 52.28, longitude: 104.28 },
        },
      ],
    };
    const dto = plainToInstance(CreateRouteDto, data);

    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });

    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining([
        "title",
        "budget",
        "duration",
        "routePoints",
        "publishedAt",
        "authorId",
      ]),
    );
  });

  it("rejects null for optional updates instead of allowing an invalid partial entity", async () => {
    const dto = plainToInstance(UpdateRouteDto, { routePoints: null });
    const errors = await validate(dto);

    expect(errors.map((error) => error.property)).toContain("routePoints");
  });
});
