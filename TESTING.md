# ClassMath testing — v2.19.2 development

## Current executable checks
- Node 22: `node --check sw.js`, `node --check masar-core.js`, `node --test cache-protection.test.cjs`.
- Browser smoke: Playwright 1.56.1, Chromium and WebKit, Ubuntu 24.04.
- Browser workflow checks cache isolation, actual HTTP server outage, offline reload and synthetic storage round-trip. It requires an isolated HTTP server PID in /tmp/classmath-http.pid; never use a production server.
- GitHub Actions logs are the authoritative results. A green run is not a guarantee of full application coverage.

## Release gates
1. Syntax and cache regression checks.
2. Chromium and WebKit smoke checks.
3. Real editor save/reopen and cross-version migration tests (pending).
4. Physical iPad, Android and Windows acceptance checks (pending).
5. Review and explicit release approval.

## Data safety
Use disposable browser profiles and synthetic data only. Do not clear production IndexedDB, localStorage or caches to make tests pass.

## Historical documentation
The previous instructions referenced a nested source layout and scripts not verified in the current published tree. Historical reports remain in the repository; they are not evidence of current test execution.
