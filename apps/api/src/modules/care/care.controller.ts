import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  careRequestSchema,
  emergencySchema,
  emergencyUpdateSchema,
  officeRequestSchema,
  pageQuerySchema,
  rentDecisionSchema,
  rentRecordSchema,
  supportMessageSchema,
  supportTicketSchema,
  tenantSchema,
  visitCheckSchema,
  visitCreateSchema,
  visitReportSchema,
} from "@apniva/shared";
import { z } from "zod";
import { CurrentActor, Public, RequireAnyPermissions, RequirePermissions, type Actor } from "../../common/actor";
import { ZodPipe } from "../../common/zod.pipe";
import { CareService } from "./care.service";

@ApiTags("care")
@ApiBearerAuth()
@Controller()
export class CareController {
  constructor(private readonly care: CareService) {}

  @Public()
  @Get("emergencies/disclaimer")
  disclaimer() {
    return this.care.disclaimer();
  }

  @Get("visits")
  @RequireAnyPermissions("visits.read.own", "visits.manage.assigned", "visits.manage.all")
  visits(@CurrentActor() actor: Actor, @Query(new ZodPipe(pageQuerySchema)) query: z.infer<typeof pageQuerySchema>) {
    return this.care.listVisits(actor, query);
  }

  @Post("visits")
  @RequireAnyPermissions("visits.manage.assigned", "visits.manage.all")
  createVisit(@CurrentActor() actor: Actor, @Body(new ZodPipe(visitCreateSchema)) body: z.infer<typeof visitCreateSchema>) {
    return this.care.createVisit(actor, body);
  }

  @Post("visits/:id/check-in")
  @RequireAnyPermissions("visits.manage.assigned", "visits.manage.all")
  checkIn(@CurrentActor() actor: Actor, @Param("id") id: string, @Body(new ZodPipe(visitCheckSchema)) body: z.infer<typeof visitCheckSchema>) {
    return this.care.checkIn(actor, id, body);
  }

  @Post("visits/:id/check-out")
  @RequireAnyPermissions("visits.manage.assigned", "visits.manage.all")
  checkOut(@CurrentActor() actor: Actor, @Param("id") id: string) {
    return this.care.checkOut(actor, id);
  }

  @Post("visits/:id/report")
  @RequireAnyPermissions("visits.manage.assigned", "visits.manage.all")
  report(@CurrentActor() actor: Actor, @Param("id") id: string, @Body(new ZodPipe(visitReportSchema)) body: z.infer<typeof visitReportSchema>) {
    return this.care.report(actor, id, body);
  }

  @Get("emergencies")
  @RequireAnyPermissions("emergencies.read.own", "emergencies.manage")
  emergencies(@CurrentActor() actor: Actor) {
    return this.care.listEmergencies(actor);
  }

  @Post("emergencies")
  @RequireAnyPermissions("emergencies.create", "emergencies.manage")
  createEmergency(@CurrentActor() actor: Actor, @Body(new ZodPipe(emergencySchema)) body: z.infer<typeof emergencySchema>) {
    return this.care.createEmergency(actor, body);
  }

  @Post("emergencies/:id")
  @RequirePermissions("emergencies.manage")
  updateEmergency(@CurrentActor() actor: Actor, @Param("id") id: string, @Body(new ZodPipe(emergencyUpdateSchema)) body: z.infer<typeof emergencyUpdateSchema>) {
    return this.care.updateEmergency(actor, id, body);
  }

  @Get("office-requests")
  @RequireAnyPermissions("office.manage.own", "office.manage.assigned", "office.manage.all")
  office(@CurrentActor() actor: Actor) {
    return this.care.listOffice(actor);
  }

  @Post("office-requests")
  @RequireAnyPermissions("office.manage.own", "office.manage.assigned", "office.manage.all")
  createOffice(@CurrentActor() actor: Actor, @Body(new ZodPipe(officeRequestSchema)) body: z.infer<typeof officeRequestSchema>) {
    return this.care.createOffice(actor, body);
  }

  @Get("care-requests")
  @RequireAnyPermissions("care.manage.own", "care.manage.assigned", "care.manage.all")
  careRequests(@CurrentActor() actor: Actor) {
    return this.care.listCare(actor);
  }

  @Post("care-requests")
  @RequireAnyPermissions("care.manage.own", "care.manage.assigned", "care.manage.all")
  createCare(@CurrentActor() actor: Actor, @Body(new ZodPipe(careRequestSchema)) body: z.infer<typeof careRequestSchema>) {
    return this.care.createCare(actor, body);
  }

  @Get("tenants")
  @RequireAnyPermissions("rentals.read.own", "rentals.coordinate", "rentals.manage")
  tenants(@CurrentActor() actor: Actor) {
    return this.care.listTenants(actor);
  }

  @Post("tenants")
  @RequireAnyPermissions("rentals.read.own", "rentals.manage")
  createTenant(@CurrentActor() actor: Actor, @Body(new ZodPipe(tenantSchema)) body: z.infer<typeof tenantSchema>) {
    return this.care.saveTenant(actor, body);
  }

  @Post("rent-records")
  @RequireAnyPermissions("rentals.read.own", "rentals.coordinate", "rentals.manage")
  createRent(@CurrentActor() actor: Actor, @Body(new ZodPipe(rentRecordSchema)) body: z.infer<typeof rentRecordSchema>) {
    return this.care.saveRent(actor, body);
  }

  @Post("rent-records/:id")
  @RequireAnyPermissions("rentals.read.own", "rentals.coordinate", "rentals.manage")
  updateRent(@CurrentActor() actor: Actor, @Param("id") id: string, @Body(new ZodPipe(rentDecisionSchema)) body: z.infer<typeof rentDecisionSchema>) {
    return this.care.updateRent(actor, id, body);
  }

  @Get("support/tickets")
  @RequireAnyPermissions("support.read.own", "support.manage")
  tickets(@CurrentActor() actor: Actor) {
    return this.care.listTickets(actor);
  }

  @Post("support/tickets")
  @RequirePermissions("support.create")
  createTicket(@CurrentActor() actor: Actor, @Body(new ZodPipe(supportTicketSchema)) body: z.infer<typeof supportTicketSchema>) {
    return this.care.createTicket(actor, body);
  }

  @Post("support/tickets/:id/messages")
  @RequireAnyPermissions("support.read.own", "support.manage")
  message(@CurrentActor() actor: Actor, @Param("id") id: string, @Body(new ZodPipe(supportMessageSchema)) body: z.infer<typeof supportMessageSchema>) {
    return this.care.addMessage(actor, id, body.body);
  }

  @Post("support/tickets/:id/status")
  @RequirePermissions("support.manage")
  ticketStatus(
    @CurrentActor() actor: Actor,
    @Param("id") id: string,
    @Body(new ZodPipe(z.object({ status: z.enum(["OPEN", "IN_PROGRESS", "WAITING_ON_CUSTOMER", "RESOLVED", "CLOSED"]) })))
    body: { status: "OPEN" | "IN_PROGRESS" | "WAITING_ON_CUSTOMER" | "RESOLVED" | "CLOSED" },
  ) {
    return this.care.setTicketStatus(actor, id, body.status);
  }
}
