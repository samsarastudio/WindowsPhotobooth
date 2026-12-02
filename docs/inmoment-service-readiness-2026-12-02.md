# InMoment service privacy and accessibility readiness

This is an implementation/audit record, not a compliance certificate. Local code verification does not establish production deployment or legal review.

## Scope and sources

- Client Gallery: `moments-server/src/client`, `client-public`.
- Moments Live: `src/live`, `live-public` (including shared gallery/album shell).
- Moments Gallery / booth delivery: `src/index.js`, `public`.
- Main agency/FrameFlix website source: `D:/GPT Astra/Agency Website/site` (separate AgencySitev1 repository).
- Native Live apps and the Windows booth: discovery only; capture-consent and complete accessibility review remain outstanding. Separate legacy FrameFlix installations and any unlisted public hosts have not been verified.
- Business identity supplied by owner: Inmomentservices, Ontario, Canada; no payment checkout on sites.
- Existing business documents: `D:/GPT Astra/Agency Website/site/content/legal.json`; verified public contact `hello@inmomentservices.com`. Existing commercial disclaimer retained on main website. New service terms and privacy notes are operational additions, not evidence of lawyer approval.
- References: https://www.priv.gc.ca/en/privacy-topics/privacy-for-businesses/appropriate-handling-of-personal-information/collecting-personal-information-and-consent/consent/gl_omc_201805/ and https://www.w3.org/TR/WCAG22/ . Do not interpret a checklist or checkbox as establishing legal compliance.

## Twenty-item status

| # | Requirement | Evidence / status |
|---|---|---|
| 1 | Privacy policy | Shared `/legal/privacy` for three web services; main website retains existing `/privacy`, with consent-change wording corrected. Production deployment and operational accuracy require verification. |
| 2 | Terms | `/legal/terms` and main `/terms` added; photo permissions, lawful use, access and separate booking arrangements. Legal review not established. |
| 3 | Refund policy | `/legal/refunds` and main `/refunds` explain no site checkout; separately purchased services follow their written agreement and applicable rights. No fabricated blanket no-refund policy. |
| 4 | Cookie policy | `/legal/cookies` and main `/cookies` identify essential storage and optional functions. |
| 5 | Consent banner | Service banner/preferences keep external video off by default; equal essential-only/allow controls, withdrawal, 180-day service preference expiry. Main analytics stays opt-in; initial preference notice added. Cloudflare dashboard injection still needs review. |
| 6 | Form consent | Main inquiry and newsletter independently validated in existing tests; Client marketing is separate and unchecked. Live capture/child permission requires an enforced, recorded workflow across web/native/booth; not completed by adding policy text. |
| 7 | Data minimization | Delivery email explains purpose and is not marketing consent; direct QR unchanged. Game registration currently requests DOB: verify necessity and replace with a minimal eligibility assertion if full DOB is unnecessary. Inventory logs, backups and retention before marking complete. |
| 8 | Third-party SDK audit | Browser fonts and jsQR now self-hosted with provenance/licences. YouTube/Vimeo embeds require consent and are removed on withdrawal. Cloudflare, email, external branding images and AI image processing remain in the provider inventory; deployment configuration and contracts need review. |
| 9 | No dark patterns | Equal privacy-choice buttons; revocable consent; main policy no longer treats continued browsing as consent to new optional uses. Full journey review pending. |
| 10 | No hidden fees | Owner confirms no online payments. Separate booth purchases exist (game photo reward advertises an onsite price); reconcile published offers with actual agreements/tax disclosures. |
| 11 | No fake reviews | No verified authenticity evidence collected; do not assert all testimonials are genuine without their records. Review CMS-managed content as well as static source. |
| 12 | No unsupported claims | No compliance/security certification or guarantee added. Existing service/performance/pricing claims need evidence register and owner review. |
| 13 | Alt text | Policy pages use headings/text; most photo components have alt attributes. Filenames are not always useful descriptions. Full image/content review, including CMS content, remains open. |
| 14 | Contrast | New policy UI uses dark text on light backgrounds; focus indicator added. Full themed galleries, marketing pages and kiosk contrast testing remains open. |
| 15 | Keyboard navigation | Native links/buttons/dialog for new privacy UI; focus restored to preferences; existing Client arrows/Escape retained; reduced-motion support added. End-to-end keyboard and assistive-technology checks remain open. |
| 16 | Business details | Name, Ontario/Canada, support email published. Registered legal entity/mailing address not established from supplied documents; do not invent them. |
| 17 | Children’s consent | Policy explains guardian involvement; no new DOB collection. This is NOT a verified parental-consent implementation. Need capture-specific permissions, guardian workflow and operational release records. |
| 18 | Unsubscribe | Client marketing has signed unsubscribe flow and independent opt-in. Main newsletter delivery/provider suppression must be verified in production; a consent checkbox is not an unsubscribe system. |
| 19 | Image licensing | Fonts/jsQR licence notices included. Stock photo, logo, generated-asset terms and model/property release evidence have not been supplied or verified. Build an asset register before marking complete. |
| 20 | Data deletion | Public `/legal/deletion` and main `/deletion` provide a real email request route. This is request intake, not automatic erasure. Existing admin record/photo deletion is distinct from recoverable Trash. Verify all derivatives, linked services, logs, backups and identity checks when fulfilling a request. |

## Third-party and data-flow inventory

| Component | Data / reason | Control |
|---|---|---|
| Cloudflare proxy/tunnel | Network metadata, traffic protection | Review dashboard analytics/Zaraz/Apps; disable optional injection until consent integration is verified. Never publish tunnel secrets. |
| YouTube/Vimeo | IP/device metadata on video playback | Default blocked in Client viewer; explicit external-media permission; revocation removes iframe. |
| Google Fonts / jsDelivr | Previously browser font and QR-library requests | Gallery HTML now loads local vendored fonts and jsQR; sources, SHA-256 hashes and licences included. |
| Configured SMTP/newsletter provider | Recipient email and message | Separate marketing consent; verify suppression and service-message distinction. |
| OpenAI image editing | Photos/prompts for selected AI features (`src/halloween/openai-edit.js`) | Review enabled deployments, pre-capture notice, permission, provider retention and subprocessors. Not covered by external-video consent. |
| Client branding image URLs | Browser requests to configured HTTPS hosts | Audit configured external assets or host locally. |
| Native/Windows booth | Camera photos, local queues, gallery uploads; optional AI | Audit local retention, logs, capture permissions and uninstall/erasure procedures. |

## Deployment and verification

Deploy the shared module and `shared-public` directory alongside the relevant service entry point and HTML. Restart Client, Live and Gallery separately. Service-policy routes must exist on EACH host; do not deploy only the HTML. Existing QR downloads must continue without a consent gate or email gate being introduced by this change.

The agency website is a separate repository and needs its normal build/deployment. Its existing analytic preference remains separate from the photo-service external-video choice.

Check each host's six policy URLs, footer links, first-visit essential-only option, saved preference, revocation and keyboard focus. Verify an embedded video makes no provider request before permission. Review mobile layout; do not claim production or device verification from unit tests. Check all optional Cloudflare injections in the dashboard because repository CSP changes do not configure that account.

Public walls/signage intentionally receive no consent overlay. Policies belong on guest participation/access screens. Operator/admin screens and generated PDFs are not evidence of guest notice.

## Operations still required

Maintain a record of policy versions, form purposes and consent timestamps; a provider register; asset licence/release evidence; claim/review provenance; a deletion request log with verified identity and outcomes; and retention/backup schedules. Ask the responsible operator to verify child participation permissions before capture. Track unresolved items above until evidence exists rather than marking all 20 complete.
