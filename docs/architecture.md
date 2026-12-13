# Architecture

## Repository analysis

The repository started empty apart from git metadata. There was no existing framework, component library, or API to preserve. The application is a new npm-workspaces monorepo.

| Path | Role |
| --- | --- |
| `apps/api` | NestJS 11 REST API under `/api/v1` |
| `apps/web` | Next.js 15 portals |
| `apps/mobile` | Expo foundation, outside workspaces |
| `packages/shared` | Rules shared by API, web, and mobile |
| `packages/database` | Prisma schema, migrations, seed |

One web deployment serves every role. The signed-in user's permissions choose the portal: customer `/app`, provider `/provider`, relationship manager `/manage`, admin `/admin`. A second Next.js app per role would duplicate the booking and design system. Mobile stays separate because Expo and the web app should not share one React install.

## Request path

The browser keeps the access token in `sessionStorage` and sends it as a bearer token. The API also sets an httpOnly refresh cookie on `/api/v1/auth` and a non-httpOnly `apniva_session` cookie so Next.js middleware can redirect unsigned visitors. Middleware does not trust that cookie as proof of identity. The API still checks the access token, session row, user status, and permissions.

Responses use `{ success, data }` or `{ success: false, error: { code, message, details } }`. Lists are `{ items, meta }` inside `data`.

## Booking states

Statuses move only through the transitions in `packages/shared/src/booking.ts`. The actor is derived from permissions, not from a hardcoded role name:

- `bookings.read.all` or `admin.dashboard` acts as admin.
- Otherwise `bookings.transition.staff` acts as a relationship manager.
- Otherwise `bookings.transition.provider` acts as a provider.
- Otherwise the actor is the customer.

Illegal transitions return `INVALID_STATE` (409). Each change is inserted into `BookingStatusHistory`. Database triggers reject updates and deletes on that table, on visit reports, and on audit logs.

A fixed-price service creates a quotation immediately and waits for the customer. Quoted services wait for a staff quotation. Approving a quotation creates an invoice and a pending payment. Completing a booking records provider earnings from the approved total minus the provider's commission. A recurring booking creates the next occurrence when the current one is completed. The subscription does not make the service free.

## Money and plans

Amounts are stored as decimals and calculated in integer minor units. Tax comes from the `TaxRate` table when the `tax.applyByDefault` setting is on. The seeded GST rate is reference data, not a number buried in booking code. Commission starts from `provider.defaultCommissionRate` and is copied onto the provider.

Plan fees and service charges are separate. `SubscriptionPlanService.serviceChargeIncluded` defaults to false. A visit past the plan limit is marked billable. It is not refused.

## Privacy

Medical notes on a family profile are returned to the customer and to anyone with `family.medical.read`. An assigned relationship manager sees them only after a `MEDICAL_DATA` consent that has not been revoked. Doctor and hospital names stay visible to the assigned manager because they are needed in an emergency. Visit GPS is stored only when `gpsConsent` is true. Audit metadata and logs pass through a redaction helper that removes passwords, OTP codes, medical notes, bank fields, and tokens.

Healthcare screens state that APNIVA coordinates appointments. Clinical care is delivered by licensed professionals. Emergency screens state that the platform does not replace 112, 108, or 101, and they show the public directory for India.

## Assumptions

- One active relationship manager per customer. A property may name a coordinator when the editor has `bookings.assign`.
- Service amounts are stored in the service currency, which the seed sets to INR. There is no foreign-exchange conversion yet.
- Customers register with both email and mobile. Staff accounts can be created active with `mustChangePassword`.
- Rent is marked received only by the customer who owns the property, or by someone with `payments.record`.
- An emergency also opens an urgent booking when the catalogue contains `emergency.response`.
- Scheduled times use the property timezone `Asia/Kolkata` when a property is attached, otherwise the customer's timezone.
- Background work runs in the API process with `@nestjs/schedule`. `REDIS_URL` is reserved for a future queue. It is not required for quotation expiry, emergency escalation, or subscription renewal.

## Core data

```mermaid
erDiagram
  User ||--o| CustomerProfile : has
  User ||--o| ProviderProfile : has
  User ||--o| RelationshipManagerProfile : has
  User }o--o{ Role : granted
  Role }o--o{ Permission : grants
  CustomerProfile ||--o{ Property : owns
  CustomerProfile ||--o{ FamilyMember : includes
  CustomerProfile ||--o{ CustomerAssignment : assigned
  RelationshipManagerProfile ||--o{ CustomerAssignment : manages
  CustomerProfile ||--o{ Booking : requests
  Service ||--o{ Booking : fulfills
  Booking ||--o{ BookingStatusHistory : records
  Booking ||--o{ Quotation : quotes
  Booking ||--o{ Payment : pays
  CustomerProfile ||--o{ Subscription : holds
  SubscriptionPlan ||--o{ Subscription : defines
  FamilyMember ||--o{ Visit : receives
  Visit ||--o{ VisitReport : reports
  CustomerProfile ||--o{ EmergencyRequest : raises
```

The full column set, indexes, and foreign keys are in `packages/database/prisma/schema.prisma`. Production changes go through `prisma/migrations`. The seed does not recreate tables.

## Modules

Authentication, customers and properties, family, catalogue, bookings and quotations, visits, emergencies, office setup, care coordination, tenants and rent, subscriptions, payments, providers, notifications, support, and admin configuration each have their own Nest module or a focused service behind one controller. Swagger groups them. The web client uses one `api()` helper rather than a second client per portal.
