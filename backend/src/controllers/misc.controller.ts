import { QueryRequired } from "@hyoretsu/decorators";
import { CacheTTL } from "@nestjs/cache-manager";
import { BadRequestException, Controller, Get, Query } from "@nestjs/common";

const ALLOWED_YOUTUBE_ROUTES = new Set([
  "videos",
  "playlists",
  "playlistItems",
  "search",
  "channels",
  "commentThreads",
]);

@Controller()
export class MiscController {
  constructor() {}

  @Get("youtube")
  @CacheTTL(1 * 24 * 60 * 60 * 1000) // 1 day
  async getTutors(
    @QueryRequired("route") route: string,
    @Query() params: Record<string, string>,
  ): Promise<any> {
    if (!ALLOWED_YOUTUBE_ROUTES.has(route)) {
      throw new BadRequestException("Rota do YouTube não permitida");
    }

    const searchParams = new URLSearchParams({
      key: process.env.GOOGLE_API_KEY ?? "",
      maxResults: String(route === "commentThreads" ? 100 : 50),
      part: "snippet",
    });

    if (route !== "commentThreads") {
      searchParams.set("order", "date");
    }

    for (const [param, value] of Object.entries(params)) {
      if (param === "route" || param === "key") continue;
      searchParams.set(param, String(value));
    }

    const url = `https://youtube.googleapis.com/youtube/v3/${route}?${searchParams.toString()}`;

    const res = await fetch(url);

    return res.json();
  }
}
