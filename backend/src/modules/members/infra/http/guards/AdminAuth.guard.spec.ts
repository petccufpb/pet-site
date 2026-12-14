import { ExecutionContext, UnauthorizedException } from "@nestjs/common";

import { AdminAuthGuard } from "./AdminAuth.guard";

describe("AdminAuthGuard", () => {
  let guard: AdminAuthGuard;

  beforeEach(() => {
    guard = new AdminAuthGuard();
    process.env.SWAGGER_USERS = JSON.stringify([["admin", "pass:with:colons"]]);
  });

  const makeContext = (authHeader?: string): ExecutionContext =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({
          headers: authHeader ? { authorization: authHeader } : {},
        }),
      }),
    }) as unknown as ExecutionContext;

  it("should reject missing Authorization header", () => {
    expect(() => guard.canActivate(makeContext())).toThrow(UnauthorizedException);
  });

  it("should accept valid Basic credentials even when password contains colons", () => {
    const token = Buffer.from("admin:pass:with:colons").toString("base64");
    expect(guard.canActivate(makeContext(`Basic ${token}`))).toBe(true);
  });

  it("should reject invalid password", () => {
    const token = Buffer.from("admin:wrong").toString("base64");
    expect(() => guard.canActivate(makeContext(`Basic ${token}`))).toThrow(UnauthorizedException);
  });
});
