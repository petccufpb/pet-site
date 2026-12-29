import { CacheInterceptor } from "@nestjs/cache-manager";
import { ExecutionContext, Injectable } from "@nestjs/common";

/** Rotas que nunca devem ser servidas do cache (precisam refletir o estado atual do serviço). */
const UNCACHED_PATHS = ["/health"];

/**
 * CacheInterceptor padrão, exceto para as rotas de monitoramento: sem chave de cache,
 * a resposta é sempre calculada na hora.
 */
@Injectable()
export class HttpCacheInterceptor extends CacheInterceptor {
  protected trackBy(context: ExecutionContext): string | undefined {
    const path: string | undefined = context.switchToHttp().getRequest()?.path;

    if (path && UNCACHED_PATHS.includes(path.replace(/\/+$/, ""))) {
      return undefined;
    }

    return super.trackBy(context);
  }
}
