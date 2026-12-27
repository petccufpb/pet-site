import { ExecutionContext, UnauthorizedException } from "@nestjs/common";

import AdminAuthService from "@modules/auth/services/admin-auth.service";

import { AdminAuthGuard } from "./AdminAuth.guard";

describe("AdminAuthGuard", () => {
  let guard: AdminAuthGuard;
  let adminAuthService: { getCookieName: jest.Mock; verifyToken: jest.Mock };

  beforeEach(() => {
    adminAuthService = {
      getCookieName: jest.fn().mockReturnValue("pet_admin_token"),
      verifyToken: jest.fn(),
    };
    guard = new AdminAuthGuard(adminAuthService as unknown as AdminAuthService);
    process.env.SWAGGER_USERS = JSON.stringify([["admin", "pass:with:colons"]]);
  });

  const makeContext = (authHeader?: string, cookies?: Record<string, string>): ExecutionContext =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({
          headers: authHeader ? { authorization: authHeader } : {},
          cookies: cookies ?? {},
        }),
      }),
    }) as unknown as ExecutionContext;

  it("should reject missing Authorization header and cookie", () => {
    expect(() => guard.canActivate(makeContext())).toThrow(UnauthorizedException);
  });

  it("should accept valid HttpOnly admin cookie", () => {
    adminAuthService.verifyToken.mockReturnValue({ sub: "admin", role: "admin" });
    expect(guard.canActivate(makeContext(undefined, { pet_admin_token: "valid-jwt" }))).toBe(true);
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
