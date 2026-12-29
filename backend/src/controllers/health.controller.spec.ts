import { HealthController } from "./health.controller";

describe("HealthController", () => {
  const makeResponse = () => ({
    setHeader: jest.fn(),
    status: jest.fn(),
  });

  it("responde ok quando o banco está acessível e nunca permite cache", async () => {
    const prisma = { $queryRaw: jest.fn().mockResolvedValue([1]) };
    const res = makeResponse();

    const body = await new HealthController(prisma as any).check(res as any);

    expect(body).toMatchObject({ status: "ok", database: "up" });
    expect(res.setHeader).toHaveBeenCalledWith("Cache-Control", "no-store");
    expect(res.status).not.toHaveBeenCalled();
  });

  it("responde 503 quando o banco está fora do ar", async () => {
    const prisma = { $queryRaw: jest.fn().mockRejectedValue(new Error("connection refused")) };
    const res = makeResponse();

    const body = await new HealthController(prisma as any).check(res as any);

    expect(body).toEqual({ status: "error", database: "down" });
    expect(res.status).toHaveBeenCalledWith(503);
  });
});
