# Client Gallery storage counter

Admin Collections home includes a Gallery storage card. Click it for a largest-first breakdown by collection, including trashed collections and recoverable photo trash. Values are actual file lengths (binary KB/MB/GB), not an upload quota or total server disk usage.

Counts originals, preserved sources and previews in the Client Gallery media directories. Shared files count once in the grand total and appear in each referencing gallery's size. Unassigned retained media is listed separately. Site assets, database and temporary download files are excluded. Scans use bounded asynchronous file stats and a 30-second cache; refresh the home page or reopen the breakdown for an updated reading after that interval. The endpoint is protected by existing admin authentication and sends no-store headers.

Validation: storage accounting/security test and all 32 Client Gallery regression tests passed. Browser verification was blocked by the browser tool failing to initialize; no production data was changed.
