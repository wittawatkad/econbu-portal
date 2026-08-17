# Econ BU Student Portfolio System — Web Frontend

Static frontend (GitHub Pages) for the Econ BU student portfolio / coop
management system. Calls the existing Google Apps Script backend as a
JSON API via `api-shim.js` (a drop-in replacement for `google.script.run`
that uses `fetch()` instead), so this frontend can be hosted anywhere
without needing to run inside the Apps Script HTML sandbox.

- `index.html` — student portal
- `admin.html` — admin / faculty portal
- `api-shim.js` — fetch()-based shim for `google.script.run`

No secrets live in this repo — the API endpoint here is the same public
`.../exec` URL already used by the original Apps Script-hosted pages.
Source of truth / full backend code lives in the private repo
`econbu-student-system`.
