import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { bookingCreateSchema, pageQuerySchema, quotationSchema, reviewSchema, transitionSchema } from "@apniva/shared";
import type { z } from "zod";
import { CurrentActor, RequireAnyPermissions, RequirePermissions, type Actor } from "../../common/actor";
import { ZodPipe } from "../../common/zod.pipe";
import { BookingsService } from "./bookings.service";

@ApiTags("bookings")
@ApiBearerAuth()
@Controller("bookings")
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Get()
  @RequireAnyPermissions("bookings.read.own", "bookings.read.assigned", "bookings.read.all")
  list(@CurrentActor() actor: Actor, @Query(new ZodPipe(pageQuerySchema)) query: z.infer<typeof pageQuerySchema>) {
    return this.bookings.list(actor, query);
  }

  @Post()
  @RequireAnyPermissions("bookings.create", "bookings.review")
  create(@CurrentActor() actor: Actor, @Body(new ZodPipe(bookingCreateSchema)) body: z.infer<typeof bookingCreateSchema>) {
    return this.bookings.create(actor, body as never);
  }

  @Get("providers/available")
  @RequirePermissions("bookings.assign")
  available(@Query("serviceId") serviceId = "") {
    return this.bookings.assignable(serviceId);
  }

  @Get(":id")
  @RequireAnyPermissions("bookings.read.own", "bookings.read.assigned", "bookings.read.all")
  get(@CurrentActor() actor: Actor, @Param("id") id: string) {
    return this.bookings.get(actor, id);
  }

  @Post(":id/quotations")
  @RequirePermissions("quotations.manage")
  quote(@CurrentActor() actor: Actor, @Param("id") id: string, @Body(new ZodPipe(quotationSchema)) body: z.infer<typeof quotationSchema>) {
    return this.bookings.quote(actor, id, body);
  }

  @Post(":id/transition")
  @RequireAnyPermissions("bookings.transition.customer", "bookings.transition.provider", "bookings.transition.staff", "bookings.review")
  transition(@CurrentActor() actor: Actor, @Param("id") id: string, @Body(new ZodPipe(transitionSchema)) body: z.infer<typeof transitionSchema>) {
    return this.bookings.transition(actor, id, body);
  }

  @Post(":id/review")
  @RequirePermissions("reviews.create")
  review(@CurrentActor() actor: Actor, @Param("id") id: string, @Body(new ZodPipe(reviewSchema)) body: z.infer<typeof reviewSchema>) {
    return this.bookings.review(actor, id, body);
  }
}
