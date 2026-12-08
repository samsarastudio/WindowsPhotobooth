# Moments dependency audit — 8 December 2026

The reported production audit was reproduced: 8 findings (1 critical, 7 moderate).

Changes:
- Express 4.22.3 with qs 6.16.2.
- Archiver 8.0.0, adapting Gallery, Live and Client ZIP creation to ZipArchive. This removes the old glob/foreground-child/cross-spawn chain, including the critical Windows command-injection finding.
- A scoped readdir-glob -> minimatch 11.0.12 override removes the remaining matcher findings. Regression coverage checks ZIP streaming and glob inclusion/exclusion.
- Babel 7.29.17 and esbuild 0.28.2 for compatible build-tool fixes.

Verification: npm audit --omit=dev reports 0 vulnerabilities. 45 targeted tests passed (Client, albums, Live and ZIP compatibility). The game-admin build also passed.

The full npm audit still reports 6 development dependency findings: 3 high, 2 moderate, 1 low in Angular 19 and its nested Babel dependency. Angular also supplies code to the prebuilt game-admin browser bundle, so omitting development dependencies is not a remediation for that bundle. A separate Angular migration, supported Node update and browser regression pass is still needed; do not interpret the production-only audit as proof that every shipped asset is vulnerability-free.

Deployment: pull the commit and run npm ci --omit=dev in moments-server, restart the intended service and verify health, gallery access and ZIP/PDF downloads. Re-run npm audit --omit=dev on the Pi. The committed lockfile is required. Do not run npm audit fix --force on production: in this dependency tree it proposes a downgrade of Archiver and can introduce incompatible changes.

References:
- https://github.com/advisories/GHSA-ghv9-86vm-4v8m
- https://github.com/advisories/GHSA-w3gc-668g-rf8f
- https://github.com/archiverjs/node-archiver/releases/tag/8.0.0
