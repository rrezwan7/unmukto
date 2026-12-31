# Unmukto — Project Status & Continuity

Last updated: 2026-12-31 (Asia/Dhaka)

## Current checkpoint

Working branch: `feature/gemini-next-task`. Vercel deploys production from
`main`. The owner reports that the homepage, catalog, and fare calculator from
the previous release work on Vercel and confirmed that production admin login
with GitHub works.

The development workspace and Vercel share one hosted PostgreSQL database.
The shared schema reached migration 24 on 2026-12-31 (Asia/Dhaka). Prisma
verified the schema. After migration 11, the homepage, catalog, and login continued
to respond. An earlier production deployment used merge `7d1f139`. After the production
Google OAuth configuration and redeploy, the owner confirmed their email
appeared on the live My Bookings page. The operator completed an isolated
paid booking and refund rehearsal. Live tours still need payment instructions
and owner-selected cancellation terms.
The guest reservation migration was applied and verified on that database on
2026-11-22 (Asia/Dhaka). The feature branch adds manual confirmation and
booking-specific assignment links. The manual confirmation migration has also
been applied and verified on the shared database. The owner tested booking
confirmation, bus seat assignment, and hotel room assignment successfully on
localhost. Vehicle and seat editing and guarded departure vehicle removal have
passed browser checks on a disposable database. Hotel, room, and scheduled
stay editing passed the same verification. Confirmed guest reservations now show
bus seat and hotel room assignment progress. Staff room allotments and
overlapping-departure capacity checks passed on disposable PostgreSQL. The
owner approved applying the room allotment migration to the shared database,
where Prisma verified the resulting schema. The feature branch adds customer
sign-in and signed-in checkout. The customer account migration is applied to the
shared database. The owner verified live Google sign-in on localhost in
Microsoft Edge and completed a signed-in checkout and staff confirmation
rehearsal on isolated PostgreSQL. Staff can release unpaid seat holds
after the reservation release migration. Checkout can hold seats and rooms
together for departures where staff enable lodging holds. Both tools work with
guest booking.

## Implemented

- Auth.js GitHub admin sign-in, numeric GitHub ID allowlist, protected admin pages
  and APIs, same-origin mutation checks, shared navigation and sign-out.
- Tour and departure creation/listing, and departure details.
- Departure passenger pricing create/update and room option management, with
  shadcn Base Nova forms. PostgreSQL numeric fares use strings in Prisma inputs.
- Vehicle creation/listing and reusable seat-layout assignment. Allocated vehicles
  cannot switch layouts. Seat-layout list and detail map pages are available.
- Departure vehicle allocation and departure-specific seat availability.
- Admin passenger seat assignment with booking/departure membership, allocation,
  seat/layout membership, enabled-seat and passenger eligibility checks. Adults
  and paid children on confirmed bookings and older pending bookings without an
  expiry can be assigned. Child eligibility uses the booking pricing snapshot.
  Infants do not consume seats.
- Departure-scoped seat assignment uniqueness and per-hotel-stay room assignment
  uniqueness are represented in the contract and migration packages.

The user reports manual testing of login, pricing/rooms, vehicle/layout assignment,
departure allocation/availability and passenger seat assignment before this session.

## Seat layout creation milestone

- `/admin/seat-layouts` now includes a name/optional-description form, reusing
  `POST /api/seat-layouts`; creation opens the new layout detail page.
- `/admin/seat-layouts/[id]` now adds seats one at a time through the existing
  `POST /api/seat-layouts/[id]/seats` batch endpoint with a single-seat payload.
  Fields: seat number (1–20 characters), row and column (1–100), enabled state.
- The API normalizes labels to uppercase and rejects duplicate labels/positions.
  The form displays server errors, preserves input on failure, prevents repeated
  submissions while saving, and refreshes the map/counts on success.
- Detail pages link back to the layout list. Layout changes affect all vehicles
  sharing that layout; gaps can represent aisles. Adding or editing a seat
  requires confirmation when multiple vehicles use the layout.

## Hotel & Room Stays Management milestone

- `/admin/hotels` allows registering partner hotels (`name`, `location`, `phone`,
  `address`, `description`, `isActive`) using `POST /api/hotels` and lists all hotels.
- `/admin/hotels/[id]` manages physical rooms (`POST /api/hotels/[id]/rooms`),
  supporting `SHARED`, `COUPLE`, and `PRIVATE` room types, 1–20 passenger capacities,
  and room-number uniqueness within each hotel.
- `/admin/departures/[id]` now features live accommodation management via
  `DepartureHotelStays` and `StayRoomAssignmentPanel`, replacing the earlier placeholder:
  - Stays are scheduled with check-in and check-out dates (`POST /api/departures/[id]/hotel-stays`).
  - Stays can be removed when unassigned (`DELETE /api/departures/[id]/hotel-stays/[stayId]`).
  - Per-stay room assignment engine (`POST/DELETE /api/departures/[id]/hotel-stays/[stayId]/room-assignments`)
    enforces departure membership, booking eligibility, stay
    membership, room capacity limits, and per-stay uniqueness `(passengerId, hotelStayId)`.
- The in-memory table scans in `GET /api/departures/[id]/pricing` were replaced with
  database-filtered queries (`.where({ departureId }).first()` and `.all()`).
- Added "Hotels" to the primary admin navigation header.

## Customer homepage and tour discovery (Phases 3A and 3B)

- Isolated public query service in `src/lib/catalog.ts` (`getPublicTours` and `getPublicTourBySlug`)
  strictly filtering published data (`isActive: true`, `customerVisible: true`, `isAvailable: true`).
- The homepage replaces the development progress section with a Bangla-first
  search and up to three distinct upcoming tours, prioritizing open departures.
  The help section includes the owner’s public WhatsApp and email links.
  The desktop search bar becomes a dialog on phones.
- `/tours` lists each future public departure separately. Search tour names,
  slugs and itinerary destinations. Filter by Bangladesh month, budget and
  duration or order by date and starting fare. Filters are kept in the URL.
  Each card uses one date for availability, the single-adult fare including
  the lowest available room surcharge, and the applicable deposit. The
  details link targets that departure. Checkout rechecks inventory.
- The homepage, catalog and My Bookings share the language preference.
  Existing booking-only cookies still work. Sample tour names have Bangla
  labels. Admin content otherwise retains the language it was written in.
  Phase 3C extends the same preference to tour details and checkout.
- The approved generated imagery in `public/images/bangladesh.jpg` supplies
  the hero and three destination fallbacks. Saved tour covers take priority.
  No schema or hosted data change is required.
- Phase 3C adds a responsive tour gallery, itinerary and travel FAQs.
  The catalog selects the matching departure. A sticky quote on desktop
  and a booking sheet on phones show room choices, party size, total,
  deposit, balance and cancellation terms. Sign-in retains the selection.
  Customers can review traveler details before reserving, submit a manual
  payment, and return to the confirmed booking for a voucher or to pay the balance.
- Admins can add gallery image links, highlights, package details, FAQs and
  pickup defaults on the tour, then override pickup details on a departure
  under Setup. Sajek uses generated fallback imagery when needed.
  Migration 12 (`20261214T1215_tour_guide_pickup`) adds optional TourGuide
  and DeparturePickup tables. Applied locally and on the hosted database.
  Prisma verified the hosted schema. Guide editing requires
  migration 12 and public pages still work without these tables.

## Tour photos (Phase 3D)

- Open **Admin → Tours → Edit tour → Photos**. Choose or drop up to 12
  JPG, PNG or WebP photos (15 MB each), or add HTTPS and /images/ links.
  Tap a photo to change the cover, edit a caption, replace, move, or remove
  it. The first photo is the cover. Preview and discard work locally.
  **Save photos** publishes the whole gallery together. Public photos
  support swipe, keyboard navigation and optional captions.
- No migration. Tour.coverImage keeps the first URL. TourGuide.gallery
  stores ordered JSON including captions and upload IDs. Legacy newline
  galleries remain readable and empty galleries use existing fallbacks.
- Set server-only CLOUDINARY_URL in .env and Vercel for hosted uploads.
  Use the Cloudinary API Keys page and the format in .env.example. Restart
  or redeploy after configuration. Without it, link management still works.
  The local demo always uses ~/.local/share/unmukto-demo/photos.
- Browser compression caps each upload at 320 KB. The authenticated route
  rechecks files with Sharp, strips metadata and stores WebP. Cleanup is
  best effort after replacement, removal or failed saves. It skips external
  links and assets still referenced by a tour. Check server logs for failures.

## Public pages and website content (Phase 3F)

- About, Contact and FAQ use the public language preference and navigation.
  By default the homepage shows the first three visible questions. The FAQ supports
  keyword search and five categories. WhatsApp, phone and email are shared
  across the public website and customer support links.
- Open **Admin → Setup → Website content** at /admin/content. Each section
  has its own draft and published version. Edit both translations, preview
  them and publish together. In articles, start section headings with ## and
  a space. FAQs share order, category and visibility across languages.
- Booking, cancellation, terms and privacy start as private suggestions for
  business and legal review. Until published, these pages return 404 and
  stay out of the footer. Published versions appear at /policies/booking,
  /policies/cancellation, /policies/terms and /policies/privacy with the
  publication date in Bangladesh time. Text edits never change booking rules.
- Migration 13 (20261219T2132_website_content) adds WebsiteContent only.
  The hosted migration passed full Prisma verification. Public pages
  use defaults without this table, and admin editing requires the migration.

## Homepage content and banners (Phase 3G)

- Go to **Admin → Setup → Website content → Homepage** at
  `/admin/content/homepage`. Each tab has its own draft and publication.
  **Save & preview** opens the saved revision in a private desktop or mobile
  preview. Other sections use their published content. Publish updates both
  languages together. Restore defaults stages a reset for that tab.
- Keep one default banner and up to five promotions. Enabled promotions
  require non-overlapping windows in Bangladesh time. The homepage checks
  the schedule on each request, including the start and excluding the end.
  Preview always shows the selected banner. Announcements support open-ended
  windows and can be dismissed until the next publication.
- Upload a desktop photo and optional phone photo using the existing Cloudinary
  settings. Each has its own focal position. Extra shading applies to both.
  Demo uploads stay local. Replaced images still in a draft or live banner
  are retained. The built-in artwork remains available without any uploads.
- Choose up to three featured tours and drag or use arrows to reorder.
  Current departures supply fares and availability. Empty slots use automatic
  results. Banner and announcement buttons fall back to all tours if their
  target has no open departure.
- Edit the upcoming tours heading, subtitle and three benefit cards. Pick
  up to three published FAQs. Hidden or missing questions are replaced by
  visible ones. Contact details remain shared with the Contact page.
- Reuses migration 13 and the existing WebsiteContent revision checks.
  No migration or hosted data edits are needed.

## Saved tours, recent visits and sharing (Phase 3H)

- The heart on a catalog card, homepage card or tour details page saves the
  tour across departure dates. Open **Saved tours** from the header or
  My bookings at `/account/saved`. Guest saves live in this browser.
  After Google sign-in, a verified customer session merges guest choices
  into the account. The server validates ownership on each change.
- Saved cards use the earliest open public departure, including current seats,
  fare and deposit. If no open date exists they show availability without
  a booking button. Hidden or archived tours expose no private details.
  **Book now** opens the existing date and price controls. Checkout rechecks
  capacity and pricing. Tour comparison was excluded at the owner's request.
- Tour details show up to four other recently visited public tours. The
  browser stores the IDs locally, and Clear history removes them. Sharing
  supports WhatsApp, copy link and native sharing on compatible devices.
  The link includes only the selected departure. Social previews use the
  tour cover with the existing destination artwork as a fallback.
- Migration 14 (`20261219T2220_saved_tours`) adds SavedTour and unique
  account/tour pairs. Applied locally and to hosted PostgreSQL on 2026-12-20.
  The hosted preview showed only this additive migration. The table was
  present after migration, and the tracked db reference advanced to 14.
  Counts remained at 10 tours, 19 departures, 22 bookings, 15 payments
  and one customer account.

## Homepage testimonials, tour figures and social links (Phase 3I)

- **Admin → Setup → Website content → Homepage** has two new tabs.
  Testimonials and Tour figures each have independent visibility, drafts,
  bilingual previews and publication. Both are hidden by default.
- Staff may add up to 12 testimonials, reorder, hide or remove them, and
  optionally upload a photo, select a tour and set the travel month.
  The tour name is saved as it appeared when selected. Obtain permission
  to use genuine feedback and photos. No customer submission or rating system.
- The slider between the benefits and FAQ shows three cards on desktop,
  two on tablets and one on phones. It supports swiping, manual controls,
  pausing and reduced motion. Hidden entries stay off the public page.
- Enter verified totals for completed tours, destinations, travellers and
  years of experience. Empty fields are omitted. A trailing + is optional.
- **Website content → Contact & social links** controls the Facebook page,
  Facebook group, Instagram, YouTube and WhatsApp. Empty links are hidden.
  The Contact page and footer use the same settings. Clearing WhatsApp
  also removes chat links and leaves email support available.
- Reuses WebsiteContent and existing photo storage. No migration. The local
  demo includes unpublished example drafts for the two new tabs only.
  The examples and figures are illustrative and must be replaced before
  any real publication.

## Booking modifications and same-tour transfers (Phase 3T)

- Migration 24 (`20261231T1304_booking_changes`)
  adds BookingChange, a per-tour fee and cumulative booking fees. Applied
  and verified on hosted PostgreSQL on 2026-12-31. No migrations remained
  pending. Both fee fields were zero and BookingChange was empty.
- Admin → Bookings → booking reference → Manage booking. Prepare a
  proposal with a reason, then confirm separately. Booking officers can
  correct names and contact details or prepare a proposal. Managers and
  owners approve transfers, room changes, replacements and roster changes.
  Owners can configure a tour fee (default ৳0) or override it per proposal.
- My Trips → Booking changes supports requests, withdrawal, history and
  acceptance of increases. Staff record consent for guest bookings without
  a linked account. Messages, payments and refund transfers remain manual.
  Record a completed adjustment refund using the amount and reference.
- Original verified transfers stay on file. Revised fares carry forward
  the existing discount as a fixed amount. The credited passenger balance
  excludes any adjustment owed, recorded separately from cancellation
  refunds. A replacement clears the former traveller's private fields.
  Price increases on account bookings require fresh consent after edits.
- Confirmation locks departures in ID order, validates the current booking,
  checks inventory and reassigns rooms for every scheduled stay. A missing
  matching allotment blocks the change. Original terms and reference remain.
  Date changes release old seat assignments. Reports include adjustment
  refunds and vouchers use the approved itinerary, travellers and amounts.
- Local Sajek examples UM-DEMO-T501 through T507 cover an open request,
  a higher fare, a pending refund, a room upgrade, a replacement, a
  rejected transfer and a recorded refund. Use the booking reference to
  find these examples after a fresh demo database setup.

## Waitlist and availability (Phase 3S)

- Migration 23 (`20261225T0955_waitlist`) adds
  WaitRequest and WaitContact. Applied to hosted PostgreSQL on 2026-12-30.
  Full schema verification passed with no pending migrations. Both new tables
  were empty after migration. Waitlist demo data remains local.
- Sold-out published departures with bookings enabled show alternate dates
  and a bilingual waitlist. Customers sign in with the existing Google account.
  One active request per account or normalized Bangladesh mobile number per
  departure. Rejoining resets priority. Joining creates no payment or hold.
- My Trips shows current openings, alternate dates and a confirmed opt-out.
  Book now uses regular checkout with current seat and lodging checks.
- Owners, managers and booking officers see Departure → Waitlist. The
  oldest groups that fit appear first. Call or open WhatsApp manually,
  then record the outcome. No waitlist messages are sent automatically.
  Dashboard alerts use current inventory, exclude contacted customers and
  return after unpaid holds expire. No-answer attempts stay actionable.
- Reports → Tour summary → Waitlist & conversions uses join dates and
  selected tour/departure. Revenue uses the fare of the first currently
  confirmed or completed reservation on that account and departure created
  after joining. Real and demo totals are separate.
- Local demo has 10 requests. Sajek #15 is full with alternative dates,
  #16 has two seats and a mix of group sizes, contact histories and a
  withdrawal. #5 has a converted booking worth ৳2,400. #6 shows demand
  for Cox’s Bazar. Dummy phone numbers are for display only.

## Trip completion and history (Phase 3R)

- Migration 22 (`20261225T0849_trip_completion`)
  adds TripLog for decisions, the affected booking IDs and private team notes.
  Applied and verified locally and on hosted PostgreSQL on 2026-12-25.
  Full schema verification passed, with no pending migrations and zero
  hosted TripLog rows immediately after migration.
- Dashboard shortcuts lead to in-progress departures, returns awaiting
  completion and outstanding costs. Open Departures → Trip review for the
  checklists, absent passengers and PDF or Excel summaries. The schedule
  uses Dhaka time and the end of the last day for untimed returns.
- Owners and managers can complete a returned trip after attendance is
  finalized against the current roster. Approval, refunds, expenses and
  vendor balances remain separate. Financial accounts never close here.
  Staff can verify a matching balance submitted before departure after the
  trip returns. The customer payment submission deadline is unchanged.
- Completion updates fully paid confirmed bookings with a boarded passenger
  and no pending payment. No-shows and unsettled bookings keep their status.
  Customer history distinguishes absences, keeps vouchers and offers
  available repeat bookings and alternative tours in both languages.
  Booking eligibility is evaluated at completion. A late payment verification
  alone does not change a confirmed booking to completed.
- Cancellation requires no active booking, hold, attendance or payment
  under review. Only owners can reopen explicit decisions, with a reason.
  Reopening restores just the bookings changed by the decision and leaves
  reservations closed and hidden. Private trip notes are available to
  owners, managers and the assigned coordinator. Exports omit notes.
- Local demo only, via `npm run demo -- --start` after a production build.
  Sreemangal (R401–402) has finalized attendance, one absence and settled
  costs. Cox’s Bazar (R403–404) needs check-in, verification of bank transfer
  DEMO-BAL403 for ৳700, breakfast approval and an ৳800 hotel payment.
  Older examples include a completed trip (C301) and cancellation (C303).
  Demo IDs use the UM-DEMO- prefix. Seeding preserves subsequent edits.

## Passenger check-in (Phase 3Q)

- Open a departure → Passenger lists → Passenger check-in. Owners, managers
  and booking officers can use it. Coordinators can access assigned trips only.
  Accountants cannot access attendance or reports containing passenger names.
- New confirmed vouchers include a QR code carrying only a versioned booking
  reference. The camera or photo reader runs on the staff device. Scanning
  filters the current roster for review. Staff check in each person separately,
  including children and infants. Older vouchers work via manual search.
  Camera access requires HTTPS or localhost and browser permission.
- Filter by vehicle or attendance, call the passenger or booking contact and
  use Undo to return to Waiting. Attendance refreshes every 15 seconds while
  visible. The server checks the active roster, departure and event revisions
  under a departure lock. No payment, booking or seat changes are made.
- After every passenger is marked, finalize the entire departure. Owners and
  managers can reopen it. Saved final rosters and full-trip Excel/PDF exports
  omit phone numbers. Staff activity is recorded in the same transaction.
- Migration 21 (`20261225T0823_passenger_boarding`) adds BoardingEvent.
  Applied to hosted PostgreSQL after approval on 2026-12-25. Full schema
  verification passed with no pending migrations. The hosted attendance
  table was empty after migration. Demo attendance remains local.
  The local demo seeds an in-progress Sajek roster and a finalized Cox’s Bazar
  trip. Use demo voucher UM-DEMO-103 to try a two-person check-in.

## Trip expenses and profit (Phase 3P)

- Migration 20 (`20261224T2130_trip_finances`) adds TripLedger and TripExpense.
  Verified on isolated and hosted PostgreSQL on 2026-12-25. Full schema
  verification passed with no pending migrations. Both new hosted tables
  were empty immediately after migration. Demo finances remain local.
- Open Reports → Expenses & profit or the Expenses tab on a departure.
  Each departure has separate real and demo accounts. The booking source
  rules match existing reports. Month means departure month in Bangladesh.
  Excel and PDF cover trip profit, monthly totals, the approved expense
  register and vendor balances. Select one trip for its detailed statement.
- Forecasts use planned passenger count, average fare and fixed and
  per-passenger costs. Operating profit includes confirmed and completed
  net fares plus retained cancellation fees less all approved expenses.
  Cash remaining uses approved receipts less paid refunds and paid costs.
  Pending payments and pending costs stay separate. Open trips are provisional.
- Owners, managers and accountants manage budgets, costs and private receipts
  (JPG, PNG or WebP up to 750 KB, re-encoded in PostgreSQL). Assigned
  coordinators submit for approval only. Booking officers have no access.
  Writes lock the departure, check the ledger revision and record activity.
  After the return day and settlement, owners and accountants can close.
  Closing freezes totals and locks costs and budgets. Subsequent booking
  changes trigger a review warning. Only an owner can reopen with a reason.
- The admin theme switch follows the system until toggled, then remembers
  the chosen light or dark appearance per browser. Print
  remains light. Save and download controls indicate work in progress.
- `npm run demo -- --start` after a production build runs local demo data
  with email disabled. The guarded seed creates 10 budgets and 23 expenses
  on the original fixture set. Review Sajek for approval and overdue payment,
  Sreemangal for a thin margin, and the earlier Sajek trip for a loss.
  The seed skips existing ledgers and never runs against hosted PostgreSQL.

## Admin roles and staff permissions (Phase 3O)

- Setup → Team & Permissions is restricted to owners. The numeric GitHub
  IDs in `ADMIN_GITHUB_IDS` remain protected owners. An owner can add or edit
  a team member, select Owner, and retype the exact Gmail address to confirm
  full access. Sign in via Continue with Google at /login after saving.
  Google owners can manage the team and all settings. Demotion or deactivation
  invalidates their session and preserves activity history.
- Add staff by exact Google email. Verified Google sign-in binds the first
  subject to that record. Linked emails are locked. Recheck membership,
  revision, active status and departure assignments on protected requests.
  Saving access changes invalidates existing staff sessions. The customer
  Google session remains separate. Staff cannot sign in to the local demo.
- Register `https://unmukto.vercel.app/api/auth/callback/google` on the
  existing Google OAuth client before production staff sign-in. For a
  non-demo local server use `http://localhost:3000/api/auth/callback/google`.
  Retain customer callbacks under `/api/customer-auth/callback/google`.
  No invitation emails are sent. The owner verified Google staff sign-in,
  restricted pages, reassignment, deactivation and reactivation in production.
- Managers manage trips, bookings, customers, website content and finance.
  Global booking and payment settings stay owner-only. Booking officers
  handle reservations, follow-ups, unpaid holds, free confirmations and
  assignments. Accountants handle payments, refunds and reports.
  Coordinators can access only their assigned departures for instructions,
  printed lists and seat/room assignments.
- Activity can be filtered by staff, category and Bangladesh date. Team
  and assignment events are written with their changes. Other activity
  entries are operational history and may be skipped if logging fails.
  Existing booking and customer audit fields retain GitHub IDs and use
  staff-prefixed identifiers for new Google operators.
- Migration 19 adds StaffMember, StaffDeparture and StaffEvent, verified
  on isolated and hosted PostgreSQL. Following owner approval on 2026-12-25,
  full hosted verification passed with no migrations pending. All three
  staff tables were empty immediately after migration.
  The demo launcher seeds five non-login profiles and fifteen events.

## Customer follow-ups and trip reminders (Phase 3N)

- Open Admin → Customers → Follow-ups or use the dashboard shortcut.
  Overdue and scheduled items are private staff tasks with Bangladesh
  dates and times. Balances due uses the collectible amount for each
  confirmed booking after pending transfers. Next 72 hours includes
  confirmed departures in a rolling three-day window.
- Schedule, complete or reschedule a task from a customer profile.
  The existing Follow-up label remains a separate manual flag.
  The timeline includes reservation, confirmation and payment events,
  reminder changes and staff-reported messages. Staff entries carry the
  author's GitHub ID and stay within the selected real or demo profile.
- Staff can edit Bangla and English drafts for payments, departures,
  meeting points, confirmations and custom messages. Open WhatsApp
  prepares a conversation for a valid mobile number. Staff must send
  manually and separately mark the message as sent. This records the
  type, language, author, time and booking where applicable. No message
  body or delivery receipt is stored. Demo mode simulates logging only.
  No automated reminders, jobs or external messaging providers were
  enabled. Existing transactional email settings are unchanged.
- Admin → Departures → Setup → Departure information uses the existing
  pickup and reporting defaults. Traveller instructions adds a Google
  Maps link, coordinator details, packing list and special instructions
  for My Trips and booking vouchers. Free text appears as entered.
- Migration 18 adds DepartureBrief, CustomerReminder and ContactEvent.
  Applied to hosted PostgreSQL on 2026-12-21 after owner review.
  Full Prisma verification passed with no migrations pending.
  The local demo launcher adds five
  reminders and ten communication entries once. For the local review,
  the fixture-only Sajek departure and its two stays moved forward
  seven days to start on 23 December 2026.

## Customer management and booking history (Phase 3M)

- Admin → Customers opens a searchable directory. Search by name, email,
  phone (including Bangla digits) or booking reference. Summary cards filter
  new customers this month, returning travellers and outstanding balances.
  Returning means at least two confirmed or completed bookings.
- Profiles show upcoming, past and cancelled bookings, discounts, verified
  payments, recorded refunds and balances excluding payments under review.
  Open a booking and return to the same history tab and directory filters.
  Call and WhatsApp appear for valid Bangladesh mobile numbers.
- Staff can save VIP and follow-up labels and add dated, attributed private
  notes. Profiles use existing account links. Guests stay separate per
  booking even when contact information matches. Real and demo histories,
  labels and notes are separate, using the financial reports' source rules.
- Migration 17 adds CustomerFile and CustomerNote. Applied locally and
  on hosted PostgreSQL on 2026-12-21 following owner review. Full Prisma
  verification passed and the migration preview showed no pending migrations.
  The local demo launcher adds eight synthetic accounts and up to seven
  extra bookings once, including a family trip when seats are available.
  Open Farhana Rahman (UM-DEMO-101) to review all three history tabs.
  Demo phone numbers are fictitious. Email delivery is off in the launcher.

## Tour publishing and launch readiness (Phase 3L)

- New tours start in Draft. New departures start hidden with booking closed.
  Admin → Setup → Tours → Edit tour opens a launch checklist. Expand a
  date to review readiness and jump to the settings that need attention.
  Descriptions, photos and itinerary are editorial reminders.
- Admin preview includes hidden future dates with checkout disabled.
  Draft, Paused and Archived are private. Coming soon shows the tour
  without booking. A visible future departure is needed for catalog cards.
  Published requires at least one visible open date, with fares, a room
  option, transport capacity and payment terms for paid trips. Prepare
  dates while the tour is private, then publish. Inventory is still
  checked at booking time. Overnight stay reminders do not block trips
  without hotel holds, such as houseboats.
- Admin → Setup → Payment settings configures defaults. New tours inherit
  these settings. Existing tours keep their prior configuration unless
  an admin chooses Use defaults. Save custom settings to override them.
  Existing reservations keep their original terms.
- Duplicate tour copies saved information, image references, itinerary,
  guide, payment preferences and group discounts to a new private draft.
  Optionally pick a source departure and enter new Bangladesh dates.
  Duplicate departure copies the pricing, room types and pickup details.
  Review all dates, assign vehicles and arrange lodging separately.
  Bookings, payments, room inventory and passenger assignments stay put.
- Dashboard → Tour setup appears only when an upcoming public departure
  accepting bookings has setup issues. Booking review stays separate.
- Migration 16, `20261220T2054_launch_readiness`, adds PaymentDefaults
  and two Tour fields. Applied to hosted PostgreSQL on 2026-12-21.
  Full schema verification passed with no pending migrations. Counts
  stayed at 10 tours (8 active), 22 bookings, 15 payments and 3 custom
  policies. Existing tours did not opt into defaults.

## Coupons and promotional offers (Phase 3K)

- **Admin → Setup → Coupons** manages fixed BDT and percentage codes.
  Codes support optional percentage caps, a minimum booking value, tour
  selection, inclusive Bangladesh dates, total and per-account limits,
  pausing, and permanent archiving. Codes are private by default.
- **Group discounts** applies the highest eligible tier per adult. Staff can
  also open it from Edit Tour. It starts disabled. Coupons cover passenger
  fares, group savings cover adults, and neither reduces room surcharges.
  The larger saving wins. Ties preserve the coupon.
- Public offers appear on tour cards and detail pages. The existing homepage
  banner editor remains available for separately scheduled campaigns.
  Checkout accepts private codes and shows the original fare, savings,
  net fare, capped deposit and remaining balance in Bangla and English.
- The server locks coupon usage across departures and recalculates the quote
  before booking. BookingDiscount preserves the winning rule and amounts
  for existing bookings, customer trip details, vouchers and admin review.
  Refunds still use verified payments. Active holds and submitted payments
  reserve a use. Expired unpaid holds free it. Transfers first reported
  after a coupon expires with the hold can be returned or rejected only.
  Confirmed redemptions remain consumed after cancellation.
- **Reports → Discounts** groups confirmed and completed bookings by offer
  and departure date. Net booked includes unpaid balances. PDF and Excel
  keep real and demo groups separate, as do coupon limits.
- Migration 15, `20261220T2015_tour_discounts`, adds Coupon, GroupOffer and
  BookingDiscount. It was applied to hosted PostgreSQL on 2026-12-21.
  Full verification passed with no pending migrations. Counts remained at
  10 tours, 22 bookings and 15 payments. The localhost demo has
  TRIP10 (10% off, up to ৳300) and ৳200 off each adult for Sajek groups
  of two or more. No offers are seeded on the hosted database.

## Tour and itinerary editing

- Open **Admin → Tours → Edit tour** for the title, description, cover image,
  and publication status. Existing public tour URLs keep their slug. The
  catalog cards and tour detail pages display the saved cover.
- Archiving hides a tour from visitors and new departure creation. Staff can
  republish it from the same editor. Departures, bookings, and assignments
  remain accessible to staff.
- The **Itinerary** section adds, edits, removes, and reorders days and stops.
  Save writes the whole itinerary in one transaction. Existing day and stop
  IDs persist through reordering, and the public itinerary uses the saved
  order. Times can retain Bengali digits.
- Stops linked to hotel stays and days containing those stops cannot be
  removed. The server checks this again on save. Stale saves return a conflict
  and leave the current itinerary intact.

## Departure editing

- Open **Admin → Departures → Select a departure → Edit departure**. Staff can
  edit departure and return dates and times, customer visibility, and whether
  to accept new bookings. Dates are entered and displayed in Bangladesh time.
- Booking or assignment history locks the schedule. Staff can still close or
  hide that departure and manage its existing reservations and assignments.
- For a public departure to reopen booking, its tour must be published and
  it needs a future schedule, pricing, an available room option, and an
  active customer-visible vehicle with enabled seats.
- Schedule changes and new vehicle allocations check for overlaps. A vehicle
  can start another trip at the previous one's known return time. With a
  blank return time, the vehicle is considered in use through the return
  date, or through the departure date if the return date is blank.
- Hotel stays must fit within the known travel dates. Creating a second
  overlapping stay for the same hotel on one departure is blocked. Room
  availability accounts for other departures that share the hotel.

## Vehicle and seat layout editing

- Open **Admin → Vehicles → Edit** to change the name, type, registration,
  description, and active status. Deactivation hides the vehicle from customers
  and new allocations. Historical allocations and assigned seats stay readable.
- On a seat layout page, choose an existing seat to edit its label, row, column,
  or enabled status. Labels and positions must be unique within the layout.
  An assigned seat keeps its label, position, and availability. Disable unused
  seats to retire them.
- **Admin → Departures → Departure Vehicles** can remove an allocation after
  confirmation if it has no passenger seat assignments and enough capacity
  remains. Active trips keep enough customer-visible seats for bookings and
  active holds. Future public departures open for booking must retain at
  least one enabled seat on a customer-visible vehicle.
- Transport configuration changes, seat assignment, and reservation holds
  coordinate through database locks so concurrent requests enforce the same
  assignment and capacity rules.

## Hotel, room, and stay editing

- Open **Admin → Hotels → Manage hotel** to update the hotel's details and
  active status. Inactive hotels are excluded from new stays. Existing stays
  and room assignments remain manageable.
- Open a room from the hotel detail page to change its number, type, capacity,
  or notes. Room numbers are unique within a hotel. A room's capacity must
  cover the passengers already assigned to it on each stay.
- Open **Admin → Departures → Scheduled Stays → Edit Stay** to change the hotel,
  check-in and check-out dates, or optional itinerary stop. Dates use the
  Bangladesh calendar and must fit within the trip. A hotel's stays on the
  same departure may meet at checkout and must otherwise be disjoint.
- Room assignments and allotments lock a stay's hotel and dates. Staff can
  still link the stay to a stop on the departure's itinerary. Removing a stay
  requires releasing its allotments and unassigning its passengers.

## Room allotments across departures

- Open **Admin → Departures → Scheduled Stays → Manage Room Assignment → Room
  allotments** to reserve shared places or a whole private or couple room for a
  stay. Capacity is measured per Bangladesh calendar night. Another stay may
  check in on the previous stay's checkout day.
- A shared room uses the larger of its allotment and the sum of assigned
  passengers and active checkout holds for each stay. A private or couple room uses one whole room on each night,
  and new assignments within that room are limited to a single booking.
  Assignments also use available inventory when there is no explicit allotment.
- Assignment history stays intact. Releasing an allotment leaves assigned
  places committed. If legacy assignments overlap beyond capacity, the room
  panel marks the conflict and blocks new assignments until it is resolved.
- Allotment changes, assignments, and room edits lock the same physical room
  before they validate capacity. Room edits cannot reduce capacity below
  reservations and assignments, or switch between shared and exclusive while
  commitments exist. Staff still verify payment and lodging before confirming.

## Guest reservations and seat holds (Phase 5)

- `POST /api/booking-quote` calculates fares on the server for the selected
  departure, passenger counts, and room option. The quote includes a version
  for detecting fare changes at submission.
- **Admin → Booking Settings → Allow guest booking** is off by default. Fare
  quotes remain available when guest booking is off. Signed-in customers can
  submit reservations while guest booking is off.
- When enabled, `POST /api/reservations` saves contact details, passengers,
  pricing snapshots, a booking reference, and a 15-minute seat hold in one
  transaction. The departure row lock serializes last-seat requests, and the
  reservation key makes retries idempotent.
- Availability checks exclude expired holds as soon as their deadline passes.
  **Admin → Departures → Open a departure → Reservations** shows
  contact details, passenger names and types, the requested room, payment
  amounts, and hold deadlines. Staff can filter pending, confirmed, expired,
  and cancelled reservations. **Allow guest booking** controls who can
  submit a hold. **Confirm booking** is the separate staff action for
  approving an active hold.
- For manual verification, staff enter the full amount independently verified
  as received, the payment method, and its receipt or transaction reference.
  Staff verify lodging for every stay when the booking includes a room
  request. A zero-fare booking needs no payment record.
- Confirmation locks the departure and booking, rechecks the hold and transport
  capacity, switches the booking to `CONFIRMED`, and records the verified
  payment, staff GitHub ID, and confirmation time in one transaction.
  Duplicate confirmation keeps the existing result. A manual payment reference
  can be recorded once per payment method. Expired holds are sent to staff
  review. The original quoted fare and passenger eligibility are preserved.
- Staff can release an active unpaid hold from **Reservations** after verifying
  that no money was received and entering a reason. Releasing sets the
  reservation to **Cancelled** and frees its seats immediately. The record
  keeps the quote, passengers, reason, staff GitHub ID, and time of release.
  Recorded payments or assignments block release. A repeat release keeps the
  original audit record.
- The existing bus seat and hotel room assignment tools are on the departure
  detail page under the allocated vehicle and **Hotel Stays → Manage Room
  Assignment**. The assignment APIs accept confirmed bookings and older
  pending bookings that have no expiry. A new pending guest hold is ineligible
  for both kinds of assignment until it is confirmed. Links on a confirmed
  booking open the assignment tools filtered to that booking's passengers.
  Confirmed reservations show assigned and required bus seats based on their
  pricing snapshot, plus completed hotel stays for bookings that requested a
  room. Opening a reservation shows how many passengers have a room at each
  scheduled stay. Assigning seats or rooms, removing room assignments, or
  changing the stay list refreshes the summary.
  Room assignment edits and stay removal now lock the stay before
  checking occupancy or existing assignments.
- The booking records one requested room option. Where checkout lodging holds
  are disabled, staff coordinate availability and assign rooms manually.
  Gateway payment verification and automatic confirmation remain future work.

## Checkout lodging holds

- Open **Admin → Departures → Checkout lodging holds** to enable room holds
  for a departure. Every scheduled stay needs allotments for its published
  room types. Resolve pending manual lodging requests and finish room
  assignments for existing confirmed bookings before enabling.
- Checkout reserves bus seats and lodging in one transaction. The entire
  group must fit at every stay. Shared guests may be split across allotted
  rooms. Private and couple bookings take one allotted room at each stay.
  Infants count for lodging even when they do not need bus seats.
- A room hold uses the same 15-minute deadline as the seat hold. Expiry or
  staff release returns both to inventory. Staff confirmation converts the
  held places into passenger room assignments in the same transaction as
  confirming the booking. Staff still verify payment and lodging.
- The room availability panel distinguishes held places from assigned places.
  Active checkout holds protect room type, capacity and allotments. Active
  or confirmed checkout lodging protects the scheduled stays. Turning off
  lodging holds changes new reservations while existing holds keep their
  deadline.

## Customer sign-in and booking history

- Customers sign in with Google. A verified Google subject identifies the
  customer account. Customer sessions and booking ownership are separate from
  the GitHub admin session and existing legacy user records.
- From a tour, signed-in customers can request the same 15-minute seat hold
  even when guest booking is disabled. **My bookings** lists only that
  customer's reservations and shows pending, expired, and confirmed status.
- **Admin → Departures → Reservations** includes guest and signed-in bookings.
  The same fare snapshots, capacity checks, and manual payment and lodging
  verification apply to both.
- Before enabling sign-in, apply migration 8 to the target database. Set
  `AUTH_CUSTOMER_SECRET` to a separate random secret and configure
  `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`. Use the environment's canonical
  origin for `AUTH_URL` (for example, `http://localhost:3000` for local
  development). Register that origin plus
  `/api/customer-auth/callback/google` as the redirect URI in Google Cloud.
  Localhost and Vercel each need their own registered callback origin.

## Customer checkout phase 1

- The feature branch has a four-step Bangla checkout. Open departures appear
  first. The tour page links to package selection with `?reserve=<departure>`.
  Room and traveller counts carry through sign-in, and the server recalculates
  the fare, deposit and cancellation deadline. Contact details stay out of
  the return URL. The first adult can use the contact name.
- Paid reservations open a focused view of the customer's own booking at
  `/account/bookings?checkout=<reference>`. Customers can also resume from
  My Bookings. They can submit a deposit, full fare or custom amount within
  the policy limits. Only the selected method's instructions appear.
- The countdown uses the original hold deadline. Expiry hides transfer
  instructions and keeps reporting available for prior transfers. Payment
  submission leads to a review status. Staff still verify the transfer.
- No migration or production payment configuration changes. The owner
  deferred enabling real transfers.
- The owner rehearsed a ৳500 bKash deposit and a ৳700 bank balance on an
  isolated ৳1,200 booking. Both transfers were approved and the confirmed
  booking showed zero due. This rehearsal used simulated transfers.

## Customer dashboard and My Trips (Phase 3E)

- The bilingual dashboard highlights the next trip, pending payments and
  the action for each reservation. Confirmed trips remain active until
  their scheduled return. Countdown days use Bangladesh local dates.
- Open `/account/bookings?trip=<reference>` for a customer-owned trip.
  Travel instructions use departure pickup overrides and tour defaults.
  Directions open Google Maps when a location exists. Checklist items
  come from guide notes and ticks last for the current page. WhatsApp
  opens a draft with the booking reference. No messages are sent automatically.
- The private calendar download requires a confirmed booking owned by the
  signed-in customer. Existing checkout, vouchers, cancellation and payment
  checks are retained. Phase 3E merged into main on 2026-12-20 without a database migration.


- My Bookings groups trips into Upcoming, Pending and History. A confirmed
  future trip stays in Upcoming during balance review. Expired holds with
  transfers under review remain visible in Pending.
- Open booking details for travellers, seat labels, rooms by hotel stay,
  transaction history and cancellation terms. Eligible cancellations open
  a confirmation dialog. The server checks the displayed refund against
  the current verified amount and the terms saved at booking.
- Bangla is the default. The language button remembers English or Bangla
  for the dashboard and its payment view in the current browser. Tour names,
  payment instructions and other operator-provided text stay as entered.
- Admin booking search accepts formatted contact numbers, Bangla digits
  and Bangladesh country codes. This checkpoint needs no migration.

## Booking emails and vouchers

- The owner verified Phase 2 and both voucher languages on localhost.
  Confirmed and completed bookings offer PDF downloads. Each request checks
  signed-in ownership and current status. The PDF uses the dashboard language
  and includes the tour, dates, reference, verified payment totals, passenger
  assignments and itinerary stops. No PDF is stored on the server.
- Optional bilingual notices use Resend and the verified customer account
  address. Delivery is disabled by default. See `docs/BOOKING_EMAIL.md` for
  configuration and retry limits. On 2026-12-14 the owner completed the local
  Resend rehearsal with an isolated database. The inbox received the hold,
  both payment reviews, booking confirmation, balance verification, cancellation
  and refund notices. The owner confirmed the logo from confirmation onward.
  The voucher showed zero due after approval of ৳500 by bKash and ৳700 by
  bank transfer. The cancelled booking retained both payments and one recorded
  ৳720 refund (60%). My Bookings showed ফেরত দেওয়া হয়েছে.
  The owner also received the rejection, resubmission, returned transfer and
  unpaid hold release emails with the original logo. All nine event types
  reached the controlled inbox. The released reservation retained the staff
  audit record and passenger, with no payments, balance, assignments or active
  room holds. The separate pending payment test remains available for review.
  Production and real payment settings are unchanged.
- The original `public/images/logo.png` is shared by public pages, the admin
  login and navigation, browser icon, voucher headers and inline HTML emails.
  No migration is needed.

## Manual deposits, balances, and cancellations

- **Admin → Tours → Edit Tour → Payments and cancellations** configures the
  minimum deposit (at least ৳500, capped at the booking total), cancellation
  cutoff in days, refund percentage, and instructions for bKash, Rocket,
  Nagad, and bank transfer. The starting values are ৳500, 7 days, and a
  100% refund before the cutoff. Saving requires at least one payment method.
- On migration 11, paid tours require payment setup and a signed-in customer.
  Checkout shows the deposit and refund terms and creates a temporary hold.
  The customer can submit a deposit or the full fare with a transaction ID
  from **My bookings**. A verified deposit confirms the booking and leaves
  the balance due before departure. The customer can submit that balance
  for staff to verify separately.
- Staff match the amount and transaction ID in **Departures → Reservations**.
  A submitted transfer does not extend the hold. Staff approval of an expired
  initial hold rechecks seats and applicable room availability. Staff can
  reject unmatched submissions or record a verified transfer already returned.
- The deposit and cancellation terms are saved with the booking. Eligible
  cancellations release capacity and calculate the refund on verified money
  received. Staff send the refund through the original payment method and log
  the amount and refund reference. Pending transfers require staff review
  before self-service cancellation. There is no gateway or automatic transfer.

## Admin dashboard

### Phase 2A and 2B

- Three dashboard shortcuts open payments awaiting review, refunds due and
  departures in the next seven Bangladesh calendar days. Money and task
  counts cover the full queue before filtering and pagination. All actions
  includes free reservations awaiting confirmation. Review forms stay on
  the booking page and Back to dashboard retains the filter and page.
- Queue items show the guest contact name when present, booking reference,
  tour, departure, waiting time, active hold deadline and one review action.
  The visible dashboard refreshes every minute and when the tab reopens.
  Refresh is scoped to the dashboard so it cannot reset a booking review.
- Trip summaries count confirmed bookings and travellers. Only adults and
  children requiring a seat under the booked fare count toward seat progress.
  A guest requesting lodging counts as assigned when every scheduled stay
  has a room for them. Missing stays link to scheduling.
- Still to collect subtracts pending submissions from the verified balance
  separately for each booking, floored at zero. Awaiting verification shows
  the submitted amount. Both link to the trip's Balances due list with that
  breakdown. Only approval changes the official paid and due amounts.
- Ready to depart covers confirmed guests, their required seat and lodging
  assignments and settled balances. No migration or deployment is needed
  for local testing.

### Phase 2C

- The dashboard and each departure link to **Passenger lists**. Only confirmed
  bookings from that departure appear. Staff can search by passenger name,
  phone or booking reference. A booking contact number is labelled when used
  in place of a passenger phone.
- **Bus seats** groups travellers by vehicle in seat order. It includes a
  separate group for eligible passengers missing seats. **Hotel rooms**
  groups by scheduled stay and room, excludes bookings without lodging, and
  omits phones. Staff can select one bus or stay and filter missing assignments.
  Browser printing respects the selected list and filters. Groups start on
  separate pages and table headings repeat. Spreadsheet exports remain future work.
- Use `npm run demo` for persistent local sample data. See README for details.
  Dates are relative to initial seeding. Four tours and six departures show
  incomplete and ready trips, a missing hotel schedule, free confirmation,
  balance review, expired and active holds, refunds and release history.
  Three sample holds start with 12 hours to allow time to explore. New
  reservations retain the 15-minute rule. No hosted data, email settings,
  assignment rules or booking records were changed by the demo.

### Phase 2D

- Admin **Reports** opens the current month’s departures in **Real data**.
  Use **Demo data** and **All time** for the complete showcase. **All data**
  keeps real and demo totals in separate sections, Excel worksheets and PDF
  pages. The dashboard keeps one work queue and separates the amounts.
- The local demo launcher treats its entire database as demo. On the shared
  database, the immutable tour slug prefix `demo-` covers future bookings
  on the four showcase tours. Booking references starting with `UM-DEMO-`
  or `DEV-SEAT-TEST-`, reservation keys starting with `demo-` and the
  owner-confirmed test booking #5 (৳13,600, identified by the fingerprint of
  its booking reference) are also demo. Reserve these prefixes for testing.
  Other bookings on regular tours count as real. No migration is needed.
- **Tour summary** uses departure dates and covers all payments for matching
  trips. **Transactions** uses Bangladesh activity dates by default, supports
  search, method and status filters, and links back to each booking.
  **Outstanding balances** lists current confirmed balances with phone links.
  Pending submissions reduce what staff should request from that booking.
  Net collected is approved payments less recorded cancellation refunds.
  Rejections, unverified returns and pending refunds do not affect net.
- **Download** offers Excel, branded PDF and a printable full result set.
  Exported reports include customer information. Keep them within the team.

### Existing navigation and review rules

- GitHub sign-in opens **Dashboard**. **Needs attention** shows submitted
  payments, refunds due, and active zero-fare holds awaiting confirmation.
  Live payment holds appear by deadline. Imminent departures get priority
  among the remaining reviews, and outstanding work remains visible by age.
- **Bookings** searches all departures by reference, customer details,
  tour title, or departure date (`YYYY-MM-DD`). **Pending** includes open
  holds and expired reservations with a payment still to review. The
  focused booking page reuses the existing review forms and returns to
  the originating filter, search, and page.
- **Setup** groups the existing tour, departure, fleet, accommodation, and
  booking settings screens. These routes keep their existing URLs.
- The dashboard adds no migration. On migration 8 it lists eligible
  free bookings and explains that payment and refund review requires the
  payment migration.
- **Upcoming departures** covers today and the next six Bangladesh calendar
  days. It shows unassigned eligible seats, incomplete scheduled hotel stays,
  missing stays when lodging was requested, and outstanding balances for
  confirmed bookings. Each count opens the relevant trip section.
- Departure details have **Bookings**, **Assignments**, **Passenger lists** and **Setup** tabs.
  Assignments contains passenger seat and room tools. Setup contains schedule,
  fares, room options, vehicle allocation, hotel stays, and room allotments.
  Existing booking-specific assignment links continue to open the right tab.

## Stack and database

Next.js 16.3.8, React 19.2.8, TypeScript 5, Tailwind CSS 4, shadcn/Base UI,
PostgreSQL and Prisma 8 contract-based ORM (`@prisma/orm-postgres` rc.13).
The Prisma CLI dependency is rc.18; this is separate from the ORM runtime version.

Read `AGENTS.md` and relevant installed Next.js guides before writing Next.js code.
Read `.agents/skills/prisma-8/SKILL.md` before database queries. Do not use
traditional `@prisma/client` patterns. Existing queries use `db.orm.public`,
`.where(...).first()` / `.all()` and the installed transaction API.

Contract: `src/prisma/contract.prisma`, emitted `contract.json` / `contract.d.ts`.
Runtime: `src/prisma/db.ts`; configuration: `prisma.config.ts`.
Migration packages on disk:

1. `20261004T2132_baseline`
2. `20261004T2133_pricing_and_room_options`
3. `20261011T2242_departure_scoped_assignments`
4. `20261121T1722_guest_reservation_holds`
5. `20261121T2144_manual_booking_confirmation`
6. `20261121T2205_itinerary_stop_order`
7. `20261122T0950_room_allotments`
8. `20261122T1014_customer_accounts`
9. `20261122T1047_reservation_releases`
10. `20261122T1109_checkout_lodging_holds`
11. `20261212T1500_manual_tour_payments`

The stop-order column defaults to zero, so existing stops keep their previous
ID-based order until staff save an itinerary. Migration 7 adds allotments and
an index for room occupancy checks. It preserves existing assignments and
passed `db migrate` and `db verify` on isolated PostgreSQL. After the owner
approved applying it to the shared database on 2026-11-22 (Asia/Dhaka), Prisma
verified that the marker and live schema match migration 7. Migration 8
adds separate customer account and booking ownership tables. The owner approved
applying it to the shared database, and Prisma advanced the shared database to
migration 8. Migration 9 adds the release audit. Migration 10 adds opt-in settings
and room holds. Migration 11 adds per-tour settings and booking-level payment
terms. After the owner approved migrations 9–11, the isolated rehearsal
preserved existing booking records and Prisma applied all three to the shared
database. Full `db verify` passed and the migration preview found no pending
migrations. Paid tours still need payment instructions configured before accepting
paid bookings on the feature branch.
Hold release and checkout lodging can be enabled with Google OAuth unconfigured.
Use a disposable PostgreSQL instance for automated mutation and concurrency tests. See `docs/INVENTORY_MODEL.md` for isolated local runner
instructions.

## Business rules to preserve

- At least one adult; children and infants are optional. Infants are free and
  require no transport seat. Transport seat count is adults plus paid children.
- Shared/Couple/Private room capacities are configured per departure option.
  V1 selects one room option per booking. Room surcharge applies once per booking,
  not per passenger. Customer copy says “surcharge”, never “upcharge”.
- Bookings retain fare, child-pricing and room-surcharge snapshots; later pricing
  changes must not rewrite existing bookings.

## Verification

- 2026-12-31 Gmail Owner support passed the webpack production build,
  lint on changed files and 117 tests. An isolated browser check verified
  mismatch rejection, a new grant, team access with a simulated linked
  session and denial following deactivation. No migration required.

- 2026-12-31 Phase 3T passed lint, the production webpack build including
  TypeScript, and all 115 tests on an isolated checkout. Browser checks with
  simulated accounts covered customer withdrawal, higher-fare acceptance,
  full departure rejection, a lower fare with two hotel stays, room upgrades,
  infant addition, removal, refund recording, permissions, reports, a PDF
  voucher and a 360px layout. No money moved or messages sent.

- 2026-12-25 Phase 3S passed lint, production webpack build with TypeScript,
  and 112 tests. Isolated browser checks using simulated sessions covered
  joining, duplicate account and phone checks, leaving and rejoining,
  alternate dates, hold expiry, manual contact logging, staff access,
  separate report totals, Bengali labels, dark mode and 360px layouts.
- 2026-12-25 Phase 3R passed lint, the production webpack build with
  TypeScript checks and all 108 tests. Browser checks with simulated
  sessions on isolated PostgreSQL covered completion and reopening,
  cancellation, role restrictions, coordinator notes, late verification
  of a pre-departure balance submission, customer history, no-shows,
  PDF and Excel, dark mode and 360px screens. The separate local review
  demo retains its original examples. No hosted changes or live emails.
- 2026-12-25 Phase 3Q passed TypeScript, the production webpack build and
  105 tests. A larger Node heap is used for local type checks and builds.
  Isolated browser checks used simulated staff sessions, a PDF voucher
  image, a simulated camera stream and a 360px viewport. They covered
  wrong-trip QR rejection, contact and vehicle filters, concurrent writes,
  undo, role restrictions, finalization, reopening and PDF/Excel downloads.
  A physical phone camera remains to be checked.
- 2026-12-25 Phase 3P passed lint, TypeScript, production webpack build
  and all 101 tests. Isolated PostgreSQL and simulated admin sessions
  covered five roles, expense approval, partial payments, private receipts,
  closing and reopening, audit entries and all eight report downloads.
  Browser checks included 360px and 375px layouts, dark theme persistence
  and the disabled loading spinner during a delayed settings save.
- 2026-12-25 Phase 3O passed lint, typecheck, webpack production build
  and all 98 tests. Local PostgreSQL checks covered staff subject binding,
  demo isolation, permission changes and immediate session revocation.
  Browser checks using simulated sessions exercised all five roles,
  protected routes, team edits, activity filters, coordinator assignment
  writes and 360px layouts. No live Google staff login was attempted.
- 2026-12-21 Phase 3N passed lint, typecheck, production webpack build
  and 95 tests. Browser checks on isolated PostgreSQL covered reminder
  actions, draft privacy, WhatsApp link construction without sending,
  source isolation, mobile layouts, My Trips and both PDF languages.
- 2026-12-21 Phase 3M passed lint, typecheck, production webpack build
  and 91 tests. Isolated PostgreSQL browser checks covered directory search,
  booking navigation, labels, staff note privacy, real and demo separation
  for the same account, and mobile widths down to 360px.
- 2026-12-21 Phase 3L passed lint, typecheck, production webpack build
  and all 88 tests with no skips. Prisma verified migration 16 on an
  isolated database seeded at migration 15. Browser checks included new
  drafts, hidden departures, private preview access, all five statuses,
  a blocked premature publication, defaults and overrides, both duplication
  paths, and 360 px admin layouts. A missing payment policy raised a
  dashboard alert and blocked reopening until defaults were selected.
  Confirmed copies had fares and room options without bookings, vehicles
  or stays. Hosted migration verification is recorded above.

- 2026-12-21 Passenger counters disable additions at the selected room's
  adult, child or total limit, available seats, or 20 guests. Verified
  four- and two-person rooms at 390 and 1280 px, including re-enabling
  after a decrease. TypeScript, targeted lint and 9 quote/discount tests passed.

- 2026-12-21 Phase 3K passed lint, typecheck, the production webpack build
  and all 83 tests with no skips. Prisma verified the new contract against
  isolated PostgreSQL. Browser checks covered coupon creation, disabling
  and reenabling, public and private visibility, Bangla mobile checkout,
  English desktop checkout, group pricing, expiry and concurrent last-use
  reservations on different departures. Only one reservation succeeded.
  A pending transfer retained its coupon through hold expiry. A transfer
  reported after release could not be approved. A ৳1,200 fare with TRIP10
  left ৳580 due after a verified ৳500 deposit. The voucher downloaded,
  the report showed ৳1,080 net booked, and PDF and Excel exports worked.
  No hosted writes or outbound customer emails.

- 2026-12-20 Phase 3I passed lint, TypeScript, the production webpack build
  and all 77 tests. Chrome at 320–1440 px exercised local photo upload and
  cleanup, reordering, hidden entries, draft isolation, preview switching,
  publication, localized figures, automatic and manual sliding, reduced
  motion, social links on Contact and the footer, and restoring defaults.
  Used isolated PostgreSQL and local photo storage. No hosted writes or
  live Cloudinary uploads. The local demo has two unpublished example drafts.
  Production remains on Phase 3H, verified at merge `e4c7154`.

- 2026-12-20 Phase 3H passed lint, TypeScript, production webpack build and
  all 74 tests. PostgreSQL verified migration 14 locally. Chrome at 320–1440 px
  checked both languages, guest persistence, history clearing, mobile booking,
  merging into a signed-in account and isolation between two test accounts.
  Local production checks included copy link, WhatsApp URL, simulated native
  sharing, custom cover metadata and three fallback images. Used test sessions
  without a live Google login or sending any messages. Phase 3G remains live
  on production, verified on the Vercel domain at merge `8cbfcf4`.

- 2026-12-20 Phase 3G passed lint, TypeScript, the production webpack build
  and 69 tests. Chrome checks at 320–1440 px on isolated PostgreSQL covered
  desktop and mobile images, private preview, draft isolation, publication
  across all four tabs, announcement dismissal, bilingual promotions,
  future banner preview, fallback and restoring defaults. Unused local
  test photos were removed. Live Cloudinary uploads were not exercised.
  The local demo at localhost:3000 retains the original homepage.

- 2026-12-20 Phase 3F passed lint, TypeScript, the webpack build and 64 tests.
  Migration 13 passed locally and on hosted PostgreSQL. Hosted counts remained
  at 10 tours, 19 departures, 22 bookings, 15 payments, 15 seat assignments
  and 24 room assignments. No policies were published. Local demo counts
  stayed at 16 bookings and 14 payments. Chrome checks at 320–1440 px covered
  both languages, mobile footer, FAQ filters, anonymous admin redirects,
  preview, draft isolation, stale edits, publishing all seven sections,
  shared contact links, adding, reordering and hiding questions. Test
  publications used an isolated admin session and database. The persistent
  local demo still uses defaults. Public routes also passed on migration 12.

- 2026-12-20 Phase 3E passed lint, the production webpack build including
  TypeScript, and 60 tests. Browser checks against isolated PostgreSQL
  used a simulated customer session and covered 320–1440 px layouts,
  language switching, trip details, calendar access controls, pickup
  overrides, missing pickup, checklist, payment and refund states,
  cancellation confirmation without submitting, and balance checkout.
  The persistent local demo has no pre-linked customer account.

- 2026-12-20 Phase 3D passed lint, webpack production build with TypeScript,
  and 55 tests. Chrome on isolated PostgreSQL with a simulated admin
  session covered bulk upload, captions, setting the cover, editing the
  tour and guide without losing photos, replacement, cleanup, removal,
  invalid files, stale saves, more than 12 items and mobile swiping.
  Local disk storage worked end to end. A separate production-mode local
  server using isolated PostgreSQL and live Cloudinary verified two real
  uploads, transformed delivery, caption display, gallery navigation and
  removal. Both removed IDs returned 404 from the Cloudinary Admin API.
  CLOUDINARY_URL is a sensitive variable for Vercel Production and the
  feature/gemini-next-task preview branch. New deployments pick it up.
  Phase 3D merged into main on 2026-12-20. No migration was required.
- Production and local Edit Tour already share bKash, Rocket, Nagad and
  bank transfer inputs. Only hosted demo tours 7–9 have instructions for
  all four. Leave real payment instructions to the operator.

- 2026-12-14 Phase 3C passed ESLint, TypeScript, the webpack production
  build and all 51 tests. Browser checks on isolated PostgreSQL covered
  320–1440 px layouts, language switching, photos, date and pickup changes,
  guest review, payment submission, admin approval of a ৳500 deposit and
  ৳1,900 balance, zero due and PDF voucher download. Used simulated sign-in
  sessions with email disabled. A separate migration 11 database served
  the tour page successfully. Local demo migration retained 15 bookings,
  13 payments, 10 seat assignments and 18 room assignments. Hosted counts
  remained at 10 tours, 19 departures, 21 bookings, 14 payments, 15 seat
  assignments and 24 room assignments after migration 12.

- 2026-12-14 Phases 3A and 3B passed ESLint, TypeScript, the production
  webpack build and all 48 tests. Local demo browser checks covered the
  homepage and catalog at widths from 320 to 1440 pixels, language changes,
  Bangla destination and English stop searches, combined filters, clearing
  empty results, exact departure links, mobile navigation, FAQ and contact
  destinations. No outbound messages were sent.

- 2026-12-14 Phase 2D passed lint, TypeScript, the webpack production build
  and 44 tests. Browser checks against isolated PostgreSQL covered mixed
  real and demo fixtures, 320–1280 px layouts, queue totals, search, paging,
  print views and downloads. Checked numeric Excel cells, text references,
  separate sheets, filtered exports and multi-page Bengali PDF output.
  A read-only hosted reconciliation put all ৳26,200 of approved payments
  and the ৳720 recorded refund in Demo, with ৳0 in Real.

- 2026-12-14 Phase 2C passed lint, type checking, all 40 tests, the webpack
  production build and browser checks
  on isolated PostgreSQL. Chrome checked anonymous access, dashboard links,
  the three views at 320–1080 px, phone search, missing assignments, filtering,
  empty lists, missing stays and sample admin records. A4 printing produced
  a confirmed roster, separate vehicle and hotel pages, a separate unassigned
  seat list and a single page for one selected vehicle.

- 2026-12-14 dashboard phases 2A and 2B passed lint, the webpack production build
  and 37 tests. Isolated PostgreSQL and Chrome checks covered widths from
  320 to 1280 pixels, 23 pending payments across two pages, queue filtering
  and return navigation, refresh after refund recording, empty results,
  partial collections, readiness and seat, hotel and balance links.

- 2026-12-14 admin hold review passed lint, type checking, the webpack
  production build and 33 tests. Isolated Chrome checks verified the expired
  hold and pending payment labels together in search and booking details,
  the release restriction for pending and returned payments, and successful
  release of an unpaid hold with no payment history.

- 2026-12-14 logo checkpoint passed lint, TypeScript, the webpack production
  build and all 33 tests. Mobile Chrome loaded the logo on the homepage,
  trial tour and login page. Both rendered voucher headers showed the logo.
  All 14 mock notifications across nine event types embedded the original PNG.
  The isolated browser rehearsal passed late deposit approval and room checks.

- Chrome on isolated PostgreSQL downloaded Bangla and English vouchers after
  deposit and balance approval. Anonymous access, another customer, a pending
  booking and a cancelled booking were denied. Both PDFs were reviewed.
  A 20-traveller fixture verified pagination. A mock transport captured all
  nine notice types, including rejection, returned transfer and staff release.
  Only the account address received test payloads. No external mail was sent.

- Mobile Chrome on disposable PostgreSQL verified formatted Bangla phone
  search with the country code, the Pending tab, English after reload,
  per-traveller seat and room information, payment history and switching
  back to Bangla. Keeping a booking and pressing Escape left it confirmed.
  Changing the refund while the dialog was open blocked cancellation.
  Explicit confirmation after review moved it to History for refund tracking.

- `npm run lint`: passed.
- `npm run typecheck`: passed.
- `TEST_NEXT_MODE=start npm test`: 33 passed with an isolated PostgreSQL server.
- `npm run build -- --webpack`: passed. Turbopack could not bind its worker
  port in the local tool environment.
- `git diff --check`: passed.
- Mobile Chrome on isolated PostgreSQL with simulated sign-in verified the
  checkout return link, fare updates, amount limits, instruction switching
  and copying, expiry, late bKash approval, bank balance, cancellation and
  refund. A second checkout verified a ৳700.50 Nagad submission, Rocket
  instructions and the missing-policy block. Real transfers remain disabled
  on the two unconfigured live tours.
- An isolated PostgreSQL integration check verified the guest toggle, updated
  quote revalidation, simultaneous last-seat requests, idempotent retries,
  the 15-minute expiry, and reuse of released capacity.
- The production-built admin form persisted both guest booking settings against
  the isolated database.
- The production-built guest review page rendered the pending, confirmed,
  expired, and cancelled filters against isolated PostgreSQL. Guest contact
  details stayed behind admin sign-in.
- Isolated PostgreSQL checks verified full payment validation, expired hold
  rejection, payment reference deduplication, unchanged capacity on
  confirmation, and exactly one payment for repeat confirmation. The
  production-built admin form confirmed a booking, and HTTP checks exercised
  its assignment links, a bus seat assignment, and two simultaneous requests
  for the last place in a room.
- Manual room checks covered assignment/removal after reload, one passenger at
  two hotels, and rejection of a stale selection for a room that just filled.
- The tour editor passed authenticated production-build checks on disposable
  PostgreSQL covering archive and republish, legacy Bengali times, stable IDs,
  public itinerary order, concurrent saves, and blocking removal of a
  hotel-linked stop.
- Departure editing passed authenticated production-build checks for date and
  time changes, Bangladesh dates around midnight, closing and reopening,
  preserving reservation history, and rejecting concurrent vehicle and
  hotel-stay overlaps.
- Authenticated transport checks on disposable PostgreSQL verified vehicle
  edits and historical seat assignments, shared layout confirmation, duplicate
  labels and positions, stale edits, booking and hold capacity checks, and
  concurrent seat edits and assignments. Headless Chrome verified saving a
  vehicle, confirming a shared seat edit, and removing a departure vehicle.
- Authenticated accommodation checks on disposable PostgreSQL verified hotel
  archive and reactivation, per-stay occupancy, duplicate room numbers,
  Bangladesh date boundaries, itinerary stop ownership, and concurrent
  edits and assignments. Headless Chrome verified saving all three edit
  forms and showed that room assignments lock a stay's hotel and dates.
- Headless Chrome verified that confirmed reservation summaries use the
  booking's child seat eligibility and count room assignments separately for
  each hotel stay. It also verified booking-specific links, pending and empty
  states, and live count changes after assigning a bus seat, assigning a room,
  and removing a room assignment on disposable PostgreSQL.
- Authenticated allotment checks on disposable PostgreSQL verified overlapping
  shared places, exclusive rooms, same-day reuse, legacy conflicts, room and
  stay edit guards, and concurrent claims on the last capacity. Headless Chrome
  verified saving and releasing shared places and releasing an exclusive room.
- After fixing duplicate hotel form keys, Chrome loaded both forms without the
  duplicate-key warning. The authenticated hotel-stays endpoint returned a
  scheduled stay against disposable PostgreSQL.
- Disposable PostgreSQL verified migration 8. Tests using a mock OAuth provider
  verified Google account provisioning, customer and admin session isolation,
  rejection of unverified email, booking ownership, and concurrent claims on
  the last seat. Chrome verified signed-in checkout with guest booking off,
  private booking history, staff confirmation, and customer sign-out while
  the admin session stayed active. With migration 8 applied to the shared
  database, the owner signed in with Google on localhost in Microsoft Edge
  and saw their Google email on the bookings page.
- For the live rehearsal, the owner used Google sign-in to reserve a seat
  on a zero-fare test trip and GitHub sign-in to confirm the booking as staff.
  The bookings page showed the confirmed status. A read-only check of isolated
  PostgreSQL verified the customer ownership link and staff confirmation audit.
- Isolated PostgreSQL passed migration 11 and schema verification. Chrome
  verified tour policy setup, a late bKash deposit with room revalidation,
  rejection of a mismatched verification amount, a bank transfer for the
  balance, and cancellation using the refund rate captured at checkout.
  Staff recorded the completed refund and cancellation released the room.
  The isolated Chrome rehearsal passed again on December 13 with simulated
  sessions and transfers. The recorded refund was ৳720 on ৳1,200 verified.
- On December 13 the owner also tested the full payment flow on isolated
  localhost. Staff verified a simulated ৳1,200 bKash payment. The customer
  cancelled and saw the completed ৳720 refund. The database retained the
  original approved payment, cancellation time, staff audit and refund
  reference. All four seats and four allotted room places were available.
- Chrome on a mobile viewport verified the dashboard, queue order, direct
  review of a booking beyond the departure's first page, payment and refund
  updates, return filters, and booking search. A separate migration 8
  database verified limited dashboard access and the payment notice.
- On mobile and desktop, Chrome verified upcoming departure boundaries,
  direct seat and hotel links, readiness counts after assignments, the
  balance filter, and links saved before the departure tabs were introduced.
  The readiness view also passed at migration 8 on isolated PostgreSQL.
- Disposable PostgreSQL verified migration 9, audit idempotency, payment and
  assignment guards, and the race between release and staff confirmation.
  Chrome verified releasing a hold and reusing the seat with Google OAuth
  disabled. The earlier shared-schema version still rendered reservations and
  manual confirmation before the audit migration.
- Disposable PostgreSQL verified migration 10, multi-stay holds, shared-room
  splits, private-room exclusivity, concurrent guest requests, expiry and
  inventory guards. Chrome verified holding rooms with guest checkout,
  converting them to assignments on confirmation, and releasing them with an
  unpaid hold. Reservations and inventory still load on migration 7.

`npm test` includes auth policy/HTTP access tests and embedded PostgreSQL migration
checks. The HTTP suite covers vehicle and seat layout edits, departure vehicle
removal, hotel, room, and stay edits, room allotments and assignments, and page
protection.
Stop any running `next dev` server before tests: the HTTP suite starts its own.
Two native PostgreSQL migration tests may skip without `TEST_DATABASE_URL`;
configure only an isolated localhost test server to run those checks.

## Implementation plan

- On 2026-12-21 the owner deferred Phase 3J (SEO, Google indexing and
  search visibility) for a future milestone. The owner approved Phase 3K for release.

### 1. Production admin access

- The owner confirmed GitHub sign-in works on Vercel. The production OAuth
  callback is `https://unmukto.vercel.app/api/auth/callback/github`. See
  `docs/ADMIN_SETUP.md` for configuration.
- Before opening live guest booking, verify opening a departure, saving a
  booking setting, and sign-out on the production hostname.

### 2. Guest reservation review and approval

- Manual verification is the current mode, as requested by the owner. For this
  release, staff can confirm a configured paid tour after reviewing the
  customer's submitted deposit and the lodging request. Older bookings
  retain the full-payment confirmation flow.
- Expiry is derived from `holdExpiresAt` and the record remains available for
  review. A replacement hold must check current capacity again.
- Staff release of unpaid pending holds is implemented with an audit record.
  Booking-level payment terms govern self-service cancellations and staff refunds.
- Admin booking search and details show payment review separately from hold
  expiry. An active hold with payment history explains why staff cannot release
  it. A pending submission still offers payment review after expiry.

### 3. Connect confirmed guests to bus and hotel assignment

- **Assign bus seats** and **Assign hotel rooms** now link from confirmed
  bookings to the existing departure tools with that booking selected.
  Reservations shows seat counts and room assignment progress by stay
  for each confirmed booking.
- Reuse the seat and room assignment APIs. Filter buses to the departure's
  allocated vehicles and seats to its enabled layout entries. Respect seat
  eligibility from the booking snapshot. Keep each room assignment scoped to
  one hotel stay so the same guest can have a room at every stop.
- Staff can set by-stay allotments. Shared and exclusive room availability
  accounts for overlapping departures and existing assignments. Checkout can
  reserve the allotted rooms for every stay alongside transport seats.
- Acceptance checks cover a new guest from quote through confirmation and
  assignments, independent assignments at two hotels, an infant excluded
  from bus seating, concurrent attempts for the last seat or room place, and
  refresh after assignment. Assigning a bus seat must count the confirmed
  passenger only once in capacity.

### 4. Add editing and archiving for admin records

| Area | Missing controls and acceptance criteria |
| --- | --- |
| **Tours and itineraries** | **Edit Tour** and the day and stop editor are implemented and verified on disposable PostgreSQL. Verify the normal browser editing flow on localhost. |
| **Departures** | Editing the schedule, visibility, and booking status is implemented. Use hide and close to retire departures with history. |
| **Vehicles and seat layouts** | Vehicle details and active status, shared seat layout edits, and guarded departure vehicle removal are implemented and verified on disposable PostgreSQL. |
| **Hotels, rooms, and stays** | Hotel details and active status, physical room editing, and guarded hotel stay editing are implemented and verified on disposable PostgreSQL. |

- Reuse the existing admin forms and protected write patterns. Keep new edit
  pages discoverable from the matching list or detail page. Show validation
  errors without losing edits.
- Prefer reversible archive or close actions for records with history. Allow
  permanent removal only after explicit confirmation and a transaction-level
  dependency check. Ensure archived entries leave public listings and new
  selections while historical bookings and assignments remain readable.

### 5. Complete checkout and verify a release

- Confirm real payment instructions and cancellation terms for each live
  tour before enabling paid checkout. Check whether the cutoff has already
  passed for near-term departures.
- After payment gateway integration, add an admin setting to select manual
  or automatic verification. Make both modes use the same confirmation
  rules for capacity, expiry, and payment deduplication.
- For each slice, run lint, typecheck, tests, and the production build. Use an
  isolated PostgreSQL instance for mutations and concurrency tests, since
  local development and Vercel share the hosted database. Review any new
  migration and coordinate merge to `main` and deployment separately.
- Record completed milestones and verification in this document.
