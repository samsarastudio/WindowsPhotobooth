# Client Gallery — digital album add-on

## Reference review, December 3, 2026

Computer/browser review: Shutterfly Canada homepage → Photo Books → 8×11 hardcover → Warm Neutrals quick view. Observed theme categories, visual style tiles, sample-book spread previews, backgrounds tab, size selection, project entry. The builder redirects to sign-in; no customer photos were uploaded and no project or purchase was created.

Sources:
- https://www.shutterflycanada.ca/en/photo-book
- https://www.shutterflycanada.ca/en/hardcover-photo-book
- https://support.shutterfly.com/s/article/personalizing-a-photo-book
- https://support.shutterflycanada.ca/hc/en-ca/articles/9370474199835-How-to-upload-photos

Adaptation: original InMoment editor and original AI-generated stationery, not copied Shutterfly assets. PDF only; physical covers, binding, checkout and shipping do not apply. This is not full Shutterfly feature parity: no free-position drawing canvas, stickers, face tagging or external photo imports.

## Use

Collection settings now include **Albums**, linking to the collection's album controls. Administrators can enable/disable album making, choose permitted templates and sizes, allow/block approved PDF downloads, and set minimum/maximum photo pages (1–60, cover additional). Equal bounds require an exact page count. Limits are checked again when saving, submitting, approving and downloading. Drafts may have fewer than the minimum while being edited.

**Private album invitations** in Client Studio opens `/admin/albums`. Admin creates a named standalone workspace and receives a private link and downloadable QR. Clients can upload only through an active invitation with uploads enabled. Invitations expire and can be revoked or replaced; revocation also blocks photo access. A replacement link invalidates old access. Standalone workspaces are draft collections excluded from public galleries. Anyone holding the invitation can access that client's workspace, so send it privately. Limits: 20 files per upload, 20 MB each, 200 photographs per invitation.

The **4 × 3 inches** mini format exports a 288 × 216-point PDF. Its typography scales with the smaller page. It appears in Page shape when allowed by that collection's settings.

Activity distinguishes individual/selected photographs, entire-gallery downloads and album PDFs. Individual/selected downloads include up to eight photo thumbnails and filenames. Collection titles replace internal IDs. Download requests are marked completed when the server finishes sending the response; this cannot confirm saving to a device. Historical count-only records cannot recover photo identities and are labelled accordingly. Download allowance accounting remains unchanged.

Deploy `codex/client-gallery` to the **Client** service. Do not deploy this branch over Live/Gallery. No new environment variables or dependencies. The `client_albums` SQLite table/index are created automatically; include `client.sqlite` in the existing backup routine.

Admin: Collection → Album studio → enable for guests. Guest: gallery footer → Create your digital album. Existing gallery gates apply. Drafts are private to a persistent owner cookie in the same browser; admins can review all drafts within the collection. Clearing browser cookies loses guest access to that draft; admins can still see it. No cross-device sign-in synchronization yet.

Editor: 14 coordinated template families with category filtering and cover/all-interior sample thumbnails, three page shapes, four cover compositions, visual cover picker, editable title/subtitle, serif/sans type, ten adaptive layout presets, per-page backgrounds and apply-all, captions, photo frames and small accents. Crop focus/zoom and numeric desktop frame positioning are shared with PDF export. Photo search/sorting, used-photo indicators, selection/autofill, page duplication/removal, mobile page/photo position numbers, desktop drag reorder, undo/redo, save and two-page book preview are included. Limits: 60 pages, 9 images/page, 400 placements, 20 albums per browser/collection.

See [the complete reference inventory and feature map](shutterfly-album-reference.md) for all 57 catalogue names, verified observations and remaining differences. Reference artwork is not shipped as product artwork.

Approval-required mode (default): saved drafts cannot export. Submit the saved revision; admin approves, requests changes or revokes. Any edit resets approval. PDF endpoint checks current revision and visibility before and after rendering; changing/removing/private-marking a photo blocks export until the album is repaired. Guest downloads require email for an activity record (`album.download`). No marketing opt-in implied.

## Original artwork prompts

All backgrounds generated with the built-in image tool, landscape flat 3:2 page, no text, photos, watermarks or book perspective, center 85% quiet:
- Botanical: warm ivory handmade paper, subtle sage eucalyptus and cream flowers at corners.
- Midnight: navy paper, delicate antique-gold botanical corner linework, no glitter.
- Travel: off-white cotton paper, faint terracotta and muted-blue topographic corner lines.

Text suggestions are editable original copy in `client-public/album-model.js`.

## Tests

`node --test test/client-albums.test.mjs test/client-gallery.test.mjs`

Approval enforcement, owner isolation, stale-save conflict, cross-collection IDs, privacy revocation and layout bounds are covered. PDF visual evidence is saved under `deliverables/client-album-studio` during local validation. Real iPhone/Android hardware is not simulated by desktop viewport checks.

Validation: 33 tests passed. Desktop browser autofill, save and submission were exercised; native number-input reordering and a 390px mobile viewport were checked without horizontal overflow. Botanical and midnight PDF pages were visually inspected. No production deployment or physical-device test was performed.

### Standalone mini album orders
In Private album invitations, choose **4 × 3 Mini Album** for a dedicated landscape mini album, including customer orders from Amazon. Each customer receives a private upload link and QR; this is not a public storefront or an Amazon API integration. Mini invitations remain restricted to 4 × 3 inches even if size settings are changed. Administrators select permitted templates and page limits; downloads follow the approval/automatic setting. Choose Custom digital album for other sizes.

Photo-only galleries no longer show a video consent banner. Privacy information remains in the footer; external video permission is requested when the guest selects an external video.

### Gallery album introduction
Album-enabled public galleries show a short introduction after 2.5 seconds. It uses an original AI-generated family-photo album illustration, a desktop split layout and a stacked mobile layout. It appears once per page load, including every refresh. Dismissal only closes the current popup; old saved dismissals are ignored. Private design previews, direct photo links, disabled albums, hidden tabs and open dialogs do not trigger the popup. The existing album link remains available after dismissal. Escape, close and Keep browsing dismiss it; the dialog supports keyboard focus and reduced motion. The introduction points guests to Album Studio for designs and the current download options.

Illustration: `moments-server/client-public/assets/album-introduction.webp`, generated with the built-in image generation tool, optimized to 960px WebP. Final prompt: "Create an original premium editorial illustration for InMoment Client Gallery digital photo album introduction popup. Square composition. A beautiful open album spread with LARGE REALISTIC PHOTOGRAPHS OF PEOPLE, not scenery: left page one warm candid portrait of smiling parents with their young daughter, right page an elegant arrangement of three DIFFERENT portraits: a laughing couple, a grandmother smiling, two siblings together. Two loose portrait photo cards behind the album. All people naturally proportioned, believable faces, relaxed poses, hands outside crops, distinct photographs. Warm ivory paper background with forest green and muted terracotta paper shapes, restrained soft gold line, tactile premium paper grain, soft realistic shadows. Sophisticated magazine art direction, restrained, beautifully composed. Album centered with generous safe edges; works square and wide crop. No landscapes, no scenic photos, no text or letters, no logos, no watermark, no buttons. This is a conceptual illustration for making a digital PDF album from family photos; not a physical product offer."

## December 2026 album refresh

Guest sample selection now requests an email before opening a template preview. The collection-scoped album contact record is remembered via the existing owner cookie, appears in Activity as “Album email provided”, and is required by the server for guest creation. The email is self-declared, not verified; it does not authenticate the guest or grant cross-device access. No marketing subscription is created. Admin sample previews do not require an email. Approval remains the default; the optional automatic mode is described below.

There are 18 styles, with fresh original AI page artwork for every style: the original 14 plus **Waiting in Bloom** and **Under the Same Moon** (Maternity), and **Gilded Heirloom** and **The Portrait Gallery** (Framed). New albums use the generated artwork and smaller headings; interior headings start empty. Existing photo files are unchanged.

The new **immersive** layout fills a near-edge page area with adjustable photo crops. Fullbleed fills the entire page. Aspect-preserving editorial/mosaic layouts remain available. Gold filigree-style layered rules and archival white mats use shared inner photo geometry in HTML and PDF, so frames do not cover the photo edges. Fill crops can be repositioned in the editor.

Professional references reviewed:
- Artifact Uprising, [Layouts for Photo Books](https://help.artifactuprising.com/hc/en-us/articles/22007832055963-Layouts-for-Photo-Books): full-page photo layouts, separate text/photo editing, and avoiding important content at page boundaries.
- MILK Books, [Design Principles](https://www.milkbooks.com/discover/milk-design-principles/): deliberate alignment, restrained typography and whitespace.
- MILK Books, [Full-spread images](https://support.milkbooks.com/knowledge/can-i-have-one-image-across-two-pages): continuous full-spread composition. This app still exports individual digital PDF pages, not printer-specific bound spreads or physical manufacturing bleed.

Original generated image prompts are recorded in `docs/album-art-v2-prompts.json`. Artwork is stored under `moments-server/client-public/album-art/*-v2.jpg`. These are original designs inspired by the layout principles, not copies of either provider's artwork or claims of feature parity.

## Optional automatic downloads

Collection album settings can enable automatic PDF downloads instead of studio approval. The default remains approval-required. Automatic guest downloads use a server-side allowance of three successful PDF preparations per normalized contact email per collection; repeat downloads count again. Failed rendering and validation do not consume allowance. The saved album contact email supplies the quota identity, not the PDF request body. Email is self-declared, not verified authentication.

Guests can request more when exhausted. Album Studio lists pending requests for administrators with Grant 3 more and Decline actions. Duplicate grants are rejected. Quotas survive setting changes and browser changes; album ownership remains browser-scoped. Downloads-off still overrides both modes. Admin exports do not consume guest allowances.

## Album popup activity

Activity records each actual popup opening (once per page load) and one outcome: close/Escape/outside dismissal, keep browsing, or choosing Create an album. Details include automatic versus preview entry, guest versus studio visit, coarse device layout, operating-system family, browser family and elapsed seconds for the outcome. Collection and server timestamp use the existing Activity table. No IP, full user-agent, persistent analytics identifier or email prompt is added. A previously saved album contact email is used when available; otherwise the visitor is anonymous. Email supplied in an event body is ignored. Duplicate events are discarded, tracking failures never block browsing, and the existing collection filter/clear controls include these events. Closing the browser without interacting may leave only an opening record.


## Client draft collaboration

Open a collection → Album studio → Client drafts & albums. Saved drafts appear above the templates for administrators, including contact email where available, last update, status and revision. Submission is not required to help edit a draft.

Open & collaborate loads the latest saved document. Both the owning client and authenticated studio admin can edit it. Notes & collaboration provides a private shared thread labelled Client/Studio with timestamp and revision. Notes remain when the draft is edited; notes do not approve a PDF. Load latest draft explicitly refreshes the saved document and asks before discarding local unsaved changes. Saves retain optimistic revision checks and invalidate approval. This is collaboration through saved drafts, not simultaneous live editing; clients must save changes for the studio to see them. Guest owner-cookie isolation remains unchanged.

Validation: client album API tests cover pre-submission admin visibility, contact privacy, owner/admin notes, unrelated guest denial, shared admin edits and stale-save rejection. Existing gallery tests pass. Local desktop and 390px mobile browser checks verified draft entry and note posting. No production albums were modified.


## Gallery order as the default starting point

Template selection defaults to Start with gallery order. The new draft uses the eligible gallery photos in their saved collection order rather than limiting creation to 12 template sample photos. It fills pages within the configured page range, at most nine photos per page and 400 placements. The template dialog explicitly shows the included and available photo counts; remaining photos stay available in the picker. Uncheck the option to start from sample pages instead. Gallery order is a starting snapshot, not an automatic sync that overwrites later client edits.

Clients may edit, remove and reorder pages/photos as before. Use gallery order in the editor can restore the current album placements to the latest gallery sequence after confirmation, without changing gallery ordering, page layouts or text; Undo is available. The picker defaults to Client gallery order. Tests cover sequence preservation, fixed page counts, sparse collections and oversized galleries. Local browser testing verified the checked default, creation and editor controls.
