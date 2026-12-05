# Threestar Events design preview

## Git handoff

Branch: `threestar` in `samsarastudio/WindowsPhotobooth`.
This branch contains the reviewed design preview, optimized media and local Event Studio.
From a checkout of this branch, run:

```sh
node --test threestar-events/server.test.cjs
node threestar-events/server.cjs
```

On a Pi this can be reviewed through an SSH port forward (`ssh -L 3045:127.0.0.1:3045 user@pi`), then opened at `http://127.0.0.1:3045` on your computer. No npm dependencies are required; use a maintained Node.js installation.

**Public deployment is not ready:** do not connect this preview server to the Cloudflare tunnel. It deliberately rejects non-localhost hostnames. Production admin authentication, persistent enquiry handling and production configuration still need implementation. No deployment was performed as part of this Git handoff.

Open http://127.0.0.1:3045 while the local preview server is running.
Restart: `node threestar-events/server.cjs` from the repository root.

This includes the public website and local Event Studio at http://127.0.0.1:3045/studio. No production deployment, admin authentication, lead storage or email sending is enabled. The server accepts localhost access only. The future hostname is threestar.inmomentservices.com.

## Media review
151 downloaded files, SHA-256 verified; 20 exact duplicate copies; 131 unique assets (102 images, 29 videos). Every unique image was reviewed through contact sheets, including proper full HEIC decoding. Each unique video was sampled at five distributed timestamps. This is a visual sequence review, not a full audio/transcript review. The current 13-second silent film combines the banquet/table pan (72) with the gold floral arches (64), with custom play/pause and progress controls.

The complete source mapping, dimensions, duplicates, review method and selection notes are in media-audit.json. Original assets and contact sheets are in E:/InMoment-Working/threestar-media (private working directory, not included in the website).

## Direction
Deep aubergine, champagne gold and glass captions. Genuine Threestar event photography, serif typography, asymmetric event stories, venue film, service guide and enquiry design. The InMoment section reuses existing marketing artwork as separate image layers with editable HTML text; it is not a single flattened banner. Five tabs explain the booth, guest uploads, mosaic display, prints/magnets and digital galleries/albums. Existing FrameFlix booth photography preserves hardware proportions. Live and album campaign images are fictional AI artwork, not Threestar event photographs or testimonials.

Gold triple-star emblem and 3STAR EVENTS GROUP naming are refined from the supplied promotional film (asset 73) and event banner (107). The SVG is a new simplified interpretation, not an exact trace. Original motto: “Elegance Made Affordable; Excellence Delivered!” A separate visiting-card source was not located; the user confirmed the logo and motto references.

Selected originals: 128 hero; 129 ivory scene; 38 blush stage; 100 Communion; 54 birthday; 125 floral detail; 59 tables; 57 pink detail; 66 arches; 64 film. Existing photographer marks remain in source images; no removal performed. Public launch still needs confirmed contact details and final business copy.

## Verified
Desktop and 390px mobile viewport review; responsive navigation; portfolio filter; full-photo modal; celebration guide modal; video playback; no broken images or horizontal page overflow at phone width. Native dialog supports Escape and focus containment. Reduced-motion setting respected. Form explicitly remains a local demonstration.

## Next implementation phase
Connect enquiries to the planned lead workflow and secure admin; approved contact details, downloadable brochure export and production deployment. See ../docs/threestar-implementation-plan.md.

## Local Event Studio
All 131 unique media items are available in the media library; six starter stories appear on the preview. Choose or upload photos/videos, write a title and description, set a cover, reorder with drag/drop or arrow buttons, preview, then save a hidden draft or publish to the local site. Published stories open as media-rich event views and have a direct #event= link. Publishing does not deploy publicly. Original uploads remain unchanged; website images are resized. MP4 uploads are limited to 50 MB. Unsupported HEIC uploads need conversion (the original Drive HEICs have already been converted).

## Writing and asset references
Content uses specific service descriptions, short paragraphs, descriptive navigation and explicit next steps, following NN/G research:
- https://www.nngroup.com/articles/concise-scannable-and-objective-how-to-write-for-the-web/
- https://www.nngroup.com/articles/how-people-read-online/

Replaced vague captions such as “A soft spot for romance” with “Blush draping & floral stage”. Proofreading covers public page, service guide, story descriptions and studio controls. No invented prices or testimonials. The original brand motto is retained.

Layered service assets: assets/booth-studio.webp, assets/setup-magnet-booth.webp, assets/magnet-lineup.webp from D:/GPT Astra/Agency Website/site/public/images. assets/live-every-perspective.webp, assets/live-one-wall.webp and assets/moments-keepsakes.webp reuse original artwork from the previous marketing banners. Full original prompts and built-in image_gen provenance: ../moments-server/docs/marketing-artwork-prompts.json. scripts/threestar-service-layers.py records the assembly and source paths. All text is HTML; responsive layout and overlap are CSS.

The newly generated combined image (assets/inmoment-experience.webp) is a rejected concept, unused by the website because the pedestal proportions were inaccurate. The final section uses existing separate assets instead.

Validation: node --test threestar-events/server.test.cjs checks draft visibility, publishing persistence, unknown media rejection, local write restrictions, unsupported upload rejection and private data-path protection. This is not a production security audit.
