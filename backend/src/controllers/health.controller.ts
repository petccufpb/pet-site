import { Controller, Get, Logger, Res } from "@nestjs/common";
import type { Response } from "express";

import { PrismaService } from "@database/prisma.service";

/**
 * Endpoint para monitores de disponibilidade (UptimeRobot, Better Stack, healthcheck da Railway...).
 * Responde 200 quando a API está no ar e consegue falar com o banco, e 503 caso contrário.
 * Não expõe nenhum dado: só o estado do serviço.
 */
@Controller("health")
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(private prisma: PrismaService) {}

  @Get()
  async check(@Res({ passthrough: true }) res: Response) {
    // Um monitor nunca pode receber uma resposta guardada
    res.setHeader("Cache-Control", "no-store");

    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch (error) {
      this.logger.error(`Banco indisponível: ${(error as Error)?.message ?? error}`);

      res.status(503);
      return { status: "error", database: "down" };
    }

    return { status: "ok", database: "up", uptime: Math.round(process.uptime()) };
  }
}
