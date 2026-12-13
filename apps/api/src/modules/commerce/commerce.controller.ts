import { Body, Controller, Get, Headers, Param, Patch, Post, Put, Query, Req, Res, UploadedFile, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import type { Request, Response } from "express";
import {
  categoryWriteSchema,
  manualPaymentSchema,
  pageQuerySchema,
  planSchema,
  preferenceSchema,
  providerProfileSchema,
  serviceWriteSchema,
  staffUserSchema,
  subscriptionActionSchema,
} from "@apniva/shared";
import { z } from "zod";
import { AllowDuringPasswordChange, CurrentActor, Public, RequireAnyPermissions, RequirePermissions, type Actor } from "../../common/actor";
import { AppException, RawResponse } from "../../common/http";
import { ZodPipe } from "../../common/zod.pipe";
import { CommerceService } from "./commerce.service";
import { NotificationsService } from "../notifications/notifications.service";

@ApiTags("platform")
@Controller()
export class CommerceController {
  constructor(
    private readonly commerce: CommerceService,
    private readonly notifications: NotificationsService,
  ) {}

  @Public()
  @Get("config/public")
  config() {
    return this.commerce.publicConfig();
  }

  @Public()
  @Get("reference/emergency-directory")
  emergencyDirectory(@Query("country") country?: string, @Query("city") city?: string) {
    return this.commerce.emergencyDirectory(country, city);
  }

  @Public()
  @Get("reference/cities")
  cities(@Query("serviceable") serviceable?: string) {
    return this.commerce.cities(serviceable);
  }

  @Public()
  @Get("maps/geocode")
  geocode(@Query("address") address = "") {
    return this.commerce.geocode(address);
  }

  @Public()
  @Get("catalogue/categories")
  categories() {
    return this.commerce.categories();
  }

  @ApiBearerAuth()
  @Post("catalogue/categories")
  @RequirePermissions("catalogue.manage")
  createCategory(@Body(new ZodPipe(categoryWriteSchema)) body: z.infer<typeof categoryWriteSchema>) {
    return this.commerce.saveCategory(body);
  }

  @ApiBearerAuth()
  @Patch("catalogue/categories/:id")
  @RequirePermissions("catalogue.manage")
  updateCategory(@Param("id") id: string, @Body(new ZodPipe(categoryWriteSchema)) body: z.infer<typeof categoryWriteSchema>) {
    return this.commerce.saveCategory(body, id);
  }

  @ApiBearerAuth()
  @Post("catalogue/services")
  @RequirePermissions("catalogue.manage")
  createService(@Body(new ZodPipe(serviceWriteSchema)) body: z.infer<typeof serviceWriteSchema>) {
    return this.commerce.saveService(body);
  }

  @ApiBearerAuth()
  @Patch("catalogue/services/:id")
  @RequirePermissions("catalogue.manage")
  updateService(@Param("id") id: string, @Body(new ZodPipe(serviceWriteSchema)) body: z.infer<typeof serviceWriteSchema>) {
    return this.commerce.saveService(body, id);
  }

  @Public()
  @Get("subscriptions/plans")
  plans() {
    return this.commerce.plans();
  }

  @ApiBearerAuth()
  @Get("subscriptions/me")
  @RequirePermissions("subscriptions.read")
  myPlan(@CurrentActor() actor: Actor) {
    return this.commerce.mySubscription(actor);
  }

  @ApiBearerAuth()
  @Post("subscriptions")
  @RequirePermissions("subscriptions.manage.own")
  subscribe(@CurrentActor() actor: Actor, @Body(new ZodPipe(subscriptionActionSchema)) body: z.infer<typeof subscriptionActionSchema>) {
    return this.commerce.subscribe(actor, body.planId);
  }

  @ApiBearerAuth()
  @Post("subscriptions/change")
  @RequirePermissions("subscriptions.manage.own")
  changePlan(@CurrentActor() actor: Actor, @Body(new ZodPipe(subscriptionActionSchema)) body: z.infer<typeof subscriptionActionSchema>) {
    return this.commerce.changePlan(actor, body.planId);
  }

  @ApiBearerAuth()
  @Post("subscriptions/cancel")
  @RequirePermissions("subscriptions.manage.own")
  cancel(@CurrentActor() actor: Actor) {
    return this.commerce.cancelPlan(actor);
  }

  @ApiBearerAuth()
  @Get("admin/plans")
  @RequirePermissions("plans.manage")
  allPlans() {
    return this.commerce.allPlans();
  }

  @ApiBearerAuth()
  @Post("subscriptions/plans")
  @RequirePermissions("plans.manage")
  savePlan(@CurrentActor() actor: Actor, @Body(new ZodPipe(planSchema)) body: z.infer<typeof planSchema>) {
    return this.commerce.savePlan(actor, body);
  }

  @ApiBearerAuth()
  @Patch("subscriptions/plans/:id")
  @RequirePermissions("plans.manage")
  updatePlan(@CurrentActor() actor: Actor, @Param("id") id: string, @Body(new ZodPipe(planSchema)) body: z.infer<typeof planSchema>) {
    return this.commerce.savePlan(actor, body, id);
  }

  @ApiBearerAuth()
  @Get("payments")
  @RequireAnyPermissions("payments.read.own", "payments.read.all")
  payments(@CurrentActor() actor: Actor, @Query(new ZodPipe(pageQuerySchema)) query: z.infer<typeof pageQuerySchema>) {
    return this.commerce.payments(actor, query);
  }

  @ApiBearerAuth()
  @Post("payments/:id/intent")
  @RequireAnyPermissions("payments.read.own", "payments.record")
  intent(
    @CurrentActor() actor: Actor,
    @Param("id") id: string,
    @Body(new ZodPipe(z.object({ method: z.enum(["MANUAL", "RAZORPAY", "INTERNATIONAL"]) }))) body: { method: "MANUAL" | "RAZORPAY" | "INTERNATIONAL" },
  ) {
    return this.commerce.paymentIntent(actor, id, body.method);
  }

  @ApiBearerAuth()
  @Post("payments/:id/manual-proof")
  @RequirePermissions("payments.read.own")
  proof(@CurrentActor() actor: Actor, @Param("id") id: string, @Body(new ZodPipe(manualPaymentSchema)) body: z.infer<typeof manualPaymentSchema>) {
    return this.commerce.manualProof(actor, id, body.reference, body.note);
  }

  @ApiBearerAuth()
  @Post("payments/:id/confirm")
  @RequirePermissions("payments.record")
  confirm(@CurrentActor() actor: Actor, @Param("id") id: string) {
    return this.commerce.confirmPayment(actor, id);
  }

  @ApiBearerAuth()
  @Post("payments/:id/refund")
  @RequirePermissions("payments.refund")
  refund(@CurrentActor() actor: Actor, @Param("id") id: string, @Body(new ZodPipe(z.object({ reason: z.string().trim().min(3).max(500) }))) body: { reason: string }) {
    return this.commerce.requestRefund(actor, id, body.reason);
  }

  @Public()
  @Post("webhooks/razorpay")
  @RawResponse()
  razorpay(@Req() req: Request & { rawBody?: Buffer }, @Headers("x-razorpay-signature") signature = "") {
    return this.commerce.handleRazorpay(req.rawBody || Buffer.from(""), signature, req.body);
  }

  @ApiBearerAuth()
  @Get("providers/me")
  @RequirePermissions("providers.profile.manage")
  providerMe(@CurrentActor() actor: Actor) {
    return this.commerce.providerMe(actor);
  }

  @ApiBearerAuth()
  @Patch("providers/me")
  @RequirePermissions("providers.profile.manage")
  providerUpdate(@CurrentActor() actor: Actor, @Body(new ZodPipe(providerProfileSchema)) body: z.infer<typeof providerProfileSchema>) {
    return this.commerce.updateProvider(actor, body);
  }

  @ApiBearerAuth()
  @Post("providers/me/documents")
  @RequirePermissions("providers.profile.manage")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: 10 * 1024 * 1024 } }))
  providerDocument(
    @CurrentActor() actor: Actor,
    @UploadedFile() file: { buffer: Buffer; originalname: string },
    @Body("type") type = "IDENTITY",
  ) {
    if (!file) throw new AppException("VALIDATION_ERROR", "Choose a file.", 422);
    return this.commerce.addProviderDocument(actor, type, file.buffer, file.originalname);
  }

  @ApiBearerAuth()
  @Get("providers/earnings")
  @RequirePermissions("payments.read.own")
  earnings(@CurrentActor() actor: Actor) {
    return this.commerce.earnings(actor);
  }

  @ApiBearerAuth()
  @Get("notifications")
  @AllowDuringPasswordChange()
  @RequirePermissions("notifications.read.own")
  inbox(@CurrentActor() actor: Actor) {
    return this.notifications.list(actor);
  }

  @ApiBearerAuth()
  @Post("notifications/read-all")
  @RequirePermissions("notifications.read.own")
  readAll(@CurrentActor() actor: Actor) {
    return this.notifications.readAll(actor);
  }

  @ApiBearerAuth()
  @Post("notifications/:id/read")
  @RequirePermissions("notifications.read.own")
  readNotification(@CurrentActor() actor: Actor, @Param("id") id: string) {
    return this.notifications.read(actor, id);
  }

  @ApiBearerAuth()
  @Get("notifications/preferences")
  @RequirePermissions("notifications.read.own")
  notificationPrefs(@CurrentActor() actor: Actor) {
    return this.notifications.preferences(actor);
  }

  @ApiBearerAuth()
  @Put("notifications/preferences")
  @RequirePermissions("notifications.read.own")
  savePrefs(@CurrentActor() actor: Actor, @Body(new ZodPipe(preferenceSchema)) body: z.infer<typeof preferenceSchema>) {
    return this.notifications.updatePreferences(actor, body);
  }

  @ApiBearerAuth()
  @Get("admin/metrics")
  @RequirePermissions("admin.dashboard")
  metrics() {
    return this.commerce.metrics();
  }

  @ApiBearerAuth()
  @Get("admin/customers")
  @RequirePermissions("customers.read.all")
  customers(@Query(new ZodPipe(pageQuerySchema)) query: z.infer<typeof pageQuerySchema>) {
    return this.commerce.adminCustomers(query);
  }

  @ApiBearerAuth()
  @Post("admin/customers/:id/assign")
  @RequirePermissions("bookings.assign")
  assign(
    @CurrentActor() actor: Actor,
    @Param("id") id: string,
    @Body(new ZodPipe(z.object({ relationshipManagerId: z.string().min(1), note: z.string().max(500).optional() })))
    body: { relationshipManagerId: string; note?: string },
  ) {
    return this.commerce.assignManager(actor, id, body.relationshipManagerId, body.note);
  }

  @ApiBearerAuth()
  @Post("admin/users/:id/status")
  @RequirePermissions("customers.suspend")
  status(@CurrentActor() actor: Actor, @Param("id") id: string, @Body(new ZodPipe(z.object({ status: z.enum(["ACTIVE", "SUSPENDED"]) }))) body: { status: "ACTIVE" | "SUSPENDED" }) {
    return this.commerce.setUserStatus(actor, id, body.status);
  }

  @ApiBearerAuth()
  @Post("admin/users")
  @RequirePermissions("users.manage")
  staff(@CurrentActor() actor: Actor, @Body(new ZodPipe(staffUserSchema)) body: z.infer<typeof staffUserSchema>) {
    return this.commerce.createStaff(actor, body);
  }

  @ApiBearerAuth()
  @Get("admin/managers")
  @RequireAnyPermissions("bookings.assign", "users.manage")
  managers() {
    return this.commerce.managers();
  }

  @ApiBearerAuth()
  @Get("admin/providers")
  @RequirePermissions("providers.read.all")
  providers(@Query(new ZodPipe(pageQuerySchema)) query: z.infer<typeof pageQuerySchema>) {
    return this.commerce.providers(query);
  }

  @ApiBearerAuth()
  @Post("admin/providers/:id/review")
  @RequirePermissions("providers.verify")
  reviewProvider(
    @CurrentActor() actor: Actor,
    @Param("id") id: string,
    @Body(new ZodPipe(z.object({ status: z.enum(["VERIFIED", "REJECTED"]), note: z.string().max(500).optional() })))
    body: { status: "VERIFIED" | "REJECTED"; note?: string },
  ) {
    return this.commerce.reviewProvider(actor, id, body.status, body.note);
  }

  @ApiBearerAuth()
  @Get("admin/settings")
  @RequirePermissions("admin.config")
  settings() {
    return this.commerce.settings();
  }

  @ApiBearerAuth()
  @Put("admin/settings/:key")
  @RequirePermissions("admin.config")
  saveSetting(@CurrentActor() actor: Actor, @Param("key") key: string, @Body() body: { value: unknown }) {
    return this.commerce.updateSetting(actor, key, body.value as never);
  }

  @ApiBearerAuth()
  @Get("admin/roles")
  @RequirePermissions("admin.config")
  roles() {
    return this.commerce.roles();
  }

  @ApiBearerAuth()
  @Put("admin/roles/:code/permissions")
  @RequirePermissions("admin.config")
  rolePermissions(@CurrentActor() actor: Actor, @Param("code") code: string, @Body() body: { permissions?: string[] }) {
    return this.commerce.setRolePermissions(actor, code, body.permissions || []);
  }

  @ApiBearerAuth()
  @Get("admin/audit")
  @RequirePermissions("admin.audit.read")
  audit(@Query(new ZodPipe(pageQuerySchema)) query: z.infer<typeof pageQuerySchema>) {
    return this.commerce.auditLog(query);
  }

  @ApiBearerAuth()
  @Post("files")
  @RequirePermissions("profile.read")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: 10 * 1024 * 1024 } }))
  upload(
    @CurrentActor() actor: Actor,
    @UploadedFile() file: { buffer: Buffer; originalname: string },
    @Body("ownerType") ownerType = "",
    @Body("ownerId") ownerId = "",
    @Body("phase") phase = "GENERAL",
  ) {
    if (!file || !ownerType || !ownerId) throw new AppException("VALIDATION_ERROR", "Choose a file and what it belongs to.", 422);
    return this.commerce.saveFile(actor, file.buffer, file.originalname, ownerType, ownerId, phase);
  }

  @ApiBearerAuth()
  @Get("files/:id")
  @RawResponse()
  async download(@CurrentActor() actor: Actor, @Param("id") id: string, @Res() res: Response) {
    const { file, bytes } = await this.commerce.readFile(actor, id);
    res.setHeader("Content-Type", file.mimeType);
    res.setHeader("Content-Disposition", `attachment; filename="${file.fileName.replaceAll('"', "")}"`);
    res.send(bytes);
  }
}
