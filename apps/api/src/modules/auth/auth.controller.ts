import { Body, Controller, Delete, Get, Param, Post, Query, Req, Res } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import type { CookieOptions, Request, Response } from "express";
import {
  changePasswordSchema,
  loginSchema,
  mfaSchema,
  otpRequestSchema,
  otpVerifySchema,
  passwordResetSchema,
  registerSchema,
} from "@apniva/shared";
import { z } from "zod";
import { AllowDuringPasswordChange, CurrentActor, Public, RequirePermissions, type Actor } from "../../common/actor";
import { RawResponse } from "../../common/http";
import { env } from "../../config/env";
import { ZodPipe } from "../../common/zod.pipe";
import { AuthService } from "./auth.service";

const cookieBase: CookieOptions = {
  secure: env.NODE_ENV === "production",
  sameSite: "lax",
};

@ApiTags("auth")
@Throttle({ default: { limit: 12, ttl: 60000 } })
@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post("register")
  register(@Body(new ZodPipe(registerSchema)) body: z.infer<typeof registerSchema>, @Req() req: Request) {
    return this.auth.register(body, req.ip);
  }

  @Public()
  @Post("login")
  async login(
    @Body(new ZodPipe(loginSchema)) body: z.infer<typeof loginSchema>,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.login(body, req.ip, req.get("user-agent"));
    if ("accessToken" in result) this.setSession(res, result.refreshToken);
    return result;
  }

  @Public()
  @Post("mfa")
  async mfa(@Body(new ZodPipe(mfaSchema)) body: z.infer<typeof mfaSchema>, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.verifyMfa(body, req.ip, req.get("user-agent"));
    this.setSession(res, result.refreshToken);
    return result;
  }

  @Public()
  @Post("otp/request")
  requestOtp(@Body(new ZodPipe(otpRequestSchema)) body: z.infer<typeof otpRequestSchema>, @Req() req: Request) {
    return this.auth.requestOtp(body, req.ip);
  }

  @Public()
  @Post("otp/verify")
  async verifyOtp(
    @Body(new ZodPipe(otpVerifySchema)) body: z.infer<typeof otpVerifySchema>,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.verifyOtp(body, req.ip, req.get("user-agent"));
    if ("refreshToken" in result) this.setSession(res, result.refreshToken);
    return result;
  }

  @Public()
  @Post("password/forgot")
  forgot(@Body(new ZodPipe(z.object({ target: z.string().trim().min(3) }))) body: { target: string }, @Req() req: Request) {
    return this.auth.forgotPassword(body.target, req.ip);
  }

  @Public()
  @Post("password/reset")
  reset(@Body(new ZodPipe(passwordResetSchema)) body: z.infer<typeof passwordResetSchema>, @Req() req: Request) {
    return this.auth.resetPassword(body, req.ip);
  }

  @Post("password/change")
  @AllowDuringPasswordChange()
  change(
    @CurrentActor() actor: Actor,
    @Body(new ZodPipe(changePasswordSchema)) body: z.infer<typeof changePasswordSchema>,
    @Req() req: Request,
  ) {
    return this.auth.changePassword(actor, body.currentPassword, body.nextPassword, req.ip);
  }

  @Public()
  @Post("refresh")
  async refresh(@Body() body: { refreshToken?: string }, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = body?.refreshToken || req.cookies?.apniva_refresh;
    const result = await this.auth.refresh(token || "", req.ip, req.get("user-agent"));
    this.setSession(res, result.refreshToken);
    return result;
  }

  @Post("logout")
  @AllowDuringPasswordChange()
  async logout(@CurrentActor() actor: Actor, @Res({ passthrough: true }) res: Response) {
    res.clearCookie("apniva_refresh", { ...cookieBase, path: "/api/v1/auth" });
    res.clearCookie("apniva_session", { ...cookieBase, path: "/" });
    return this.auth.logout(actor);
  }

  @Get("me")
  @AllowDuringPasswordChange()
  me(@CurrentActor() actor: Actor) {
    return this.auth.profile(actor);
  }

  @Get("sessions")
  @RequirePermissions("auth.sessions.read")
  sessions(@CurrentActor() actor: Actor) {
    return this.auth.sessions(actor);
  }

  @Delete("sessions/:id")
  @RequirePermissions("auth.sessions.read")
  revoke(@CurrentActor() actor: Actor, @Param("id") id: string) {
    return this.auth.revokeSession(actor, id);
  }

  @Post("mfa/setup")
  setup(@CurrentActor() actor: Actor) {
    return this.auth.setupMfa(actor);
  }

  @Post("mfa/confirm")
  confirm(@CurrentActor() actor: Actor, @Body(new ZodPipe(z.object({ code: z.string().regex(/^\d{6}$/) }))) body: { code: string }) {
    return this.auth.confirmMfa(actor, body.code);
  }

  @Post("mfa/disable")
  disable(
    @CurrentActor() actor: Actor,
    @Body(new ZodPipe(z.object({ password: z.string().min(1), code: z.string().regex(/^\d{6}$/) }))) body: { password: string; code: string },
  ) {
    return this.auth.disableMfa(actor, body.password, body.code);
  }

  @Public()
  @Get("google")
  google() {
    return this.auth.googleStart();
  }

  @Public()
  @RawResponse()
  @Get("google/callback")
  async googleCallback(@Query("code") code: string, @Req() req: Request, @Res() res: Response) {
    const result = await this.auth.googleCallback(code || "", req.ip, req.get("user-agent"));
    this.setSession(res, result.refreshToken);
    const redirect = new URL("/login/callback", env.WEB_ORIGIN);
    redirect.searchParams.set("accessToken", result.accessToken);
    res.redirect(redirect.toString());
  }

  private setSession(res: Response, refreshToken: string) {
    res.cookie("apniva_refresh", refreshToken, { ...cookieBase, httpOnly: true, path: "/api/v1/auth", maxAge: 30 * 24 * 60 * 60 * 1000 });
    res.cookie("apniva_session", "1", { ...cookieBase, httpOnly: false, path: "/", maxAge: 30 * 24 * 60 * 60 * 1000 });
  }
}
