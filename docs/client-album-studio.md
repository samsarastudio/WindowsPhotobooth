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

Deploy `codex/client-gallery` to the **Client** service. Do not deploy this branch over Live/Gallery. No new environment variables or dependencies. The `client_albums` SQLite table/index are created automatically; include `client.sqlite` in the existing backup routine.

Admin: Collection → Album studio → enable for guests. Guest: gallery footer → Create your digital album. Existing gallery gates apply. Drafts are private to a persistent owner cookie in the same browser; admins can review all drafts within the collection. Clearing browser cookies loses guest access to that draft; admins can still see it. No cross-device sign-in synchronization yet.

Editor: 14 coordinated template families with category filtering and cover/all-interior sample thumbnails, three page shapes, four cover compositions, visual cover picker, editable title/subtitle, serif/sans type, ten adaptive layout presets, per-page backgrounds and apply-all, captions, photo frames and small accents. Crop focus/zoom and numeric desktop frame positioning are shared with PDF export. Photo search/sorting, used-photo indicators, selection/autofill, page duplication/removal, mobile page/photo position numbers, desktop drag reorder, undo/redo, save and two-page book preview are included. Limits: 60 pages, 9 images/page, 400 placements, 20 albums per browser/collection.

See [the complete reference inventory and feature map](shutterfly-album-reference.md) for all 57 catalogue names, verified observations and remaining differences. Reference artwork is not shipped as product artwork.

Approval: saved drafts cannot export. Submit the saved revision; admin approves, requests changes or revokes. Any edit resets approval. PDF endpoint checks current revision and visibility before and after rendering; changing/removing/private-marking a photo blocks export until the album is repaired. Guest downloads require email for an activity record (`album.download`). No marketing opt-in implied.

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
