import { Controller, Get } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { resolveBrand } from "@apniva/shared";
import { Public } from "./common/actor";
import { env, integrationStatus } from "./config/env";
import { PrismaService } from "./prisma/prisma.service";

@ApiTags("health")
@Controller("health")
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  async health() {
    let database = "down";
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      database = "up";
    } catch {
      database = "down";
    }
    return {
      status: database === "up" ? "ok" : "degraded",
      brand: resolveBrand(env).name,
      database,
      integrations: integrationStatus(),
    };
  }
}
