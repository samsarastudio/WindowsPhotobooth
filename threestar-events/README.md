# Threestar Events

Production-capable website, event publishing studio and enquiry workspace for **threestar.inmomentservices.com**.

- Git branch: `threestar`
- Node service: `threestar-events`, localhost port **3045**
- Admin: `/admin`
- Health: `/api/health`
- Pi deployment, admin creation, Cloudflare route, updates and backups: **[deploy/README.md](deploy/README.md)**

## Included

Responsive public website with compact event gallery, full-photo viewer, custom video controls and five layered InMoment service sections. Real event photography stays separate from illustrative marketing artwork. Portfolio filters and direct event links are included.

Staff login uses scrypt password hashes, expiring HttpOnly sessions, CSRF checks and login rate limits. Owners manage settings/staff; managers handle enquiries and publishing; editors upload media and save private drafts. There is no public registration or default password.

Event Studio supports media search, file/folder upload, covers, photo order with drag or arrow controls, draft preview, publish/unpublish, trash and restore. Unpublished event media requires staff authentication. Public media is checked against published stories on each request.

Enquiries are durably saved before notification, with duplicate-submission protection, consent, validation and spam limits. Admin supports stages, private notes, assignment, follow-up dates, search/filters, CSV export, trash/restore and owner-only permanent deletion. SMTP notifications persist and retry, with visible status and manual retry. Public contact and notification email default to **hello@inmomentservices.com**; change these in Business settings. SMTP credentials must be set on the Pi.

Runtime data and uploads live outside Git. The application uses one atomic JSON database owned by a single Node process; it is not a clustered database. Run one instance, back it up with uploads, and use a transactional database before scaling to multiple replicas. Startup does not replace existing runtime content with seed data. A hardened systemd unit and health-check retries are supplied.

## Run locally

Use Node.js 22 or newer. Install with `npm ci`. Set `DATA_DIR` to a private directory, then create an administrator using `node manage.cjs admin EMAIL` with the password on stdin (see deployment instructions). Start with `npm start`. The local default origin is `http://127.0.0.1:3045`. Production requires an HTTPS `PUBLIC_ORIGIN`, external `DATA_DIR`, and an owner account before startup.

## Validation

`npm test` exercises login, roles, CSRF rejection, private media, upload rejection, publish/unpublish, enquiry deduplication, restart persistence, pipeline history, trash/restore, permanent deletion, logout and SMTP retry/success behaviour. SMTP transport is mocked in tests; real mail delivery and the Pi/Cloudflare deployment require the documented live checks.

## Visual assets and provenance

151 Drive files were downloaded and SHA-256 checked; 20 duplicates removed, leaving 131 unique assets (102 images, 29 videos). All unique images were reviewed in contact sheets with HEIC decoding; videos were sampled at five distributed timestamps. Audio was not fully reviewed. `media-audit.json` records source mapping. Original files remain in the private working directory and are not needed to run the site.

The gold triple-star logo and motto were refined from the supplied promotional video and banner. The logo SVG is an interpretation. Photographer marks in event images are retained.

FrameFlix hardware photos preserve the actual booth proportions. The layered service section reuses earlier InMoment campaign art for guest photos, live walls and keepsakes, with editable HTML text. Those campaign images are fictional illustrations, not Threestar event photography. The rejected single combined booth image is not used by the site.

The earlier design plan in `../docs/threestar-implementation-plan.md` is historical and includes future ideas. The feature list above describes this implementation. No payment checkout, public account signup, automated booking confirmation or customer mail campaign is included. Business settings and the policy wording should be reviewed by the operator before launch.

## Responsive audit - 6 December 2026

Checked all five InMoment service panels in-browser at 320, 390, 768, 1024 and 1440 CSS pixels. Fixed inset images inheriting their HTML height while their width shrank, removed the keepsake cover crop, and replaced absolute caption offsets with normal-flow layout. All service images retain source proportions; captions do not overlap images; no horizontal page overflow. Mobile navigation, event dialog, keyboard tab selection and enquiry service preselection also checked. These are local browser viewport checks, not physical iOS/Android device tests. Backend test suite passed.

