import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import { env } from "../config/env";
import { PrismaService } from "../prisma/prisma.service";
import { ALLOW_PASSWORD_CHANGE, IS_PUBLIC, PERMISSIONS_KEY, type Actor } from "./actor";
import { AppException } from "./http";

type AccessPayload = { sub: string; sid: string; type: string };

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [context.getHandler(), context.getClass()]);
    if (isPublic) return true;
    const request = context.switchToHttp().getRequest<{ headers: { authorization?: string }; actor?: Actor }>();
    const header = request.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    if (!token) throw new AppException("UNAUTHORIZED", "Sign in to continue.", 401);
    let payload: AccessPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessPayload>(token, { secret: env.JWT_ACCESS_SECRET });
    } catch {
      throw new AppException("UNAUTHORIZED", "Your session has expired. Sign in again.", 401);
    }
    if (payload.type !== "access" || !payload.sub || !payload.sid) {
      throw new AppException("UNAUTHORIZED", "Sign in to continue.", 401);
    }
    const [user, session] = await Promise.all([
      this.prisma.user.findFirst({
        where: { id: payload.sub, deletedAt: null },
        include: {
          roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } },
          customerProfile: { select: { id: true } },
          providerProfile: { select: { id: true, verificationStatus: true } },
          relationshipManagerProfile: { select: { id: true, isActive: true } },
        },
      }),
      this.prisma.userSession.findUnique({ where: { id: payload.sid } }),
    ]);
    if (!user || !session || session.userId !== user.id || session.revokedAt || session.expiresAt < new Date()) {
      throw new AppException("UNAUTHORIZED", "Your session has expired. Sign in again.", 401);
    }
    if (user.status === "SUSPENDED") throw new AppException("FORBIDDEN", "This account is suspended.", 403);
    if (user.status !== "ACTIVE") throw new AppException("FORBIDDEN", "Verify your account before continuing.", 403);
    const permissions = [...new Set(user.roles.flatMap((item) => item.role.permissions.map((entry) => entry.permission.code)))];
    const actor: Actor = {
      userId: user.id,
      sessionId: session.id,
      displayName: user.displayName,
      email: user.email,
      phone: user.phone,
      locale: user.locale,
      timezone: user.timezone,
      permissions,
      roles: user.roles.map((item) => item.role.code),
      customerId: user.customerProfile?.id ?? null,
      providerId: user.providerProfile?.id ?? null,
      providerVerified: user.providerProfile?.verificationStatus === "VERIFIED",
      relationshipManagerId: user.relationshipManagerProfile?.isActive ? user.relationshipManagerProfile.id : null,
      mustChangePassword: user.mustChangePassword,
    };
    const allowPassword = this.reflector.getAllAndOverride<boolean>(ALLOW_PASSWORD_CHANGE, [context.getHandler(), context.getClass()]);
    if (actor.mustChangePassword && !allowPassword) {
      throw new AppException("PASSWORD_CHANGE_REQUIRED", "Change your password before continuing.", 403);
    }
    request.actor = actor;
    return true;
  }
}

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const rule = this.reflector.getAllAndOverride<{ all?: string[]; any?: string[] }>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!rule) return true;
    const actor = context.switchToHttp().getRequest<{ actor?: Actor }>().actor;
    if (!actor) return true;
    const ok = rule.all
      ? rule.all.every((code) => actor.permissions.includes(code))
      : (rule.any ?? []).some((code) => actor.permissions.includes(code));
    if (!ok) throw new AppException("FORBIDDEN", "You do not have access to this.", 403);
    return true;
  }
}
