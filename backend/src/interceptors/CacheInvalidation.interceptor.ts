import { CACHE_MANAGER } from "@nestjs/cache-manager";
import { CallHandler, ExecutionContext, Inject, Injectable, Logger, NestInterceptor } from "@nestjs/common";
import type { Cache } from "cache-manager";
import { Observable, tap } from "rxjs";

const READ_ONLY_METHODS = ["GET", "HEAD", "OPTIONS"];

/**
 * O CacheInterceptor guarda as respostas GET por URL, mas nada as invalidava quando os dados mudavam.
 * Depois de qualquer escrita bem-sucedida (POST/PUT/PATCH/DELETE), esvazia o cache para que as
 * próximas leituras reflitam o banco imediatamente.
 */
@Injectable()
export class CacheInvalidationInterceptor implements NestInterceptor {
  private readonly logger = new Logger(CacheInvalidationInterceptor.name);

  constructor(@Inject(CACHE_MANAGER) private cache: Cache) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const method: string | undefined = context.switchToHttp().getRequest()?.method;

    if (!method || READ_ONLY_METHODS.includes(method.toUpperCase())) {
      return next.handle();
    }

    return next.handle().pipe(
      tap(() => {
        this.cache.clear().catch(error => this.logger.warn(`Falha ao limpar o cache: ${error?.message ?? error}`));
      }),
    );
  }
}
