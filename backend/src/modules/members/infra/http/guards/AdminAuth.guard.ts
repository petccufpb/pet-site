import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";

@Injectable()
export class AdminAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Basic ")) {
      throw new UnauthorizedException("Cabeçalho de autorização ausente ou inválido");
    }

    try {
      const token = authHeader.split(" ")[1];
      const decoded = Buffer.from(token, "base64").toString("utf-8");
      const sepIndex = decoded.indexOf(":");
      if (sepIndex === -1) {
        throw new UnauthorizedException("Cabeçalho de autorização inválido");
      }
      const username = decoded.slice(0, sepIndex);
      const password = decoded.slice(sepIndex + 1);

      const usersEnv = process.env.SWAGGER_USERS || "[]";
      const usersList = JSON.parse(usersEnv) as string[][];

      const userFound = usersList.find(([u, p]) => u === username && p === password);

      if (!userFound) {
        throw new UnauthorizedException("Usuário ou senha inválidos");
      }

      return true;
    } catch (err) {
      if (err instanceof UnauthorizedException) {
        throw err;
      }
      throw new UnauthorizedException("Falha na autenticação");
    }
  }
}
