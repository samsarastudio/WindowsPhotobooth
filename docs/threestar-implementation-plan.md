# Threestar Events — implementation plan

Date: 5 December 2026. Target: https://threestar.inmomentservices.com
Stage: full media inventory downloaded and visually sampled; responsive public website design preview implemented in ../threestar-events. Backend and public deployment remain pending.

## Confirmed brief and access

- Business: Threestar Events, based in Guelph. Service area: Guelph, Kitchener, Waterloo, Mississauga and surrounding areas toward Toronto.
- A distinctive event services website with genuine event images/video, enquiries, private admin backend, photobooth services and InMoment promotions/brochures.
- Drive folder listing succeeded across all pages: 151 files, 900,805,517 bytes (~901 MB decimal). 119 images: 70 JPEG, 35 HEIC, 14 PNG. 32 videos: 25 MP4, 7 MOV. No nested folders returned.
- 19 repeated filename-and-size entries are duplicate candidates, not checksum-confirmed duplicates.
- Three images were fetched and visually inspected: A00DFD45-83D9-406C-A302-BB45D8E9F162.jpg (pink/ivory draped stage, florals, loveseat, fairy lights); IMG_6248.PNG (banquet table, elevated florals, coloured lighting); 5bd0d412-2ead-4fb0-b346-cddc9ace6bdf.jpg (decorative tabletop detail, photographer watermark).
- Video listing/download capability is reported by Drive; video playback and full asset-by-asset visual review remain pending. Do not label all 151 assets as reviewed.
- Inventory: threestar-media-inventory.json. Originals stay unchanged. No website publishing or Drive permission changes made.

## Product scope

First release is a marketing and enquiry-management site, with staff tools for converting enquiries into booked events. It is not a ticket marketplace. Checkout, public availability promises, vendor payouts and customer accounts are not part of this release unless added explicitly.

## 1. Media audit and creative development

1. Download originals into a private media workspace; record source Drive ID, checksum, dimensions, orientation, capture date where present, duration, codec and audio information.
2. Generate labelled image contact sheets and representative video frames at several timestamps. Review every unique image and every clip; tag scenes, colours, decor elements, event group and suitability for hero/portfolio/detail/social/brochure use.
3. Preserve originals; group duplicates, select strongest compositions, flag low resolution, blur, tilted shots, watermarks, embedded captions and identifiable guests. Do not remove photographer marks without a licensed unmarked source.
4. Confirm permission to publish selected work and use any soundtrack. Default website footage is muted; no automatic audio. Keep potentially sensitive images unpublished until cleared.
5. Build a shortlist with explicit mobile and desktop focal points, selected clip in/out times, captions and meaningful alt text. Event names, locations and service claims must be verified, not guessed from photos.
6. Export responsive AVIF/WebP with JPEG fallback, video posters and compressed MP4. HEIC/MOV originals are never required for a guest browser. Store optimized published assets locally/CDN, not hotlinked from Drive.

Creative direction: modern celebration editorial. Warm ivory, deep ink, restrained champagne accents and colour borrowed from each real event. Expressive display typography paired with clean UI text, large asymmetric photographs, intimate detail crops and cinematic transitions. No generic stock-party look, fake testimonials, invented awards or fabricated event images. AI may help with decorative graphic assets and brochure concepts; real portfolio imagery remains genuine.

Homepage sequence: clear identity and service area → strongest real event image/video → service overview → featured celebrations → planning approach → InMoment experiences → brochure feature → enquiry call to action. Hero proposal: “Beautifully planned. Personally celebrated.” Supporting copy and service wording subject to confirmed offerings.

Motion: gentle image reveals and crossfades, no scroll hijacking; respect reduced motion. Mobile gets a carefully cropped poster first, optional lightweight video and clear touch targets. Prefer fast photography over heavy video where footage cannot meet a useful load budget.

## 2. Public website

| Route | Content and action |
|---|---|
| / | Editorial homepage, real work, Guelph location, service area, Plan your event CTA |
| /services | Confirmed event services; editable service details and inclusion lists |
| /celebrations | Filterable portfolio, portrait/landscape-aware grid, video posters |
| /celebrations/:slug | Event story, selected media, actual services delivered, related enquiry |
| /photobooth | InMoment photobooth experience, custom backdrops, sharing and print options where offered |
| /experiences | InMoment guest photo sharing, mosaic walls, digital galleries/albums, approved service links |
| /about | Verified business story, team, approach and locations served |
| /brochures | Current downloadable Threestar and InMoment service brochures |
| /contact | Mobile-friendly event enquiry with service preselection |
| /privacy, /terms | Business-specific approved policies and contact information |

Service categories remain draft until confirmed. Photos establish decor capabilities visually but do not prove that catering, venues, DJs, full coordination or rentals are supplied. Service area is clear in copy and metadata without repetitive location doorway pages.

## 3. Enquiries and lead management

- Form: name, email, optional phone, event type, date or flexible-date choice, city/venue, approximate guests, services of interest, optional budget range and message. Separate optional marketing opt-in; no mandatory marketing consent.
- Persist the lead before attempting notification. Return a reference and honest success state. Queue acknowledgement/staff notifications with retries and visible delivery status; a mail failure cannot lose an enquiry.
- Carry source page, selected portfolio/service, referral and UTM campaign fields. An InMoment banner can preselect photobooth interest without asking customers to retype details.
- Pipeline: New → Contacted → Consultation → Proposal sent → Booked → Completed, with Lost and Spam dispositions. Record owner, notes, next follow-up, event date, status history and manually entered quote summary.
- Search and filter by status, service, city, date and assignee. CSV export for authorized staff; escape spreadsheet formulas. Soft delete/restore plus controlled permanent deletion and retention tools.
- Dashboard: enquiries, response/follow-up backlog, conversion to booked, service demand and campaign sources. Track brochure downloads and CTA events in aggregate without capturing form contents in analytics.
- Spam controls: server validation, limits, honeypot and rate limits; optional challenge when justified. Duplicate-submit prevention. Avoid promising availability until staff confirm it.

## 4. Admin and access

- /admin is a private login with named staff accounts, no public signup. Owner creates invitations; credentials are never shipped in code. Strong password hashing, secure HttpOnly sessions, CSRF protection, login throttling, session revocation and MFA support.
- Roles: Owner (users/settings/security), Manager (leads/events/publishing), Editor (draft copy/media). Enforce permissions server-side on every route.
- Modules: lead inbox, follow-up board/calendar, event portfolio editor, service editor, media library, brochure manager, homepage/banner editor, business contact settings, users and audit history.
- Draft/preview/publish workflow, reversible content changes, photo reorder, cover selection, separate mobile/desktop focal points, alt text, video poster selection and banner enable/disable.
- Admin media import is restricted to the approved source folder and allowed media types. No public arbitrary remote-URL importer. Originals and unpublished items remain private; optimize media in background jobs with status/retry controls.
- Audit login and material changes without logging passwords, tokens or full private messages. Monitor failed logins, repeated validation/rate-limit events and operational failures.

## 5. InMoment promotion and brochures

- Threestar stays the primary identity. “Add an InMoment experience” appears as a deliberate service section, contextual portfolio banner and enquiry option.
- Promote confirmed offerings: photobooths, custom photo backgrounds/frames, live guest photo sharing, mosaic display walls, client galleries and digital albums. Clarify what is included, optional or quoted separately.
- Prepare an original mobile-readable event services PDF, an InMoment experiences PDF and a concise combined package one-sheet. Use approved real images and accurate descriptions; no invented prices, reviews or package savings.
- Matching desktop/mobile promotional graphics, share images and printable QR links. Brochure download should work directly; an optional quote form can follow it rather than requiring unnecessary personal details.
- Admin can replace brochure versions, set active version, edit CTA destination, toggle banners and change display order. Track referral source without exposing customer data between services automatically.

## 6. Technical design and deployment

- Separate application and data boundary from Client Gallery, Moments Live and photobooth services. Proposed repository directory: threestar-events; branch: codex/threestar-events.
- Proposed stack: TypeScript, React with server-rendered public routes, Node backend and SQLite WAL for this single-host launch. Background job worker for notifications/media; migrations and transactions. Verify supported runtime/dependencies before implementation and lock versions.
- Core data: users, sessions, roles, leads, lead_activity, followups, services, events, event_media, assets, brochures, site_settings, jobs and audit_log. Publish queries expose only published fields.
- Match the user's existing manual Git deployment workflow on the Pi: separate service account/systemd unit, localhost-only assigned free port, Cloudflare Tunnel hostname threestar.inmomentservices.com. Port and deployment path must be checked before assignment.
- Runtime secrets outside Git, protected environment file, separate writable uploads/database directory, process hardening, health/readiness endpoints, restart-safe jobs and database/media backups with restore test.
- Git contains code and lightweight approved web assets. Large original media is delivered separately; no ~901 MB raw Drive dump in repository history. Document initial media sync, migrations, health checks, rolling back code and handling irreversible migrations.
- Public SEO: page-specific titles/descriptions, canonical domain, correct cover share images, sitemap, robots rules excluding admin/drafts and verified business structured data. No invented business address or hours.

## 7. Delivery milestones and acceptance

1. Media audit: complete contact sheets/video review, duplicate report and approved shortlist; all source IDs traceable.
2. Design: desktop/mobile homepage, service page, event story and enquiry prototypes using actual shortlist; typography, motion and crop decisions demonstrated.
3. Foundation: independent application, migrations, admin authentication/roles, media pipeline and deployment skeleton.
4. Website: responsive pages, portfolio, videos, InMoment hooks and brochures; all copy and links checked.
5. Lead workflow: durable submission, email retry path, dashboard/status/notes/followups, permissions and export.
6. QA/release: mobile and desktop visual review, keyboard/focus/contrast checks, reduced motion, face-safe crops, slow-network loading, form error/success and duplicate cases, auth/CSRF/role tests, upload validation, migration/backup recovery and production smoke tests.

Targets: LCP <=2.5 seconds and CLS <=0.1 on representative mobile runs, evaluated against actual hosting and assets. Lazy load below-fold images with a small preload margin; avoid loading the entire gallery or all video files at once. All original media stays outside public static directories.

## Decisions still needed

- Exact service list and whether full planning, decor/styling, rentals and coordination are offered directly.
- Logo/brand assets, public contact email/phone, lead notification recipients and social profiles.
- Legal operating identity for Threestar, approved policy/contact wording and publication rights for selected photos/video/music.
- Admin owner email and staff roles; use a secure setup invitation rather than asking for a password in chat.
- Confirm brochure package details/prices (or use enquiry-based quotes), desired enquiry response wording and media storage/deployment destination.

These facts need confirmation before public launch, but do not block media analysis, design exploration or local implementation planning.


## 5 December review update
151 files verified; 20 checksum duplicates; 131 unique (102 images, 29 videos). All image contact sheets inspected, videos sampled at five timestamps each (audio not audited). See ../threestar-events/media-audit.json and README.md for final source selection and preview validation. Earlier preliminary inventory notes above describe the initial access check.
