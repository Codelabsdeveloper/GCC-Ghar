import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  SetMetadata,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { Observable, map } from "rxjs";
import { Reflector } from "@nestjs/core";

export class AppException extends HttpException {
  constructor(code: string, message: string, status: number, details?: unknown) {
    super({ success: false, error: { code, message, details } }, status);
  }
}

export const RAW_RESPONSE = "raw_response";
export const RawResponse = () => SetMetadata(RAW_RESPONSE, true);

@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const raw = this.reflector.get<boolean>(RAW_RESPONSE, context.getHandler());
    if (raw) return next.handle();
    return next.handle().pipe(map((data) => ({ success: true, data })));
  }
}

@Catch()
@Injectable()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<{ status: (code: number) => { json: (body: unknown) => void } }>();
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === "object" && body && "success" in body) {
        response.status(status).json(body);
        return;
      }
      const message = typeof body === "string" ? body : "The request could not be completed.";
      response.status(status).json({ success: false, error: { code: "REQUEST_FAILED", message } });
      return;
    }
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === "P2002") {
        response.status(HttpStatus.CONFLICT).json({
          success: false,
          error: { code: "CONFLICT", message: "That record already exists." },
        });
        return;
      }
      if (exception.code === "P2025") {
        response.status(HttpStatus.NOT_FOUND).json({
          success: false,
          error: { code: "NOT_FOUND", message: "We could not find that record." },
        });
        return;
      }
    }
    console.error("Unhandled error", exception instanceof Error ? exception.name : "unknown");
    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      success: false,
      error: { code: "INTERNAL", message: "Something went wrong. Please try again." },
    });
  }
}

export function pageMeta(page: number, pageSize: number, total: number) {
  return { page, pageSize, total, pageCount: Math.max(1, Math.ceil(total / pageSize)) };
}

export function money(value: { toFixed: (digits: number) => string } | null | undefined): string | null {
  return value == null ? null : value.toFixed(2);
}
