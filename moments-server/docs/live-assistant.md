# Moments Live assistant

Live's `src/live/index.js` mounts a private same-origin proxy at `/assistant/*` before the existing application. Its brand is fixed to `live`; it cannot access admin endpoints. The guest frontend loads the shared responsive widget. Admin/host and unattended wall paths do not auto-open chat. Normal public pages open it after eight seconds by default; dismissal lasts across refresh for that tab's browsing session.

Manage knowledge, popup controls, conversation history, lead/callback requests and deletion from **https://inmomentservices.com/admin/assistant**. Existing main-site CMS staff authentication is required. The model has no access to event records, photos, authentication codes or moderation tools; event-specific private requests are handed to staff.

Add to the existing Live environment file:

```dotenv
ASSISTANT_URL=http://127.0.0.1:3046
ASSISTANT_PROXY_KEY=<private proxy key matching the assistant service>
LIVE_BASE_URL=https://live.inmomentservices.com
LIVE_PORT=3020
# Only if the service is reachable through the trusted local Cloudflare tunnel:
TRUST_CLOUDFLARE=true
```

Do not add a gateway token/admin key here. Deploy the shared backend from the Threestar checkout first: [setup](https://github.com/samsarastudio/WindowsPhotobooth/blob/threestar/assistant-service/README.md). Then update Live's code and restart its existing `moments-live` systemd service. It must use `src/live/index.js` rather than calling `createLiveApp()` directly. No Live database migration is required. Check `/assistant/config` returns Moments Live, verify a visitor message and callback in the main admin, and confirm the camera/gallery flows are still reachable. AI connectivity requires the configured Pi OpenClaw agent; local tests use a mock.

Current owner-confirmed Pi mapping: **Live 3020, Gallery 3021**. Preserve this mapping and the existing Cloudflare tunnel routes; older documentation may show the reverse.
