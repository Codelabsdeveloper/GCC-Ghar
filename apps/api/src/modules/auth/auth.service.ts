import { Injectable } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { OAuth2Client } from "google-auth-library";
import bcrypt from "bcrypt";
import { renderTemplate } from "@apniva/shared";
import type { z } from "zod";
import {
  loginSchema,
  mfaSchema,
  otpRequestSchema,
  otpVerifySchema,
  passwordResetSchema,
  registerSchema,
} from "@apniva/shared";
import { devExposeOtp, env, integrationStatus } from "../../config/env";
import { AuditService } from "../../common/audit.service";
import { AppException } from "../../common/http";
import { base32Decode, base32Encode, decryptField, encryptField, hashSecret, randomOtp, safeEqual, verifyTotp } from "../../common/security";
import { PrismaService } from "../../prisma/prisma.service";
import { ChannelsService } from "../../integrations/channels.service";
import { randomBytes } from "crypto";
import type { Actor } from "../../common/actor";

type RegisterInput = z.infer<typeof registerSchema>;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly audit: AuditService,
    private readonly channels: ChannelsService,
  ) {}

  async register(input: RegisterInput, ip?: string) {
    const email = input.email.toLowerCase();
    const existing = await this.prisma.user.findFirst({ where: { OR: [{ email }, { phone: input.phone }] } });
    if (existing) throw new AppException("CONFLICT", "An account already uses that email or mobile number.", 409);
    const canSend = integrationStatus().email || integrationStatus().sms || devExposeOtp;
    if (!canSend) {
      throw new AppException("INTEGRATION_NOT_CONFIGURED", "Email and SMS are not configured, so a verification code cannot be sent.", 503);
    }
    const passwordHash = await bcrypt.hash(input.password, env.BCRYPT_ROUNDS);
    const role = await this.prisma.role.findUniqueOrThrow({ where: { code: input.accountType } });
    const user = await this.prisma.user.create({
      data: {
        displayName: input.fullName,
        email,
        phone: input.phone,
        passwordHash,
        status: "PENDING",
        locale: input.preferredLanguage,
        timezone: input.timezone,
        roles: { create: { roleId: role.id } },
        ...(input.accountType === "CUSTOMER"
          ? {
              customerProfile: {
                create: {
                  fullName: input.fullName,
                  countryOfResidence: input.countryOfResidence,
                  cityOfResidence: input.cityOfResidence,
                  homeCity: input.homeCity,
                  preferredCurrency: input.preferredCurrency,
                  onboardingCompletedAt: new Date(),
                },
              },
            }
          : {
              providerProfile: {
                create: {
                  businessName: input.businessName,
                  verificationStatus: "PENDING",
                  commissionRate: await this.commissionRate(),
                  services: { create: input.serviceIds.map((serviceId) => ({ serviceId })) },
                  areas: { create: input.operatingCityIds.map((cityId) => ({ cityId })) },
                },
              },
            }),
      },
    });
    const devCode = await this.sendOtp(email, input.phone, "VERIFY", ip);
    await this.audit.log({ actorId: user.id, action: "auth.register", entityType: "User", entityId: user.id, ip });
    return { userId: user.id, verificationRequired: true, ...(devCode ? { devCode } : {}) };
  }

  async login(input: z.infer<typeof loginSchema>, ip?: string, userAgent?: string) {
    const identifier = input.identifier.trim();
    const user = identifier.includes("@")
      ? await this.prisma.user.findUnique({ where: { email: identifier.toLowerCase() } })
      : await this.prisma.user.findUnique({ where: { phone: identifier } });
    if (!user || !user.passwordHash || user.deletedAt) {
      throw new AppException("UNAUTHORIZED", "Those sign-in details are not correct.", 401);
    }
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new AppException("ACCOUNT_LOCKED", "This account is temporarily locked. Try again in 15 minutes.", 423);
    }
    const matches = await bcrypt.compare(input.password, user.passwordHash);
    if (!matches) {
      const failedLoginCount = user.failedLoginCount + 1;
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginCount,
          lockedUntil: failedLoginCount >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null,
        },
      });
      throw new AppException("UNAUTHORIZED", "Those sign-in details are not correct.", 401);
    }
    if (user.status === "SUSPENDED") throw new AppException("FORBIDDEN", "This account is suspended.", 403);
    if (user.status === "PENDING") throw new AppException("FORBIDDEN", "Verify your email or mobile number before signing in.", 403);
    if (user.status !== "ACTIVE") throw new AppException("FORBIDDEN", "This account is closed.", 403);
    if (user.mfaEnabled) {
      if (!user.mfaSecretEncrypted || !env.ENCRYPTION_KEY) {
        throw new AppException("CONFIG_MISSING", "Multi-factor authentication is enabled but the encryption key is missing.", 503);
      }
      const mfaToken = await this.jwt.signAsync(
        { sub: user.id, type: "mfa" },
        { secret: env.JWT_ACCESS_SECRET, expiresIn: "5m" },
      );
      return { mfaRequired: true, mfaToken };
    }
    return this.issueSession(user.id, ip, userAgent);
  }

  async verifyMfa(input: z.infer<typeof mfaSchema>, ip?: string, userAgent?: string) {
    let payload: { sub: string; type: string };
    try {
      payload = await this.jwt.verifyAsync(input.mfaToken, { secret: env.JWT_ACCESS_SECRET });
    } catch {
      throw new AppException("UNAUTHORIZED", "That sign-in step has expired. Start again.", 401);
    }
    if (payload.type !== "mfa") throw new AppException("UNAUTHORIZED", "That sign-in step has expired. Start again.", 401);
    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user?.mfaSecretEncrypted || !env.ENCRYPTION_KEY) throw new AppException("UNAUTHORIZED", "Multi-factor authentication is not available.", 401);
    if (!verifyTotp(base32Decode(decryptField(user.mfaSecretEncrypted, env.ENCRYPTION_KEY)), input.code)) {
      throw new AppException("UNAUTHORIZED", "That authenticator code is not correct.", 401);
    }
    return this.issueSession(user.id, ip, userAgent);
  }

  async requestOtp(input: z.infer<typeof otpRequestSchema>, ip?: string) {
    const target = input.channel === "EMAIL" ? input.target.toLowerCase() : input.target;
    if (input.purpose === "LOGIN" || input.purpose === "RESET") {
      const user = await this.prisma.user.findFirst({ where: { OR: [{ email: target }, { phone: target }], deletedAt: null } });
      if (!user) return { sent: true };
    }
    const devCode = await this.dispatchOtp(target, input.channel, input.purpose, ip);
    return { sent: true, ...(devCode ? { devCode } : {}) };
  }

  async verifyOtp(input: z.infer<typeof otpVerifySchema>, ip?: string, userAgent?: string) {
    const target = input.target.includes("@") ? input.target.toLowerCase() : input.target;
    await this.consumeOtp(target, input.purpose, input.code);
    const user = await this.prisma.user.findFirst({
      where: { OR: [{ email: target }, { phone: target }], deletedAt: null },
    });
    if (!user) throw new AppException("NOT_FOUND", "We could not find that account.", 404);
    const data: { emailVerifiedAt?: Date; phoneVerifiedAt?: Date; status?: "ACTIVE"; failedLoginCount?: number; lockedUntil?: null } = {};
    if (user.email === target) data.emailVerifiedAt = new Date();
    if (user.phone === target) data.phoneVerifiedAt = new Date();
    if (input.purpose === "VERIFY" || input.purpose === "REGISTER") data.status = "ACTIVE";
    data.failedLoginCount = 0;
    data.lockedUntil = null;
    await this.prisma.user.update({ where: { id: user.id }, data });
    if (input.purpose === "LOGIN" || input.purpose === "VERIFY" || input.purpose === "REGISTER") {
      return this.issueSession(user.id, ip, userAgent);
    }
    return { verified: true };
  }

  async forgotPassword(targetRaw: string, ip?: string) {
    const target = targetRaw.includes("@") ? targetRaw.toLowerCase() : targetRaw;
    const user = await this.prisma.user.findFirst({ where: { OR: [{ email: target }, { phone: target }] } });
    if (!user) return { sent: true };
    const channel = target.includes("@") ? "EMAIL" : "SMS";
    const devCode = await this.dispatchOtp(target, channel, "RESET", ip);
    return { sent: true, ...(devCode ? { devCode } : {}) };
  }

  async resetPassword(input: z.infer<typeof passwordResetSchema>, ip?: string) {
    const target = input.target.includes("@") ? input.target.toLowerCase() : input.target;
    await this.consumeOtp(target, "RESET", input.code);
    const user = await this.prisma.user.findFirst({ where: { OR: [{ email: target }, { phone: target }], deletedAt: null } });
    if (!user) throw new AppException("NOT_FOUND", "We could not find that account.", 404);
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash: await bcrypt.hash(input.password, env.BCRYPT_ROUNDS),
          failedLoginCount: 0,
          lockedUntil: null,
          mustChangePassword: false,
          status: user.status === "PENDING" ? "ACTIVE" : user.status,
        },
      }),
      this.prisma.userSession.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } }),
    ]);
    await this.audit.log({ actorId: user.id, action: "auth.password_reset", entityType: "User", entityId: user.id, ip });
    return { reset: true };
  }

  async changePassword(actor: Actor, currentPassword: string, nextPassword: string, ip?: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: actor.userId } });
    if (!user.passwordHash || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
      throw new AppException("UNAUTHORIZED", "The current password is not correct.", 401);
    }
    await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await bcrypt.hash(nextPassword, env.BCRYPT_ROUNDS), mustChangePassword: false },
    });
    await this.audit.log({ actorId: user.id, action: "auth.password_changed", entityType: "User", entityId: user.id, ip });
    return { changed: true };
  }

  async refresh(refreshToken: string, ip?: string, userAgent?: string) {
    let payload: { sub: string; sid: string; type: string };
    try {
      payload = await this.jwt.verifyAsync(refreshToken, { secret: env.JWT_REFRESH_SECRET });
    } catch {
      throw new AppException("UNAUTHORIZED", "Your session has expired. Sign in again.", 401);
    }
    if (payload.type !== "refresh") throw new AppException("UNAUTHORIZED", "Your session has expired. Sign in again.", 401);
    const session = await this.prisma.userSession.findUnique({ where: { id: payload.sid } });
    if (!session || session.revokedAt || session.expiresAt < new Date() || session.userId !== payload.sub) {
      throw new AppException("UNAUTHORIZED", "Your session has expired. Sign in again.", 401);
    }
    if (!safeEqual(session.refreshTokenHash, hashSecret(refreshToken, env.JWT_REFRESH_SECRET))) {
      await this.prisma.userSession.update({ where: { id: session.id }, data: { revokedAt: new Date() } });
      throw new AppException("UNAUTHORIZED", "Your session has expired. Sign in again.", 401);
    }
    await this.prisma.userSession.update({ where: { id: session.id }, data: { revokedAt: new Date() } });
    return this.issueSession(session.userId, ip, userAgent);
  }

  async logout(actor: Actor) {
    await this.prisma.userSession.update({ where: { id: actor.sessionId }, data: { revokedAt: new Date() } });
    return { signedOut: true };
  }

  async sessions(actor: Actor) {
    const items = await this.prisma.userSession.findMany({
      where: { userId: actor.userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { lastUsedAt: "desc" },
      select: { id: true, userAgent: true, ipAddress: true, createdAt: true, lastUsedAt: true, expiresAt: true },
    });
    return { items: items.map((item) => ({ ...item, current: item.id === actor.sessionId })) };
  }

  async revokeSession(actor: Actor, sessionId: string) {
    const session = await this.prisma.userSession.findFirst({ where: { id: sessionId, userId: actor.userId } });
    if (!session) throw new AppException("NOT_FOUND", "That device session was not found.", 404);
    await this.prisma.userSession.update({ where: { id: sessionId }, data: { revokedAt: new Date() } });
    return { revoked: true };
  }

  async profile(actor: Actor) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: actor.userId },
      include: {
        roles: { include: { role: true } },
        customerProfile: true,
        providerProfile: { select: { id: true, verificationStatus: true, businessName: true } },
        relationshipManagerProfile: { select: { id: true, employeeCode: true } },
      },
    });
    return {
      id: user.id,
      displayName: user.displayName,
      email: user.email,
      phone: user.phone,
      locale: user.locale,
      timezone: user.timezone,
      status: user.status,
      mfaEnabled: user.mfaEnabled,
      mustChangePassword: user.mustChangePassword,
      roles: user.roles.map((item) => item.role.code),
      permissions: actor.permissions,
      customer: user.customerProfile,
      provider: user.providerProfile,
      relationshipManager: user.relationshipManagerProfile,
    };
  }

  async setupMfa(actor: Actor) {
    if (!env.ENCRYPTION_KEY) throw new AppException("CONFIG_MISSING", "Set ENCRYPTION_KEY before enabling authenticator sign-in.", 503);
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: actor.userId } });
    if (user.mfaEnabled) throw new AppException("CONFLICT", "Authenticator sign-in is already on.", 409);
    const secret = base32Encode(randomBytes(20));
    await this.prisma.user.update({
      where: { id: user.id },
      data: { mfaSecretEncrypted: encryptField(secret, env.ENCRYPTION_KEY), mfaEnabled: false },
    });
    const label = encodeURIComponent(`${env.BRAND_NAME}:${user.email || user.phone}`);
    return { secret, otpauthUrl: `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(env.BRAND_NAME)}` };
  }

  async confirmMfa(actor: Actor, code: string) {
    if (!env.ENCRYPTION_KEY) throw new AppException("CONFIG_MISSING", "Encryption is not configured.", 503);
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: actor.userId } });
    if (!user.mfaSecretEncrypted) throw new AppException("VALIDATION_ERROR", "Start authenticator setup first.", 422);
    if (!verifyTotp(base32Decode(decryptField(user.mfaSecretEncrypted, env.ENCRYPTION_KEY)), code)) {
      throw new AppException("UNAUTHORIZED", "That authenticator code is not correct.", 401);
    }
    await this.prisma.user.update({ where: { id: user.id }, data: { mfaEnabled: true } });
    await this.audit.log({ actorId: user.id, action: "auth.mfa_enabled", entityType: "User", entityId: user.id });
    return { enabled: true };
  }

  async disableMfa(actor: Actor, password: string, code: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: actor.userId } });
    if (!user.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new AppException("UNAUTHORIZED", "The password is not correct.", 401);
    }
    if (!user.mfaSecretEncrypted || !env.ENCRYPTION_KEY) throw new AppException("VALIDATION_ERROR", "Authenticator sign-in is not on.", 422);
    if (!verifyTotp(base32Decode(decryptField(user.mfaSecretEncrypted, env.ENCRYPTION_KEY)), code)) {
      throw new AppException("UNAUTHORIZED", "That authenticator code is not correct.", 401);
    }
    await this.prisma.user.update({ where: { id: user.id }, data: { mfaEnabled: false, mfaSecretEncrypted: null } });
    await this.audit.log({ actorId: user.id, action: "auth.mfa_disabled", entityType: "User", entityId: user.id });
    return { enabled: false };
  }

  googleStart() {
    if (!integrationStatus().googleAuth) {
      throw new AppException("INTEGRATION_NOT_CONFIGURED", "Google sign-in is not configured.", 503);
    }
    const client = new OAuth2Client(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET, env.GOOGLE_CALLBACK_URL);
    return {
      url: client.generateAuthUrl({
        access_type: "online",
        scope: ["openid", "email", "profile"],
        prompt: "select_account",
      }),
    };
  }

  async googleCallback(code: string, ip?: string, userAgent?: string) {
    if (!integrationStatus().googleAuth) {
      throw new AppException("INTEGRATION_NOT_CONFIGURED", "Google sign-in is not configured.", 503);
    }
    const client = new OAuth2Client(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET, env.GOOGLE_CALLBACK_URL);
    const { tokens } = await client.getToken(code);
    if (!tokens.id_token) throw new AppException("UNAUTHORIZED", "Google did not return an identity token.", 401);
    const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: env.GOOGLE_CLIENT_ID });
    const profile = ticket.getPayload();
    if (!profile?.email || !profile.email_verified || !profile.sub) {
      throw new AppException("UNAUTHORIZED", "Google did not confirm that email address.", 401);
    }
    const email = profile.email.toLowerCase();
    let user = await this.prisma.user.findFirst({ where: { OR: [{ googleSub: profile.sub }, { email }] } });
    if (!user) {
      const role = await this.prisma.role.findUniqueOrThrow({ where: { code: "CUSTOMER" } });
      user = await this.prisma.user.create({
        data: {
          displayName: profile.name || email,
          email,
          googleSub: profile.sub,
          status: "ACTIVE",
          emailVerifiedAt: new Date(),
          roles: { create: { roleId: role.id } },
          customerProfile: { create: { fullName: profile.name || email, countryOfResidence: "" } },
        },
      });
    } else if (!user.googleSub) {
      user = await this.prisma.user.update({ where: { id: user.id }, data: { googleSub: profile.sub, emailVerifiedAt: user.emailVerifiedAt || new Date() } });
    }
    if (user.status === "SUSPENDED") throw new AppException("FORBIDDEN", "This account is suspended.", 403);
    return this.issueSession(user.id, ip, userAgent);
  }

  private async issueSession(userId: string, ip?: string, userAgent?: string) {
    const expiresAt = new Date(Date.now() + this.refreshTtlMs());
    const session = await this.prisma.userSession.create({
      data: { userId, refreshTokenHash: "pending", expiresAt, ipAddress: ip, userAgent: userAgent?.slice(0, 240) },
    });
    const refreshToken = await this.jwt.signAsync(
      { sub: userId, sid: session.id, type: "refresh" },
      { secret: env.JWT_REFRESH_SECRET, expiresIn: Math.floor(this.refreshTtlMs() / 1000) },
    );
    await this.prisma.userSession.update({
      where: { id: session.id },
      data: { refreshTokenHash: hashSecret(refreshToken, env.JWT_REFRESH_SECRET) },
    });
    const accessToken = await this.jwt.signAsync(
      { sub: userId, sid: session.id, type: "access" },
      { secret: env.JWT_ACCESS_SECRET, expiresIn: env.JWT_ACCESS_TTL as unknown as number },
    );
    await this.prisma.user.update({
      where: { id: userId },
      data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() },
    });
    await this.audit.log({ actorId: userId, action: "auth.login", entityType: "UserSession", entityId: session.id, ip });
    return { accessToken, refreshToken, expiresAt };
  }

  private refreshTtlMs() {
    const match = /^(\d+)([smhd])$/.exec(env.JWT_REFRESH_TTL);
    if (!match) return 30 * 24 * 60 * 60 * 1000;
    const amount = Number(match[1]);
    const unit = match[2];
    const multiplier = unit === "s" ? 1000 : unit === "m" ? 60000 : unit === "h" ? 3600000 : 86400000;
    return amount * multiplier;
  }

  private async sendOtp(email: string, phone: string, purpose: string, ip?: string) {
    if (integrationStatus().email) return this.dispatchOtp(email, "EMAIL", purpose, ip);
    if (integrationStatus().sms) return this.dispatchOtp(phone, "SMS", purpose, ip);
    return this.dispatchOtp(email, "EMAIL", purpose, ip);
  }

  private async dispatchOtp(target: string, channel: "EMAIL" | "SMS", purpose: string, ip?: string) {
    const since = new Date(Date.now() - 15 * 60 * 1000);
    const recent = await this.prisma.otpChallenge.count({ where: { target, purpose, createdAt: { gte: since } } });
    if (recent >= 5) throw new AppException("RATE_LIMITED", "Too many codes were requested. Wait 15 minutes and try again.", 429);
    const code = randomOtp();
    await this.prisma.otpChallenge.create({
      data: {
        target,
        channel,
        purpose,
        codeHash: hashSecret(code, env.OTP_PEPPER),
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
        ipAddress: ip,
      },
    });
    const template = await this.prisma.notificationTemplate.findUnique({ where: { event_channel: { event: "OTP", channel } } });
    const body = template
      ? renderTemplate(template.body, { brand: env.BRAND_NAME, code }, channel === "EMAIL")
      : `${env.BRAND_NAME} code: ${code}. It expires in 10 minutes.`;
    const configured = channel === "EMAIL" ? integrationStatus().email : integrationStatus().sms;
    if (configured) {
      await this.channels.send(channel, { to: target, subject: template?.subject?.replaceAll("{{brand}}", env.BRAND_NAME), body });
      return devExposeOtp ? code : undefined;
    }
    if (devExposeOtp) return code;
    throw new AppException("INTEGRATION_NOT_CONFIGURED", `${channel === "EMAIL" ? "Email" : "SMS"} delivery is not configured.`, 503);
  }

  private async consumeOtp(target: string, purpose: string, code: string) {
    const challenge = await this.prisma.otpChallenge.findFirst({
      where: { target, purpose, consumedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
    });
    if (!challenge || challenge.attempts >= 5) {
      throw new AppException("OTP_INVALID", "That code is invalid or has expired.", 401);
    }
    if (!safeEqual(challenge.codeHash, hashSecret(code, env.OTP_PEPPER))) {
      await this.prisma.otpChallenge.update({ where: { id: challenge.id }, data: { attempts: { increment: 1 } } });
      throw new AppException("OTP_INVALID", "That code is invalid or has expired.", 401);
    }
    await this.prisma.otpChallenge.update({ where: { id: challenge.id }, data: { consumedAt: new Date() } });
  }

  private async commissionRate() {
    const setting = await this.prisma.systemSetting.findUnique({ where: { key: "provider.defaultCommissionRate" } });
    const rate = setting && typeof setting.value === "object" && setting.value && "rate" in setting.value ? Number(setting.value.rate) : NaN;
    if (!Number.isFinite(rate)) {
      throw new AppException("CONFIG_MISSING", "Set the default provider commission before a provider can register.", 503);
    }
    return rate.toFixed(2);
  }
}
