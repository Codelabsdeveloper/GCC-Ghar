import { ExecutionContext, SetMetadata, createParamDecorator } from "@nestjs/common";

export type Actor = {
  userId: string;
  sessionId: string;
  displayName: string;
  email: string | null;
  phone: string | null;
  locale: string;
  timezone: string;
  permissions: string[];
  roles: string[];
  customerId: string | null;
  providerId: string | null;
  providerVerified: boolean;
  relationshipManagerId: string | null;
  mustChangePassword: boolean;
};

export const IS_PUBLIC = "isPublic";
export const PERMISSIONS_KEY = "permissions";
export const ALLOW_PASSWORD_CHANGE = "allowPasswordChange";

export const Public = () => SetMetadata(IS_PUBLIC, true);
export const RequirePermissions = (...all: string[]) => SetMetadata(PERMISSIONS_KEY, { all });
export const RequireAnyPermissions = (...anyOf: string[]) => SetMetadata(PERMISSIONS_KEY, { any: anyOf });
export const AllowDuringPasswordChange = () => SetMetadata(ALLOW_PASSWORD_CHANGE, true);

export const CurrentActor = createParamDecorator((_: unknown, ctx: ExecutionContext): Actor => {
  return ctx.switchToHttp().getRequest<{ actor: Actor }>().actor;
});
