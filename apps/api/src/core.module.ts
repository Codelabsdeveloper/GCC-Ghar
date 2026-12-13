import { Global, Module } from "@nestjs/common";
import { AccessService } from "./common/access.service";
import { AuditService } from "./common/audit.service";
import { CodesService } from "./common/codes.service";
import { ChannelsService } from "./integrations/channels.service";
import { PaymentsGateway } from "./integrations/payments.service";
import { StorageService } from "./integrations/storage.service";
import { MaintenanceService } from "./jobs/maintenance.service";
import { NotificationsService } from "./modules/notifications/notifications.service";
import { PrismaService } from "./prisma/prisma.service";

@Global()
@Module({
  providers: [
    PrismaService,
    AuditService,
    AccessService,
    CodesService,
    ChannelsService,
    PaymentsGateway,
    StorageService,
    NotificationsService,
    MaintenanceService,
  ],
  exports: [
    PrismaService,
    AuditService,
    AccessService,
    CodesService,
    ChannelsService,
    PaymentsGateway,
    StorageService,
    NotificationsService,
  ],
})
export class CoreModule {}
