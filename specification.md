# eventvendors.lk — System Specification

## 1. Overview

eventvendors.lk is a directory where vendors pay to list, customers search for free and send tentative booking requests, and one admin oversees everything. The platform keeps no money from bookings: customers and vendors agree details and payment directly.

The system is built on the existing Next.js front end (Home page with tile groups and a search pop-up), backed by a single Supabase project (Auth + Postgres).

### Actors

| Actor    | Account                          | What they do                                                                                         |
| ---------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Customer | None                             | Searches, views vendor profiles, sends tentative booking requests                                    |
| Vendor   | Supabase Auth (email + password) | Signs up, pays the listing fee, completes profile, manages availability, receives booking requests   |
| Admin    | One hard-coded login             | Manages and verifies vendors, sends password resets, configures notification emails, views analytics |

### Vendor categories

Every vendor belongs to exactly one of three categories, matching the Home page tile groups:

1. **Event Services** — bands, soloists, DJs, emcees, dancers, photography, videography, makeup, cakes, florists, caterers, sound and lighting, wedding wear, transport, venues.
2. **Event Prep** — physical fitness, mental fitness, skin care, dental care.
3. **Vendor Support** — academies (organisations) and coaches (individuals).

### In scope for v1

* Vendor sign-up with a placeholder (dummy) payment step, password setup, and dashboard
* Profile completion with category-specific fields that drive the customer filters
* Google Calendar-style availability management (default available; block days or time slots)
* Customer search per category, vendor profile pages, tentative booking requests
* Three emails per booking request (vendor, admin list, customer)
* Admin console: vendor list and editing, reset links, admin email list, basic analytics
* Images on Cloudflare Images (profile picture + up to 5 portfolio images); email through Resend

### Out of scope for v1

* A real payment gateway (the payment page is a stub)
* Customer accounts, reviews, messaging or confirmed bookings; vendor prices or customer budgets of any kind; videos on profiles
* Multiple admin logins or admin roles
* Detailed admin analytics (to be specified later by the client)

## 2. Vendor taxonomy and profile fields

The fields a vendor fills in on their profile are the same fields customers filter on. Each vendor has one category and one vendor type; the type decides which fields and option lists they see. Lists marked *(proposed)* are not in the current front end and need client sign-off.

### 2.1 Fields shared by every vendor

| Field                  | Type         | Notes                                                                                                               |
| ------------------------ | -------------- | --------------------------------------------------------------------------------------------------------------------- |
| Display name           | text         | Business or personal name; searchable                                                                               |
| Email                  | email        | Login and booking-request recipient; unique                                                                         |
| Phone                  | text         | Sri Lankan or international format                                                                                  |
| Category               | enum         | Event Services, Event Prep, Vendor Support; set at sign-up; one per account, never more than one; admin-only change |
| Vendor type            | enum         | See tables below; set at sign-up; one per account, never more than one; admin-only change                           |
| Bio / summary          | long text    | Shown on the profile page                                                                                           |
| Profile picture        | image        | 1, required to publish                                                                                              |
| Portfolio images       | images       | Up to 5                                                                                                             |
| Locations served       | multi-select | Location list below                                                                                                 |
| Languages              | multi-select | English, Sinhala, Tamil (Academies also: Hindi, Arabic, Spanish, French)                                            |
| Social / website links | URLs         | Optional                                                                                                            |
| Availability           | calendar     | Section 5                                                                                                           |

**Location list:** all 25 Sri Lankan districts plus Bentota, Beruwala, Hikkaduwa and Negombo (from the current coach search), Australia (Melbourne, Sydney), United Kingdom (London), and “Online, any country” for Event Prep and Vendor Support. The current front end uses a shorter 9-city list for vendors and academies; v1 uses the one full list everywhere.

**Verification:** every vendor starts **Unverified** when their account is created (first successful login after payment). Customers see an Unverified badge on search cards and the profile page. Only the admin can switch a vendor to ​**Verified**​, with one button in the admin console (section 9); the badge then changes to Verified. Verification never blocks a vendor from going live.

**No prices or budgets:** vendors are never asked for prices or rates during setup or in the dashboard, and customers cannot filter, search or sort by price or budget.

### 2.2 Event Services

Vendor types: Band, Soloist, Disc Jockey, Compere (Emcee), Dancer, Photographer, Videographer, Makeup Artist, Cake Artist, Florist, Caterer, Sound and Lighting, Bridal and Groom Wear, Transport, Venue.

| Field          | Applies to                                      | Options                                                                                                        |
| ---------------- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Vendor type    | all except Venue                                | the 14 types above                                                                                             |
| Languages      | performers (Band, Soloist, DJ, Compere, Dancer) | English, Sinhala, Tamil                                                                                        |
| Venue type     | Venue                                           | Hotel, Banquet hall, Garden or lawn, Beach venue, Resort or villa, Restaurant, Community or church hall, Other |
| Guest capacity | Venue                                           | Up to 50, 51–100, 101–200, 201–400, 401–800, Over 800                                                      |
| Setting        | Venue                                           | Indoor, Outdoor, Indoor and outdoor                                                                            |
| Catering       | Venue                                           | In-house catering, Outside caterers allowed                                                                    |

### 2.3 Event Prep

The current front end mixes every specialty into one list. v1 splits it: a vendor first picks their prep type (the vendor type), and only that type’s specialties and goals are offered, to vendors and to customers alike.

| Prep type        | Specialties                                                                                                                                                                                                                                                                | Goals customers search by                                                                                                                                                                               |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Physical fitness | Personal training, Yoga, Pilates, Strength and conditioning, Weight loss coaching, Zumba and dance fitness, Boxing and martial arts, Swimming, Sports performance, Rehab and mobility, Prenatal and postnatal, Seniors fitness, Nutrition coaching, Gym and fitness centre | Lose weight, Build strength, Get flexible, Wedding fitness, Recover from injury, Stay active after 50, Train for a sport                                                                                |
| Mental fitness   | Meditation and mindfulness; Stress management coaching, Breathwork, Counselling, Life and confidence coaching                                                                                                                                                              | Reduce stress;*(proposed)*Calm nerves before the big day, Sleep better, Build confidence                                                                                                              |
| Skin care        | Facials, Bridal skin preparation, Acne treatment, Pigmentation and even tone, Hydration therapy, Dermatology consultation                                                                                                                                                  | *(proposed)*Glowing skin for the day, Clear acne, Even skin tone, Calm sensitive skin                                                                                                                 |
| Dental care      | General dentistry, Cosmetic dentistry, Orthodontics                                                                                                                                                                                                                        | Teeth whitening, Close gaps, Tooth fillings, Root canal, Scaling and polishing, Fix tooth pain before the big day, Veneers and smile makeover, Braces and aligners, Crowns and bridges, Dental check-up |

Fields for every prep type:

| Field           | Options                                                                                                                           |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Specialties     | multi-select from the type’s list                                                                                                |
| Goals           | multi-select from the type’s list                                                                                                |
| Session format  | In person at a gym or studio, Home visit, Online live, Group class (dental and skin care: clinic or studio only,​*proposed*​) |
| Provider gender | Female, Male (customers filter “Any / Female / Male”)                                                                           |
| Languages       | English, Sinhala, Tamil                                                                                                           |

### 2.4 Vendor Support

Two vendor types with different questions: **Academy** (an organisation) and **Coach** (an individual).

| Field                | Academy                                                                                                                                                                                                                                                                                                                                        | Coach                                                                                                                                                                                                                       |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Provider type        | Academy, Association, Institute, Organisation                                                                                                                                                                                                                                                                                                  | —                                                                                                                                                                                                                          |
| What is taught       | multi-select: Emcee and compere, Makeup artist, Photographer, Videographer, Musician, Soloist, Band, DJ, Cake artist, Florist, Personal training, Yoga and pilates, Group fitness instruction, Nutrition and wellness coaching, Teaching and lecturing skills, Online teaching and tutoring, Exam and curriculum coaching, Other event vendors | multi-select subjects: Singing and vocal training, Piano and keyboard, Guitar, Violin and strings, Drums and percussion, Other instruments, Elocution and speech, Drama and acting, Emceeing and compering, Public speaking |
| Levels               | Beginner, Intermediate, Advanced                                                                                                                                                                                                                                                                                                               | Beginner, Intermediate, Advanced, Graded exam preparation                                                                                                                                                                   |
| Format / mode        | In person, Online, Hybrid                                                                                                                                                                                                                                                                                                                      | In person, Online live, Hybrid                                                                                                                                                                                              |
| Course or class type | Full course, Certification, Short workshop, One-to-one mentoring                                                                                                                                                                                                                                                                               | Individual, Group                                                                                                                                                                                                           |
| Languages            | English, Sinhala, Tamil, Hindi, Arabic, Spanish, French                                                                                                                                                                                                                                                                                        | English, Sinhala, Tamil                                                                                                                                                                                                     |
| Gender               | —                                                                                                                                                                                                                                                                                                                                             | Female, Male                                                                                                                                                                                                                |
| Verified badge       | Unverified by default; admin verifies                                                                                                                                                                                                                                                                                                          | Unverified by default; admin verifies                                                                                                                                                                                       |

Option lists live in database lookup tables (section 11), so the client can change them without a code release.

## 3. Vendor sign-up flow

Sign-up collects only category, type, name, email and phone, takes payment (a stub in v1), then has the vendor set a password; everything else is filled in later from the dashboard.

1. **Entry.** “Become a Vendor”, “List your service”, a “List yours” tile, or a pricing button opens `/join`. A tile pre-selects its category and type.
2. **Category.** Pick one: Event Services, Event Prep, Vendor Support.
3. **Vendor type.** Pick one type from that category (e.g. Band; Physical fitness; Academy).
4. **Basic details.** Name, email, phone. Email is checked for an existing account; if one exists the vendor is sent to sign in.
5. **Plan.** One listing plan per vendor type, with no video option: LKR 6,000 per 6 months for vendors, trainers and coaches; free for the first 6 months for academies that sign up before 28 November 2026. This is the platform’s listing fee, not a vendor price.
6. **Payment (stub).** A payment page shows the amount and a “Pay now” button. In v1 it records a `payments` row with `provider = 'dummy'` and `status = 'succeeded'` and moves on. A free Academy plan skips this step.
7. **Set password.** The vendor chooses a password. The server creates the Supabase Auth user and the `vendors` row, and Supabase sends an email confirmation link.
8. **Confirm email → dashboard.** After confirming, the vendor lands on the dashboard with a profile-completion checklist. The account starts Unverified (section 2.1).

### Rules

* Steps 2–5 are kept in a `signup_drafts` row (keyed by a random token in a cookie) so a refresh or a failed payment does not lose them. Drafts expire after 7 days.
* A vendor is only shown to customers when **all** are true: email confirmed, listing period paid and not expired, required profile fields filled, profile picture uploaded, and not suspended by the admin. Admin approval is not needed to go live; unverified vendors are listed with an Unverified badge until the admin verifies them.
* The listing period runs 6 months from payment (`listing_paid_until`). Renewal uses the same payment page.
* When the real gateway is added (PayHere or similar), only step 6 changes: the redirect goes to the gateway and a webhook marks the payment `succeeded`.

### Vendor status

| Status                | Meaning                                    | Visible in search |
| ----------------------- | -------------------------------------------- | ------------------- |
| `pending_payment` | Draft saved, not paid                      | No                |
| `pending_email`   | Paid, password set, email not confirmed    | No                |
| `incomplete`      | Confirmed, profile missing required fields | No                |
| `live`            | All conditions met                         | Yes               |
| `expired`         | Listing period ended                       | No                |
| `suspended`       | Hidden by admin                            | No                |

`incomplete`, `live` and `expired` are computed from the data, not stored, so they never drift.

## 4. Vendor dashboard

The dashboard (`/dashboard`, signed-in vendors only) is where a vendor completes and edits their profile, manages availability, and reads booking requests.

| Page             | Route                         | What it does                                                                                                                             |
| ------------------ | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Overview         | `/dashboard`              | Status (section 3), Verified or Unverified badge, completion checklist, listing expiry date, last 5 booking requests, profile view count |
| Profile          | `/dashboard/profile`      | Edit every field in section 2 for their type; save validates required fields                                                             |
| Photos           | `/dashboard/photos`       | Upload or replace the profile picture; upload, reorder and delete up to 5 portfolio images                                               |
| Availability     | `/dashboard/availability` | Calendar from section 5                                                                                                                  |
| Booking requests | `/dashboard/requests`     | List and detail of every request received (read-only in v1), newest first, filter by date                                                |
| Account          | `/dashboard/account`      | Change email (re-confirmation), change password, phone, plan and renewal                                                                 |
| Preview          | `/v/[slug]`               | Opens their public profile as customers see it                                                                                           |

### Profile completion

The first visit shows a guided setup that walks through the type’s fields in order (the “setup screen”), then photos, then availability. Afterwards the same fields are edited from the Profile page. The checklist names each missing required item and links to it.

Required to go live: bio, at least one location, at least one language, profile picture, and the type’s key fields (Event Services: none extra; Venue: venue type, capacity, setting; Event Prep: at least one specialty and session format; Academy: provider type, at least one category, format; Coach: at least one subject, mode).

### Images

* Uploaded straight from the browser to Cloudflare Images using a one-time Direct Creator Upload URL, which the server requests only for the signed-in vendor and tags with their vendor id.
* Limits: JPEG, PNG or WebP; 10 MB each; profile picture cropped to a square; portfolio up to 5.
* The database stores the Cloudflare image id, width, height and sort order; pages use named Cloudflare Images variants (thumbnail, card, full).
* Replacing or deleting an image deletes it from Cloudflare Images too.

### Category and type changes

A vendor cannot change their own category or type, since it changes their fields and listing fee, and an account can never hold more than one category or type. They ask the admin, who can change it from the admin console (section 9).

## 5. Availability calendar

Every vendor is available all day, every day, unless they block it. Vendors only record when they are **not** available: a whole day, or one or more time slots in a day.

### Vendor calendar (dashboard)

* Month view by default, with week and day views, styled like Google Calendar. Blocked whole days are filled; days with blocked slots show the slots.
* **Click a day** → side panel: toggle “Not available all day”, or add slots (start and end time, 30-minute steps), e.g. 14:00–15:00 and 17:00–18:00. Delete a slot to make that time available again.
* **Drag in week or day view** to draw an unavailable slot directly.
* ​**Bulk select**​: click and shift-click for a range, ctrl/cmd-click to add single days, or drag across the month grid. Then apply one action to all selected days: “Not available all day”, “Add these unavailable slots”, or “Make fully available” (clears all blocks).
* ​**Repeat weekly**​: “every Monday 14:00–15:00”, stored as a rule and shown on every matching day, with per-day exceptions. In scope for v1.
* Past dates are read-only. The calendar shows booking requests received as markers so the vendor can decide whether to block that time.

### Rules

* All times are Sri Lanka time (Asia/Colombo); stored as `timestamptz`.
* Overlapping or touching slots on the same day are merged on save.
* A whole-day block replaces any slots on that day.
* A booking request **never** blocks time, because it is only tentative. The vendor blocks the time themselves if they accept it.
* How far ahead customers can book: 24 months (setting).

### What the customer sees

For a date, free time = 00:00–24:00 minus that day’s blocks (and weekly rules). In the booking form:

* Whole-day blocked dates are disabled in the date picker.
* After picking a date, the start and end time pickers only offer times inside a free window, and the end must fall in the same window as the start.
* The server re-checks the window when the request is submitted, in case the vendor changed their calendar in between.

Search with a date (and optional time) returns only vendors free for that whole period (section 12).

## 6. Customer search

Customers start on Home, pick a tile, filter, and get a list of live vendors free on their date. No account is needed.

### Entry points

* **Home tiles** (unchanged layout): Event Services, Event Prep, Vendor Support groups. A tile opens the search pop-up for its type, as today, with the type pre-selected.
* Submitting the pop-up opens the results page `/search/[category]?type=…&…` with the filters in the URL so results can be shared and bookmarked.

### Filters per category

| Category                  | Filters                                                                                                                                                       |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Event Services (vendors)  | Name, vendor type, event date, start and end time, location, language                                                                                         |
| Event Services (venues)   | Name, venue type, guest capacity, setting, catering, event date, start and end time, location                                                                 |
| Event Prep                | Name or keyword, prep type, specialty (from that type), goal (from that type), session format, location (or online), language, provider gender, date and time |
| Vendor Support — Academy | Name or topic, provider type, what to learn, format, location (or online), language, level, verified only                                                     |
| Vendor Support — Coach   | Name or keyword, subject, level, class type, mode, location (or online), language, coach gender, date and time                                                |

Options come from the same lookup tables as the vendor profile, so a filter never offers something no vendor can choose. Multi-select profile fields match if any selected value matches.

### Results

* Cards: profile picture, name, type, main locations, languages, up to 3 specialties or subjects, Verified or Unverified badge. No prices.
* Only `live` vendors (section 3). With a date, only vendors free for the whole requested time.
* Sort: verified first, then most complete profile, then newest (no paid ranking in v1). 20 per page.
* Empty state suggests removing the date or widening the location.

### Vendor profile page `/v/[slug]`

Picture, name, type, Verified or Unverified badge, bio, all profile fields as labelled facts, portfolio gallery (lightbox), locations, languages, links, and a “Request tentative booking” button that opens the form in section 7. Each profile view and each button click is logged for analytics (section 9). The page carries the “Please read before you book” notice for its category from the current front end.

The vendor’s email and phone number are never shown on the public site; they appear only in the booking request emails. Contact happens through the booking request.

## 7. Tentative booking request

From a vendor’s profile, the customer fills one form and presses “Request tentative booking”; this saves the request and sends three emails. Nothing is confirmed or paid through the platform.

### Form fields

| Field                      | Type           | Required                 | Notes                                                                                                                                     |
| ---------------------------- | ---------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Your name                  | text           | yes                      |                                                                                                                                           |
| Email                      | email          | yes                      | Receives the copy                                                                                                                         |
| Phone                      | text           | yes                      |                                                                                                                                           |
| Occasion                   | select         | yes                      | Wedding, Engagement, Homecoming, Birthday, Anniversary, Corporate event, Concert or show, Religious or cultural, Other*(proposed list)* |
| Type of event              | select or text | yes                      | e.g. Reception, Church ceremony, Poruwa, Private party; for Event Prep and Vendor Support: Session, Class, Course enquiry                 |
| Event location             | select + text  | yes                      | District or city from the location list, plus venue or address                                                                            |
| Date                       | date           | yes                      | Blocked days disabled (section 5)                                                                                                         |
| Start and end time         | time           | yes                      | Only times inside the vendor’s free windows                                                                                              |
| Special requirements       | long text      | no                       | Up to 2,000 characters                                                                                                                    |
| Booked this vendor before? | select         | yes                      | “No, this is my first time”, “Yes, my second time”, “Yes, my third time”, “Yes, more than three times”                            |
| How many times?            | number         | when “more than three” | Shown only for that answer; must be 4 or more                                                                                             |
| Prefilled from search      | —             | —                       | Date, time and location from the search are carried in                                                                                    |

### On submit

1. Server validates every field and re-checks the vendor is `live` and free for that date and time.
2. Saves a `booking_requests` row with a reference number (e.g. `EV-2026-000123`).
3. Sends the three emails (section 8).
4. Shows a confirmation screen with the reference number.

### Abuse protection

* Cloudflare Turnstile (or hCaptcha) on the form.
* Rate limit: 5 requests per email and 20 per IP per hour.
* Duplicate guard: the same email, vendor and date within 10 minutes is rejected.

## 8. Email notifications

Each booking request sends three emails with the full request details; auth emails come from Supabase Auth through the same mail provider.

### Booking request emails

| To                                    | Subject                                             | Content                                                                                  | Reply-To                 |
| --------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------ | -------------------------- |
| Vendor (their account email)          | New tentative booking request — EV-…              | All form fields, link to the request in their dashboard                                  | Customer’s email        |
| Every address in the admin email list | New booking request: {vendor} — EV-…              | All form fields + vendor name, type and link to the vendor in the admin console          | Customer’s email        |
| Customer                              | Your tentative booking request to {vendor} — EV-… | Copy of what they sent, “the vendor will contact you directly”, the category’s notice | Platform support address |

* The request is saved first; emails are sent after. Each send is logged in `email_log` with status and provider id. A failed send is retried 3 times with back-off, and shown in the admin console.
* The admin list is edited in the admin console (section 9). If it is empty, the admin login’s own email is used.

### Account emails (Supabase Auth)

* Confirm email after sign-up
* Forgot password (self-service link from the sign-in pop-up)
* Password reset link sent by the admin
* Email change confirmation

### Other emails

* Payment receipt (from the stub in v1, real receipt later)
* Listing expiry reminders: 14 days and 1 day before `listing_paid_until`

### Delivery

Supabase does not send transactional email itself. Resend is used for both: as Supabase Auth’s custom SMTP, and from the app server for booking and reminder emails. The sending domain gets SPF, DKIM and DMARC records. App emails go through the Resend API; Supabase Auth emails go through Resend’s SMTP. Templates are React Email components in the Next.js repo, in English for v1.

## 9. Admin console

One admin account oversees the platform at `/admin`: vendors, booking requests, notification emails and basic analytics. Detailed analytics will be specified later by the client.

### The single admin login

* Exactly one Supabase Auth user is the admin. It is created by a seed script from `ADMIN_EMAIL` and an initial password, and marked with `app_metadata.role = 'admin'`, which only the service role can set.
* There is no admin sign-up page and no way to add a second admin from the UI.
* The admin signs in at `/admin/login`, can change their password, and uses the normal forgot-password flow.
* Every admin page and server action checks the role on the server; RLS policies check it again in the database.

### Pages

| Page                   | What the admin can do                                                                                                                                                                                                                                                                                                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Dashboard              | Counts and trends (below)                                                                                                                                                                                                                                                                                                                            |
| Vendors                | Search and filter by category, type, status, verified or unverified, location; open any vendor; verify straight from the list                                                                                                                                                                                                                        |
| Vendor detail          | Edit every profile field, change category or type, replace or delete images, edit the availability calendar, mark as Verified or back to Unverified (one button), extend `listing_paid_until`, mark a payment as received, suspend or restore, send a password reset link, resend the confirmation email, see the vendor’s requests and payments |
| Booking requests       | All requests, filter by vendor, category, date; view details and email delivery status; resend emails                                                                                                                                                                                                                                                |
| Sign-up drafts         | Started but unpaid sign-ups (for follow-up)                                                                                                                                                                                                                                                                                                          |
| Settings: admin emails | Add, remove and test-send to the list of addresses that receive booking request emails                                                                                                                                                                                                                                                               |
| Settings: option lists | Edit the option lists from section 2 (add, rename, hide; never delete one in use)                                                                                                                                                                                                                                                                    |
| Audit log              | Who changed what and when, for admin and vendor edits                                                                                                                                                                                                                                                                                                |

### Basic analytics (v1)

| Metric                                            | Breakdown                                                   |
| --------------------------------------------------- | ------------------------------------------------------------- |
| Vendors signed up                                 | by category, type, status, verified or unverified; per week |
| Live vendors                                      | by category, type, location                                 |
| Booking requests                                  | per week; per vendor; per category                          |
| Profile views                                     | per vendor, per week                                        |
| “Request tentative booking” clicks vs submitted | per vendor (shows form drop-off)                            |
| Searches                                          | per category; top filters used; searches with zero results  |
| Listings expiring                                 | in the next 30 days                                         |

Counts come from `analytics_events` and the main tables; no third-party analytics is needed for v1.

## 10. Technical architecture

The existing Next.js app is the only thing that talks to Supabase; browsers never hold privileged keys.

[embed: node/733cff84-6fa9]

Postgres is the core: every rule (who sees what, who is free when) is enforced there by RLS and SQL functions, and Next.js server actions are the only writers that bypass RLS.

| Part           | Choice                                                     | Notes                                                                                                               |
| ---------------- | ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| Front end      | Next.js 16 App Router (current repo), React 19, TypeScript | Existing Home page, header, footer, pop-up and styles kept; new routes for search, profiles, join, dashboard, admin |
| Hosting        | Vercel (or any Node host)                                  | Preview deploys per branch                                                                                          |
| Auth           | Supabase Auth, email + password                            | `@supabase/ssr` cookies; middleware protects `/dashboard` and `/admin`                                      |
| Database       | Supabase Postgres                                          | Migrations and seed data in `supabase/` via the Supabase CLI; generated TypeScript types                          |
| Images         | Cloudflare Images                                          | Direct Creator Upload URLs; named variants for resizing                                                             |
| Email          | Resend                                                     | Also set as Supabase Auth custom SMTP                                                                               |
| Payments       | Stub page now; PayHere or similar later                    | Behind one `PaymentProvider` interface                                                                            |
| Calendar UI    | FullCalendar or a custom grid                              | Month, week, day views; multi-select                                                                                |
| Validation     | Zod                                                        | Shared between forms and server actions                                                                             |
| Scheduled jobs | Supabase `pg_cron` or Vercel Cron                        | Expiry reminders, email retries, draft cleanup                                                                      |

## 11. Data model (Supabase Postgres)

One `vendors` table holds what every vendor shares; type-specific answers live in a `vendor_attributes` table keyed to option lookup tables, so filters and profile forms are driven by the same data.

### Tables

| Table                           | Key columns                                                                                                                                                                                                                                                                                                                                               | Notes                                                                                   |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `categories`                | `id`,`key`(`event_services`,`event_prep`,`vendor_support`),`name`,`sort`                                                                                                                                                                                                                                                      | Seeded                                                                                  |
| `vendor_types`              | `id`,`category_id`,`key`(`band`,`venue`,`physical_fitness`,`academy`,`coach`…),`name`,`price_plan_id`,`sort`                                                                                                                                                                                                 | Seeded                                                                                  |
| `attribute_defs`            | `id`,`key`(`specialty`,`goal`,`session_format`,`venue_type`,`capacity`,`subject`…),`label`,`kind`(`single`,`multi`),`required`                                                                                                                                                                       | A question a vendor answers                                                             |
| `type_attributes`           | `vendor_type_id`,`attribute_def_id`,`sort`,`filterable`                                                                                                                                                                                                                                                                                   | Which questions each type gets                                                          |
| `attribute_options`         | `id`,`attribute_def_id`,`vendor_type_id`(nullable),`value`,`label`,`sort`,`hidden`                                                                                                                                                                                                                                            | Option lists;`vendor_type_id` scopes a list to one type (e.g. skin care specialties) |
| `locations`                 | `id`,`country`,`name`,`is_online`,`sort`                                                                                                                                                                                                                                                                                              | Districts, cities, “Online, any country”                                              |
| `languages`                 | `id`,`name`                                                                                                                                                                                                                                                                                                                                       |                                                                                         |
| `vendors`                   | `id`(=`auth.users.id`),`vendor_type_id`,`slug`,`display_name`,`email`,`phone`,`bio`,`gender`,`links` jsonb,`verified`(default false), verified\_at,`suspended`,`listing_paid_until`,`plan`,`created_at`,`updated_at`                                                                       | One per vendor account                                                                  |
| `vendor_attributes`         | `vendor_id`,`attribute_option_id`                                                                                                                                                                                                                                                                                                                 | One row per chosen option (multi-select friendly, indexable)                            |
| `vendor_locations`          | `vendor_id`,`location_id`                                                                                                                                                                                                                                                                                                                         |                                                                                         |
| `vendor_languages`          | `vendor_id`,`language_id`                                                                                                                                                                                                                                                                                                                         |                                                                                         |
| `vendor_images`             | `id`,`vendor_id`,`kind`(`profile`,`portfolio`),`cf_image_id`,`width`,`height`,`sort`                                                                                                                                                                                                                                  | Max 1 profile, 5 portfolio (trigger-enforced)                                           |
| `availability_blocks`       | `id`,`vendor_id`,`starts_at`,`ends_at`,`all_day`                                                                                                                                                                                                                                                                                      | `tstzrange` with a GiST index; overlapping rows merged on write                      |
| `availability_rules`        | `id`,`vendor_id`,`weekday`,`start_time`,`end_time`,`valid_from`,`valid_to`                                                                                                                                                                                                                                                    | Weekly repeats                                                                          |
| `signup_drafts`             | `token`,`vendor_type_id`,`name`,`email`,`phone`,`plan`,`payment_id`,`expires_at`                                                                                                                                                                                                                                          | Pre-account sign-up state                                                               |
| `price_plans`               | `id`,`key`,`name`,`amount_lkr`,`period_months`,`free_until`                                                                                                                                                                                                                                                                       | One listing plan per type                                                               |
| `payments`                  | `id`,`vendor_id`/`draft_token`,`plan_id`,`amount_lkr`,`provider`(`dummy` now),`provider_ref`,`status`,`period_start`,`period_end`,`created_at`                                                                                                                                                             |                                                                                         |
| `booking_requests`          | `id`,`ref_no`,`vendor_id`,`customer_name`,`customer_email`,`customer_phone`,`occasion`,`event_type`,`location_id`,`location_detail`,`starts_at`,`ends_at`,`special_requirements`,`prior_bookings`(0, 1, 2, 3+),`prior_bookings_count`,`source_search` jsonb,`ip_hash`,`created_at` |                                                                                         |
| `admin_notification_emails` | `id`,`email`,`active`,`created_at`                                                                                                                                                                                                                                                                                                        | The admin email list                                                                    |
| `email_log`                 | `id`,`booking_request_id`,`to`,`template`,`status`,`provider_id`,`attempts`,`last_error`,`sent_at`                                                                                                                                                                                                                    |                                                                                         |
| `analytics_events`          | `id`,`type`(`profile_view`,`book_click`,`search`),`vendor_id`,`category_id`,`filters` jsonb,`result_count`,`session_id`,`created_at`                                                                                                                                                                           | Append-only                                                                             |
| `audit_log`                 | `id`,`actor_id`,`actor_role`,`table`,`row_id`,`diff` jsonb,`created_at`                                                                                                                                                                                                                                                        | Written by triggers                                                                     |
| `settings`                  | `key`,`value` jsonb                                                                                                                                                                                                                                                                                                                                | Booking horizon, rate limits, support email                                             |

### Views and functions

* `vendor_public` view: live vendors only (email confirmed, paid, complete, not suspended) with the public columns; the only thing anonymous users can read.
* `vendor_is_free(vendor_id, starts_at, ends_at) returns boolean`: no `availability_blocks` (or rules) overlap the range.
* `search_vendors(category, type, filters jsonb, starts_at, ends_at, page)`: the search in section 12.
* `is_admin()`: `auth.jwt() -> 'app_metadata' ->> 'role' = 'admin'`.

### Row-level security

| Table                                                                                                             | Anonymous                          | Vendor                                                                                                    | Admin |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------------ | ----------------------------------------------------------------------------------------------------------- | ------- |
| lookups (`categories`,`vendor_types`,`attribute_*`,`locations`,`languages`,`price_plans`) | read                               | read                                                                                                      | all   |
| `vendors`                                                                                                     | via `vendor_public` only         | read and update own row (not `verified`,`suspended`,`listing_paid_until`,`vendor_type_id`) | all   |
| `vendor_attributes`,`vendor_locations`,`vendor_languages`,`vendor_images`                         | via public view                    | all on own rows                                                                                           | all   |
| `availability_blocks`                                                                                         | none (free time via function only) | all on own rows                                                                                           | all   |
| `booking_requests`                                                                                            | none (insert via server action)    | read own                                                                                                  | all   |
| `payments`                                                                                                    | none                               | read own                                                                                                  | all   |
| `admin_notification_emails`,`email_log`,`audit_log`,`signup_drafts`,`settings`                | none                               | none                                                                                                      | all   |
| `analytics_events`                                                                                            | none (insert via server)           | none                                                                                                      | read  |

Server actions that must bypass RLS (sign-up, booking insert, email sending) use the service-role key on the server only.

## 12. Server actions and key queries

All writes go through Next.js server actions or route handlers that validate input with Zod; the browser never holds the service-role key.

### Public

| Action                     | Input                                           | Does                                                                            |
| ---------------------------- | ------------------------------------------------- | --------------------------------------------------------------------------------- |
| `searchVendors`        | category, type, filters, date, start, end, page | Calls `search_vendors`; logs a `search` event                              |
| `getVendorProfile`     | slug                                            | Reads `vendor_public`; logs `profile_view`                                |
| `getFreeWindows`       | vendor id, month                                | Returns blocked days and free windows per day for the date and time pickers     |
| `logBookClick`         | vendor id                                       | Logs `book_click`                                                            |
| `submitBookingRequest` | section 7 fields + captcha token                | Validates, rate-limits, re-checks `vendor_is_free`, inserts, queues 3 emails |

### Sign-up and auth

| Action                                                 | Does                                                                                                                        |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `startSignup`                                      | Creates or updates a `signup_drafts` row; rejects an email that already has an account                                    |
| `payDummy`                                         | Inserts a `succeeded` dummy payment for the draft                                                                         |
| `completeSignup`                                   | Checks the draft is paid (or free), creates the Auth user with the password, creates the `vendors` row, deletes the draft |
| Sign in, forgot password, reset password, change email | Supabase Auth client calls                                                                                                  |

### Vendor (signed in)

`updateProfile`, `setAttributes`, `getUploadSignature`, `saveImage`, `reorderImages`, `deleteImage`, `setDayBlocked`, `addBlock`, `removeBlock`, `bulkApply(dates[], action, slots[])`, `listMyRequests`.

### Admin

`adminUpdateVendor`, `adminSetStatus`, adminSetVerified, `adminSendPasswordReset` (calls `auth.admin.generateLink({ type: 'recovery' })` and emails it), `adminResendConfirmation`, `adminExtendListing`, `adminSetAdminEmails`, `adminEditOptions`, `adminResendBookingEmails`, analytics queries.

### Search query

`search_vendors` in SQL, roughly:

1. Start from `vendor_public` filtered by category and type.
2. For each filter group, keep vendors with at least one matching `vendor_attributes` row (`EXISTS` per group, so groups are ANDed and values within a group ORed).
3. Location: match `vendor_locations`, or the online location when the customer chose online.
4. Name or keyword: `ILIKE` on name and bio, or a `tsvector` column.
5. With a date: keep vendors where no `availability_blocks` row overlaps `[starts_at, ends_at)` (whole day if no time given), using the GiST index.
6. Order and paginate (section 6).

Indexes: `vendor_attributes (attribute_option_id, vendor_id)`, `vendor_locations (location_id, vendor_id)`, GiST on `availability_blocks (vendor_id, tstzrange(starts_at, ends_at))`, `booking_requests (vendor_id, created_at desc)`, `analytics_events (type, created_at)`.

## 13. Requirements, open questions and phases

### Non-functional requirements

| Area          | Requirement                                                                                                                                                |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Performance   | Search results under 1 s at 5,000 vendors; Home and profile pages statically rendered or cached, revalidated on profile change                             |
| Mobile        | Every flow works at 360 px wide; calendar usable by touch (tap to select, long-press to range-select)                                                      |
| Accessibility | WCAG 2.1 AA; calendar and pickers keyboard-operable                                                                                                        |
| Security      | RLS on every table; service-role key server-only; Zod validation on every action; captcha and rate limits on public forms; images signed per vendor folder |
| Privacy       | Customer details visible only to the vendor they wrote to and the admin; privacy policy updated to cover booking data; IP stored hashed                    |
| Time zone     | All dates and times in Asia/Colombo                                                                                                                        |
| Language      | English UI in v1; the existing i18n dictionary (Sinhala, Tamil) kept for the public pages                                                                  |
| Backups       | Supabase daily backups (point-in-time recovery on a paid plan)                                                                                             |
| Environments  | Separate Supabase projects for staging and production, migrations in the repo via the Supabase CLI                                                         |

### Decisions (19 October 2026)

| Question                                         | Decision                                                                                        |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Does a booking request block the vendor’s time? | No                                                                                              |
| Show the vendor’s phone number publicly?        | No; only in booking emails                                                                      |
| Video on the Premium plan?                       | No video; one listing plan per type                                                             |
| Weekly repeating unavailable slots in v1?        | Yes                                                                                             |
| Image service                                    | Cloudflare Images                                                                               |
| Email service                                    | Resend                                                                                          |
| More than one category or type per account?      | No, never                                                                                       |
| Admin approval before going live?                | No; accounts start Unverified with a visible badge, and the admin verifies them with one button |
| Vendor prices or customer budgets?               | None anywhere: not asked at setup, not on the booking form, no filter                           |

### Assumptions

* Supabase Auth and Supabase Postgres are the only backend services; images use Cloudflare Images and email uses Resend.
* One vendor account = one category, one type, one listing, with no exceptions.
* There are no vendor prices or customer budgets anywhere in the system.

### Delivery phases

1. **Foundation** — Supabase project, schema, seed data for lookups, RLS, admin seed, auth pages.
2. **Vendor onboarding** — sign-up flow with dummy payment, password, email confirmation, dashboard shell, profile and photos.
3. **Availability** — vendor calendar with day, slot, bulk and weekly repeating blocks; free-window function.
4. **Customer side** — search pages and filters per category, profile pages, booking request form, three emails.
5. **Admin** — vendor management, verify button, reset links, admin email list, booking list, basic analytics.
6. **Hardening** — captcha, rate limits, expiry reminders, audit log, accessibility and performance pass, launch.
7. **Later** — real payment gateway, detailed analytics.
