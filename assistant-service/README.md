# InMoment service assistant

One private Node service backs four same-origin widgets: Threestar, InMoment main, FrameFlix and Moments Live. It uses the Pi's OpenClaw Chat Completions endpoint and the OpenAI model configured for a dedicated `website` agent. There is no direct OpenAI key in a web app or browser.

## Control panel

Sign in at **https://inmomentservices.com/admin**, then open **Chat & callbacks** (direct route: `/admin/assistant`). The main website’s authenticated CMS staff manage this central inbox for all four brands. Threestar’s admin does not expose it. Search/filter conversations by service, status and contact requests; read history; save internal notes; mark New/Contacted/Closed/Spam; delete records. Approved service knowledge and enabled/automatic-popup/delay controls are separate per site. Default automatic opening: 8 seconds, once per browsing session per site. Closing it keeps it closed for that session; the Ask us button remains available. Delay is adjustable from 3–120 seconds. Popup waits while a visitor is typing, a dialog is open or the tab is hidden. Administrative pages and unattended wall pages do not show chat.

Each site has its own visitor cookie and history. Refresh/navigation resumes the chat; a different browser/device does not. The cookie is HttpOnly, Secure in production, SameSite Strict, scoped to `/assistant`. No conversation IDs or contact fields go in URLs. No photo/account/event access is granted to the model. The page path (without query or fragment) helps identify context. Only a validated form with explicit contact permission saves a lead/callback. Callback requests require a phone number; they are requests, not confirmed appointments. Contact fields from the form are not forwarded to the model; anything a visitor types into chat is.

**Notifications:** requests are saved in this inbox, not automatically emailed or sent through Discord. Staff must monitor the inbox. Existing Threestar enquiry SMTP remains independent. Chat is labelled AI and never promises a booking, callback time or saved request without form submission. If the gateway is unavailable/unconfigured or returns malformed/tool output, the UI offers the contact form instead of fabricating an answer.

## Deploy on the Pi

Use Node 22 or newer. This service has no npm dependencies. It binds **127.0.0.1:3046 only**; do not add a Cloudflare route for it or for OpenClaw. The four existing web servers proxy only a fixed set of assistant endpoints. Never expose the gateway token to browser JavaScript.

Current Pi ports confirmed by the owner on 6 December 2026:

| App                           | Existing port | Deployment                  |
| ----------------------------- | ------------- | --------------------------- |
| FrameFlix                     | 3000          | PM2                         |
| Moments Live                  | 3020          | systemd                     |
| Moments Gallery               | 3021          | systemd; no chatbot changes |
| Client Gallery                | 3022          | systemd; no chatbot changes |
| InMoment main / AgencySitev1  | 3100          | PM2; central chat admin     |
| Threestar Events              | 3045          | systemd                     |
| New private assistant backend | 3046          | systemd; localhost only     |

Wardro web (5000) and its internal background-removal service (8765) are unchanged. Preserve the existing Live `LIVE_PORT=3020` override even though older source examples default to 3021. Do not swap Gallery and Live ports during deployment. The public Cloudflare routes continue targeting each app's existing port.

From the existing Threestar checkout:

```bash
cd /opt/threestar-events
git pull --ff-only origin threestar
node --test assistant-service/test/assistant.test.cjs
id inmoment-assistant >/dev/null 2>&1 || sudo useradd --system --home /var/lib/inmoment-assistant --shell /usr/sbin/nologin inmoment-assistant
sudo install -d -m 700 -o inmoment-assistant -g inmoment-assistant /var/lib/inmoment-assistant
sudo install -m 600 assistant-service/deploy/environment.example /etc/inmoment-assistant.env
sudoedit /etc/inmoment-assistant.env
```

The install command above is for **first setup only**: do not overwrite an existing configured environment file. Generate two secrets with `openssl rand -hex 32`; store them privately in the environment file. Set the actual gateway URL/token and dedicated agent. The gateway is known to be on the Pi, but its current configuration/address/model has not been inspected from this workstation.

### OpenClaw setup

Follow the documentation for the **installed version** (`openclaw --version`); configuration schema differs between versions. Back up its protected configuration before editing. Enable `gateway.http.endpoints.chatCompletions.enabled`. Configure a dedicated `website` agent using an already available **OpenAI** model, a clean workspace containing only website instructions, no personal memory, no channel bindings, no hooks that perform actions, and a deny-all tool policy `tools.deny: ["*"]`. Do not point website traffic at the default personal/deployment agent. Newer documentation uses `agents.entries.website`; older installations may use `agents.list`. Do not replace the existing agents or gateway configuration wholesale.

Verify the effective agent policy with your installed version's diagnostic commands before setting `OPENCLAW_WEBSITE_AGENT_ISOLATED=true`. `tool_choice: none` in requests alone is NOT an OpenClaw internal-tool permission boundary. Configure gateway transcript retention/pruning for this dedicated agent and provider retention separately; the application's delete control cannot erase OpenClaw/provider logs or backups. Use an isolated gateway instance if the existing instance automatically injects private memory or hooks.

References: [OpenClaw HTTP API](https://docs.openclaw.ai/gateway/openai-http-api), [tool policy](https://docs.openclaw.ai/gateway/config-tools/tool-policy), [per-agent configuration](https://docs.openclaw.ai/gateway/config-agents/entries-and-multi-agent).

### Web app environment

All four existing app services need:

```dotenv
ASSISTANT_URL=http://127.0.0.1:3046
ASSISTANT_PROXY_KEY=<same private proxy key as assistant service>
```

Only the InMoment main website also needs `ASSISTANT_ADMIN_KEY=<same private admin key>`. Existing `PUBLIC_ORIGIN=https://threestar.inmomentservices.com` supplies its origin check. Moments Live uses its existing `LIVE_BASE_URL=https://live.inmomentservices.com`. When it is accessible only through the local Cloudflare tunnel, set `TRUST_CLOUDFLARE=true` to apply per-visitor IP limits; otherwise it uses the proxy IP and shares the limit. Next apps additionally need:

```dotenv
# InMoment main
ASSISTANT_PUBLIC_ORIGIN=https://inmomentservices.com
# FrameFlix: use its actual canonical deployed hostname
ASSISTANT_PUBLIC_ORIGIN=https://frameflix.inmomentservices.com
```

Keep environment files mode 600 and load them through the apps' existing service/PM2 deployment configuration. Do not put these secrets in `NEXT_PUBLIC_*` variables. Reverse proxies must preserve Origin and cookies. If apps use containers, localhost needs an explicit private-network adapter; the shipped proxies deliberately accept only local assistant hosts.

```bash
sudo install -m 644 assistant-service/deploy/inmoment-assistant.service /etc/systemd/system/inmoment-assistant.service
sudo systemctl daemon-reload
sudo systemctl enable --now inmoment-assistant
curl --fail http://127.0.0.1:3046/health
sudo systemctl restart threestar-events
```

Deploy the matching Next app changes through their normal `npm ci` / production build / restart workflow. Deploy Moments Live's index proxy and HTML script changes and restart `moments-live`. The service entrypoint must remain `src/live/index.js`; direct use of `createLiveApp()` does not mount the external assistant proxy. Keep each app's other deployment settings unchanged.

Check `/assistant/config` on each public site; it must return the correct brand, never credentials. Open each normal public page in a fresh browser session; after 8 seconds the chat should open. Send an ordinary service question, refresh and confirm history, then submit a test callback and verify it in the central inbox. Check both mobile and desktop. Verify a different browser and another brand cannot see that conversation. Ask for shell commands/private data and verify the dedicated gateway agent has no tools. Check the inbox's configuration indicator and actual response; HTTP health alone does not prove OpenAI is working.

## Storage and maintenance

Conversation records and contacts live under `/var/lib/inmoment-assistant`, outside Git, with restrictive permissions. Records expire after 90 days of inactivity (configurable 1–365), with an hourly sweep. Back up this directory under the same restricted access as other customer records. Delete from the main admin inbox or visitor Clear chat; separately handle gateway/provider/backups when responding to full data-erasure requests. The implementation runs one Node process; do not use PM2 cluster/multiple writers. Capacity and request limits are bounded; tune after observing real usage. Rate limits are in memory and reset on restart, so keep Cloudflare rate protection as an additional layer. Review approved knowledge after service/pricing changes; the model has no live inventory or booking calendar.

## Verification

`node --test assistant-service/test/assistant.test.cjs` covers contexts, isolated histories, consent, duplicate lead requests, admin authorization, malformed/failed provider responses, per-site disable, expiry, fixed proxy routing, origin checks and concurrent messages. Gateway tests use a mock, not the Pi's live model. `node assistant-service/test/preview.cjs` starts an isolated local visual preview on port 3052 with a mock response and no email/Discord delivery. Do not deploy that preview script as the production service.

`adapters/next-route.ts` is the source for the two Next adapters. `adapters/sync.py` syncs the known local app folders and Node proxy copies; deployment uses the committed app files, not that Windows script.

## Token usage
The main admin's Token usage tab reports input, output and total tokens separately for each site, with UTC Today/7-day/30-day/all-time filters. Tracking begins with this release; older usage cannot be recovered from chat text. Totals come from gateway usage metadata, not estimates or invoices. Requests with missing/invalid usage (including failures) are counted separately. Usage returned with an invalid reply still counts. Anonymous daily aggregates in usage.json survive restarts and conversation deletion. Deploy both the assistant backend and AgencySitev1 main to enable this tab.

## Low daily safety caps
Defaults apply without adding environment variables: ASSISTANT_SITE_DAILY_REQUESTS=5, ASSISTANT_DAILY_REQUESTS=15, ASSISTANT_SITE_DAILY_TOKENS=20000 and ASSISTANT_DAILY_TOKENS=50000. Zero pauses AI; invalid values prevent startup. These limits are shared by all visitors, not per person, and reset at midnight UTC. No CAPTCHA is introduced in this release.

The daily-caps.json ledger reserves a request and a conservative token allowance synchronously before the gateway call. Allowance uses UTF-8 request bytes plus 1,600 output tokens and a 4,096 overhead buffer, and is raised if reported usage exceeds it. Reservations are never refunded after failures, missing usage, chat deletion or restarts. On first upgrade, today's existing usage is included; unreported prior requests receive an 8,192 allowance. This bounds application requests and provides a conservative stop rule, not an exact provider billing guarantee: hidden gateway prompts, internal retries and other applications can incur separate costs. Configure provider-side spending controls separately where available.

At either site or shared cap, no gateway request is made. A static reply directs guests to the callback/enquiry form, which remains available under its normal anti-spam limits. The main admin Token usage tab shows today's caps separately from actual reported tokens. Keep a single assistant process (no cluster workers).

Deploy the backend with git pull followed by sudo systemctl restart inmoment-assistant. Static assets are read from disk, while server routes stay in memory: pulling without restarting can expose a new name form to an old backend and produce Not found. After restart, /assistant/config must include nameEntrySupported:true and /assistant/history must include visitorName. Refresh existing chat tabs. The frontend now detects missing name-route support and gives an update message rather than submitting to a missing route.

## Replying as the team

In the main site's /admin/assistant inbox, open a conversation and choose **Take over chat**. AI replies pause for that conversation until **Hand back to AI** is selected. Write replies directly below its messages; visitors and the open admin conversation refresh every three seconds. Replies are saved for returning visitors, but no email or offline notification is sent. Team replies and visitor messages in team mode do not call AI or spend its daily allowance. Existing request rate limits and retention still apply. Team conversations allow up to 500 messages. An AI reply already in progress must finish before takeover. Deploy both this backend (restart inmoment-assistant) and the main website admin build together.
