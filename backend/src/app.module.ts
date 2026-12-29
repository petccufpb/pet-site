import { CacheModule } from "@nestjs/cache-manager";
import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_INTERCEPTOR } from "@nestjs/core";

import { AuthModule } from "@modules/auth/auth.module";
import { MembersModule } from "@modules/members/members.module";
import NewsModule from "@modules/news/news.module";
import ProjectsModule from "@modules/projects/projects.module";

import { PrismaService } from "@database/prisma.service";

import { HealthController } from "./controllers/health.controller";
import { MiscController } from "./controllers/misc.controller";
import { CacheInvalidationInterceptor } from "./interceptors/CacheInvalidation.interceptor";
import { HttpCacheInterceptor } from "./interceptors/HttpCache.interceptor";

@Module({
  imports: [
    // Cache em memória com TTL de 5 minutos. O `ttl` precisa ficar no topo das opções: o
    // @nestjs/cache-manager 3.x só lê `ttl` e `stores` daqui, então um `store` (como o antigo
    // redisStore) era ignorado e as entradas ficavam sem expiração até o próximo redeploy.
    CacheModule.register({
      ttl: 5 * 60 * 1000, // 5 minutes
    }),
    ConfigModule.forRoot({
      envFilePath: [
        ".env.local",
        ".env",
        ...(process.env.NODE_ENV === "production"
          ? [".env.production.local", ".env.prodution"]
          : [".env.development.local", ".env.development"]),
      ],
    }),
    ...[AuthModule, MembersModule, NewsModule, ProjectsModule],
  ],
  controllers: [MiscController, HealthController],
  providers: [
    PrismaService,
    ...(process.env.RAILWAY_ENVIRONMENT === "development" || process.env.NODE_ENV === "development"
      ? []
      : [
          {
            provide: APP_INTERCEPTOR,
            useClass: HttpCacheInterceptor,
          },
          // Esvazia o cache após qualquer escrita bem-sucedida
          {
            provide: APP_INTERCEPTOR,
            useClass: CacheInvalidationInterceptor,
          },
        ]),
  ],
})
export class AppModule {}
