import { PipeTransform } from "@nestjs/common";
import type { ZodType } from "zod";
import { AppException } from "./http";

export class ZodPipe implements PipeTransform {
  constructor(private readonly schema: ZodType) {}

  transform(value: unknown) {
    const parsed = this.schema.safeParse(value ?? {});
    if (!parsed.success) {
      const details = parsed.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      }));
      throw new AppException("VALIDATION_ERROR", details[0]?.message || "Please check the form.", 422, details);
    }
    return parsed.data;
  }
}
