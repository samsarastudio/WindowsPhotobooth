# Deploy Threestar Events on the Pi

Repository: `samsarastudio/WindowsPhotobooth`, branch **threestar**.
App: `/opt/threestar-events/threestar-events`. Service: `threestar-events`. Port: **3045**.
Runtime data: `/var/lib/threestar-events` (outside Git). One Node process; do not use PM2 cluster mode or multiple replicas against this directory.

## 1. Checkout and install

Use a maintained Node.js LTS version (22 or newer). Check `node --version` and `command -v node` first. If Node is not `/usr/bin/node`, update `ExecStart` in the service file to its absolute, system-accessible path. An executable under a user's home is incompatible with this hardened service.

```bash
sudo git clone --branch threestar --single-branch https://github.com/samsarastudio/WindowsPhotobooth.git /opt/threestar-events
cd /opt/threestar-events/threestar-events
sudo npm ci --omit=dev --ignore-scripts
node --test server.test.cjs
getent passwd threestar || sudo useradd --system --home /var/lib/threestar-events --shell /usr/sbin/nologin threestar
sudo install -d -m 700 -o threestar -g threestar /var/lib/threestar-events
sudo install -m 600 deploy/environment.example /etc/threestar-events.env
sudo nano /etc/threestar-events.env
```

Set SMTP credentials in this protected environment file to enable email. The recipient defaults to **hello@inmomentservices.com** and can be changed in admin settings. The public site never reports that email was sent; it confirms the enquiry was saved. Pending notifications retry when SMTP becomes available. No credentials belong in Git.

## 2. Create the administrator

Run this in Bash. It reads the password without showing it or putting it in command history. Use at least 14 characters. Stop the service before using this command again to reset credentials.

```bash
cd /opt/threestar-events/threestar-events
read -rp 'Admin email: ' ADMIN_EMAIL
read -rsp 'Admin password (14+ characters): ' ADMIN_PASSWORD
printf '\n'
printf '%s' "$ADMIN_PASSWORD" | sudo -u threestar env DATA_DIR=/var/lib/threestar-events /usr/bin/node manage.cjs admin "$ADMIN_EMAIL"
unset ADMIN_PASSWORD ADMIN_EMAIL
```

## 3. Start and verify

```bash
sudo install -m 644 deploy/threestar-events.service /etc/systemd/system/threestar-events.service
sudo systemctl daemon-reload
sudo systemctl enable --now threestar-events
curl --retry 12 --retry-delay 2 --retry-connrefused --fail http://127.0.0.1:3045/api/health
sudo systemctl status threestar-events --no-pager
```

## 4. Cloudflare published application route

| Field | Value |
|---|---|
| Subdomain | `threestar` |
| Domain | `inmomentservices.com` |
| Path | Leave empty |
| Service URL | `http://127.0.0.1:3045` |

This assumes Cloudflared runs **directly on the same Pi**. If Cloudflared is inside a container, its localhost is the container; use host networking or an explicitly configured host route instead. Do not expose port 3045 on your router. Leave the Host header override unset. Exclude HTML/API/admin routes from any custom Cache Everything rule. Disable Cloudflare Rocket Loader for this app; the application uses self-hosted scripts and a restrictive CSP.

```bash
curl --fail https://threestar.inmomentservices.com/api/health
```

Visit **https://threestar.inmomentservices.com/admin**. Sign in, review seeded public event stories, send a real test enquiry, and confirm it appears in Enquiries. Check its Team email status after SMTP is configured. Test on a phone too. No public route is created by the Git push itself.

## Update an existing installation

```bash
cd /opt/threestar-events
sudo git pull --ff-only origin threestar
cd threestar-events
sudo npm ci --omit=dev --ignore-scripts
node --test server.test.cjs
sudo systemctl restart threestar-events
curl --retry 12 --retry-delay 2 --retry-connrefused --fail http://127.0.0.1:3045/api/health
```

Git updates do not replace the runtime database or uploaded photos. The committed six event stories and media library are copied only on first setup. Do not overwrite runtime data with the seed JSON files.

## Backup, restore and troubleshooting

Stop the service for a consistent backup of the database and uploads together. The archive contains enquiry data and password hashes: store it privately.

```bash
sudo install -d -m 700 /var/backups/threestar-events
sudo systemctl stop threestar-events
sudo tar -C /var/lib -czf /var/backups/threestar-events/data-$(date +%Y%m%d-%H%M%S).tar.gz threestar-events
sudo chmod 600 /var/backups/threestar-events/*.tar.gz
sudo systemctl start threestar-events
```

To restore, stop the service, preserve the current data directory as a separate backup, then extract the selected archive under `/var/lib` and restore owner `threestar:threestar` before starting. Test a restore on a separate directory/port before relying on a backup. Keep previous Git commit IDs for code rollback; never roll back by deleting runtime data. The current database schema is version 1.

```bash
sudo journalctl -u threestar-events -n 100 --no-pager
sudo ss -ltnp | grep 3045
```

No remote deployment or actual SMTP delivery has been performed by the coding agent. Server tests cover application behaviour; your Pi, tunnel and mail-provider configuration must pass the live checks above.
