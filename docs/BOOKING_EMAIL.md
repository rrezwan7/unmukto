# Booking notifications and vouchers

The voucher works without email configuration. In My Bookings, customers can
download the current PDF for their confirmed or completed trips. The language
follows the dashboard preference. Keep downloaded copies private. A download
reflects the booking at that moment. A later cancellation prevents a new
download but cannot recall a saved file. Use the admin booking record to
verify current status.

## Email setup

Outbound mail is off by default. These settings belong in the server environment.
Do not put keys in the repository, browser, or chat.

1. Set up a sender domain in [Resend](https://resend.com/domains) and verify
   the requested DNS records. Create a sending key scoped to that domain.
2. In the intended Vercel environment set `RESEND_API_KEY` and set
   `BOOKING_EMAIL_FROM` to a verified sender such as
   `Unmukto <bookings@your-domain.example>`. Check that `AUTH_URL` points
   to the correct website. My Bookings links use this origin.
3. Set `BOOKING_EMAIL_ENABLED=true` only in the environment where mail should
   be delivered. Redeploy that environment. Keep local development and
   previews disabled unless they have isolated data and a controlled inbox.
4. With permission to send a test email, use a controlled account to verify
   receipt and the My Bookings link. Inspect provider delivery logs for bounces.
   To stop sends, set the flag to false and redeploy.

Messages are bilingual and go only to the signed-in customer's verified account
address. The editable contact email and anonymous guest bookings are excluded.
Events include a new hold, payment submission, confirmation, balance approval,
rejection, returned payment, cancellation, recorded refund and staff release.
Hold expiry is derived from the clock and does not send a separate email.

Notifications are best effort. A new event schedules work after the database
transaction commits. Resend receives an idempotency key for each event.
Timeouts, HTTP 429 and server errors receive one retry using the same key.
A send failure never reverses a payment or booking. Check server logs for
`Booking notification failed` with the booking ID and event type. There is
no persistent delivery queue or automatic backfill when mail is enabled.

[Resend email API](https://resend.com/docs/api-reference/emails/send-email) ·
[Idempotency keys](https://resend.com/docs/dashboard/emails/idempotency-keys)
