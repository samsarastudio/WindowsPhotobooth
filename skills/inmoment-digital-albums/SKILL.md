---
name: inmoment-digital-albums
description: Create, style, review and export digital PDF albums from InMoment Client Gallery photographs. Use for album layouts, generated backgrounds, mobile photo ordering and administrator approval workflows.
---

# InMoment digital albums

This add-on lives in `moments-server`, on the Client Gallery deployment branch `codex/client-gallery`. It is separate from Moments Live's printable album feature. There is no physical order, shipping or payment flow.

## Source and workflow

- Read `src/client/albums.js` for access, ownership, revision checks and PDF export. Read `client-public/album-model.js` for shared preview/PDF geometry and themes; `album-studio.js` is the editor.
- Admin opens **Album studio** from a collection and enables guest album making for that collection. Guest entry is at the end of the gallery.
- Work only with available image photos in that collection. Exclude private photos and private sets, including when preparing albums as admin; never use photos from another collection or hidden originals.
- Choose among the 18 coordinated theme families (including two Maternity and two Framed styles) and 4 × 3 mini, landscape, portrait or square format. Review the cover and every sample interior in the template dialog before choosing. Choose the cover from visible thumbnails and an editorial/split/band/full-bleed composition. Use original editable title/subtitle suggestions; don't invent names or dates.
- Browser and PDF geometry are shared through `album-render.js` and `album-model.js`. Preserve this shared path for crop, custom frame geometry and text regions. See `docs/shutterfly-album-reference.md` for the 57-design reference inventory and explicit parity limits.
- Compose in chronological or narrative order. Preserve complete portraits by default. Use fill/cropping only when requested and check heads and edges. Do not change original gallery photographs or ordering.
- Mobile uses position numbers to move pages and photographs. Desktop supports page/photo drag ordering, per-page layouts, backgrounds, captions, cover typography, undo/redo and preview. Autofill replaces page arrangements, so warn before replacing existing pages.

## Download policy is a server invariant

By default: guest draft → submitted → admin-approved revision → downloadable PDF. An admin can explicitly enable automatic downloads for a collection: three PDF preparations per normalized contact email, with requests for another three reviewed in Album Studio. Downloads-off overrides both modes. Preserve the server-side quota and concurrent request checks. Every saved edit invalidates approval. Request-changes feedback and revocation are admin-only. Do not approve on behalf of an admin without their authorization. Never bypass the check by creating a publicly served PDF or exposing an unapproved PDF endpoint.

Downloads recheck gallery availability, photo visibility and the current approval after rendering. Preserve owner-cookie isolation, optimistic revision checks, origin protection, bounded rendering and email download records. Guest samples request a self-declared email, saved against collection and owner; email does not authenticate guests or imply marketing consent. Guest drafts are tied to the current browser's owner cookie; do not describe this as cross-device account sync.

## Artwork and verification

Create original background artwork with image generation: flat page backgrounds, low-contrast outer-corner decoration, ample clear central area, no embedded words or photos. Store compressed assets in `client-public/album-art`. Keep editable titles as text, not generated pixels. Follow the user's style rather than copying third-party artwork.

Run `node --test test/client-albums.test.mjs test/client-gallery.test.mjs`. Exercise the actual studio at desktop and mobile widths, including numbered moves, save/reload, submit/approve/revise, and PDF denial before approval. Render representative exported PDF pages with Poppler and inspect portrait, landscape, mixed grids and theme artwork. Authentication and PDF tests must use isolated test data, not production photos or approval records.

Report the actual supported features and deployment branch. Shutterfly's public catalog and official help were references; its authenticated builder was not inspected. Do not claim exact feature parity.
