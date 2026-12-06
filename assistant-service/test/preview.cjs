// Local visual QA only: mock provider, isolated temporary data, no external messages.
const { createAssistant } = require("../server.cjs");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const root = path.resolve(__dirname, "../..");
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "inmoment-chat-preview-"));
const env = {
  ...process.env,
  NODE_ENV: "development",
  ASSISTANT_PROXY_KEY: "local-preview-public-".repeat(3),
  ASSISTANT_ADMIN_KEY: "local-preview-admin-".repeat(3),
  OPENCLAW_URL: "http://127.0.0.1:18789",
  OPENCLAW_TOKEN: "mock-only",
  OPENCLAW_AGENT: "website",
  OPENCLAW_WEBSITE_AGENT_ISOLATED: "true",
  ASSISTANT_URL: "http://127.0.0.1:3047",
  PUBLIC_ORIGIN: "http://127.0.0.1:3052",
  PORT: "3052",
  DATA_DIR: path.join(temp, "threestar"),
};
const server = createAssistant({
  env,
  dataDir: path.join(temp, "assistant"),
  fetch: async () =>
    Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify({
              reply:
                "We can help with decor, backdrops and photo experiences. What date and city are you planning for?",
              handoff: false,
            }),
          },
        },
      ],
    }),
});
server.listen(3047, "127.0.0.1", () => {
  const child = spawn(
    process.execPath,
    [path.join(root, "threestar-events/server.cjs")],
    { env, stdio: "inherit" },
  );
  process.on("SIGINT", () => {
    child.kill();
    server.close();
  });
});
