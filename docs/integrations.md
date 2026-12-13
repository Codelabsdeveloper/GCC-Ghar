# Integrations

Each integration is an adapter. If the credentials are empty, the feature reports that it is not configured. The product must not tell customers that card payments, WhatsApp, SMS, or maps are live until the checks below pass.

The public config endpoint and `/api/v1/health` return the same flags: email, SMS, WhatsApp, push, Razorpay, international payments, maps, Google sign-in, S3, and field encryption. Manual bank transfer is always available as a payment method. Capturing it still requires a staff member with `payments.record` to confirm the money arrived.

## Payments

Set `company.bank` in Admin → Settings to an object with `accountName`, `bankName`, `accountNumber`, `ifsc`, and `instructions`. Until `accountNumber` is present, the billing screen says bank details are not configured.

Razorpay needs `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`. The webhook is `POST /api/v1/webhooks/razorpay` and checks the signature against the raw body. A payment becomes captured only after that check, or after staff confirmation.

The international adapter POSTs the amount to `INTL_PAYMENT_API_URL` with `INTL_PAYMENT_API_KEY` and expects a JSON body containing `id`. Confirm the provider's real request and webhook format before relying on it. Refunds are stored as `REQUESTED`. They are not marked complete inside APNIVA until finance processes them.

## Messages

| Channel | Required variables | Behaviour |
| --- | --- | --- |
| Email | `SMTP_HOST`, `SMTP_FROM`, and usually `SMTP_USER` / `SMTP_PASS` | Sent with nodemailer |
| SMS | `SMS_HTTP_ENDPOINT`, `SMS_HTTP_AUTH` | POST `{ to, message }` |
| WhatsApp | `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` | Graph API text message. Session rules and approved templates are the provider's constraint |
| Push | `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | FCM HTTP v1 |

OTP codes are never copied into the in-app notification feed. Registration, booking, quotation, visit, payment, subscription, emergency, and support events use templates stored in `NotificationTemplate`. Customers can turn channels off. OTP, password reset, and emergency events still create an in-app record.

## Maps and Google sign-in

`GOOGLE_MAPS_API_KEY` enables server-side geocoding. Without it, `GET /api/v1/maps/geocode` returns 503 and addresses are entered manually.

Google sign-in starts only when `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_CALLBACK_URL` are all set. New Google users must finish country and home-city onboarding. The callback sends the browser to `/login/callback` with an access token in the query string, then the page removes it from the address bar.

## Files

`STORAGE_DRIVER=local` writes to `uploads/`. For S3, set `STORAGE_DRIVER=s3` plus `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY`, and `S3_SECRET_KEY`. `S3_ENDPOINT` is for S3-compatible stores.

## Video consultations

There is no video-call adapter yet. Healthcare requests coordinate an appointment with a named hospital or doctor. They do not open a call inside APNIVA.
