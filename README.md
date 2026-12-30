# api-client-js tests

Integration tests and live API examples for the
[api-client-js](https://github.com/RajendraP/api-client-js) library.

## Setup

Pack the library from its directory, then install test dependencies and the
archive from this directory:

```bash
cd ../apiClient
npm pack
cd ../api-client-js-tests
npm ci
npm install --no-save --ignore-scripts ../apiClient/api-client-js-1.0.0.tgz
```

Adjust the library path if your checkout is not named `apiClient`, and use the
archive filename printed by `npm pack` if the version differs. Repack and
reinstall after changing the library. Running `npm ci` removes the locally
installed archive, so install it again afterward.

The unscoped name `api-client-js` is already registered on npm. Install the
local archive by path, not by package name, to test this library.

Mocha's `glob` and `minimatch` dependencies are temporarily overridden to
patched major versions; revisit these overrides when Mocha updates its
dependency ranges.

## Offline integration tests

The integration suite starts a local HTTP server and checks request
construction, authentication, retries, expected statuses, logging and
redaction, timing, fixture cleanup, and polling. It does not depend on an
external API:

```bash
npm run test:integration
npm run test:integration:report
```

The report command creates `reports/integration-tests.html` and
`reports/integration-tests.json`.

## Live API tests

The existing GET, POST, PUT, PATCH, DELETE, and HEAD examples call the public
JSONPlaceholder API and require internet access. JSONPlaceholder simulates
write operations; it does not persist the changes. HEAD uses `api.request`
because the client does not provide a dedicated `head` method.

`npm test` runs both the offline and live suites. `npm run test:report` writes
the combined HTML and JSON reports to `reports/`. Each report command
overwrites its previous report.

To run an individual live test:

```bash
npx mocha test/axiosGet.test.js
```

## Allure reports

Run `npm run test:allure` to write results to `allure-results/`, then
`npm run allure:generate` and `npm run allure:open` for a saved report, or
`npm run allure:serve` for a temporary report. Allure requires Java. Results
accumulate across runs; generation replaces the previous `allure-report/`.
