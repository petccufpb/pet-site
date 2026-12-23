import { BadRequestException } from "@nestjs/common";

import { MiscController } from "./misc.controller";

describe("MiscController", () => {
  let controller: MiscController;
  const originalFetch = global.fetch;

  beforeEach(() => {
    controller = new MiscController();
    process.env.GOOGLE_API_KEY = "test-google-key";
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("should reject disallowed or traversal routes", async () => {
    await expect(controller.getTutors("../oauth2/v2/userinfo", {})).rejects.toThrow(BadRequestException);
    await expect(controller.getTutors("unknownRoute", {})).rejects.toThrow(BadRequestException);
  });

  it("should allow valid YouTube routes and prevent API key override", async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      json: jest.fn().mockResolvedValue({ items: [] }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    await controller.getTutors("videos", { route: "videos", key: "attacker-key", id: "abc" });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const calledUrl = new URL(fetchMock.mock.calls[0][0] as string);
    expect(calledUrl.origin + calledUrl.pathname).toBe("https://youtube.googleapis.com/youtube/v3/videos");
    expect(calledUrl.searchParams.get("key")).toBe("test-google-key");
    expect(calledUrl.searchParams.get("id")).toBe("abc");
  });
});
