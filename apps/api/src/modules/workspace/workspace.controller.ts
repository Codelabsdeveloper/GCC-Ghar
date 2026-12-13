import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { familySchema, onboardingSchema, propertySchema } from "@apniva/shared";
import type { z } from "zod";
import { CurrentActor, RequireAnyPermissions, RequirePermissions, type Actor } from "../../common/actor";
import { ZodPipe } from "../../common/zod.pipe";
import { WorkspaceService } from "./workspace.service";

@ApiTags("workspace")
@ApiBearerAuth()
@Controller()
export class WorkspaceController {
  constructor(private readonly workspace: WorkspaceService) {}

  @Get("customers/assigned")
  @RequireAnyPermissions("customers.read.assigned", "customers.read.all")
  assigned(@CurrentActor() actor: Actor) {
    return this.workspace.assignedCustomers(actor);
  }

  @Get("customers/me")
  @RequirePermissions("customers.read.own")
  me(@CurrentActor() actor: Actor) {
    return this.workspace.me(actor);
  }

  @Patch("customers/me")
  @RequirePermissions("profile.update")
  update(@CurrentActor() actor: Actor, @Body(new ZodPipe(onboardingSchema)) body: z.infer<typeof onboardingSchema>) {
    return this.workspace.updateProfile(actor, body);
  }

  @Get("customers/me/dashboard")
  @RequirePermissions("customers.read.own")
  dashboard(@CurrentActor() actor: Actor) {
    return this.workspace.dashboard(actor);
  }

  @Get("family")
  @RequireAnyPermissions("family.manage.own", "family.read.assigned", "customers.read.all")
  family(@CurrentActor() actor: Actor, @Query("customerId") customerId?: string) {
    return this.workspace.listFamily(actor, customerId);
  }

  @Post("family")
  @RequireAnyPermissions("family.manage.own", "customers.update.all", "care.manage.assigned")
  createFamily(@CurrentActor() actor: Actor, @Body(new ZodPipe(familySchema)) body: z.infer<typeof familySchema>) {
    return this.workspace.saveFamily(actor, body);
  }

  @Patch("family/:id")
  @RequireAnyPermissions("family.manage.own", "customers.update.all", "care.manage.assigned")
  updateFamily(@CurrentActor() actor: Actor, @Param("id") id: string, @Body(new ZodPipe(familySchema)) body: z.infer<typeof familySchema>) {
    return this.workspace.saveFamily(actor, body, id);
  }

  @Delete("family/:id")
  @RequireAnyPermissions("family.manage.own", "customers.update.all")
  removeFamily(@CurrentActor() actor: Actor, @Param("id") id: string) {
    return this.workspace.removeFamily(actor, id);
  }

  @Get("properties")
  @RequireAnyPermissions("properties.manage.own", "properties.read.assigned", "properties.read.all")
  properties(@CurrentActor() actor: Actor, @Query("customerId") customerId?: string) {
    return this.workspace.listProperties(actor, customerId);
  }

  @Post("properties")
  @RequirePermissions("properties.manage.own")
  createProperty(@CurrentActor() actor: Actor, @Body(new ZodPipe(propertySchema)) body: z.infer<typeof propertySchema>) {
    return this.workspace.saveProperty(actor, body);
  }

  @Patch("properties/:id")
  @RequireAnyPermissions("properties.manage.own", "customers.update.all")
  updateProperty(@CurrentActor() actor: Actor, @Param("id") id: string, @Body(new ZodPipe(propertySchema)) body: z.infer<typeof propertySchema>) {
    return this.workspace.saveProperty(actor, body, id);
  }

  @Delete("properties/:id")
  @RequireAnyPermissions("properties.manage.own", "customers.update.all")
  removeProperty(@CurrentActor() actor: Actor, @Param("id") id: string) {
    return this.workspace.removeProperty(actor, id);
  }
}
