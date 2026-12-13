import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class CodesService {
  constructor(private readonly prisma: PrismaService) {}

  async next(tx: Prisma.TransactionClient, key: string, prefix: string): Promise<string> {
    const counterKey = `${key}-${new Date().getFullYear()}`;
    const rows = await tx.$queryRaw<{ value: number }[]>`
      INSERT INTO "Counter" ("key", "value") VALUES (${counterKey}, 1)
      ON CONFLICT ("key") DO UPDATE SET "value" = "Counter"."value" + 1
      RETURNING "value"
    `;
    const value = Number(rows[0]?.value || 1);
    return `${prefix}-${new Date().getFullYear()}-${String(value).padStart(6, "0")}`;
  }

  db() {
    return this.prisma;
  }
}
