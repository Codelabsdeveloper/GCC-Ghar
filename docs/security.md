# Security checklist

Use this before a production launch.

- [ ] `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `OTP_PEPPER` are unique, at least 32 characters, and not the examples in `.env.example`.
- [ ] `ENCRYPTION_KEY` is set before anyone stores a full bank account number.
- [ ] `OTP_DEV_EXPOSE` is unset or not `true`. Production ignores it anyway.
- [ ] `ADMIN_PASSWORD` is set and stored in the host secret manager, not in git.
- [ ] TLS terminates in front of the web app and the API.
- [ ] `WEB_ORIGIN` is the real site origin. CORS allows credentials only for that origin.
- [ ] PostgreSQL is not exposed to the public internet. Backups are encrypted and a restore has been tested.
- [ ] Uploaded files stay on private storage. The API allows JPEG, PNG, WebP, and PDF after checking the file bytes, up to 10 MB, and checks the caller can access that owner.
- [ ] S3 credentials, when used, belong to a bucket that is not world-readable.
- [ ] Razorpay or the international gateway is confirmed with a real webhook before customers are told cards work. Until then, finance confirms manual transfers.
- [ ] Role grants in the database match the job. Creating another administrator requires `admin.config`.
- [ ] Relationship managers are assigned per customer. The API rejects access to customers who are not assigned.
- [ ] Medical notes require consent before an assigned manager can read them. Logs do not contain those notes, passwords, or OTP codes.
- [ ] Account lockout is five failures in 15 minutes. OTP requests are limited to five in 15 minutes, with five attempts per code.
- [ ] Sessions expire. Users can revoke other sessions from Account.
- [ ] Dependency review includes the current multer release. The API still uses the 1.x line that npm audit flags. Upgrade it before handling untrusted upload volume.

Authorization is permission-based. Guards load the user, the session, and the permission codes on each request. Public routes are marked explicitly. A missing permission returns 403. A missing or expired session returns 401.
